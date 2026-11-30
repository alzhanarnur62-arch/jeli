import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Measurement } from './data';
import type { Data } from './App';
import { useI18n } from './i18n';
import { Empty, Icon, LoadState } from './ui';
import { Row } from './MapPage';

export function MinePage({ data }: { data: Data }) {
  const { t, n } = useI18n();
  const [rows, setRows] = useState<Measurement[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [ask, setAsk] = useState<string | null>(null);
  const [delFail, setDelFail] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setState('loading');
    try { setRows(await api.mine()); setState('ready'); } catch { setState('error'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (ask) dlg.current?.showModal(); else dlg.current?.close(); }, [ask]);

  async function remove() {
    const id = ask;
    setAsk(null);
    if (!id) return;
    setDelFail(false);
    try {
      if (await api.remove(id)) setRows((r) => r.filter((x) => x.id !== id));
      void data.reload();
    } catch { setDelFail(true); }
  }

  return (
    <div className="wrap narrow">
      <h1>{t('mineTitle')}</h1>
      <p className="muted">{t('mineLead')}</p>
      {delFail && <p className="warn" role="alert">{t('loadError')}</p>}
      {state !== 'ready' ? <LoadState state={state} reload={load} /> : !rows.length ? <Empty /> : (
        <ul className="rows mine">
          {rows.map((m) => (
            <li key={m.id}>
              <Row m={m} />
              <span className="mine-extra num">{t('up')} {n(m.up_mbps)}, {t('ping').toLowerCase()} {n(m.ping_ms)} {t('ms')}</span>
              <button className="icon-btn" aria-label={t('del')} onClick={() => setAsk(m.id)}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={dlg} className="ask" onClose={() => setAsk(null)}>
        <p>{t('delAsk')}</p>
        <div className="actions">
          <button className="btn" onClick={() => void remove()}>{t('del')}</button>
          <button className="btn line" onClick={() => setAsk(null)}>{t('cancel')}</button>
        </div>
      </dialog>
    </div>
  );
}
