// Прогоняет schema.sql на настоящем Postgres (PGlite) от имени анонимного посетителя.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
await db.exec('create role anon; create role authenticated; grant usage on schema public to anon, authenticated;');
const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
await db.exec(schema);
await db.exec(schema); // повторный запуск не должен падать

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const submit = (dev, o = {}) => {
  const v = { tech: '5G', op: 'kcell', dist: 'almaly', place: 'outdoor', lat: 43.25678, lng: 76.9456, d: 210.4, u: 40, p: 18, j: 2, ...o };
  return db.query('select public.submit_measurement($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as id',
    [dev, v.tech, v.op, v.dist, v.place, v.lat, v.lng, v.d, v.u, v.p, v.j]);
};
const later = async () => { await db.exec("reset role; update public.measurements set created_at = created_at - interval '1 minute'; set role anon"); };
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('ok  ' + name); };

await db.exec('set role anon');
let id;
await ok('аноним отправляет замер', async () => { id = (await submit(A)).rows[0].id; assert.ok(id); });
await ok('координаты округлены до ~100 м', async () => {
  const r = (await db.query('select lat::text, lng::text from public.measurements')).rows[0];
  assert.equal(r.lat, '43.257'); assert.equal(r.lng, '76.946');
});
await ok('device_id прочитать нельзя', () => assert.rejects(db.query('select device_id from public.measurements'), /permission denied/));
await ok('select * закрыт', () => assert.rejects(db.query('select * from public.measurements'), /permission denied/));
await ok('прямой insert закрыт', () => assert.rejects(db.query("insert into public.measurements(tech,operator,district,place,down_mbps,up_mbps,ping_ms,jitter_ms) values('4G','kcell','almaly','indoor',1,1,1,1)"), /permission denied/));
await ok('прямой update закрыт', () => assert.rejects(db.query('update public.measurements set down_mbps=1'), /permission denied/));
await ok('прямой delete закрыт', () => assert.rejects(db.query('delete from public.measurements'), /permission denied/));
await ok('второй замер сразу отклонён', () => assert.rejects(submit(A), /too_fast/));
await ok('другой телефон не мешает', () => submit(B, { tech: '4G', d: 40, p: 35 }));
await later();
await ok('через минуту можно', () => submit(A, { d: 230.6, p: 16 }));
await later();
await ok('чужое поколение сети отклонено', () => assert.rejects(submit(A, { tech: '6G' }), /check constraint/));
await ok('неизвестный оператор отклонён', () => assert.rejects(submit(A, { op: 'x' }), /check constraint/));
await ok('скорость 0 отклонена', () => assert.rejects(submit(A, { d: 0 }), /check constraint/));
await ok('NaN отклонён', () => assert.rejects(submit(A, { d: 'NaN' }), /check constraint|overflow/));
await ok('координаты вне страны отклонены', () => assert.rejects(submit(A, { lat: 10 }), /check constraint/));
await ok('широта без долготы отклонена', () => assert.rejects(submit(A, { lng: null }), /check constraint/));
await ok('без координат можно', () => submit(A, { lat: null, lng: null, d: 250 }));
await ok('без device нельзя', () => assert.rejects(submit(null), /device_required/));
await ok('свои замеры видны только по своему коду', async () => {
  assert.equal((await db.query('select * from public.my_measurements($1)', [A])).rows.length, 3);
  assert.equal((await db.query('select * from public.my_measurements($1)', [B])).rows.length, 1);
});
await ok('чужой замер не удалить', async () => assert.equal((await db.query('select public.delete_measurement($1,$2) as r', [B, id])).rows[0].r, false));
await ok('медианы считаются', async () => {
  const r = (await db.query("select * from public.measurement_stats(90) where dim='all' order by tech")).rows;
  assert.equal(r.length, 2); assert.equal(Number(r[0].down_p50), 40);
  assert.equal(Number(r[1].n), 3); assert.equal(Number(r[1].down_p50), 230.6);
});
await ok('свой замер удаляется', async () => assert.equal((await db.query('select public.delete_measurement($1,$2) as r', [A, id])).rows[0].r, true));
await ok('дневной лимит 60', async () => {
  await db.exec(`reset role; insert into public.measurements(device_id,tech,operator,district,place,down_mbps,up_mbps,ping_ms,jitter_ms,created_at)
    select '${A}','4G','kcell','almaly','indoor',10,10,10,1, now()-interval '2 hours' from generate_series(1,60); set role anon`);
  await later();
  await assert.rejects(submit(A), /daily_limit/);
});
console.log(`\n${n} проверок базы пройдено`);
