import { useState } from 'react';
import { DISTRICT_KEYS, OPERATOR_KEYS, type Stat, type Tech } from './data';
import type { Data } from './App';
import { useI18n } from './i18n';
import { Empty, LoadState, Seg, TechMark } from './ui';

const TECHS: Tech[] = ['4G', '5G'];
const FEW = 5;
type Metric = 'down_p50' | 'up_p50' | 'ping_p50';

function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= v) ?? v;
}

function Groups({ title, keys, name, stats, metric }: {
  title: string; keys: string[]; name(k: string): string; stats: Stat[]; metric: Metric;
}) {
  const { t, n } = useI18n();
  const shown = keys.filter((k) => stats.some((s) => s.key === k));
  const max = Math.max(1, ...stats.map((s) => s[metric]));
  const unit = metric === 'ping_p50' ? t('ms') : t('mbps');
  if (!shown.length) return null;
  return (
    <section className="block">
      <h2>{title}</h2>
      <div className="groups">
        {shown.map((k) => (
          <div className="group" key={k}>
            <h3>{name(k)}</h3>
            {TECHS.map((x) => {
              const s = stats.find((r) => r.key === k && r.tech === x);
              return (
                <div className="hbar" key={x}>
                  <TechMark tech={x} />
                  <span className="hbar-track">{s && <span className={x === '4G' ? 'f4' : 'f5'} style={{ width: `${Math.max((s[metric] / max) * 100, 1)}%` }} />}</span>
                  <span className="hbar-val num">{s ? <><b>{n(s[metric])}</b> {unit}<small>{s.n < FEW ? t('few') : `${s.n} ${t('tests')}`}</small></> : '–'}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

export function ComparePage({ data }: { data: Data }) {
  const { t, n, op, dist } = useI18n();
  const [metric, setMetric] = useState<Metric>('down_p50');
  const all = data.stats.filter((s) => s.dim === 'all');
  const get = (x: Tech) => all.find((s) => s.tech === x);
  const max = niceMax(Math.max(1, ...all.map((s) => s.down_p90)));
  const cell = (v: number | undefined, unit: string) => (v === undefined ? '–' : <>{n(v)} <i>{unit}</i></>);

  return (
    <div className="wrap">
      <h1>{t('cmpTitle')}</h1>
      <p className="muted">{t('cmpLead')}</p>
      {data.state !== 'ready' ? <LoadState state={data.state} reload={data.reload} /> : !data.stats.length ? <Empty /> : (
        <>
          <table className="cmp">
            <thead><tr><th scope="col"><span className="sr">{t('metric')}</span></th>{TECHS.map((x) => <th scope="col" key={x}><TechMark tech={x} /></th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{t('down')}</th>{TECHS.map((x) => <td key={x} className="num">{cell(get(x)?.down_p50, t('mbps'))}</td>)}</tr>
              <tr><th scope="row">{t('up')}</th>{TECHS.map((x) => <td key={x} className="num">{cell(get(x)?.up_p50, t('mbps'))}</td>)}</tr>
              <tr><th scope="row">{t('ping')}</th>{TECHS.map((x) => <td key={x} className="num">{cell(get(x)?.ping_p50, t('ms'))}</td>)}</tr>
              <tr><th scope="row">{t('jitter')}</th>{TECHS.map((x) => <td key={x} className="num">{cell(get(x)?.jitter_p50, t('ms'))}</td>)}</tr>
              <tr><th scope="row" className="cap">{t('tests')}</th>{TECHS.map((x) => <td key={x} className="num">{get(x)?.n ?? 0}</td>)}</tr>
            </tbody>
          </table>

          <section className="block">
            <h2>{t('spread')}</h2>
            <p className="small muted">{t('spreadHint')}</p>
            <div className="spread">
              {TECHS.map((x) => {
                const s = get(x);
                return (
                  <div className="spread-row" key={x}>
                    <TechMark tech={x} />
                    <span className="spread-track">
                      {s && <>
                        <span className={'spread-bar ' + (x === '4G' ? 'f4' : 'f5')} style={{ left: `${(s.down_p10 / max) * 100}%`, width: `${Math.max(((s.down_p90 - s.down_p10) / max) * 100, 0.8)}%` }} />
                        <span className="spread-mid" style={{ left: `${(s.down_p50 / max) * 100}%` }} />
                      </>}
                    </span>
                  </div>
                );
              })}
              <div className="spread-axis num"><span>0</span><span>{n(max / 2)}</span><span>{n(max)} {t('mbps')}</span></div>
            </div>
          </section>

          <div className="block-seg">
            <Seg label={t('metric')} value={metric} onChange={setMetric} options={[['down_p50', t('down')], ['up_p50', t('up')], ['ping_p50', t('ping')]]} />
          </div>
          <div className="cols">
            <Groups title={t('byOperator')} keys={OPERATOR_KEYS} name={op} stats={data.stats.filter((s) => s.dim === 'operator')} metric={metric} />
            <Groups title={t('byDistrict')} keys={DISTRICT_KEYS} name={dist} stats={data.stats.filter((s) => s.dim === 'district')} metric={metric} />
          </div>
          <p className="small muted">{t('viaServer')}</p>
        </>
      )}
    </div>
  );
}
