import { useEffect, useRef, useState } from 'react';
import { api, ApiError, DISTRICT_KEYS, OPERATOR_KEYS, store, type NewMeasurement, type Place, type Tech } from './data';
import type { Data } from './App';
import { useI18n, type Key } from './i18n';
import { measure, type Result, type Stage } from './speedtest';
import { Seg } from './ui';

type Conn = { type?: string };
const onWifi = () => (navigator as Navigator & { connection?: Conn }).connection?.type === 'wifi';

function where(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: Math.round(p.coords.latitude * 1000) / 1000, lng: Math.round(p.coords.longitude * 1000) / 1000 }),
      () => ok(null), { timeout: 10000, maximumAge: 120000 },
    );
  });
}

interface Trace { down: number[]; up: number[] }
/* Живая лента скорости: слева приём, справа отдача */
function Ribbon({ trace, tech }: { trace: Trace; tech: Tech }) {
  const W = 600, H = 180, DN = 56, UN = 42, gap = 12;
  const max = Math.max(5, ...trace.down, ...trace.up) * 1.12;
  const dw = ((W - gap) * DN) / (DN + UN);
  const line = (a: number[], x0: number, w: number, cap: number) =>
    a.map((v, i) => `${(x0 + (Math.min(i, cap - 1) / (cap - 1)) * w).toFixed(1)} ${(H - (v / max) * H).toFixed(1)}`);
  const area = (p: string[], x0: number) => (p.length > 1 ? `M${x0} ${H}L${p.join('L')}L${p.at(-1)!.split(' ')[0]} ${H}Z` : '');
  const d = line(trace.down, 0, dw, DN), u = line(trace.up, dw + gap, W - dw - gap, UN);
  return (
    <svg className={'ribbon ' + (tech === '4G' ? 'r4' : 'r5')} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <path className="base" d={`M0 ${H - 0.5}H${dw}M${dw + gap} ${H - 0.5}H${W}`} />
      <path className="fill" d={area(d, 0)} /><path className="fill" d={area(u, dw + gap)} />
      {d.length > 1 && <path className="stroke" d={'M' + d.join('L')} />}
      {u.length > 1 && <path className="stroke" d={'M' + u.join('L')} />}
    </svg>
  );
}

type Phase = 'form' | 'run' | 'done';
type Save = { state: 'saving' | 'saved' } | { state: 'error'; code: string };

export function TestPage({ data }: { data: Data }) {
  const i = useI18n();
  const { t, n } = i;
  const [tech, setTech] = useState<Tech | null>(null);
  const [oper, setOper] = useState(store.get('jeli.operator') ?? '');
  const [dist, setDist] = useState(store.get('jeli.district') ?? '');
  const [place, setPlace] = useState<Place>('outdoor');
  const [pin, setPin] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [stage, setStage] = useState<Stage>('ping');
  const [now, setNow] = useState(0);
  const [trace, setTrace] = useState<Trace>({ down: [], up: [] });
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<Key | null>(null);
  const [geoMiss, setGeoMiss] = useState(false);
  const [save, setSave] = useState<Save | null>(null);
  const ctl = useRef<AbortController | null>(null);
  const pending = useRef<NewMeasurement | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  async function send() {
    if (!pending.current) return;
    setSave({ state: 'saving' });
    try {
      await api.save(pending.current);
      pending.current = null;
      setSave({ state: 'saved' });
      void data.reload();
    } catch (e) {
      setSave({ state: 'error', code: e instanceof ApiError ? e.code : 'network' });
    }
  }

  async function begin() {
    if (!tech || !oper || !dist) { setErr('needPick'); return; }
    store.set('jeli.operator', oper); store.set('jeli.district', dist);
    setErr(null); setRes(null); setSave(null); setTrace({ down: [], up: [] }); setStage('ping'); setNow(0); setPhase('run');
    const c = new AbortController();
    ctl.current = c;
    const spot = pin ? where() : Promise.resolve(null);
    try {
      const r = await measure(c.signal, (p) => {
        if (c.signal.aborted) return;
        setStage(p.stage); setNow(p.value);
        if (p.stage === 'down') setTrace((x) => ({ ...x, down: [...x.down, p.value] }));
        if (p.stage === 'up') setTrace((x) => ({ ...x, up: [...x.up, p.value] }));
      });
      const at = await spot;
      if (c.signal.aborted) return;
      setGeoMiss(pin && !at);
      setRes(r); setPhase('done');
      pending.current = { tech, operator: oper, district: dist, place, lat: at?.lat ?? null, lng: at?.lng ?? null, ...r };
      await send();
    } catch {
      if (!c.signal.aborted) setErr('testFail');
      setPhase('form');
    }
  }
  const med = data.stats.find((s) => s.dim === 'all' && s.tech === tech);
  const film = (mbps: number) => {
    const s = 12000 / mbps;
    return s < 90 ? `${n(s)} ${t('s')}` : `${n(s / 60)} ${t('min')}`;
  };

  if (phase === 'form') return (
    <div className="wrap narrow">
      <h1>{t('testTitle')}</h1>
      <p className="muted">{t('testLead')}</p>
      {onWifi() && <p className="warn">{t('wifi')}</p>}
      <form className="form" onSubmit={(e) => { e.preventDefault(); void begin(); }}>
        <div className="field"><span>{t('network')}</span>
          <Seg label={t('network')} value={tech} onChange={setTech} options={[['4G', '4G LTE'], ['5G', '5G']]} /></div>
        <label className="field"><span>{t('operator')}</span>
          <select value={oper} onChange={(e) => setOper(e.target.value)}>
            <option value="" disabled>{t('pick')}</option>
            {OPERATOR_KEYS.map((k) => <option key={k} value={k}>{i.op(k)}</option>)}
          </select></label>
        <label className="field"><span>{t('district')}</span>
          <select value={dist} onChange={(e) => setDist(e.target.value)}>
            <option value="" disabled>{t('pick')}</option>
            {DISTRICT_KEYS.map((k) => <option key={k} value={k}>{i.dist(k)}</option>)}
          </select></label>
        <div className="field"><span>{t('where')}</span>
          <Seg label={t('where')} value={place} onChange={setPlace} options={[['outdoor', t('outdoor')], ['indoor', t('indoor')]]} /></div>
        <label className="check">
          <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} />
          <span><b>{t('onMap')}</b><small>{t('onMapHint')}</small></span>
        </label>
        {err && <p className="warn" role="alert">{t(err)}</p>}
        <button className="btn big" type="submit">{t('begin')}</button>
        <p className="small muted">{t('traffic')}</p>
      </form>
    </div>
  );

  const val = phase === 'run' ? now : res!.down_mbps;
  const unit = phase === 'run' && stage === 'ping' ? t('ms') : t('mbps');
  return (
    <div className="wrap narrow">
      <div className="live">
        <p className="live-stage" role="status">{phase === 'run' ? t(stage) : t('down')}</p>
        <p className="live-num num">{n(val)} <i>{unit}</i></p>
        <Ribbon trace={trace} tech={tech!} />
        <div className="live-axis"><span>{t('down')}</span><span>{t('up')}</span></div>
      </div>
      {phase === 'run' ? (
        <button className="btn line big" onClick={() => { ctl.current?.abort(); setPhase('form'); }}>{t('stop')}</button>
      ) : (
        <>
          <dl className="quad">
            <div><dt>{t('up')}</dt><dd className="num">{n(res!.up_mbps)} <i>{t('mbps')}</i></dd></div>
            <div><dt>{t('ping')}</dt><dd className="num">{n(res!.ping_ms)} <i>{t('ms')}</i></dd></div>
            <div><dt>{t('film')}</dt><dd className="num">{film(res!.down_mbps)}</dd></div>
            <div><dt>{t('vsMedian')}</dt><dd className="num">{med ? n(med.down_p50) : '–'} <i>{t('mbps')}</i></dd></div>
          </dl>
          {save && (
            <p className={save.state === 'error' ? 'warn' : 'saved'} role="status">
              {save.state === 'saving' ? t('saving') : save.state === 'saved' ? t('saved') : t(('e_' + ('code' in save ? save.code : 'network')) as Key)}
              {save.state === 'error' && <button className="link" onClick={() => void send()}>{t('retry')}</button>}
            </p>
          )}
          {geoMiss && <p className="small muted">{t('geoFail')}</p>}
          <div className="actions">
            <button className="btn big" onClick={() => setPhase('form')}>{t('again')}</button>
            <a className="btn line big" href="#/map">{t('seeMap')}</a>
          </div>
        </>
      )}
    </div>
  );
}
