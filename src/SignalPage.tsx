import { useEffect, useMemo, useRef, useState } from 'react';
import type { Tech } from './data';
import { useI18n, type L3 } from './i18n';
import { createDrone, createSignal, PARTS, type LabelKey, type Orbit, type Part, type Scenario, type SignalState } from './scene3d';
import { Seg, TechMark } from './ui';

const T = {
  title: ['Сигнал қалай жетеді', 'Как доходит сигнал', 'How a signal gets through'],
  lead: ['Телефоннан интернетке дейінгі жол. Мұнара істен шықса, дрон көтеріледі, жер арнасы үзілсе, спутник қосылады.', 'Путь от телефона до интернета. Если вышка упала, поднимается дрон, а если оборвался наземный канал, подключается спутник.', 'The path from your phone to the internet. If the tower fails a drone takes over, and if the ground link fails too, a satellite does.'],
  situation: ['Жағдай', 'Ситуация', 'Situation'],
  s_tower: ['Қалыпты', 'Всё работает', 'Normal'],
  s_drone: ['Мұнара құлады', 'Вышка упала', 'Tower down'],
  s_satellite: ['Арна да үзілді', 'Нет и канала', 'No ground link'],
  d_tower: ['Телефон ең жақын базалық станцияға қосылады, одан әрі дерек талшықпен өзек желіге барады.', 'Телефон подключается к ближайшей базовой станции, дальше данные идут по оптике в ядро сети.', 'The phone connects to the nearest base station, then data travels over fibre to the core network.'],
  d_drone: ['Дрон ауада базалық станция болады. Ол сигналды көрші мұнараға жібереді, ал одан әрі талшық.', 'Дрон становится базовой станцией в воздухе. Он передаёт сигнал на соседнюю вышку, дальше оптика.', 'The drone becomes a flying base station. It relays to a neighbouring tower, then fibre takes over.'],
  d_satellite: ['Көрші мұнара да қолжетімсіз. Дрон сигналды спутникке жібереді, спутник оны жердегі станцияға түсіреді.', 'Соседняя вышка тоже недоступна. Дрон отправляет сигнал на спутник, а тот — на наземную станцию.', 'The neighbouring tower is unreachable too. The drone sends the signal to a satellite, which passes it to a ground station.'],
  drag: ['Көріністі саусақпен бұруға болады', 'Сцену можно поворачивать пальцем', 'Drag to rotate the scene'],
  net: ['Желі', 'Сеть', 'Network'],
  alt: ['Дрон биіктігі', 'Высота дрона', 'Drone altitude'],
  m: ['м', 'м', 'm'], km: ['км', 'км', 'km'], ms: ['мс', 'мс', 'ms'], db: ['дБ', 'дБ', 'dB'],
  orbit: ['Спутник орбитасы', 'Орбита спутника', 'Satellite orbit'],
  leo: ['Төмен, 550 км', 'Низкая, 550 км', 'Low, 550 km'],
  geo: ['Геостационар, 35 786 км', 'Геостационар, 35 786 км', 'Geostationary, 35,786 km'],
  battery: ['Дрон заряды', 'Заряд дрона', 'Drone battery'],
  batteryHint: ['Уақыт жеделдетілген. 20 пайызда дрон өзі ауысады.', 'Время ускорено. На 20 процентах дроны меняются сами.', 'Time is sped up. Drones swap on their own at 20 percent.'],
  swap: ['Дронды ауыстыру', 'Сменить дрон', 'Swap drones'],
  path: ['Бір бағыттағы уақыт', 'Время в одну сторону', 'One-way time'],
  h_radio: ['Телефоннан базалық станцияға', 'От телефона до базовой станции', 'Phone to base station'],
  h_relay: ['Дрондағы өңдеу', 'Обработка на дроне', 'Processing on the drone'],
  h_link: ['Дроннан көрші мұнараға, 5 км', 'От дрона до соседней вышки, 5 км', 'Drone to the next tower, 5 km'],
  h_up: ['Дроннан спутникке', 'От дрона до спутника', 'Drone to satellite'],
  h_downlink: ['Спутниктен жерге', 'От спутника до земли', 'Satellite to ground'],
  h_fibre: ['Талшық, 50 км', 'Оптика, 50 км', 'Fibre, 50 km'],
  h_core: ['Өзек желі', 'Ядро сети', 'Core network'],
  total: ['Барлығы', 'Итого', 'Total'],
  model: ['Бұл есептік модель. Радиобөлік: 4G үшін 10 мс, 5G eMBB үшін 4 мс (стандарт мақсаты). Радио мен спутник: қашықтық ÷ 300 000 км/с, талшық: 5 мкс/км. Дрон мен өзектегі өңдеуге шартты түрде 2 мс алынды. Нақты желіде кезек пен қайта жіберу уақытты арттырады.', 'Это расчётная модель. Радиоучасток: 10 мс для 4G и 4 мс для 5G eMBB (цель стандарта). Радио и спутник: расстояние ÷ 300 000 км/с, оптика: 5 мкс/км. На обработку в дроне и ядре условно взято по 2 мс. В реальной сети время растёт из-за очередей и повторов.', 'This is a model. Radio access: 10 ms for 4G and 4 ms for 5G eMBB (standard targets). Radio and satellite: distance ÷ 300,000 km/s, fibre: 5 µs/km. Drone and core processing are assumed at 2 ms each. Queues and retransmissions add time in a real network.'],
  cover: ['Қамту радиусы', 'Радиус покрытия', 'Coverage radius'],
  loss: ['Шеттегі сигнал шығыны', 'Потери сигнала на краю', 'Path loss at the edge'],
  coverNote: ['Радиус: телефон дронды көкжиектен кемінде 10° жоғары көретін аймақ. Шығын бос кеңістік формуласымен: 4G 1800 МГц, 5G 3600 МГц. Жиілік екі есе өссе, шығын 6 дБ артады.', 'Радиус: зона, где телефон видит дрон не ниже 10° над горизонтом. Потери по формуле свободного пространства: 4G 1800 МГц, 5G 3600 МГц. Частота вдвое выше даёт +6 дБ потерь.', 'Radius: where the phone sees the drone at least 10° above the horizon. Loss uses the free-space formula: 4G at 1800 MHz, 5G at 3600 MHz. Doubling the frequency adds 6 dB.'],
  noGl: ['3D бұл құрылғыда ашылмады, бірақ есептеу жұмыс істейді.', '3D на этом устройстве не открылось, но расчёты работают.', '3D is not available on this device, but the calculations work.'],

  droneT: ['Дрон-ретранслятор іші', 'Как устроен дрон-ретранслятор', 'Inside a relay drone'],
  droneL: ['Жалпыланған модель. Бөлшекті таңдаңыз немесе дронды бөлшектеңіз.', 'Обобщённая модель. Выберите деталь или разберите дрон.', 'A generic model. Pick a part or take the drone apart.'],
  whole: ['Жиналған', 'Собран', 'Assembled'], apart: ['Бөлшектелген', 'Разобран', 'Exploded'],

  orbT: ['Спутник неге кешігеді', 'Почему спутник задерживает', 'Why satellites add delay'],
  orbL: ['Қашықтық масштабпен салынған. Сигнал жарық жылдамдығымен жүрсе де, геостационарлық орбитаға бір өрлеу шамамен 120 мс алады.', 'Расстояния показаны в масштабе. Сигнал идёт со скоростью света, но один подъём до геостационара занимает около 120 мс.', 'Distances are to scale. Even at the speed of light one climb to geostationary orbit takes about 120 ms.'],
  earth: ['Жер', 'Земля', 'Earth'], upDown: ['жоғары және төмен', 'вверх и вниз', 'up and down'],

  riskT: ['Не кедергі болады', 'Что мешает', 'What gets in the way'],
  solT: ['Байланысты қалпына келтіру тәсілдері', 'Способы вернуть связь', 'Ways to restore coverage'],
  plus: ['Артығы', 'Плюс', 'Strength'], minus: ['Кемі', 'Минус', 'Weakness'], how: ['Тәсіл', 'Способ', 'Method'],
  dictT: ['Сөздік', 'Словарь', 'Glossary'],
} satisfies Record<string, L3>;

const LABELS: Record<LabelKey, L3> = {
  phone: ['Телефон', 'Телефон', 'Phone'], tower: ['Мұнара', 'Вышка', 'Tower'], mast: ['Көрші мұнара', 'Соседняя вышка', 'Next tower'],
  core: ['Өзек желі', 'Ядро сети', 'Core'], drone: ['Дрон', 'Дрон', 'Drone'], spare: ['Қосалқы дрон', 'Запасной дрон', 'Spare drone'],
  sat: ['Спутник', 'Спутник', 'Satellite'], dish: ['Жер станциясы', 'Наземная станция', 'Ground station'],
};

const PART: Record<Part, [L3, L3]> = {
  battery: [['Аккумулятор', 'Аккумулятор', 'Battery'], ['Ұшу уақытын шектейді, сондықтан дрондар кезекпен ауысады.', 'Ограничивает время полёта, поэтому дроны меняются по очереди.', 'Limits flight time, so drones take turns.']],
  gnss: [['GNSS антеннасы', 'Антенна GNSS', 'GNSS antenna'], ['Дронды бір нүктеде ұстап тұруға координат береді.', 'Даёт координаты, чтобы висеть в одной точке.', 'Provides the position needed to hover in place.']],
  body: [['Корпус пен ұшу контроллері', 'Корпус и полётный контроллер', 'Body and flight controller'], ['Тепе-теңдікті сақтап, қозғалтқыштарды басқарады.', 'Держит равновесие и управляет моторами.', 'Keeps balance and drives the motors.']],
  motors: [['Қозғалтқыштар', 'Моторы', 'Motors'], ['Төрт мотор айналу жиілігін өзгертіп, дронды бұрады.', 'Четыре мотора меняют обороты и так поворачивают дрон.', 'Four motors change speed to steer the drone.']],
  props: [['Винттер', 'Винты', 'Propellers'], ['Қарама-қарсы айналып, корпустың бұралуын теңестіреді.', 'Вращаются навстречу, чтобы корпус не крутило.', 'Counter-rotate so the body does not spin.']],
  radio: [['Радиоблок', 'Радиоблок', 'Radio unit'], ['Борттағы базалық станция: абонентке 4G немесе 5G, жерге не спутникке арна.', 'Базовая станция на борту: 4G или 5G для абонентов и канал к земле или спутнику.', 'The on-board base station: 4G or 5G for users and a link to the ground or satellite.']],
  antenna: [['Абоненттік антенна', 'Антенна для абонентов', 'User antenna'], ['Төмен қарай сәуле шығарып, жердегі аймақты қамтиды.', 'Светит вниз и накрывает зону на земле.', 'Radiates downward and covers the ground area.']],
  legs: [['Шасси', 'Шасси', 'Landing gear'], ['Қонғанда антеннаны қорғайды.', 'Защищает антенну при посадке.', 'Protects the antenna on landing.']],
};

const RISKS: [L3, L3][] = [
  [['Жел', 'Ветер', 'Wind'], ['Дрон орнында тұруға көп энергия жұмсайды, қатты желде ұшуға болмайды', 'Дрон тратит больше энергии, при сильном ветре летать нельзя', 'Hovering takes more energy; no flights in strong wind']],
  [['Жаңбыр мен найзағай', 'Дождь и гроза', 'Rain and storms'], ['Жоғары жиілік әлсірейді, найзағайда дрон қонады', 'Высокие частоты слабеют, в грозу дрон садится', 'High bands fade; the drone lands in a storm']],
  [['Аяз', 'Мороз', 'Frost'], ['Аккумулятор сыйымдылығы төмендейді', 'Ёмкость аккумулятора падает', 'Battery capacity drops']],
  [['Ұшу уақыты', 'Время полёта', 'Flight time'], ['Қосалқы дрон немесе кабель арқылы қоректену керек', 'Нужен запасной дрон или питание по кабелю', 'Needs a spare drone or a power tether']],
  [['GNSS кедергісі', 'Помехи GNSS', 'GNSS interference'], ['Дрон орнын жоғалтуы мүмкін, қосымша датчиктер қажет', 'Дрон может потерять место, нужны другие датчики', 'The drone may lose position; extra sensors needed']],
];
const SOL: [L3, L3, L3][] = [
  [['Екі дрон кезекпен', 'Два дрона по очереди', 'Two drones in turns'], ['Тез көтеріледі, жолсыз жерге жетеді', 'Быстро поднять, дойдёт без дорог', 'Quick to launch, needs no roads'], ['Ауа райы мен аккумуляторға тәуелді', 'Зависит от погоды и аккумулятора', 'Depends on weather and battery']],
  [['Кабельді дрон', 'Дрон на кабеле', 'Tethered drone'], ['Қорек үзілмейді', 'Питание не прерывается', 'Continuous power'], ['Орнынан қозғала алмайды', 'Не может сместиться', 'Cannot move away']],
  [['Автокөліктегі станция', 'Станция на автомобиле', 'Station on a truck'], ['Қуаты жоғары, ұзақ жұмыс істейді', 'Мощная, работает долго', 'Powerful, runs for long'], ['Жол керек', 'Нужна дорога', 'Needs a road']],
  [['Спутниктік терминал', 'Спутниковый терминал', 'Satellite terminal'], ['Жердегі желіге тәуелсіз', 'Не зависит от наземной сети', 'Independent of ground networks'], ['Кідіріс пен ашық аспан қажеттігі', 'Задержка и нужно открытое небо', 'Delay, and needs open sky']],
];
const DICT: [string, L3][] = [
  ['Backhaul', ['Базалық станция мен өзек желі арасындағы арна', 'Канал между базовой станцией и ядром сети', 'The link between a base station and the core']],
  ['LEO', ['Төмен Жер орбитасы, 2000 км-ге дейін', 'Низкая околоземная орбита, до 2000 км', 'Low Earth orbit, up to 2,000 km']],
  ['GEO', ['Геостационарлық орбита, 35 786 км: спутник аспанда бір нүктеде тұрады', 'Геостационарная орбита, 35 786 км: спутник висит в одной точке неба', 'Geostationary orbit, 35,786 km: the satellite stays at one point in the sky']],
  ['NTN', ['Жерүсті емес желі: 5G-ді спутник пен ұшу аппараттары арқылы тарату', 'Неназемная сеть: 5G через спутники и летательные аппараты', 'Non-terrestrial network: 5G over satellites and aircraft']],
  ['GNSS', ['Спутниктік навигация жүйелері: GPS, ГЛОНАСС, Galileo, BeiDou', 'Спутниковая навигация: GPS, ГЛОНАСС, Galileo, BeiDou', 'Satellite navigation: GPS, GLONASS, Galileo, BeiDou']],
  ['Handover', ['Байланысты үзбей басқа станцияға ауысу', 'Переход на другую станцию без обрыва связи', 'Moving to another station without dropping the link']],
];

const C = 300000;
interface Hop { k: 'h_radio' | 'h_relay' | 'h_link' | 'h_up' | 'h_downlink' | 'h_fibre' | 'h_core'; ms: number }
function hops(s: SignalState): Hop[] {
  const radio: Hop = { k: 'h_radio', ms: s.tech === '4G' ? 10 : 4 }, fibre: Hop = { k: 'h_fibre', ms: 0.25 }, core: Hop = { k: 'h_core', ms: 2 }, relay: Hop = { k: 'h_relay', ms: 2 };
  if (s.scenario === 'tower') return [radio, fibre, core];
  if (s.scenario === 'drone') return [radio, relay, { k: 'h_link', ms: (5 / C) * 1000 }, fibre, core];
  const leg = ((s.orbit === 'leo' ? 550 : 35786) / C) * 1000;
  return [radio, relay, { k: 'h_up', ms: leg }, { k: 'h_downlink', ms: leg }, fibre, core];
}

function Scene3D({ state, fail }: { state: SignalState; fail(): void }) {
  const { p } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const refs = useRef({} as Record<LabelKey, HTMLElement>);
  const api = useRef<ReturnType<typeof createSignal> | null>(null);
  const first = useRef(state);
  first.current = state;
  useEffect(() => {
    try { api.current = createSignal(canvas.current!, refs.current, first.current); } catch { fail(); return; }
    return () => { api.current?.dispose(); api.current = null; };
    // eslint-disable-next-line
  }, []);
  useEffect(() => { api.current?.set(state); }, [state]);
  return (
    <div className="scene3d">
      <canvas ref={canvas} aria-hidden="true" />
      {(Object.keys(LABELS) as LabelKey[]).map((k) => <span key={k} className="tag" aria-hidden="true" ref={(el) => { if (el) refs.current[k] = el; }}>{p(LABELS[k])}</span>)}
    </div>
  );
}

function Drone() {
  const { p } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<ReturnType<typeof createDrone> | null>(null);
  const [mode, setMode] = useState<'whole' | 'apart'>('whole');
  const [part, setPart] = useState<Part>('radio');
  const [touched, setTouched] = useState(false);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    try { api.current = createDrone(canvas.current!); } catch { setBad(true); return; }
    return () => { api.current?.dispose(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.explode(mode === 'apart' ? 1 : 0); }, [mode]);
  useEffect(() => { api.current?.pick(touched ? part : null); }, [part, touched]);
  return (
    <div className="drone">
      <div>
        {bad ? <p className="warn">{p(T.noGl)}</p> : <canvas ref={canvas} className="drone-canvas" aria-hidden="true" />}
        <Seg label={p(T.droneT)} value={mode} onChange={setMode} options={[['whole', p(T.whole)], ['apart', p(T.apart)]]} />
      </div>
      <div>
        <div className="chips">{PARTS.map((k) => <button key={k} type="button" aria-pressed={touched && part === k} onClick={() => { setPart(k); setTouched(true); }}>{p(PART[k][0])}</button>)}</div>
        <p className="part-info" aria-live="polite"><b>{p(PART[part][0])}</b><br />{p(PART[part][1])}</p>
      </div>
    </div>
  );
}

export default function SignalPage() {
  const { p, n } = useI18n();
  const [scenario, setScenario] = useState<Scenario>('tower');
  const [tech, setTech] = useState<Tech>('5G');
  const [orbit, setOrbit] = useState<Orbit>('leo');
  const [alt, setAlt] = useState(120);
  const [swap, setSwap] = useState(0);
  const [bat, setBat] = useState(100);
  const [noGl, setNoGl] = useState(false);
  const state = useMemo<SignalState>(() => ({ scenario, tech, orbit, alt, swap }), [scenario, tech, orbit, alt, swap]);
  const air = scenario !== 'tower';

  useEffect(() => {
    if (!air) { setBat(100); return; }
    const id = setInterval(() => { if (!document.hidden) setBat((b) => b - 1); }, 400);
    return () => clearInterval(id);
  }, [air]);
  useEffect(() => { if (bat <= 20) { setSwap((x) => x + 1); setBat(100); } }, [bat]);

  const list = hops(state), total = list.reduce((s, h) => s + h.ms, 0), big = Math.max(...list.map((h) => h.ms));
  const fmt = (x: number) => n(x, x < 0.1 ? 3 : x < 10 ? 1 : 0);
  const r = alt / 1000 / Math.tan((10 * Math.PI) / 180);
  const loss = 20 * Math.log10(Math.hypot(r, alt / 1000)) + 20 * Math.log10(tech === '4G' ? 1800 : 3600) + 32.44;
  const orbits: [Orbit, number][] = [['leo', 550], ['geo', 35786]];

  return (
    <div className="wrap">
      <h1>{p(T.title)}</h1>
      <p className="muted">{p(T.lead)}</p>

      <div className="signal">
        <div className="signal-view">
          <Seg label={p(T.situation)} value={scenario} onChange={setScenario} options={[['tower', p(T.s_tower)], ['drone', p(T.s_drone)], ['satellite', p(T.s_satellite)]]} />
          {noGl ? <p className="warn">{p(T.noGl)}</p> : <Scene3D state={state} fail={() => setNoGl(true)} />}
          <p aria-live="polite">{p(T[`d_${scenario}`])}</p>
          {!noGl && <p className="small muted">{p(T.drag)}</p>}
        </div>

        <div className="signal-side">
          <div className="field"><span>{p(T.net)}</span><Seg label={p(T.net)} value={tech} onChange={setTech} options={[['4G', '4G LTE'], ['5G', '5G']]} /></div>
          {scenario === 'satellite' && (
            <div className="field"><span>{p(T.orbit)}</span><Seg label={p(T.orbit)} value={orbit} onChange={setOrbit} options={[['leo', 'LEO'], ['geo', 'GEO']]} /><small className="muted">{p(T[orbit])}</small></div>
          )}
          {air && (
            <>
              <label className="field range"><span>{p(T.alt)} <b className="num">{alt} {p(T.m)}</b></span><input type="range" min="40" max="300" step="10" value={alt} onChange={(e) => setAlt(+e.target.value)} /></label>
              <dl className="quad">
                <div><dt>{p(T.cover)}</dt><dd className="num">{n(r, 2)} <i>{p(T.km)}</i></dd></div>
                <div><dt>{p(T.loss)}</dt><dd className="num">{n(loss, 0)} <i>{p(T.db)}</i></dd></div>
              </dl>
              <div className="bat">
                <span>{p(T.battery)} <b className="num">{bat}%</b></span>
                <div className="bat-track"><i style={{ transform: `scaleX(${bat / 100})` }} className={bat < 35 ? 'low' : ''} /></div>
                <button className="btn line" onClick={() => { setSwap((x) => x + 1); setBat(100); }}>{p(T.swap)}</button>
                <small className="muted">{p(T.batteryHint)}</small>
              </div>
            </>
          )}
          <div className="hops">
            <h2>{p(T.path)}</h2>
            <ol>{list.map((h) => (
              <li key={h.k}><span>{p(T[h.k])}</span><b className="num">{fmt(h.ms)} {p(T.ms)}</b><i className={tech === '4G' ? 'f4' : 'f5'} style={{ transform: `scaleX(${Math.max(h.ms / big, 0.004)})` }} /></li>
            ))}</ol>
            <p className="hops-total"><span>{p(T.total)}</span><b className="num">{fmt(total)} {p(T.ms)}</b></p>
          </div>
        </div>
      </div>
      <details className="more"><summary>{p(['Қалай есептелген', 'Как посчитано', 'How it is calculated'])}</summary><p>{p(T.model)}</p><p>{p(T.coverNote)}</p></details>

      <section className="block"><h2>{p(T.droneT)}</h2><p className="muted">{p(T.droneL)}</p><Drone /></section>

      <section className="block"><h2>{p(T.orbT)}</h2><p className="muted">{p(T.orbL)}</p>
        <div className="orbit">
          <svg viewBox="0 0 1000 150" role="img" aria-label={p(T.orbL)}>
            <circle cx="0" cy="75" r="130" fill="#cfdad5" /><text x="16" y="82" className="o-earth">{p(T.earth)}</text>
            <line x1="130" y1="75" x2="860" y2="75" stroke="#8d9499" strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
            <circle cx="141.2" cy="75" r="9" fill="#007d63" /><circle cx="860" cy="75" r="12" fill="#b8540f" />
          </svg>
          <dl className="orbit-list">{orbits.map(([k, d]) => (
            <div key={k}><dt><i className={k === 'leo' ? 'f5' : 'f4'} />{p(T[k])}</dt><dd className="num">{n(((2 * d) / C) * 1000, d < 1000 ? 1 : 0)} <i>{p(T.ms)}, {p(T.upDown)}</i></dd></div>
          ))}</dl>
        </div>
      </section>

      <div className="cols">
        <section className="block"><h2>{p(T.riskT)}</h2><dl className="uses">{RISKS.map(([a, b]) => <div key={a[0]}><dt>{p(a)}</dt><dd>{p(b)}</dd></div>)}</dl></section>
        <section className="block"><h2>{p(T.dictT)}</h2><dl className="uses">{DICT.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{p(b)}</dd></div>)}</dl></section>
      </div>

      <section className="block"><h2>{p(T.solT)}</h2>
        <table className="cmp wide"><thead><tr><th scope="col">{p(T.how)}</th><th scope="col">{p(T.plus)}</th><th scope="col">{p(T.minus)}</th></tr></thead>
          <tbody>{SOL.map(([a, b, c]) => <tr key={a[0]}><th scope="row">{p(a)}</th><td>{p(b)}</td><td>{p(c)}</td></tr>)}</tbody></table>
      </section>
      <p className="small muted" style={{ marginTop: 24 }}><TechMark tech="4G" /> <TechMark tech="5G" /> <a href="#/tech">{p(['Технологияларды салыстыру', 'Сравнение технологий', 'Compare the technologies'])}</a></p>
    </div>
  );
}
