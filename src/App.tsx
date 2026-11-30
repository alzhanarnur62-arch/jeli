import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, connected, type Measurement, type Stat } from './data';
import { LANGS, useI18n, type Key, type Lang } from './i18n';
import { Icon } from './ui';
import { MapPage } from './MapPage';
import { TestPage } from './TestPage';
import { ComparePage } from './ComparePage';
import { MinePage } from './MinePage';
const TechPage = lazy(() => import('./TechPage'));
const SignalPage = lazy(() => import('./SignalPage'));

const ROUTES = ['map', 'compare', 'test', 'mine', 'tech', 'signal'] as const;
export type Route = (typeof ROUTES)[number];
const current = (): Route => {
  const r = location.hash.replace(/^#\/?/, '').split('?')[0] as Route;
  return ROUTES.includes(r) ? r : 'map';
};
export const go = (r: Route) => { location.hash = '/' + r; };

export interface Data {
  rows: Measurement[];
  stats: Stat[];
  state: 'loading' | 'ready' | 'error';
  reload(): Promise<void>;
}

export function App() {
  const { t, lang, setLang } = useI18n();
  const [route, setRoute] = useState<Route>(current);
  const [data, setData] = useState<Omit<Data, 'reload'>>({ rows: [], stats: [], state: 'loading' });

  const reload = useCallback(async () => {
    try {
      const [rows, stats] = await Promise.all([api.recent(), api.stats()]);
      setData({ rows, stats, state: 'ready' });
    } catch {
      setData((d) => (d.rows.length ? d : { ...d, state: 'error' }));
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    const on = () => { setRoute(current()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { document.title = `Jeli: ${t(route as Key)}`; }, [route, t]);

  const full: Data = { ...data, reload };
  const link = (r: Route, cls = ''): ReactNode => (
    <a key={r} href={'#/' + r} className={cls} aria-current={route === r ? 'page' : undefined}>
      <Icon name={r} /><span>{t(r)}</span>
    </a>
  );

  return (
    <>
      <header className="top">
        <a className="brand" href="#/map">Jeli</a>
        <nav className="top-nav">{(['map', 'signal', 'compare', 'tech', 'mine'] as Route[]).map((r) => link(r))}</nav>
        <a className="mine-link" href="#/mine" aria-label={t('mine')} aria-current={route === 'mine' ? 'page' : undefined}><Icon name="mine" /></a>
        <label className="lang">
          <span className="sr">{t('lang')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </label>
        <a className="btn top-test" href="#/test">{t('startTest')}</a>
      </header>
      {!connected && <p className="local-note">{t('localNote')}</p>}
      <main className={'page page-' + route}>
        {route === 'map' && <MapPage data={full} />}
        {route === 'compare' && <ComparePage data={full} />}
        {route === 'test' && <TestPage data={full} />}
        {route === 'mine' && <MinePage data={full} />}
        {route === 'signal' && <Suspense fallback={<p className="wrap muted">{t('loading')}</p>}><SignalPage /></Suspense>}
        {route === 'tech' && <Suspense fallback={<p className="wrap muted">{t('loading')}</p>}><TechPage /></Suspense>}
      </main>
      <nav className="tabs">
        {link('map')}{link('signal')}{link('test', 'tab-test')}{link('compare')}{link('tech')}
      </nav>
    </>
  );
}
