/* 3D-сцены раздела «Сигнал»: путь сигнала и устройство дрона. Всё построено кодом, без внешних моделей. */
import {
  AmbientLight, BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, PerspectiveCamera, Scene, SphereGeometry, TorusGeometry, TubeGeometry, LineCurve3, CurvePath, Vector3, WebGLRenderer,
  type Material,
} from 'three';
import type { Tech } from './data';

export type Scenario = 'tower' | 'drone' | 'satellite';
export type Orbit = 'leo' | 'geo';
export interface SignalState { scenario: Scenario; tech: Tech; orbit: Orbit; alt: number; swap: number }
export type LabelKey = 'phone' | 'tower' | 'mast' | 'core' | 'drone' | 'spare' | 'sat' | 'dish';

const C4 = 0xb8540f, C5 = 0x007d63;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lam = (color: number) => new MeshLambertMaterial({ color });

function disposeAll(root: Object3D) {
  root.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    const mat = m.material as Material | Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
}

export const PARTS = ['battery', 'gnss', 'body', 'motors', 'props', 'radio', 'antenna', 'legs'] as const;
export type Part = (typeof PARTS)[number];

/* Обычный квадрокоптер с базовой станцией на борту */
export function makeDrone(): { root: Group; parts: Record<Part, Group>; spin: Object3D[] } {
  const root = new Group();
  const parts = Object.fromEntries(PARTS.map((p) => { const g = new Group(); root.add(g); return [p, g]; })) as Record<Part, Group>;
  const spin: Object3D[] = [];
  const box = (p: Part, w: number, h: number, d: number, y: number, c: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), lam(c)); m.position.y = y; parts[p].add(m); return m;
  };
  box('body', 0.9, 0.22, 0.6, 0, 0x2a2e32);
  box('battery', 0.5, 0.18, 0.4, 0.2, 0xe0a527);
  const dome = new Mesh(new CylinderGeometry(0.11, 0.13, 0.07, 20), lam(0xf4f5f5)); dome.position.set(0, 0.33, 0); parts.gnss.add(dome);
  box('radio', 0.46, 0.2, 0.36, -0.22, 0x3b6ea8);
  const ant = new Mesh(new CylinderGeometry(0.05, 0.22, 0.2, 24), lam(0xf4f5f5)); ant.position.y = -0.43; parts.antenna.add(ant);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const len = Math.hypot(0.75, 0.6);
    const arm = new Mesh(new CylinderGeometry(0.035, 0.045, len, 10), lam(0x2a2e32));
    arm.rotation.z = Math.PI / 2; const holder = new Group();
    holder.add(arm); holder.position.set(sx * 0.62, 0.02, sz * 0.5); holder.rotation.y = -Math.atan2(sz * 0.6, sx * 0.75);
    parts.body.add(holder);
    const motor = new Mesh(new CylinderGeometry(0.085, 0.085, 0.15, 16), lam(0x6b7278)); motor.position.set(sx * 1.0, 0.1, sz * 0.8); parts.motors.add(motor);
    const prop = new Group(); prop.position.set(sx * 1.0, 0.2, sz * 0.8);
    const blade = new Mesh(new BoxGeometry(0.95, 0.015, 0.09), lam(0x16181a)); prop.add(blade);
    parts.props.add(prop); spin.push(prop);
    if (sz > 0) {
      const leg = new Mesh(new CylinderGeometry(0.025, 0.025, 0.55, 8), lam(0x2a2e32)); leg.position.set(sx * 0.42, -0.34, 0); leg.rotation.z = sx * 0.2; parts.legs.add(leg);
      const skid = new Mesh(new CylinderGeometry(0.025, 0.025, 0.8, 8), lam(0x2a2e32)); skid.rotation.x = Math.PI / 2; skid.position.set(sx * 0.48, -0.61, 0); parts.legs.add(skid);
    }
  }
  return { root, parts, spin };
}

function makeTower(h: number): Group {
  const g = new Group(), mat = lam(0x5a6167);
  const beam = (a: Vector3, b: Vector3, r = 0.022) => {
    const m = new Mesh(new CylinderGeometry(r, r, a.distanceTo(b), 6), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m);
  };
  const w = (t: number) => 0.3 * (1 - t) + 0.05 * t, N = 6;
  const at = (i: number, t: number) => new Vector3((i % 3 === 0 ? -1 : 1) * w(t), h * t, (i < 2 ? -1 : 1) * w(t));
  for (let i = 0; i < 4; i++) {
    beam(at(i, 0), at(i, 1), 0.028);
    for (let k = 0; k < N; k++) beam(at(i, k / N), at((i + 1) % 4, (k + 1) / N), 0.014);
  }
  for (let i = 0; i < 3; i++) {
    const p = new Mesh(new BoxGeometry(0.1, 0.36, 0.05), lam(0xf4f5f5)), a = (i / 3) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.14, h - 0.1, Math.sin(a) * 0.14); p.rotation.y = -a + Math.PI / 2; g.add(p);
  }
  return g;
}

function makeSatellite(): Group {
  const g = new Group();
  g.add(new Mesh(new BoxGeometry(0.4, 0.4, 0.5), lam(0xe0a527)));
  for (const s of [-1, 1]) {
    const arm = new Mesh(new CylinderGeometry(0.02, 0.02, 0.2, 8), lam(0x6b7278)); arm.rotation.z = Math.PI / 2; arm.position.x = s * 0.3; g.add(arm);
    const panel = new Mesh(new BoxGeometry(0.85, 0.03, 0.42), lam(0x2c4f86)); panel.position.x = s * 0.82; g.add(panel);
  }
  const dish = new Mesh(new SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), new MeshLambertMaterial({ color: 0xf4f5f5, side: DoubleSide }));
  dish.position.y = -0.42; g.add(dish);
  g.rotation.z = 0.15;
  return g;
}

/* Общая обвязка: размер, пауза вне экрана, поворот пальцем по горизонтали */
function stage(canvas: HTMLCanvasElement, frame: (t: number, dt: number) => void, fit: (w: number, h: number) => void, turn: (dx: number) => void) {
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  let raf = 0, last = 0, seen = true, alive = true;
  const loop = (t: number) => {
    raf = 0;
    if (!alive || !seen || document.hidden) return;
    frame(t / 1000, Math.min((t - last) / 1000, 0.1)); last = t;
    raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (alive && !raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    gl.setSize(w, h, false); fit(w, h);
  };
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', kick);
  let drag: number | null = null;
  const down = (e: PointerEvent) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (drag !== null) { turn(e.clientX - drag); drag = e.clientX; } };
  const up = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  size(); kick();
  return {
    gl,
    stop() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', kick);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      gl.dispose();
    },
  };
}

function lights(s: Scene) {
  s.add(new AmbientLight(0xffffff, 1.7));
  const d = new DirectionalLight(0xffffff, 2); d.position.set(4, 8, 6); s.add(d);
}

/* ---------- Путь сигнала ---------- */
const TOWER = new Vector3(-1.7, 0, 1.2), MAST = new Vector3(-2.9, 0, -2.6), CORE = new Vector3(-4.9, 0, -0.6), DISH = new Vector3(-4.2, 0, 2.5);
const CITY = new Vector3(1.5, 0, 0), PAD = new Vector3(4.6, 0.36, 2.2), PHONE = new Vector3(1.3, 0.12, 1.9);

export function createSignal(canvas: HTMLCanvasElement, labels: Record<LabelKey, HTMLElement>, initial: SignalState) {
  const scene = new Scene(), cam = new PerspectiveCamera(34, 1, 0.1, 100), world = new Group();
  scene.add(world); lights(scene);
  let st = initial, yaw = 0, dist = 16;

  const ground = new Mesh(new CylinderGeometry(6.4, 6.4, 0.2, 64), lam(0xe3e8e5)); ground.position.y = -0.1; world.add(ground);
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.283, r = 0.45 + rnd() * 2.3, x = CITY.x + Math.cos(a) * r, z = CITY.z + Math.sin(a) * r * 0.85;
    if (Math.hypot(x - PHONE.x, z - PHONE.z) < 0.45 || Math.hypot(x - TOWER.x, z - TOWER.z) < 0.7 || Math.hypot(x - PAD.x, z - PAD.z) < 0.9) continue;
    const h = 0.15 + rnd() * 0.55, b = new Mesh(new BoxGeometry(0.24 + rnd() * 0.14, h, 0.24 + rnd() * 0.14), lam(rnd() > 0.5 ? 0xffffff : 0xf0f2f1));
    b.position.set(x, h / 2, z); b.rotation.y = rnd() * 0.5; world.add(b);
  }
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.12 + i * 0.085), h = 0.9 + rnd() * 1.1, m = new Mesh(new ConeGeometry(0.75 + rnd() * 0.35, h, 5), lam(0xc9d3ce));
    m.position.set(Math.cos(a) * 5.4 + 0.6, h / 2 - 0.03, Math.sin(a) * 5.2); m.rotation.y = rnd() * 3; world.add(m);
    const cap = new Mesh(new ConeGeometry(0.28, h * 0.3, 5), lam(0xffffff)); cap.position.set(m.position.x, h * 0.86, m.position.z); cap.rotation.y = m.rotation.y; world.add(cap);
  }
  const tower = makeTower(2.4); tower.position.copy(TOWER); world.add(tower);
  const mast = makeTower(2); mast.position.copy(MAST); world.add(mast);
  const core = new Mesh(new BoxGeometry(0.9, 0.6, 0.7), lam(0x3a4046)); core.position.set(CORE.x, 0.3, CORE.z); world.add(core);
  for (let i = 0; i < 3; i++) { const l = new Mesh(new BoxGeometry(0.7, 0.04, 0.02), lam(0x8fd6c2)); l.position.set(CORE.x, 0.16 + i * 0.14, CORE.z + 0.36); world.add(l); }
  const dish = new Group(); dish.position.copy(DISH);
  const foot = new Mesh(new CylinderGeometry(0.06, 0.12, 0.4, 10), lam(0x6b7278)); foot.position.y = 0.2; dish.add(foot);
  const bowl = new Mesh(new SphereGeometry(0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide }));
  bowl.rotation.x = Math.PI; bowl.position.y = 0.76; dish.add(bowl); dish.scale.setScalar(1.25); world.add(dish);
  const pad = new Mesh(new CylinderGeometry(0.55, 0.55, 0.04, 32), lam(0xb9c2bd)); pad.position.set(PAD.x, 0.02, PAD.z); world.add(pad);

  const drones = [makeDrone(), makeDrone()];
  drones.forEach((d) => { d.root.scale.setScalar(0.62); world.add(d.root); });
  const sat = makeSatellite(); world.add(sat);

  const phones: Mesh[] = [];
  for (let i = 0; i < 22; i++) {
    const a = rnd() * 6.283, r = 0.3 + Math.sqrt(rnd()) * 2.5;
    const p = new Mesh(new SphereGeometry(0.07, 12, 8), lam(0xaab2b6));
    p.position.set(CITY.x + Math.cos(a) * r, 0.1, CITY.z + Math.sin(a) * r * 0.9); world.add(p); phones.push(p);
  }
  const me = new Mesh(new BoxGeometry(0.24, 0.44, 0.05), lam(0x16181a)); me.position.set(PHONE.x, 0.24, PHONE.z); world.add(me);

  const coneMat = new MeshBasicMaterial({ transparent: true, opacity: 0.13, side: DoubleSide, depthWrite: false });
  const cone = new Mesh(new ConeGeometry(1, 1, 48, 1, true), coneMat); world.add(cone);
  const spotMat = new MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false });
  const spot = new Mesh(new CircleGeometry(1, 48), spotMat); spot.rotation.x = -Math.PI / 2; spot.position.y = 0.015; world.add(spot);

  const route = new Group(); world.add(route);
  const fanMat = new LineBasicMaterial({ transparent: true, opacity: 0.35 });
  const fan = new LineSegments(new BufferGeometry(), fanMat); world.add(fan);
  const pktMat = new MeshBasicMaterial();
  const pkts = Array.from({ length: 6 }, () => { const m = new Mesh(new SphereGeometry(0.13, 16, 12), pktMat); world.add(m); return m; });

  let path = new CurvePath<Vector3>(), loop = 3, hover = 0, swapT = 1;
  const hoverY = () => 1.7 + ((st.alt - 40) / 260) * 1.7;
  const radius = () => 1.5 + ((st.alt - 40) / 260) * 1.5;
  const satAt = () => new Vector3(0.6, st.orbit === 'leo' ? 5.4 : 6.5, -1);
  const top = (b: Vector3, h: number) => new Vector3(b.x, h, b.z);

  function build() {
    const col = st.tech === '4G' ? C4 : C5, D = new Vector3(CITY.x, hoverY(), CITY.z);
    const coreIn = new Vector3(CORE.x + 0.3, 0.06, CORE.z);
    const pts = st.scenario === 'tower' ? [PHONE, top(TOWER, 2.3), top(TOWER, 0.06), coreIn]
      : st.scenario === 'drone' ? [PHONE, D, top(MAST, 1.9), top(MAST, 0.06), coreIn]
        : [PHONE, D, satAt(), top(DISH, 0.75), top(DISH, 0.06), coreIn];
    disposeAll(route); route.clear();
    path = new CurvePath<Vector3>();
    for (let i = 1; i < pts.length; i++) {
      const c = new LineCurve3(pts[i - 1], pts[i]); path.add(c);
      const fibre = pts[i - 1].y < 0.1 && pts[i].y < 0.1;
      route.add(new Mesh(new TubeGeometry(c, 1, fibre ? 0.05 : 0.028, 6), new MeshBasicMaterial({ color: fibre ? 0x16181a : col, transparent: !fibre, opacity: fibre ? 1 : 0.6 })));
    }
    loop = st.scenario === 'tower' ? 3 : st.scenario === 'drone' ? 4 : st.orbit === 'leo' ? 5.5 : 11;
    coneMat.color = new Color(col); spotMat.color = new Color(col); fanMat.color = new Color(col); pktMat.color = new Color(col);
    const air = st.scenario !== 'tower', r = air ? radius() : 2.9;
    cone.visible = air;
    cone.scale.set(r, hoverY(), r); cone.position.set(CITY.x, hoverY() / 2, CITY.z);
    spot.scale.setScalar(r); spot.position.x = air ? CITY.x : CITY.x - 0.4; spot.position.z = CITY.z;
    const hub = air ? D : top(TOWER, 2.3), seg: number[] = [];
    phones.forEach((p) => {
      const on = Math.hypot(p.position.x - spot.position.x, p.position.z - spot.position.z) <= r;
      (p.material as MeshLambertMaterial).color.set(on ? col : 0xaab2b6);
      if (on) seg.push(p.position.x, 0.1, p.position.z, hub.x, hub.y, hub.z);
    });
    fan.geometry.dispose(); fan.geometry = new BufferGeometry(); fan.geometry.setAttribute('position', new Float32BufferAttribute(seg, 3));
    const broken = st.scenario !== 'tower';
    tower.rotation.z = broken ? 0.5 : 0;
    tower.traverse((o) => { const m = (o as Mesh).material as MeshLambertMaterial | undefined; m?.color?.set(broken ? 0xc9877f : 0x5a6167); });
    mast.traverse((o) => { const m = (o as Mesh).material as MeshLambertMaterial | undefined; m?.color?.set(st.scenario === 'satellite' ? 0xc9877f : 0x5a6167); });
    sat.position.copy(satAt()); sat.scale.setScalar(1.25);
    labels.drone.hidden = labels.spare.hidden = !air;
    labels.sat.hidden = labels.dish.hidden = st.scenario !== 'satellite';
    labels.mast.hidden = st.scenario === 'tower';
    labels.tower.classList.toggle('bad', broken); labels.mast.classList.toggle('bad', st.scenario === 'satellite');
  }

  const v = new Vector3();
  function put(k: LabelKey, at: Vector3, under = false) {
    const el = labels[k];
    if (el.hidden) return;
    v.copy(at).applyMatrix4(world.matrixWorld).project(cam);
    const W = canvas.clientWidth, half = el.offsetWidth / 2 + 4;
    const x = Math.min(Math.max(((v.x + 1) / 2) * W, half), W - half);
    el.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - v.y) / 2) * canvas.clientHeight).toFixed(1)}px) translate(-50%, ${under ? '6px' : '-100%'})`;
  }

  const A = new Vector3(), B = new Vector3();
  function frame(t: number, dt: number) {
    swapT = Math.min(1, swapT + dt / 3);
    const air = st.scenario !== 'tower', bob = calm() ? 0 : Math.sin(t * 1.6) * 0.04;
    A.set(CITY.x, hoverY() + bob, CITY.z); B.copy(PAD);
    const e = swapT * swapT * (3 - 2 * swapT), arc = Math.sin(e * Math.PI) * 0.8;
    const on = drones[hover], off = drones[1 - hover];
    if (air) {
      on.root.position.lerpVectors(B, A, e); on.root.position.z += arc;
      off.root.position.lerpVectors(A, B, e); off.root.position.z -= arc;
    } else {
      on.root.position.copy(PAD).add(v.set(-0.15, 0, -0.75)); off.root.position.copy(PAD);
    }
    const rate = calm() ? 0 : dt * 28;
    if (air) { on.spin.forEach((p) => { p.rotation.y += rate; }); if (swapT < 1) off.spin.forEach((p) => { p.rotation.y += rate; }); }
    pkts.forEach((m, i) => {
      const p = calm() ? (i + 0.5) / pkts.length : (t / loop + i / pkts.length) % 1;
      path.getPointAt(p, m.position);
    });
    world.rotation.y = yaw;
    cam.position.set(0, 4.4 + dist * 0.14, dist); cam.lookAt(0, 2.75, 0);
    cam.updateMatrixWorld(); world.updateMatrixWorld(true);
    s.gl.render(scene, cam);
    put('phone', v2.set(PHONE.x, 0, PHONE.z), true); if (air) put('tower', v2.set(TOWER.x + 0.1, 0, TOWER.z), true); else put('tower', v2.set(TOWER.x, 2.6, TOWER.z));
    put('mast', v2.set(MAST.x, 2.25, MAST.z)); put('core', v2.set(CORE.x, 0.75, CORE.z));
    put('drone', v2.copy(A).setY(A.y + 0.5)); put('spare', v2.copy(PAD).setY(0), true);
    put('sat', v2.copy(sat.position).setY(sat.position.y + 0.5)); put('dish', v2.set(DISH.x, 0, DISH.z), true);
  }
  const v2 = new Vector3();

  const s = stage(canvas, frame, (w, h) => {
    cam.aspect = w / h;
    dist = Math.max(5.9 / (Math.tan((cam.fov * Math.PI) / 360) * cam.aspect), 14.5);
    cam.updateProjectionMatrix();
  }, (dx) => { yaw = Math.max(-0.9, Math.min(0.9, yaw + dx * 0.006)); });
  build();

  return {
    set(n: SignalState) {
      if (n.swap !== st.swap && swapT >= 1) { hover = 1 - hover; swapT = 0; }
      st = n; build();
    },
    dispose() { s.stop(); disposeAll(scene); },
  };
}

/* ---------- Устройство дрона ---------- */
const APART: Record<Part, [number, number, number]> = {
  battery: [0, 0.75, 0], gnss: [0, 1.25, 0], body: [0, 0, 0], motors: [0, 0.2, 0], props: [0, 0.62, 0],
  radio: [0, -0.45, 0], antenna: [0, -0.8, 0], legs: [0, -0.3, 0],
};
export function createDrone(canvas: HTMLCanvasElement) {
  const scene = new Scene(), cam = new PerspectiveCamera(32, 1, 0.1, 50), d = makeDrone(), pivot = new Group();
  scene.add(pivot); pivot.add(d.root); lights(scene);
  const ring = new Mesh(new TorusGeometry(1.5, 0.008, 6, 80), new MeshBasicMaterial({ color: 0xb9c2bd })); ring.rotation.x = Math.PI / 2; ring.position.y = -1.45; pivot.add(ring);
  const base = new Map<Mesh, number>();
  PARTS.forEach((p) => d.parts[p].traverse((o) => { const m = o as Mesh; if (m.isMesh) base.set(m, (m.material as MeshLambertMaterial).color.getHex()); }));
  let want = 0, now = 0, yaw = 0.6, held = 0, zoom = 6;
  const s = stage(canvas, (_t, dt) => {
    now += (want - now) * Math.min(1, dt * 6);
    PARTS.forEach((p) => { const [x, y, z] = APART[p]; d.parts[p].position.set(x * now, y * now, z * now); });
    held = Math.max(0, held - dt);
    if (!calm() && held === 0) yaw += dt * 0.25;
    if (!calm()) d.spin.forEach((p) => { p.rotation.y += dt * 18 * (1 - now); });
    pivot.rotation.y = yaw;
    const z = zoom * (1 + now * 0.5);
    cam.position.set(0, z * 0.32, z); cam.lookAt(0, 0.05 + now * 0.2, 0);
    s.gl.render(scene, cam);
  }, (w, h) => {
    cam.aspect = w / h;
    zoom = Math.max(1.75 / (Math.tan((cam.fov * Math.PI) / 360) * Math.min(cam.aspect, 1.1)), 5.4);
    cam.updateProjectionMatrix();
  }, (dx) => { yaw += dx * 0.01; held = 3; });
  return {
    explode(x: number) { want = x; },
    pick(p: Part | null) {
      PARTS.forEach((k) => d.parts[k].traverse((o) => {
        const m = o as Mesh; if (!m.isMesh) return;
        const c = new Color(base.get(m)!); if (p && p !== k) c.lerp(new Color(0xe6e9e8), 0.82);
        (m.material as MeshLambertMaterial).color.copy(c);
      }));
    },
    dispose() { s.stop(); disposeAll(scene); },
  };
}
