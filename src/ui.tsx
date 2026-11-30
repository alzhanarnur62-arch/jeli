import { Component, type ReactNode } from 'react';
import type { Tech } from './data';
import { useI18n } from './i18n';

const PATHS: Record<string, ReactNode> = {
  map: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  compare: <path d="M5 20V10M10 20V4M15 20v-7M20 20V8" />,
  test: <path d="M8 5.5v13l11-6.5Z" />,
  mine: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
  tech: <path d="M12 12v9M8.5 8.5a5 5 0 0 1 7 0M5.5 5.5a9.2 9.2 0 0 1 13 0M12 12h.01" />,
  signal: <><path d="M4 20l4-9 4 9M5.5 17h5" /><circle cx="8" cy="9" r="1.5" /><path d="M12 8c2.5-3.5 4.5-4 7-3M14 12c2-1.5 3.5-1.5 5.5-.5" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />,
};
export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{PATHS[name]}</svg>
  );
}

export function TechMark({ tech }: { tech: Tech }) {
  return <span className={'mark ' + (tech === '4G' ? 'm4' : 'm5')}>{tech}</span>;
}

export function Seg<T extends string>({ value, options, onChange, label }: {
  value: T | null; options: [NoInfer<T>, string][]; onChange(v: NoInfer<T>): void; label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([k, n]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{n}</button>
      ))}
    </div>
  );
}

export function LoadState({ state, reload }: { state: 'loading' | 'error'; reload(): void }) {
  const { t } = useI18n();
  if (state === 'loading') return <p className="muted" role="status">{t('loading')}</p>;
  return (
    <div className="empty" role="alert">
      <p>{t('loadError')}</p>
      <button className="btn line" onClick={reload}>{t('retry')}</button>
    </div>
  );
}

export function Empty() {
  const { t } = useI18n();
  return (
    <div className="empty">
      <h2>{t('emptyTitle')}</h2>
      <p>{t('emptyText')}</p>
      <a className="btn" href="#/test">{t('startTest')}</a>
    </div>
  );
}

/* Сбой внутри не должен ронять весь сайт */
export class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? this.props.fallback : this.props.children; }
}
