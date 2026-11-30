import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { OPERATORS, store } from './data';

export type Lang = 'kk' | 'ru' | 'en';
export const LANGS: [Lang, string][] = [['kk', 'Қаз'], ['ru', 'Рус'], ['en', 'Eng']];
export type L3 = readonly [string, string, string];

const D = {
  map: ['Карта', 'Карта', 'Map'],
  compare: ['Салыстыру', 'Сравнение', 'Compare'],
  mine: ['Менікі', 'Мои', 'Mine'],
  tech: ['4G және 5G', '4G и 5G', '4G vs 5G'],
  signal: ['Сигнал', 'Сигнал', 'Signal'],
  test: ['Өлшеу', 'Замер', 'Test'],
  lang: ['Тіл', 'Язык', 'Language'],
  mbps: ['Мбит/с', 'Мбит/с', 'Mbps'],
  ms: ['мс', 'мс', 'ms'],
  down: ['Жүктеу', 'Приём', 'Download'],
  up: ['Жіберу', 'Отдача', 'Upload'],
  ping: ['Кідіріс', 'Задержка', 'Latency'],
  jitter: ['Ауытқу', 'Разброс', 'Jitter'],
  all: ['Барлығы', 'Все', 'All'],
  operator: ['Оператор', 'Оператор', 'Operator'],
  district: ['Аудан', 'Район', 'District'],
  other: ['Басқа', 'Другой', 'Other'],
  indoor: ['Ғимарат іші', 'В помещении', 'Indoors'],
  outdoor: ['Далада', 'На улице', 'Outdoors'],
  loading: ['Жүктелуде', 'Загрузка', 'Loading'],
  retry: ['Қайталау', 'Повторить', 'Try again'],
  loadError: ['Деректер жүктелмеді. Интернетті тексеріп, қайталаңыз.', 'Данные не загрузились. Проверьте интернет и повторите.', 'Could not load data. Check your connection and try again.'],
  localNote: ['База қосылмаған: өлшемдер тек осы браузерде сақталады', 'База не подключена: замеры хранятся только в этом браузере', 'No database connected: results stay in this browser'],

  mapTitle: ['Алматыда интернет қалай ұстайды', 'Как ловит интернет в Алматы', 'How Almaty is connected'],
  mapLead: ['Тұрғындар телефонмен жасаған өлшемдер. Нүктені бассаңыз, нәтижесі ашылады.', 'Замеры, которые жители сделали с телефона. Нажмите точку, чтобы увидеть результат.', 'Tests people ran on their phones. Tap a dot to see the result.'],
  median: ['жүктеу, медиана', 'приём, медиана', 'median download'],
  tests: ['өлшем', 'замеров', 'tests'],
  emptyTitle: ['Әзірге өлшем жоқ', 'Замеров пока нет', 'No tests yet'],
  emptyText: ['Бірінші нүктені сіз қойыңыз: бұл 20 секундқа жуық уақыт алады.', 'Поставьте первую точку: это займёт около 20 секунд.', 'Add the first dot. It takes about 20 seconds.'],
  noMatch: ['Бұл сүзгіге сай өлшем жоқ', 'Под фильтр ничего не подходит', 'Nothing matches this filter'],
  recent: ['Соңғы өлшемдер', 'Последние замеры', 'Latest tests'],
  startTest: ['Жылдамдықты өлшеу', 'Измерить скорость', 'Run a test'],
  close: ['Жабу', 'Закрыть', 'Close'],
  mapFail: ['Карта ашылмады, бірақ өлшемдер тізімде бар.', 'Карта не открылась, но замеры есть в списке.', 'The map did not open, but results are in the list.'],
  dotSize: ['Нүкте үлкен болса, жылдамдық жоғары', 'Чем больше точка, тем выше скорость', 'Bigger dot, faster connection'],

  testTitle: ['Байланысты өлшеу', 'Замер связи', 'Connection test'],
  testLead: ['Wi‑Fi өшіріп, телефонның жоғарғы жағындағы белгіге қараңыз: 4G (LTE) ме, 5G ме.', 'Выключите Wi‑Fi и посмотрите на значок вверху экрана: 4G (LTE) или 5G.', 'Turn Wi‑Fi off and check the icon at the top of your screen: 4G (LTE) or 5G.'],
  network: ['Желі', 'Сеть', 'Network'],
  where: ['Қай жердесіз', 'Где вы', 'Where you are'],
  pick: ['Таңдаңыз', 'Выберите', 'Choose'],
  onMap: ['Картаға белгілеу', 'Отметить на карте', 'Show on the map'],
  onMapHint: ['Орны 100 метрге дейін дөңгелектеледі және барлығына көрінеді', 'Место округляется до 100 метров и видно всем', 'Your position is rounded to 100 metres and is public'],
  geoFail: ['Орын анықталмады, өлшем картасыз сақталады', 'Место не определилось, замер сохранится без точки', 'Position unavailable, the result is saved without a dot'],
  traffic: ['Өлшеу 240 МБ-қа дейін трафик жұмсайды. Деректер Cloudflare серверімен алмасады.', 'Замер тратит до 240 МБ трафика. Данные идут через сервер Cloudflare.', 'A test uses up to 240 MB of data and runs against a Cloudflare server.'],
  wifi: ['Телефон Wi‑Fi желісінде сияқты. Мобильді байланысты өлшеу үшін оны өшіріңіз.', 'Похоже, телефон в Wi‑Fi. Чтобы измерить мобильную связь, выключите его.', 'You seem to be on Wi‑Fi. Turn it off to test mobile data.'],
  needPick: ['Желіні, операторды және ауданды таңдаңыз', 'Выберите сеть, оператора и район', 'Choose network, operator and district'],
  begin: ['Бастау', 'Начать', 'Start'],
  stop: ['Тоқтату', 'Остановить', 'Stop'],
  again: ['Қайта өлшеу', 'Измерить ещё', 'Test again'],
  saved: ['Сақталды', 'Сохранено', 'Saved'],
  saving: ['Сақталуда', 'Сохраняем', 'Saving'],
  testFail: ['Өлшеу үзілді. Байланысты тексеріп, қайта бастаңыз.', 'Замер прервался. Проверьте связь и начните снова.', 'The test was interrupted. Check your connection and start again.'],
  e_too_fast: ['Өлшемдер арасында 20 секунд күтіңіз', 'Между замерами нужно 20 секунд', 'Wait 20 seconds between tests'],
  e_daily_limit: ['Бүгінгі лимит бітті: 60 өлшем', 'Лимит на сегодня исчерпан: 60 замеров', 'Daily limit reached: 60 tests'],
  e_busy: ['Қазір өлшем тым көп, кейінірек сақтап көріңіз', 'Сейчас слишком много замеров, сохраните позже', 'Too many tests right now, save it later'],
  e_network: ['Базаға сақталмады', 'Не удалось сохранить в базу', 'Could not save to the database'],
  vsMedian: ['Осы желінің медианасы', 'Медиана этой сети', 'Median for this network'],
  film: ['1,5 ГБ фильм', 'Фильм 1,5 ГБ', '1.5 GB film'],
  seeMap: ['Картадан көру', 'Посмотреть на карте', 'See on the map'],
  s: ['с', 'с', 's'], min: ['мин', 'мин', 'min'],

  cmpTitle: ['4G мен 5G нақты өлшемде', '4G и 5G в реальных замерах', '4G and 5G in real tests'],
  cmpLead: ['Соңғы 90 күн. Медиана: өлшемдердің жартысы бұдан жоғары, жартысы төмен.', 'Последние 90 дней. Медиана: половина замеров выше, половина ниже.', 'Last 90 days. Median: half of the tests are above it, half below.'],
  spread: ['Жүктеу жылдамдығының таралуы', 'Разброс скорости приёма', 'Download speed range'],
  spreadHint: ['Жолақ: өлшемдердің 80 пайызы. Сызық: медиана.', 'Полоса: 80 процентов замеров. Черта: медиана.', 'Bar: 80 percent of tests. Line: median.'],
  byOperator: ['Операторлар бойынша', 'По операторам', 'By operator'],
  byDistrict: ['Аудандар бойынша', 'По районам', 'By district'],
  few: ['өлшем аз', 'мало замеров', 'few tests'],
  metric: ['Көрсеткіш', 'Показатель', 'Metric'],
  viaServer: ['Кідіріс серверге дейінгі толық жолды көрсетеді, сондықтан стандарттағы радиобөлік мәнінен үлкен болады.', 'Задержка показывает весь путь до сервера, поэтому она больше радиозадержки из стандарта.', 'Latency covers the whole path to the server, so it is higher than the radio latency in the standard.'],

  mineTitle: ['Менің өлшемдерім', 'Мои замеры', 'My tests'],
  mineLead: ['Тізім осы телефонға байланған. Браузер деректерін тазаласаңыз, ол жоғалады.', 'Список привязан к этому телефону. Если очистить данные браузера, он пропадёт.', 'This list is tied to this phone. Clearing browser data removes it.'],
  del: ['Өшіру', 'Удалить', 'Delete'],
  delAsk: ['Өлшемді базадан өшіреміз бе?', 'Удалить замер из базы?', 'Delete this test from the database?'],
  cancel: ['Болдырмау', 'Отмена', 'Cancel'],
} satisfies Record<string, L3>;
export type Key = keyof typeof D;

const DIST: Record<string, L3> = {
  alatau: ['Алатау', 'Алатауский', 'Alatau'], almaly: ['Алмалы', 'Алмалинский', 'Almaly'],
  auezov: ['Әуезов', 'Ауэзовский', 'Auezov'], bostandyk: ['Бостандық', 'Бостандыкский', 'Bostandyk'],
  zhetysu: ['Жетісу', 'Жетысуский', 'Zhetysu'], medeu: ['Медеу', 'Медеуский', 'Medeu'],
  nauryzbai: ['Наурызбай', 'Наурызбайский', 'Nauryzbai'], turksib: ['Түрксіб', 'Турксибский', 'Turksib'],
  other: ['Алматыдан тыс', 'Вне Алматы', 'Outside Almaty'],
};
const IX: Record<Lang, 0 | 1 | 2> = { kk: 0, ru: 1, en: 2 };
const LOCALE: Record<Lang, string> = { kk: 'kk-KZ', ru: 'ru-RU', en: 'en-GB' };

const KK_MONTHS = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'];
const two = (x: number) => String(x).padStart(2, '0');
/* не во всех браузерах есть казахская локаль */
const kkDate = (d: Date) => `${d.getDate()} ${KK_MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;

export interface I18n {
  lang: Lang;
  setLang(l: Lang): void;
  t(k: Key): string;
  p(v: L3): string;
  op(k: string): string;
  dist(k: string): string;
  n(v: number, digits?: number): string;
  when(iso: string): string;
}
const Ctx = createContext<I18n>(null as unknown as I18n);
export const useI18n = () => useContext(Ctx);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(() => {
    const s = store.get('jeli.lang');
    return s === 'ru' || s === 'en' || s === 'kk' ? s : 'kk';
  });
  useEffect(() => { document.documentElement.lang = lang; store.set('jeli.lang', lang); }, [lang]);
  const i = IX[lang];
  const v: I18n = {
    lang, setLang: set,
    t: (k) => D[k][i],
    p: (x) => x[i],
    op: (k) => OPERATORS[k] ?? D.other[i],
    dist: (k) => (DIST[k] ?? DIST.other)[i],
    n: (x, digits) => {
      const d = digits ?? (Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 0 : 1);
      const s = x.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      return lang === 'en' ? s : s.replace('.', ',');
    },
    when: (iso) => lang === 'kk' ? kkDate(new Date(iso)) : new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)),
  };
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
