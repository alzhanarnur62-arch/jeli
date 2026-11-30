import { useState } from 'react';
import type { Tech } from './data';
import { useI18n, type L3 } from './i18n';
import { Seg, TechMark } from './ui';

const H = {
  title: ['4G LTE және 5G NR', '4G LTE и 5G NR', '4G LTE and 5G NR'],
  lead: ['Стандарттар не уәде етеді және желі ішінде не өзгерді. Нақты жылдамдықты «Салыстыру» бетінен қараңыз.', 'Что обещают стандарты и что изменилось внутри сети. Реальные скорости смотрите в «Сравнении».', 'What the standards promise and what changed inside the network. See Compare for real speeds.'],
  table: ['Негізгі айырмашылық', 'Главные отличия', 'Key differences'],
  what: ['Көрсеткіш', 'Показатель', 'Metric'],
  note: ['Мақсатты мәндер: 4G бағаны IMT-Advanced, 5G бағаны IMT-2020. 4G үшін тығыздық пен аумақтық сыйымдылық M.2083 құжатындағы бағдар.', 'Целевые значения: 4G по IMT-Advanced, 5G по IMT-2020. Плотность и ёмкость на площадь для 4G взяты как ориентир из M.2083.', 'Target values: 4G follows IMT-Advanced, 5G follows IMT-2020. 4G density and area capacity are reference values from M.2083.'],
  freq: ['Жиіліктер', 'Частоты', 'Frequencies'],
  freqLead: ['Төмен жиілік алысқа жетеді, жоғары жиілік кең арна береді. Қазақстандағы 2022 жылғы 5G аукционында 3600–3700 және 3700–3800 МГц сатылды.', 'Низкие частоты достают дальше, высокие дают более широкий канал. На аукционе 5G в Казахстане в 2022 году продали 3600–3700 и 3700–3800 МГц.', 'Low bands reach further, high bands give wider channels. Kazakhstan auctioned 3600–3700 and 3700–3800 MHz for 5G in 2022.'],
  ch: ['арна ені', 'ширина канала', 'channel width'],
  dens: ['Бір шаршы километрдегі құрылғылар', 'Устройств на квадратный километр', 'Devices per square kilometre'],
  densLead: ['Әр шаршы 10 000 құрылғы.', 'Каждый квадрат — 10 000 устройств.', 'Each square is 10,000 devices.'],
  arch: ['Желі қалай құрылған', 'Как устроена сеть', 'How the network is built'],
  archLead: ['Түйінді басыңыз, қызметі төменде шығады.', 'Нажмите узел, его роль появится ниже.', 'Tap a node to see what it does.'],
  user: ['деректер', 'данные', 'user data'],
  ctl: ['басқару', 'управление', 'control'],
  uses: ['Қайда қолданылады', 'Где применяется', 'Where it is used'],
  src: ['Дереккөздер', 'Источники', 'Sources'],
  diff4: ['EPC өзегінде әр түйіннің қызметі бекітілген. Басқару мен деректер бастапқыда шлюздерде бірге жүрді, оларды бөлу (CUPS) Release 14-те қосылды.', 'В ядре EPC у каждого узла своя жёсткая роль. Управление и данные сначала шли в шлюзах вместе, разделение (CUPS) появилось в Release 14.', 'In the EPC every node has a fixed role. Gateways first handled control and data together; the split (CUPS) came in Release 14.'],
  diff5: ['5GC функциялары бір-бірімен HTTP/2 арқылы сөйлесетін сервистер. Басқару мен деректер бастапқыдан-ақ бөлек, бір желіде бірнеше виртуалды желі (slice) жұмыс істейді.', 'Функции 5GC — сервисы, которые общаются по HTTP/2. Управление и данные разделены с самого начала, а на одной сети работают несколько виртуальных (slice).', '5GC functions are services that talk over HTTP/2. Control and data are separate from the start, and one network can run several virtual ones (slices).'],
} satisfies Record<string, L3>;

const GB: L3 = ['Гбит/с', 'Гбит/с', 'Gbps'], MB: L3 = ['Мбит/с', 'Мбит/с', 'Mbps'], MS: L3 = ['мс', 'мс', 'ms'];
const KM: L3 = ['км/сағ', 'км/ч', 'km/h'], MHZ: L3 = ['МГц', 'МГц', 'MHz'], GHZ: L3 = ['ГГц', 'ГГц', 'GHz'], KHZ: L3 = ['кГц', 'кГц', 'kHz'];
const u = (v: string, x: L3): L3 => [0, 1, 2].map((i) => `${i === 2 ? v.replaceAll(',', '.') : v} ${x[i]}`) as unknown as L3;
const same = (v: string): L3 => [v, v, v];

const TABLE: [L3, L3, L3][] = [
  [['Шыңдық жылдамдық', 'Пиковая скорость', 'Peak rate'], u('1', GB), u('20', GB)],
  [['Пайдаланушы жылдамдығы', 'Скорость у пользователя', 'User rate'], u('10', MB), u('100', MB)],
  [['Радиобөліктегі кідіріс', 'Задержка на радиоучастке', 'Radio latency'], u('10', MS), ['1 мс (URLLC), 4 мс (eMBB)', '1 мс (URLLC), 4 мс (eMBB)', '1 ms (URLLC), 4 ms (eMBB)']],
  [['Жиілік', 'Частоты', 'Frequencies'], u('0,45–3,8', GHZ), ['FR1 0,41–7,125 ГГц, FR2 24,25 ГГц-тен', 'FR1 0,41–7,125 ГГц, FR2 от 24,25 ГГц', 'FR1 0.41–7.125 GHz, FR2 from 24.25 GHz']],
  [['Бір арнаның ені', 'Ширина одной несущей', 'Carrier width'], u('20', MHZ), ['100 МГц (FR1), 400 МГц (FR2-1)', '100 МГц (FR1), 400 МГц (FR2-1)', '100 MHz (FR1), 400 MHz (FR2-1)']],
  [['Аумақтық сыйымдылық', 'Ёмкость на площадь', 'Area capacity'], ['0,1 Мбит/с/м²', '0,1 Мбит/с/м²', '0.1 Mbps/m²'], ['10 Мбит/с/м²', '10 Мбит/с/м²', '10 Mbps/m²']],
  [['Қосылым тығыздығы', 'Плотность подключений', 'Connection density'], ['100 000 / км²', '100 000 / км²', '100,000 / km²'], ['1 000 000 / км²', '1 000 000 / км²', '1,000,000 / km²']],
  [['Қозғалыста', 'В движении', 'Mobility'], u('350', KM), u('500', KM)],
  [['Радиоқатынау', 'Радиодоступ', 'Radio access'], same('OFDMA / SC-FDMA'), same('CP-OFDM / DFT-s-OFDM')],
  [['Қосалқы тасушылар аралығы', 'Шаг поднесущих', 'Subcarrier spacing'], u('15', KHZ), u('15–120', KHZ)],
  [['Базалық станция', 'Базовая станция', 'Base station'], same('eNodeB'), same('gNB')],
  [['Өзек желі', 'Ядро сети', 'Core network'], same('EPC'), same('5GC')],
];

/* логарифмдік шкала: 0,4…50 ГГц */
const LO = Math.log10(0.4), HI = Math.log10(50);
const X = (ghz: number) => ((Math.log10(ghz) - LO) / (HI - LO)) * 100;
const BANDS: { g: number; w: string; tech: Tech[]; name: string; text: L3 }[] = [
  { g: 0.8, w: '20', tech: ['4G', '5G'], name: '800', text: ['Ауыл, трасса, ғимарат іші', 'Сёла, трассы, внутри зданий', 'Villages, highways, indoors'] },
  { g: 1.8, w: '20', tech: ['4G', '5G'], name: '1800', text: ['Қаладағы негізгі LTE қабаты', 'Основной слой LTE в городе', 'Main LTE layer in cities'] },
  { g: 2.6, w: '20', tech: ['4G', '5G'], name: '2600', text: ['Халық тығыз аудандар', 'Плотные районы', 'Dense districts'] },
  { g: 3.65, w: '100', tech: ['5G'], name: '3600', text: ['Қала орталығы, университеттер', 'Центр города, университеты', 'City centre, campuses'] },
  { g: 26, w: '400', tech: ['5G'], name: '26 000', text: ['Стадион, әуежай, зауыт', 'Стадион, аэропорт, завод', 'Stadium, airport, factory'] },
];

type Node = [number, number, L3];
const ARCH: Record<Tech, { nodes: Record<string, Node>; links: [string, string, 1?][]; first: string }> = {
  '4G': {
    nodes: {
      UE: [50, 300, ['Абонент құрылғысы: телефон, модем, датчик', 'Устройство абонента: телефон, модем, датчик', 'The user device: phone, modem, sensor']],
      eNodeB: [50, 220, ['Базалық станция: радиоресурсты бөледі, хэндоверді жүргізеді, көрші станциялармен X2 арқылы байланысады', 'Базовая станция: делит радиоресурс, ведёт хэндовер, связана с соседями по X2', 'Base station: shares radio resources, runs handover, talks to neighbours over X2']],
      MME: [18, 140, ['Абонентті тіркейді, орнын бақылайды. Деректер ол арқылы өтпейді', 'Регистрирует абонента и следит за его местом. Данные через него не идут', 'Registers users and tracks their location. User data does not pass through it']],
      HSS: [18, 40, ['Абонент профилі мен аутентификация деректері', 'Профили абонентов и данные для аутентификации', 'Subscriber profiles and authentication data']],
      'S-GW': [50, 140, ['Пакеттерді бағыттайды, хэндоверде тірек нүкте', 'Маршрутизирует пакеты, опорная точка при хэндовере', 'Routes packets and anchors handover']],
      'P-GW': [82, 140, ['IP-мекенжай береді, сыртқы желіге шығарады', 'Выдаёт IP-адрес, выводит во внешнюю сеть', 'Assigns the IP address and connects to outside networks']],
      PCRF: [50, 40, ['Қызмет сапасы мен тариф ережесі', 'Правила качества и тарификации', 'Quality and charging rules']],
      Internet: [82, 40, ['Интернет және оператор қызметтері, мысалы VoLTE', 'Интернет и сервисы оператора, например VoLTE', 'The internet and operator services such as VoLTE']],
    },
    links: [['UE', 'eNodeB'], ['eNodeB', 'S-GW'], ['S-GW', 'P-GW'], ['P-GW', 'Internet'], ['eNodeB', 'MME', 1], ['MME', 'HSS', 1], ['MME', 'S-GW', 1], ['P-GW', 'PCRF', 1]],
    first: 'eNodeB',
  },
  '5G': {
    nodes: {
      UE: [50, 300, ['Абонент құрылғысы: телефон, робот, көлік, датчик', 'Устройство абонента: телефон, робот, машина, датчик', 'The user device: phone, robot, car, sensor']],
      gNB: [50, 220, ['Базалық станция: Massive MIMO және сәуле қалыптастыру. CU және DU бөліктеріне бөлінуі мүмкін', 'Базовая станция: Massive MIMO и формирование луча. Может делиться на CU и DU', 'Base station: Massive MIMO and beamforming. Can be split into CU and DU']],
      AMF: [18, 140, ['Тіркеу, қосылу және мобильділік', 'Регистрация, подключение и мобильность', 'Registration, connection and mobility']],
      SMF: [50, 140, ['Сессияны ашады, IP-мекенжай береді, UPF-ті басқарады', 'Открывает сессию, выдаёт IP-адрес, управляет UPF', 'Opens sessions, assigns IP addresses, controls the UPF']],
      UPF: [82, 140, ['Барлық пайдаланушы трафигі осы арқылы өтеді. Абонентке жақын қойылса, кідіріс азаяды (MEC)', 'Через него идёт весь трафик пользователя. Если поставить ближе к абоненту, задержка меньше (MEC)', 'Carries all user traffic. Placed close to users it cuts latency (MEC)']],
      NSSF: [18, 40, ['Абонентке қажет виртуалды желіні (slice) таңдайды', 'Выбирает нужную виртуальную сеть (slice)', 'Picks the right virtual network (slice)']],
      AUSF: [50, 40, ['Абоненттің түпнұсқалығын тексереді', 'Проверяет подлинность абонента', 'Authenticates the subscriber']],
      Internet: [82, 40, ['Интернет, бұлт немесе кәсіпорынның жеке желісі', 'Интернет, облако или частная сеть предприятия', 'The internet, a cloud or a private company network']],
    },
    links: [['UE', 'gNB'], ['gNB', 'UPF'], ['UPF', 'Internet'], ['gNB', 'AMF', 1], ['AMF', 'SMF', 1], ['SMF', 'UPF', 1], ['AMF', 'NSSF', 1], ['AMF', 'AUSF', 1]],
    first: 'UPF',
  },
};

const USES: Record<Tech, [L3, L3][]> = {
  '4G': [
    [['Мобильді интернет пен бейне', 'Мобильный интернет и видео', 'Mobile internet and video'], ['HD бейне мен онлайн сабаққа жылдамдығы жеткілікті, қамтуы кең', 'Скорости хватает на HD-видео и онлайн-уроки, покрытие широкое', 'Fast enough for HD video and online classes, wide coverage']],
    [['VoLTE қоңыраулары', 'Звонки VoLTE', 'VoLTE calls'], ['Қоңырау кезінде интернет үзілмейді', 'Интернет не пропадает во время звонка', 'Data keeps working during a call']],
    [['Есептегіштер (NB-IoT, LTE-M)', 'Счётчики (NB-IoT, LTE-M)', 'Meters (NB-IoT, LTE-M)'], ['Дерек аз, терең қамту маңызды', 'Данных мало, важно глубокое покрытие', 'Little data, deep coverage matters']],
    [['Көлік мониторингі', 'Мониторинг транспорта', 'Vehicle tracking'], ['Координат бірнеше секунд сайын жіберіледі', 'Координаты уходят раз в несколько секунд', 'Position is sent every few seconds']],
  ],
  '5G': [
    [['Зауыт роботтары (URLLC)', 'Роботы на заводе (URLLC)', 'Factory robots (URLLC)'], ['Басқаруға 1 мс деңгейіндегі кідіріс қажет', 'Для управления нужна задержка порядка 1 мс', 'Control needs latency around 1 ms']],
    [['Автономды көлік (V2X)', 'Автономный транспорт (V2X)', 'Autonomous vehicles (V2X)'], ['100 км/сағ жылдамдықта 1 мс ішінде көлік 2,8 см жүреді', 'На 100 км/ч за 1 мс машина проезжает 2,8 см', 'At 100 km/h a car moves 2.8 cm in 1 ms']],
    [['Ақылды қала (mMTC)', 'Умный город (mMTC)', 'Smart city (mMTC)'], ['Шаршы километрге миллионға дейін датчик', 'До миллиона датчиков на квадратный километр', 'Up to a million sensors per square kilometre']],
    [['Телемедицина', 'Телемедицина', 'Telemedicine'], ['Жоғары сапалы бейнеге бөлек желі қабаты беріледі', 'Видео высокого качества получает отдельный слой сети', 'High quality video gets its own network slice']],
    [['AR, VR және 8K (eMBB)', 'AR, VR и 8K (eMBB)', 'AR, VR and 8K (eMBB)'], ['Кең арна мен Massive MIMO есебінен', 'За счёт широкого канала и Massive MIMO', 'Thanks to wide channels and Massive MIMO']],
  ],
};

function Arch() {
  const { p } = useI18n();
  const [tech, setTech] = useState<Tech>('5G');
  const [node, setNode] = useState('UPF');
  const a = ARCH[tech];
  const pick = (x: Tech) => { setTech(x); setNode(ARCH[x].first); };
  return (
    <>
      <Seg label={p(H.arch)} value={tech} onChange={pick} options={[['4G', '4G: EPC'], ['5G', '5G: 5GC']]} />
      <div className="arch">
        <div className="arch-map">
          <svg viewBox="0 0 100 340" preserveAspectRatio="none" aria-hidden="true">
            {a.links.map(([x, y, c]) => (
              <line key={x + y} x1={a.nodes[x][0]} y1={a.nodes[x][1]} x2={a.nodes[y][0]} y2={a.nodes[y][1]} className={c ? 'ctl' : ''} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {Object.entries(a.nodes).map(([k, [x, y]]) => (
            <button key={k} className={tech === '4G' ? 'n4' : 'n5'} style={{ left: x + '%', top: y }} aria-pressed={node === k} onClick={() => setNode(k)}>{k}</button>
          ))}
        </div>
        <div>
          <div className="legend"><span><i />{p(H.user)}</span><span><i className="ctl" />{p(H.ctl)}</span></div>
          <p className="arch-info" aria-live="polite"><b>{node}</b><br />{p(a.nodes[node][2])}</p>
          <p className="muted">{p(tech === '4G' ? H.diff4 : H.diff5)}</p>
        </div>
      </div>
    </>
  );
}

export default function TechPage() {
  const { p } = useI18n();
  return (
    <div className="wrap">
      <h1>{p(H.title)}</h1>
      <p className="muted">{p(H.lead)}</p>

      <section className="block">
        <h2>{p(H.table)}</h2>
        <table className="cmp wide">
          <thead><tr><th scope="col"><span className="sr">{p(H.what)}</span></th><th scope="col"><TechMark tech="4G" /></th><th scope="col"><TechMark tech="5G" /></th></tr></thead>
          <tbody>{TABLE.map(([a, b, c]) => <tr key={a[0]}><th scope="row">{p(a)}</th><td>{p(b)}</td><td>{p(c)}</td></tr>)}</tbody>
        </table>
        <p className="small muted">{p(H.note)}</p>
      </section>

      <section className="block">
        <h2>{p(H.freq)}</h2>
        <p className="muted">{p(H.freqLead)}</p>
        <div className="scale" aria-hidden="true">
          <span className="zone z4" style={{ left: X(0.45) + '%', width: X(3.8) - X(0.45) + '%' }}>4G</span>
          <span className="zone z5" style={{ left: X(0.41) + '%', width: X(7.125) - X(0.41) + '%' }}>5G FR1</span>
          <span className="zone z5" style={{ left: X(24.25) + '%', width: X(50) - X(24.25) + '%' }}>5G FR2</span>
          {[0.5, 1, 2, 5, 10, 20, 50].map((g) => <i key={g} style={{ left: X(g) + '%' }}>{p(u(String(g).replace('.', ','), ['', '', '']))}</i>)}
          <b>{p(GHZ)}</b>
        </div>
        <ul className="bands">
          {BANDS.map((b) => (
            <li key={b.name}>
              <b className="num">{b.name} {p(MHZ)}</b>
              <span className="marks">{b.tech.map((x) => <TechMark key={x} tech={x} />)}</span>
              <span>{p(b.text)}</span>
              <small>{p(H.ch)}: {b.w === '20' ? '20+' : b.w} {p(MHZ)}</small>
            </li>
          ))}
        </ul>
      </section>

      <section className="block">
        <h2>{p(H.dens)}</h2>
        <p className="muted">{p(H.densLead)}</p>
        <div className="dens">
          <div><TechMark tech="4G" /><div className="cells">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < 10 ? 'f4' : ''} />)}</div><b className="num">{p(TABLE[6][1])}</b></div>
          <div><TechMark tech="5G" /><div className="cells">{Array.from({ length: 100 }, (_, i) => <i key={i} className="f5" />)}</div><b className="num">{p(TABLE[6][2])}</b></div>
        </div>
      </section>

      <section className="block">
        <h2>{p(H.arch)}</h2>
        <p className="muted">{p(H.archLead)}</p>
        <Arch />
      </section>

      <section className="block">
        <h2>{p(H.uses)}</h2>
        <div className="cols">
          {(['4G', '5G'] as Tech[]).map((x) => (
            <div key={x}><TechMark tech={x} />
              <dl className="uses">{USES[x].map(([a, b]) => <div key={a[0]}><dt>{p(a)}</dt><dd>{p(b)}</dd></div>)}</dl>
            </div>
          ))}
        </div>
      </section>

      <section className="block small muted">
        <b>{p(H.src)}</b>
        <p>ITU-R M.2083, M.2410, M.2134; 3GPP TS 38.104, TS 23.501, TS 23.401</p>
      </section>
    </div>
  );
}
