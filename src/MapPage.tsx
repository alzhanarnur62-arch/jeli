import { lazy, Suspense, useMemo, useState } from 'react';
import { OPERATOR_KEYS, type Measurement, type Tech } from './data';
import type { Data } from './App';
import { useI18n } from './i18n';
import { Empty, Guard, Icon, LoadState, Seg, TechMark } from './ui';
const MapView = lazy(() => import('./MapView'));

export function Row({ m, onClick, active }: { m: Measurement; onClick?(): void; active?: boolean }) {
  const { t, n, op, dist, when } = useI18n();
  const body = (
    <>
      <TechMark tech={m.tech} />
      <span className="row-main"><b>{op(m.operator)}, {dist(m.district)}</b><small>{when(m.created_at)}</small></span>
      <span className="row-val"><b className="num">{n(m.down_mbps)}</b><small>{t('mbps')}</small></span>
    </>
  );
  return onClick
    ? <button type="button" className="row" aria-pressed={active} onClick={onClick}>{body}</button>
    : <div className="row">{body}</div>;
}

function Detail({ m, close }: { m: Measurement; close(): void }) {
  const { t, n, op, dist, when } = useI18n();
  return (
    <section className="detail" aria-live="polite">
      <div className="detail-top">
        <TechMark tech={m.tech} />
        <div><b>{op(m.operator)}, {dist(m.district)}</b><small>{when(m.created_at)}, {t(m.place).toLowerCase()}</small></div>
        <button className="icon-btn" onClick={close} aria-label={t('close')}><Icon name="close" /></button>
      </div>
      <dl className="quad">
        <div><dt>{t('down')}</dt><dd className="num">{n(m.down_mbps)} <i>{t('mbps')}</i></dd></div>
        <div><dt>{t('up')}</dt><dd className="num">{n(m.up_mbps)} <i>{t('mbps')}</i></dd></div>
        <div><dt>{t('ping')}</dt><dd className="num">{n(m.ping_ms)} <i>{t('ms')}</i></dd></div>
        <div><dt>{t('jitter')}</dt><dd className="num">{n(m.jitter_ms)} <i>{t('ms')}</i></dd></div>
      </dl>
    </section>
  );
}

export function MapPage({ data }: { data: Data }) {
  const { t, n, op } = useI18n();
  const [tech, setTech] = useState<'all' | Tech>('all');
  const [oper, setOper] = useState('all');
  const [picked, setPicked] = useState<string | null>(null);
  const rows = useMemo(
    () => data.rows.filter((r) => (tech === 'all' || r.tech === tech) && (oper === 'all' || r.operator === oper)),
    [data.rows, tech, oper],
  );
  const sel = rows.find((r) => r.id === picked) ?? null;
  const all = (k: Tech) => data.stats.find((s) => s.dim === 'all' && s.tech === k);

  return (
    <div className="split">
      <Guard fallback={<div className="map"><p className="map-fail">{t('mapFail')}</p></div>}>
      <Suspense fallback={<div className="map" />}>
        <MapView rows={rows} selected={picked} onSelect={setPicked} failText={t('mapFail')} />
      </Suspense>
      </Guard>
      <aside className="panel">
        {sel && <Detail m={sel} close={() => setPicked(null)} />}
        <h1>{t('mapTitle')}</h1>
        <p className="muted">{t('mapLead')}</p>
        {data.state !== 'ready' ? <LoadState state={data.state} reload={data.reload} />
          : !data.rows.length ? <Empty /> : (
            <>
              <dl className="duo">
                {(['4G', '5G'] as Tech[]).map((k) => {
                  const s = all(k);
                  return (
                    <div key={k}>
                      <dt><TechMark tech={k} /></dt>
                      <dd className="num">{s ? n(s.down_p50) : '–'} <i>{t('mbps')}</i></dd>
                      <dd className="small">{t('median')}<br /><span className="num">{s?.n ?? 0}</span> {t('tests')}</dd>
                    </div>
                  );
                })}
              </dl>
              <div className="filters">
                <Seg label={t('network')} value={tech} onChange={setTech} options={[['all', t('all')], ['4G', '4G'], ['5G', '5G']]} />
                <label className="field"><span className="sr">{t('operator')}</span>
                  <select value={oper} onChange={(e) => setOper(e.target.value)}>
                    <option value="all">{t('operator')}: {t('all').toLowerCase()}</option>
                    {OPERATOR_KEYS.map((k) => <option key={k} value={k}>{op(k)}</option>)}
                  </select>
                </label>
              </div>
              <h2>{t('recent')}</h2>
              {rows.length ? (
                <div className="rows">{rows.slice(0, 12).map((m) => (
                  <Row key={m.id} m={m} active={m.id === picked} onClick={() => { setPicked(m.id === picked ? null : m.id); if (innerWidth < 900) scrollTo(0, 0); }} />
                ))}</div>
              ) : <p className="muted">{t('noMatch')}</p>}
              <p className="small muted">{t('dotSize')}</p>
            </>
          )}
      </aside>
    </div>
  );
}
