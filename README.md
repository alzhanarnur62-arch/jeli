# Jeli

Замеры мобильной связи в Алматы: скорость и задержка с телефона, карта, сравнение 4G и 5G, история. Языки: казахский, русский, английский.

- React, TypeScript, Vite, MapLibre (карта OpenFreeMap / OpenStreetMap)
- База: Supabase (Postgres), схема в `supabase/schema.sql`
- Замер идёт через `speed.cloudflare.com`

## Запуск

1. `npm install`
2. Скопировать `.env.example` в `.env.local`, вписать адрес проекта Supabase и публичный ключ
3. `npm run dev`

Проверка базы: `npm run test:db`. Сборка: `npm run build`.
