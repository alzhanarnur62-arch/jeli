/* Замер до ближайшего сервера Cloudflare: задержка, приём, отдача. */
const BASE = 'https://speed.cloudflare.com';

export type Stage = 'ping' | 'down' | 'up';
export interface Progress { stage: Stage; value: number; share: number }
export interface Result { down_mbps: number; up_mbps: number; ping_ms: number; jitter_ms: number }

const DOWN_MS = 8000, UP_MS = 6000, RAMP_MS = 1500;
const DOWN_CAP = 180e6, UP_CAP = 60e6;

const r1 = (x: number) => Math.round(x * 10) / 10;
const mid = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rnd = () => Math.random().toString(36).slice(2);

async function ping(signal: AbortSignal, on: (p: Progress) => void) {
  const got: number[] = [], N = 14;
  for (let i = 0; i < N; i++) {
    const url = `${BASE}/__down?bytes=0&r=${rnd()}`;
    const t = performance.now();
    const res = await fetch(url, { cache: 'no-store', signal });
    if (!res.ok) throw new Error('server');
    await res.arrayBuffer();
    let ms = performance.now() - t;
    const e = performance.getEntriesByName(url).pop() as PerformanceResourceTiming | undefined;
    if (e && e.requestStart > 0 && e.responseStart > e.requestStart) ms = e.responseStart - e.requestStart;
    // время самой обработки на сервере к сети не относится
    const srv = /cfSpeedWorker;dur=([\d.]+)/.exec(res.headers.get('server-timing') ?? '');
    if (srv) ms = Math.max(ms - Number(srv[1]), ms * 0.4);
    if (i >= 2) got.push(ms); // первые два запроса открывают соединение
    if (got.length) on({ stage: 'ping', value: mid(got), share: (i + 1) / N });
  }
  performance.clearResourceTimings?.();
  const jitter = got.slice(1).reduce((s, v, i) => s + Math.abs(v - got[i]), 0) / (got.length - 1);
  return { ping_ms: Math.max(r1(mid(got)), 0.1), jitter_ms: r1(jitter) };
}

/* Счётчик байтов: скорость за последнюю секунду и среднее без разгона */
class Meter {
  private pts: [number, number][] = [];
  total = 0;
  private start = performance.now();
  add(n: number) { this.total += n; this.pts.push([performance.now(), this.total]); }
  elapsed() { return performance.now() - this.start; }
  now() {
    const t = performance.now(), from = t - 1000;
    let base = 0;
    for (const [pt, b] of this.pts) { if (pt <= from) base = b; else break; }
    return ((this.total - base) * 8) / Math.min(1000, Math.max(t - this.start, 200)) / 1000;
  }
  average() {
    const end = this.pts.at(-1);
    if (!end) return 0;
    const len = end[0] - this.start;
    if (len < RAMP_MS * 1.6) return (this.total * 8) / Math.max(len, 1) / 1000;
    const i = this.pts.findIndex(([t]) => t - this.start >= RAMP_MS);
    const [t0, b0] = this.pts[i];
    return ((end[1] - b0) * 8) / Math.max(end[0] - t0, 1) / 1000;
  }
}

async function run(
  stage: Stage, ms: number, cap: number, workers: number, signal: AbortSignal,
  on: (p: Progress) => void, work: (m: Meter, s: AbortSignal) => Promise<void>,
): Promise<number> {
  const meter = new Meter(), stop = new AbortController();
  const abort = () => stop.abort();
  signal.addEventListener('abort', abort);
  if (signal.aborted) abort();
  const timer = setTimeout(abort, ms);
  const tick = setInterval(() => {
    on({ stage, value: meter.now(), share: Math.min(meter.elapsed() / ms, 1) });
    if (meter.total >= cap) abort();
  }, 150);
  try {
    await Promise.all(Array.from({ length: workers }, async () => {
      let errors = 0;
      while (!stop.signal.aborted && errors < 3) {
        try { await work(meter, stop.signal); } catch { if (!stop.signal.aborted) { errors++; await new Promise((r) => setTimeout(r, 250)); } }
      }
    }));
  } finally {
    clearTimeout(timer); clearInterval(tick); signal.removeEventListener('abort', abort);
  }
  signal.throwIfAborted();
  const v = r1(meter.average());
  if (!(v > 0)) throw new Error('server');
  return v;
}

async function download(m: Meter, signal: AbortSignal) {
  const res = await fetch(`${BASE}/__down?bytes=10000000&r=${rnd()}`, { cache: 'no-store', signal });
  if (!res.ok || !res.body) throw new Error('server');
  const rd = res.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) return; m.add(value.length); }
}

let chunk: Blob | null = null;
function body(): Blob {
  if (!chunk) {
    const part = crypto.getRandomValues(new Uint8Array(65536));
    chunk = new Blob(Array.from({ length: 64 }, () => part), { type: 'text/plain' });
  }
  return chunk;
}
function upload(m: Meter, signal: AbortSignal): Promise<void> {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    let seen = 0;
    const abort = () => x.abort();
    const end = (f: () => void) => () => { signal.removeEventListener('abort', abort); f(); };
    x.upload.onprogress = (e) => { m.add(e.loaded - seen); seen = e.loaded; };
    x.onload = end(() => (x.status < 400 ? ok() : no(new Error('server'))));
    x.onerror = end(() => no(new Error('network')));
    x.onabort = end(() => no(new Error('abort')));
    signal.addEventListener('abort', abort);
    x.open('POST', `${BASE}/__up?r=${rnd()}`);
    x.send(body());
  });
}

export async function measure(signal: AbortSignal, on: (p: Progress) => void): Promise<Result> {
  const p = await ping(signal, on);
  const down_mbps = await run('down', DOWN_MS, DOWN_CAP, 4, signal, on, download);
  const up_mbps = await run('up', UP_MS, UP_CAP, 3, signal, on, upload);
  return { ...p, down_mbps, up_mbps };
}
