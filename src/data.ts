import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type Tech = '4G' | '5G';
export type Place = 'indoor' | 'outdoor';

export interface Measurement {
  id: string;
  created_at: string;
  tech: Tech;
  operator: string;
  district: string;
  place: Place;
  lat: number | null;
  lng: number | null;
  down_mbps: number;
  up_mbps: number;
  ping_ms: number;
  jitter_ms: number;
}
export type NewMeasurement = Omit<Measurement, 'id' | 'created_at'>;

export interface Stat {
  dim: 'all' | 'operator' | 'district';
  key: string;
  tech: Tech;
  n: number;
  down_p50: number;
  down_p10: number;
  down_p90: number;
  up_p50: number;
  ping_p50: number;
  jitter_p50: number;
}

export const OPERATORS: Record<string, string> = {
  kcell: 'Kcell', activ: 'activ', beeline: 'Beeline', tele2: 'Tele2', altel: 'Altel', izi: 'izi',
};
export const OPERATOR_KEYS = [...Object.keys(OPERATORS), 'other'];
export const DISTRICT_KEYS = ['alatau', 'almaly', 'auezov', 'bostandyk', 'zhetysu', 'medeu', 'nauryzbai', 'turksib', 'other'];

export type SaveError = 'too_fast' | 'daily_limit' | 'busy' | 'network';
export class ApiError extends Error {
  code: SaveError;
  constructor(code: SaveError) { super(code); this.code = code; }
}

export interface Api {
  recent(): Promise<Measurement[]>;
  stats(): Promise<Stat[]>;
  mine(): Promise<Measurement[]>;
  save(m: NewMeasurement): Promise<string>;
  remove(id: string): Promise<boolean>;
}

/* Код телефона: по нему человек видит и удаляет свои замеры. Хранится только у него. */
const memory = new Map<string, string>();
export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return memory.get(k) ?? null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { memory.set(k, v); } },
};
function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function device(): string {
  let d = store.get('jeli.device');
  if (!d) { d = uuid(); store.set('jeli.device', d); }
  return d;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
/* Postgres numeric может прийти строкой */
function clean(r: Record<string, unknown>): Measurement {
  return {
    ...(r as unknown as Measurement),
    lat: num(r.lat), lng: num(r.lng),
    down_mbps: Number(r.down_mbps), up_mbps: Number(r.up_mbps),
    ping_ms: Number(r.ping_ms), jitter_ms: Number(r.jitter_ms),
  };
}

const COLS = 'id,created_at,tech,operator,district,place,lat,lng,down_mbps,up_mbps,ping_ms,jitter_ms';
const PERIOD_DAYS = 90;

function remote(sb: SupabaseClient): Api {
  const fail = (e: { message: string }): never => {
    const code = (['too_fast', 'daily_limit', 'busy'] as const).find((c) => e.message.includes(c));
    throw new ApiError(code ?? 'network');
  };
  return {
    async recent() {
      const since = new Date(Date.now() - PERIOD_DAYS * 864e5).toISOString();
      const { data, error } = await sb.from('measurements').select(COLS).gte('created_at', since)
        .order('created_at', { ascending: false }).limit(1000);
      if (error) fail(error);
      return (data ?? []).map((r) => clean(r as Record<string, unknown>));
    },
    async stats() {
      const { data, error } = await sb.rpc('measurement_stats', { p_days: PERIOD_DAYS });
      if (error) fail(error);
      return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
        ...(r as unknown as Stat), n: Number(r.n),
        down_p50: Number(r.down_p50), down_p10: Number(r.down_p10), down_p90: Number(r.down_p90),
        up_p50: Number(r.up_p50), ping_p50: Number(r.ping_p50), jitter_p50: Number(r.jitter_p50),
      }));
    },
    async mine() {
      const { data, error } = await sb.rpc('my_measurements', { p_device: device() });
      if (error) fail(error);
      return ((data ?? []) as Record<string, unknown>[]).map(clean);
    },
    async save(m) {
      const { data, error } = await sb.rpc('submit_measurement', {
        p_device: device(), p_tech: m.tech, p_operator: m.operator, p_district: m.district, p_place: m.place,
        p_lat: m.lat, p_lng: m.lng, p_down: m.down_mbps, p_up: m.up_mbps, p_ping: m.ping_ms, p_jitter: m.jitter_ms,
      });
      if (error) fail(error);
      return data as string;
    },
    async remove(id) {
      const { data, error } = await sb.rpc('delete_measurement', { p_device: device(), p_id: id });
      if (error) fail(error);
      return Boolean(data);
    },
  };
}

function quantile(a: number[], q: number): number {
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return Math.round((s[lo] + (s[hi] - s[lo]) * (i - lo)) * 10) / 10;
}
export function computeStats(rows: Measurement[]): Stat[] {
  const groups = new Map<string, Measurement[]>();
  for (const r of rows)
    for (const k of [`all|all|${r.tech}`, `operator|${r.operator}|${r.tech}`, `district|${r.district}|${r.tech}`])
      groups.set(k, [...(groups.get(k) ?? []), r]);
  return [...groups].map(([k, g]) => {
    const [dim, key, tech] = k.split('|');
    const d = g.map((r) => r.down_mbps);
    return {
      dim: dim as Stat['dim'], key, tech: tech as Tech, n: g.length,
      down_p50: quantile(d, 0.5), down_p10: quantile(d, 0.1), down_p90: quantile(d, 0.9),
      up_p50: quantile(g.map((r) => r.up_mbps), 0.5),
      ping_p50: quantile(g.map((r) => r.ping_ms), 0.5),
      jitter_p50: quantile(g.map((r) => r.jitter_ms), 0.5),
    };
  });
}

/* Пока Supabase не подключён: замеры лежат только в этом браузере */
function local(): Api {
  const read = (): Measurement[] => JSON.parse(store.get('jeli.local') ?? '[]');
  const write = (r: Measurement[]) => store.set('jeli.local', JSON.stringify(r));
  return {
    async recent() { return read(); },
    async stats() { return computeStats(read()); },
    async mine() { return read(); },
    async save(m) {
      const all = read();
      if (all[0] && Date.now() - +new Date(all[0].created_at) < 20_000) throw new ApiError('too_fast');
      const id = uuid();
      const r3 = (v: number | null) => (v === null ? null : Math.round(v * 1000) / 1000);
      write([{ ...m, lat: r3(m.lat), lng: r3(m.lng), id, created_at: new Date().toISOString() }, ...all]);
      return id;
    },
    async remove(id) { write(read().filter((r) => r.id !== id)); return true; },
  };
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
export const connected = Boolean(url && key);
export const api: Api = connected
  ? remote(createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } }))
  : local();
