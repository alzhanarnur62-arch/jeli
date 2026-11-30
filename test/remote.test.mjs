// Проверка настоящей Supabase публичным ключом. Свои тестовые строки удаляет.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8').trim().split('\n').map((l) => l.trim().split(/=(.*)/s)));
const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY, { auth: { persistSession: false } });
const dev = randomUUID(), other = randomUUID();
const row = (d, o = {}) => ({ p_device: d, p_tech: '5G', p_operator: 'other', p_district: 'other', p_place: 'indoor', p_lat: null, p_lng: null, p_down: 11.1, p_up: 5, p_ping: 20, p_jitter: 1, ...o });
let id;
const ok = async (n, f) => { await f(); console.log('ok  ' + n); };
try {
  await ok('запись', async () => { const r = await sb.rpc('submit_measurement', row(dev)); assert.equal(r.error, null); id = r.data; });
  await ok('чтение разрешённых полей', async () => { const r = await sb.from('measurements').select('id,tech,down_mbps').eq('id', id); assert.equal(r.error, null); assert.equal(r.data.length, 1); });
  await ok('device_id закрыт', async () => assert.ok((await sb.from('measurements').select('device_id')).error));
  await ok('select * закрыт', async () => assert.ok((await sb.from('measurements').select('*')).error));
  await ok('прямая запись закрыта', async () => assert.ok((await sb.from('measurements').insert({ tech: '4G', operator: 'other', district: 'other', place: 'indoor', down_mbps: 1, up_mbps: 1, ping_ms: 1, jitter_ms: 1 })).error));
  await ok('прямое изменение закрыто', async () => assert.ok((await sb.from('measurements').update({ down_mbps: 1 }).eq('id', id)).error));
  await ok('прямое удаление закрыто', async () => assert.ok((await sb.from('measurements').delete().eq('id', id)).error));
  await ok('повтор сразу отклонён', async () => assert.match((await sb.rpc('submit_measurement', row(dev))).error.message, /too_fast/));
  await ok('плохие данные отклонены', async () => assert.ok((await sb.rpc('submit_measurement', row(other, { p_tech: '6G' }))).error));
  await ok('медианы', async () => { const r = await sb.rpc('measurement_stats', { p_days: 90 }); assert.equal(r.error, null); assert.ok(r.data.length >= 3); });
  await ok('мои замеры', async () => { const r = await sb.rpc('my_measurements', { p_device: dev }); assert.equal(r.data.length, 1); });
  await ok('чужой не удалит', async () => assert.equal((await sb.rpc('delete_measurement', { p_device: other, p_id: id })).data, false));
} finally {
  if (id) console.log('удалено:', (await sb.rpc('delete_measurement', { p_device: dev, p_id: id })).data);
  console.log('строк в базе:', (await sb.from('measurements').select('id', { count: 'exact', head: true })).count);
}
