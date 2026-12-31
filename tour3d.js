/* =================================================================
   MUSICALA · MAQUETA 3D — tour3d.js
   Construye la sede en 3D (Three.js) a partir de SPACES (data.js):
   cada espacio es una losa con muros bajos tipo "casa de muñecas",
   mobiliario simbólico según su tipo y una etiqueta flotante.

   ► Para mover o cambiar un espacio, edita SPACES en data.js: esta
     maqueta, el mapa 2D y el recorrido 360° se actualizan solos.
   ► Ajustes visuales en VIEW3D (alturas, escala, separación de pisos).
================================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

/* ----------------------------------------------------------------
   Ajustes
---------------------------------------------------------------- */
const VIEW3D = {
  scale: 0.1,         // unidades de la grilla → metros 3D
  wallH: 1.15,        // altura de muros (bajos para ver el interior)
  wallT: 0.07,        // grosor de muros
  slabH: 0.12,        // grosor de la losa de cada espacio
  floorSide: 6.5,     // en vista "Todo" los pisos se ubican lado a lado (± este desplazamiento en x)
  flyMs: 1300,        // duración del vuelo de cámara
};

/* Colores 3D por tipo (más saturados que los pastel del mapa 2D) */
const COLORS = {
  'musica': 0x7f9cf0, 'danza-teatro': 0xea7fb6, 'artes-plasticas': 0xb489f0,
  'exploracion': 0x8f7bff, 'recepcion': 0xcfc8ea, 'cafeteria': 0xe9c3dc,
  'oficina': 0xbdb8d8, 'bano': 0xa9dcd0, 'aseo': 0xa9dcd0, 'jardin': 0x8fcf7a,
  'garaje': 0xcfc8bc, 'pasillo': 0xf1e8d8, 'escaleras': 0xb7a6ec,
  'bodega': 0xdccaae, 'balcon': 0xa9d3e8, 'cubierta': 0xb9b1a3, 'entrada': 0x5729ff,
};
const OPEN_TYPES = new Set(['pasillo', 'jardin', 'garaje', 'cubierta', 'balcon', 'entrada']);
const LABEL_TYPES = new Set(['recepcion', 'cafeteria', 'entrada', 'escaleras', 'oficina']);


const S = VIEW3D.scale;
const toX = (gx) => (gx - GRID.w / 2) * S;
const toZ = (gy) => (gy - GRID.h / 2) * S;
const $ = (s) => document.querySelector(s);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ----------------------------------------------------------------
   Escena, cámara, renderizadores
---------------------------------------------------------------- */
const host = $('#scene3d');
const compactView = matchMedia('(max-width: 820px), (max-height: 520px)');
const renderer = new THREE.WebGLRenderer({ antialias: !compactView.matches, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, compactView.matches ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !compactView.matches;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
Object.assign(labelRenderer.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
host.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf3eadc, 60, 120);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 300);
camera.position.set(40, 45, 50);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 4;
controls.maxDistance = 70;
controls.autoRotate = !reduceMotion && !compactView.matches;
controls.autoRotateSpeed = 0.35;

/* Luces cálidas + sombra suave */
scene.add(new THREE.HemisphereLight(0xfff6ea, 0xc9b79c, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(14, 26, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
sun.shadow.bias = -0.0004;
sun.shadow.radius = 4;
scene.add(sun);

/* Suelo que recibe sombras */
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.ShadowMaterial({ opacity: 0.18 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
ground.receiveShadow = true;
scene.add(ground);

/* ----------------------------------------------------------------
   Construcción de la sede
---------------------------------------------------------------- */
const floors = { 1: new THREE.Group(), 2: new THREE.Group() };
floors[1].position.x = -VIEW3D.floorSide;
floors[2].position.x = VIEW3D.floorSide;
scene.add(floors[1], floors[2]);

const pickables = [];          // losas clicables
const records = {};            // id → { space, slab, label, group }
const wallMat = () => new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.9 });

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
}
function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* Base de cada piso (huella completa del edificio) */
[1, 2].forEach((f) => {
  const base = box(GRID.w * S + 0.3, 0.1, GRID.h * S + 0.3, mat(f === 1 ? 0xe8dccb : 0xefe5d6), 0, -0.05, 0);
  floors[f].add(base);
});

function buildSpace(s) {
  const group = new THREE.Group();
  const w = s.w * S, d = s.h * S;
  const cx = toX(s.x + s.w / 2), cz = toZ(s.y + s.h / 2);
  group.position.set(cx, 0, cz);

  const isRoof = s.type === 'cubierta';
  const slabH = isRoof ? 0.25 : VIEW3D.slabH;
  const slab = box(w - 0.08, slabH, d - 0.08,
    mat(COLORS[s.type] ?? 0xdddddd, isRoof ? { transparent: true, opacity: 0.55 } : {}),
    0, slabH / 2, 0);
  slab.userData.id = s.id;
  group.add(slab);
  pickables.push(slab);

  if (!OPEN_TYPES.has(s.type)) addWalls(group, w, d);
  addProps(group, s, w, d);
  floors[s.floor].add(group);

  let label = null;
  if (s.visitable || LABEL_TYPES.has(s.type)) {
    const st = styleOf(s.type);
    const el = document.createElement('button');
    el.className = 't3d-label';
    el.setAttribute('aria-label', s.name);
    const photo = thumbnailOf(s.id);
    el.innerHTML = `<span class="t3d-label__dot" style="background:#${(COLORS[s.type] ?? 0xdddddd).toString(16).padStart(6, '0')}">${st.icon}</span>${shortName(s)}`
      + (photo ? ` <span class="t3d-label__cam" aria-hidden="true">📷</span><span class="t3d-label__thumb"><img src="${photo}" alt="" loading="lazy"></span>` : '');
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => { e.stopPropagation(); stopTour(); select(s.id); });
    label = new CSS2DObject(el);
    label.position.set(0, VIEW3D.wallH + 0.5, 0);
    group.add(label);
  }
  records[s.id] = { space: s, slab, label, group };
}

const shortName = (s) => s.name.split(':')[0].split('/')[0].trim();

function addWalls(g, w, d) {
  const t = VIEW3D.wallT, h = VIEW3D.wallH, m = wallMat();
  const y = h / 2 + VIEW3D.slabH;
  g.add(box(w, h, t, m, 0, y, -d / 2 + t / 2));
  g.add(box(w, h, t, m, 0, y, d / 2 - t / 2));
  g.add(box(t, h, d, m, -w / 2 + t / 2, y, 0));
  g.add(box(t, h, d, m, w / 2 - t / 2, y, 0));
}

/* Mobiliario simbólico por tipo (formas simples, sin texturas) */
function addProps(g, s, w, d) {
  const y0 = VIEW3D.slabH;
  const dark = mat(0x3a3340, { roughness: 0.5 });
  const wood = mat(0xc8a27a);
  const add = (m) => (g.add(m), m);

  switch (s.type) {
    case 'musica': {
      add(box(1.4, 0.75, 0.55, dark, -w / 2 + 1.0, y0 + 0.375, -d / 2 + 0.55));          // piano
      add(box(0.6, 0.45, 0.35, dark, -w / 2 + 1.0, y0 + 0.225, -d / 2 + 1.2));           // banca
      const n = Math.max(2, Math.min(6, Math.floor(w / 0.9)));
      for (let i = 0; i < n; i++) {                                                     // sillas + atriles
        const x = -w / 2 + 0.8 + i * ((w - 1.6) / Math.max(1, n - 1));
        add(box(0.42, 0.45, 0.42, mat(0x5729ff), x, y0 + 0.225, d / 2 - 1.0));
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), dark)).position.set(x, y0 + 0.5, d / 2 - 1.6);
      }
      break;
    }
    case 'danza-teatro': {
      add(box(w - 0.6, 1.0, 0.04, mat(0xdff3fb, { metalness: 0.6, roughness: 0.1 }), 0, y0 + 0.7, -d / 2 + 0.12)); // espejo
      add(box(w - 0.8, 0.05, 0.05, wood, 0, y0 + 0.95, -d / 2 + 0.35));                    // barra
      add(box(w * 0.5, 0.02, d * 0.4, mat(0xd8746a), 0, y0 + 0.01, d * 0.1));              // tapete escénico
      break;
    }
    case 'artes-plasticas': {
      add(box(w * 0.55, 0.08, 0.9, wood, 0, y0 + 0.72, -d * 0.15));
      add(box(w * 0.55, 0.08, 0.9, wood, 0, y0 + 0.72, d * 0.2));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
        add(box(0.06, 0.72, 0.06, wood, a * w * 0.25, y0 + 0.36, -d * 0.15 + b * 0.35));
        add(box(0.06, 0.72, 0.06, wood, a * w * 0.25, y0 + 0.36, d * 0.2 + b * 0.35));
      });
      const easel = add(box(0.7, 0.9, 0.05, mat(0xffffff), w / 2 - 0.7, y0 + 0.9, d / 2 - 0.7));
      easel.rotation.x = -0.2;
      break;
    }
    case 'exploracion': {
      [0x5729ff, 0x0c41c4, 0xe98b7b, 0x9fd394, 0xf6cf74].forEach((c, i) => {
        const a = (i / 5) * Math.PI * 2;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 20), mat(c)))
          .position.set(Math.cos(a) * w * 0.25, y0 + 0.09, Math.sin(a) * d * 0.22);
      });
      break;
    }
    case 'recepcion': {
      add(box(w * 0.45, 0.95, 0.5, mat(0xfffaf2), 0, y0 + 0.475, -d * 0.1));
      add(box(w * 0.45, 0.05, 0.6, wood, 0, y0 + 0.97, -d * 0.1));
      add(box(1.6, 0.4, 0.6, mat(0x0c41c4), -w * 0.25, y0 + 0.2, d * 0.3));              // sofá de espera
      break;
    }
    case 'cafeteria': {
      [[-0.25, -0.2], [0.2, 0.2]].forEach(([a, b]) =>
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 20), wood)).position.set(a * w, y0 + 0.75, b * d));
      break;
    }
    case 'oficina': {
      add(box(1.4, 0.75, 0.7, wood, 0, y0 + 0.375, 0));
      add(box(0.5, 0.35, 0.05, dark, 0, y0 + 0.95, -0.15));
      break;
    }
    case 'escaleras': {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        add(box(w - 0.3, 0.14 * (i + 1), d / steps, mat(0xe4d8ef), 0, y0 + 0.07 * (i + 1), d / 2 - (i + 0.5) * (d / steps)));
      }
      break;
    }
    case 'jardin': {
      const n = Math.max(1, Math.round((w * d) / 6));
      for (let i = 0; i < n; i++) {
        const x = (Math.sin(i * 12.9 + s.x) * 0.5) * (w - 0.8);
        const z = (Math.cos(i * 7.3 + s.y) * 0.5) * (d - 0.8);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.6, 8), wood)).position.set(x, y0 + 0.3, z);
        const crown = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), mat(0x6fb35a, { flatShading: true })));
        crown.position.set(x, y0 + 0.85, z);
        crown.castShadow = true;
      }
      break;
    }
  }
}

SPACES.forEach(buildSpace);

/* ----------------------------------------------------------------
   Pisos: Todo / Piso 1 / Piso 2
---------------------------------------------------------------- */
let floorMode = 'all';
const FLOOR_LAYOUT = {
  all: { x1: -VIEW3D.floorSide, x2: VIEW3D.floorSide, op1: 1, op2: 1 },
  1:   { x1: 0, x2: VIEW3D.floorSide * 2, op1: 1, op2: 0 },
  2:   { x1: -VIEW3D.floorSide * 2, x2: 0, op1: 0, op2: 1 },
};
const floorAnim = { ...FLOOR_LAYOUT.all };

function setFloorOpacity(f, op) {
  floors[f].visible = op > 0.02;
  floors[f].traverse((o) => {
    if (!o.isMesh || !o.material || o.material.isShadowMaterial) return;
    const m = o.material;
    if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity;
    m.transparent = op < 1 || m.userData.baseOpacity < 1;
    m.opacity = m.userData.baseOpacity * op;
    m.depthWrite = op > 0.5;
  });
  Object.values(records).forEach((r) => {
    if (r.space.floor === f && r.label) r.label.element.classList.toggle('is-dim', op < 0.6);
  });
}

function setFloorMode(mode, { fly = true } = {}) {
  floorMode = mode;
  document.querySelectorAll('.t3d-seg__btn').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.floor === mode);
    button.setAttribute('aria-pressed', String(button.dataset.floor === mode));
  });
  tween(floorAnim, FLOOR_LAYOUT[mode], 700, () => {
    floors[1].position.x = floorAnim.x1;
    floors[2].position.x = floorAnim.x2;
    setFloorOpacity(1, floorAnim.op1);
    setFloorOpacity(2, floorAnim.op2);
  });
  if (fly) overview();
}

/* ----------------------------------------------------------------
   Animaciones (tween simple sobre propiedades numéricas)
---------------------------------------------------------------- */
const tweens = new Set();
function tween(obj, to, ms, onUpdate) {
  const from = {};
  Object.keys(to).forEach((k) => (from[k] = obj[k]));
  const t = { obj, from, to, ms: reduceMotion ? 1 : ms, start: performance.now(), onUpdate };
  [...tweens].forEach((o) => { if (o.obj === obj) tweens.delete(o); });
  tweens.add(t);
  return t;
}
function stepTweens(now) {
  tweens.forEach((t) => {
    const k = Math.min(1, (now - t.start) / t.ms);
    const e = ease(k);
    Object.keys(t.to).forEach((p) => (t.obj[p] = t.from[p] + (t.to[p] - t.from[p]) * e));
    t.onUpdate?.();
    if (k >= 1) tweens.delete(t);
  });
}

/* Vuelo de cámara: anima posición y objetivo */
const camState = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0 };
function flyTo(pos, target, ms = VIEW3D.flyMs) {
  Object.assign(camState, {
    px: camera.position.x, py: camera.position.y, pz: camera.position.z,
    tx: controls.target.x, ty: controls.target.y, tz: controls.target.z,
  });
  tween(camState, { px: pos.x, py: pos.y, pz: pos.z, tx: target.x, ty: target.y, tz: target.z }, ms, () => {
    camera.position.set(camState.px, camState.py, camState.pz);
    controls.target.set(camState.tx, camState.ty, camState.tz);
  });
}

/* Encuadra lo visible: ambos pisos (más ancho) o uno solo */
function overview(ms) {
  const both = floorMode === 'all';
  const aspect = innerWidth / innerHeight;
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // Medio ancho / medio alto de lo que debe verse (metros), con margen
  const halfW = both ? (aspect < 1 ? 17 : 13) : (aspect < 1 ? 8.5 : 6.5);
  const halfH = compactView.matches && aspect > 1 ? 14 : 11;
  const reach = Math.max(halfH / tanV, halfW / (tanV * aspect)) * 1.15;
  controls.maxDistance = Math.max(70, reach + 1);
  // Al encuadrar ambos pisos en vertical, la cámara puede quedar más allá de la niebla.
  scene.fog.near = Math.max(60, reach + 18);
  scene.fog.far = scene.fog.near + 60;
  const dir = new THREE.Vector3(aspect < 1 ? 0.12 : 0.35, 0.9, 0.62).normalize();
  if (compactView.matches && both && aspect < 1) {
    // Evita que las esquinas de los dos pisos queden fuera del encuadre.
    dir.x = 0;
    dir.normalize();
  }
  flyTo(dir.multiplyScalar(reach), new THREE.Vector3(0, 0, 0.5), ms);
}

function focusSpace(s) {
  const r = records[s.id];
  // Posición final (el piso puede estar aún deslizándose)
  const c = r.group.position.clone();
  c.x += FLOOR_LAYOUT[floorMode][s.floor === 1 ? 'x1' : 'x2'];
  const size = Math.max(s.w, s.h) * S;
  const mobile = innerWidth < 720 && innerHeight > 520;
  const dist = size * 1.9 + 6;
  const dir = new THREE.Vector3(0.45, 1.0, 0.8).normalize();
  // Desplaza el encuadre para que la ficha no tape el salón:
  // en escritorio la ficha está a la derecha; en móvil, abajo.
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const fwd = new THREE.Vector3(-dir.x, 0, -dir.z).normalize();
  const shift = mobile ? fwd.multiplyScalar(-dist * 0.22) : right.multiplyScalar(dist * 0.2);
  const target = c.clone().add(new THREE.Vector3(0, 0.4, 0)).add(shift);
  flyTo(target.clone().add(dir.multiplyScalar(dist)), target);
}

/* ----------------------------------------------------------------
   Selección + ficha
---------------------------------------------------------------- */
let selected = null;
let hovered = null;

function highlight(id, on, color = 0x000000) {
  needsRender = true;
  const r = records[id];
  if (!r) return;
  r.slab.material.emissive.setHex(on ? color : 0x000000);
  r.slab.material.emissiveIntensity = on ? 0.35 : 0;
}

function select(id, { fromTour = false } = {}) {
  const s = SPACES.find((x) => x.id === id);
  if (!s) return;
  if (selected) { highlight(selected, false); records[selected].label?.element.classList.remove('is-active'); }
  selected = id;
  highlight(id, true, 0x5729ff);
  records[id].label?.element.classList.add('is-active');
  controls.autoRotate = false;
  hideHint();

  const needed = String(s.floor);
  if ((compactView.matches || floorMode !== 'all') && floorMode !== needed) setFloorMode(needed, { fly: false });
  focusSpace(s);
  showCard(s, fromTour);
  history.replaceState(null, '', '#' + id);
}

function deselect() {
  if (selected) { highlight(selected, false); records[selected].label?.element.classList.remove('is-active'); }
  selected = null;
  $('#ctaVisit').href = visitContact('la sede');
  $('#card').hidden = true;
  history.replaceState(null, '', location.pathname);
}

function showCard(s, fromTour) {
  const st = styleOf(s.type);
  const hex = '#' + (COLORS[s.type] ?? 0xdddddd).toString(16).padStart(6, '0');
  $('#cardIcon').innerHTML = st.icon;
  $('#cardIcon').style.background = hex;
  $('#cardKicker').textContent = `${st.label} · ${s.floor === 1 ? 'Primer' : 'Segundo'} piso`;
  $('#cardName').textContent = s.name;
  roomLinks($('#modelLinks'), s.id, new URL('tour3d.html#' + s.id, location.href).href);
  $('#ctaVisit').href = visitContact(s.name);
  $('#cardDesc').textContent = s.description || '';

  const rows = [];
  if (s.area) rows.push(['Área', s.area]);
  if (s.capacity) rows.push(['Capacidad', s.capacity]);
  if (s.use) rows.push(['Uso', s.use, true]);
  $('#cardData').innerHTML = rows.map(([k, v, full]) =>
    `<div class="${full ? 'full' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');

  $('#cardChips').innerHTML = (s.equipment || []).map((e) => `<li>${e}</li>`).join('');

  const actions = [];
  if (VISIT_SCENES.has(s.id)) actions.push(`<a class="btn btn--primary btn--small" href="tour360.html?scene=${s.id}">Ver en fotos</a>`);
  if (s.visitable) actions.push(`<a class="btn btn--ghost btn--small" href="index.html#${s.id}">Ver en el mapa</a>`);
  $('#cardActions').innerHTML = actions.join('');

  const photos = photosOf(s.id);
  $('#cardMedia').hidden = !photos.length;
  $('#cardThumbs').innerHTML = '';
  if (photos.length) {
    function showPhoto(src) {
      $('#cardImg').src = src;
      $('#cardImg').alt = `${s.name} · ${photoLabel(src)}`;
      $('#cardMedia figcaption').textContent = photoLabel(src) + ' · toca para ampliar';
    }
    showPhoto(photos[0]);
    if (photos.length > 1) photos.forEach((src, i) => {
      const b = document.createElement('button');
      b.className = i === 0 ? 'is-active' : '';
      b.innerHTML = `<img src="${src}" alt="Foto ${i + 1}">`;
      b.addEventListener('click', () => {
        showPhoto(src);
        $('#cardThumbs').querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      });
      $('#cardThumbs').appendChild(b);
    });
  }

  $('#cardTour').hidden = !fromTour;
  $('#card').hidden = false;
}

/* ----------------------------------------------------------------
   Visor de fotos (lightbox)
---------------------------------------------------------------- */
let lb = { list: [], i: 0, name: '' };
function openLightbox() {
  const s = SPACES.find((x) => x.id === selected);
  if (!s) return;
  const list = photosOf(s.id);
  lb = { list, i: Math.max(0, list.indexOf($('#cardImg').getAttribute('src'))), name: s.name };
  stopTour();
  showLb();
  $('#lightbox').hidden = false;
}
function showLb() {
  const src = lb.list[lb.i];
  const original = RESTORED_PHOTOS.get(src);
  $('#lbImg').src = src;
  $('#lbImg').alt = lb.name;
  $('#lbCap').textContent = lb.list.length > 1 ? `${lb.name} · ${lb.i + 1}/${lb.list.length}` : lb.name;
  if (original) {
    const link = originalLink(original);
    link.style.color = 'inherit';
    $('#lbCap').append(' · ' + photoLabel(src) + ' · ', link);
  }
  $('#lbPrev').hidden = $('#lbNext').hidden = lb.list.length < 2;
}
const lbMove = (d) => { lb.i = (lb.i + d + lb.list.length) % lb.list.length; showLb(); };
const closeLightbox = () => { $('#lightbox').hidden = true; };

/* ----------------------------------------------------------------
   Capa de evacuación (según el plano de evacuación y seguridad)
---------------------------------------------------------------- */
const safety = { on: false, groups: {}, arrows: [] };
const ICONS = { extintor: '🧯', botiquin: '✚', salida: '⇥', encuentro: '⛶' };

function buildSafety() {
  [1, 2].forEach((f) => {
    // Materiales por piso: setFloorOpacity cambia su opacidad de forma independiente
    const routeMat = new THREE.MeshBasicMaterial({ color: 0x22c063 });
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x0f7a3c });
    const g = new THREE.Group();
    g.visible = false;
    const y = VIEW3D.slabH + 0.18;
    SAFETY[f].route.forEach((line) => {
      const pts = line.map(([x, z]) => new THREE.Vector3(toX(x), y, toZ(z)));
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.07, 8, false), routeMat));
      // Flechas que avanzan por la ruta (indican el sentido de salida)
      const n = Math.max(3, Math.round(curve.getLength() / 2.2));
      for (let i = 0; i < n; i++) {
        const a = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 12), arrowMat);
        g.add(a);
        safety.arrows.push({ mesh: a, curve, offset: i / n });
      }
    });
    SAFETY[f].items.forEach((it) => {
      const el = document.createElement('div');
      el.className = `t3d-marker t3d-marker--${it.kind}`;
      el.title = it.label;
      el.setAttribute('aria-label', it.label);
      el.setAttribute('role', 'img');
      el.innerHTML = `<i>${ICONS[it.kind]}</i>${it.label}`;
      const o = new CSS2DObject(el);
      o.position.set(toX(it.x), VIEW3D.wallH + 0.3, toZ(it.y));
      g.add(o);
      if (it.kind === 'extintor') {
        const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0xe23b3b }));
        ext.position.set(toX(it.x), VIEW3D.slabH + 0.25, toZ(it.y));
        g.add(ext);
      }
    });
    // Punto de encuentro: círculo verde en la calle
    if (f === 1) {
      const meet = SAFETY[1].items.find((i) => i.kind === 'encuentro');
      const disc = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.3, 40), new THREE.MeshBasicMaterial({ color: 0x22c063, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(toX(meet.x), 0.03, toZ(meet.y));
      g.add(disc);
    }
    floors[f].add(g);
    safety.groups[f] = g;
  });
}

function stepSafety(now) {
  if (!safety.on) return;
  const t = (now / 6000) % 1;
  const tan = new THREE.Vector3();
  safety.arrows.forEach((a) => {
    const u = (a.offset + t) % 1;
    a.mesh.position.copy(a.curve.getPointAt(u));
    a.curve.getTangentAt(u, tan);
    a.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  });
}

function setSafety(on) {
  needsRender = true;
  safety.on = on;
  document.body.classList.toggle('is-safety', on);
  $('#safetyBtn').setAttribute('aria-pressed', String(on));
  $('#safetyLegend').hidden = !on;
  Object.values(safety.groups).forEach((g) => (g.visible = on));
}

/* Picking con el puntero (distingue clic de arrastre) */
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let downAt = null;

function pickAt(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  ptr.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const visible = pickables.filter((m) => {
    const f = records[m.userData.id].space.floor;
    return floors[f].visible && (floorMode === 'all' || String(f) === floorMode);
  });
  const hit = ray.intersectObjects(visible, false)[0];
  return hit ? hit.object.userData.id : null;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  controls.autoRotate = false;
  hideHint();
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
  const id = pickAt(e);
  stopTour();
  const s = id && SPACES.find((x) => x.id === id);
  if (s && s.type !== 'cubierta') select(id); else deselect();
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const id = pickAt(e);
  if (id === hovered) return;
  if (hovered && hovered !== selected) highlight(hovered, false);
  hovered = id && SPACES.find((x) => x.id === id)?.type !== 'cubierta' ? id : null;
  if (hovered && hovered !== selected) highlight(hovered, true, 0x0c41c4);
  renderer.domElement.style.cursor = hovered ? 'pointer' : '';
});

/* ----------------------------------------------------------------
   Recorrido guiado
---------------------------------------------------------------- */
let tourTimer = null, tourIndex = 0, tourStart = 0;

function startTour() {
  stopTour();
  closeList();
  $('#tourBtn').textContent = '❚❚ Pausar recorrido';
  $('#tourBtn').classList.add('is-active');
  tourIndex = 0;
  tourStepGo();
}
function tourStepGo() {
  const id = TOUR_SEQUENCE[tourIndex];
  select(id, { fromTour: true });
  $('#tourStep').textContent = `Parada ${tourIndex + 1} de ${TOUR_SEQUENCE.length}`;
  tourStart = performance.now();
  tourTimer = setTimeout(() => {
    tourIndex++;
    if (tourIndex >= TOUR_SEQUENCE.length) { stopTour(); deselect(); setFloorMode(compactView.matches ? '1' : 'all'); return; }
    tourStepGo();
  }, CONFIG.tourStepMs);
}
function stopTour() {
  if (!tourTimer) return;
  clearTimeout(tourTimer);
  tourTimer = null;
  $('#tourBtn').textContent = '▶ Recorrido guiado';
  $('#tourBtn').classList.remove('is-active');
  $('#cardTour').hidden = true;
}

/* ----------------------------------------------------------------
   Lista lateral y leyenda
---------------------------------------------------------------- */
function buildList() {
  const cont = $('#listItems');
  cont.innerHTML = '';
  [1, 2].forEach((f) => {
    const h = document.createElement('p');
    const items = SPACES.filter((s) => s.floor === f && (s.visitable || LABEL_TYPES.has(s.type)));
    h.className = 't3d-group';
    h.innerHTML = `<span>${f === 1 ? 'Primer piso' : 'Segundo piso'}</span><small>${items.length} espacios</small>`;
    cont.appendChild(h);
    items.forEach((s) => {
      const st = styleOf(s.type);
      const hex = '#' + (COLORS[s.type] ?? 0xdddddd).toString(16).padStart(6, '0');
      const photo = thumbnailOf(s.id);
      const [title, sub] = s.name.split(':').map((t) => t.trim());
      const b = document.createElement('button');
      b.className = 't3d-item';
      b.style.setProperty('--tint', hex);
      b.innerHTML = `
        <span class="t3d-item__media">
          ${photo ? `<img src="${photo}" alt="" loading="lazy">` : ''}
          <span class="t3d-item__icon">${st.icon}</span>
        </span>
        <span class="t3d-item__text">
          <span class="t3d-item__name">${title}</span>
          <span class="t3d-item__sub">${sub || st.label}</span>
          ${s.area ? `<span class="t3d-item__area">${s.area}</span>` : ''}
        </span>
        <span class="t3d-item__go" aria-hidden="true">›</span>`;
      b.addEventListener('click', () => { stopTour(); closeList(); select(s.id); });
      cont.appendChild(b);
    });
  });
}
function openList() { $('#listPanel').hidden = false; $('#listOverlay').hidden = false; }
function closeList() { $('#listPanel').hidden = true; $('#listOverlay').hidden = true; }

function buildLegend() {
  $('#legend').innerHTML = [
    ['musica', 'Música'], ['danza-teatro', 'Danza y teatro'], ['artes-plasticas', 'Artes plásticas'],
    ['exploracion', 'Exploración'], ['recepcion', 'Atención'], ['jardin', 'Zonas verdes'],
  ].map(([t, n]) => `<span><i style="background:#${COLORS[t].toString(16)}"></i>${n}</span>`).join('');
}

let hintHidden = false;
function hideHint() { if (!hintHidden) { hintHidden = true; $('#hint').classList.add('is-hidden'); } }

/* ----------------------------------------------------------------
   Eventos de interfaz
---------------------------------------------------------------- */
document.querySelectorAll('.t3d-seg__btn').forEach((b) =>
  b.addEventListener('click', () => { stopTour(); deselect(); setFloorMode(b.dataset.floor); }));
$('#tourBtn').addEventListener('click', () => (tourTimer ? stopTour() : startTour()));
$('#tourStop').addEventListener('click', stopTour);
$('#resetBtn').addEventListener('click', () => { stopTour(); deselect(); overview(); });
$('#listBtn').addEventListener('click', openList);
$('#safetyBtn').addEventListener('click', () => { stopTour(); setSafety(!safety.on); deselect(); overview(); });
$('#cardMedia').addEventListener('click', openLightbox);
$('#lbClose').addEventListener('click', closeLightbox);
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });
$('#lbPrev').addEventListener('click', () => lbMove(-1));
$('#lbNext').addEventListener('click', () => lbMove(1));
$('#ctaVisit').href = `https://wa.me/${SEDE.whatsapp}?text=${encodeURIComponent('¡Hola Musicala! Vi la visita virtual y quiero agendar una visita a la sede.')}`;
$('#listClose').addEventListener('click', closeList);
$('#listOverlay').addEventListener('click', closeList);
$('#cardClose').addEventListener('click', () => { stopTour(); deselect(); overview(); });
addEventListener('keydown', (e) => {
  if (!$('#lightbox').hidden) {
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') lbMove(-1);
    if (e.key === 'ArrowRight') lbMove(1);
    return;
  }
  if (e.key === 'Escape') { stopTour(); closeList(); deselect(); overview(); }
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, compactView.matches ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
  needsRender = true;
  if (selected) focusSpace(records[selected].space);
  else overview(300);
});

/* ----------------------------------------------------------------
   Bucle + arranque
---------------------------------------------------------------- */
// Reservar espacio para los controles y conservar las etiquetas que caben al girar.
const labels = Object.values(records).filter(r => r.label);
const projected = new THREE.Vector3();
function arrangeLabels() {
  const occupied = [];
  const compact = compactView.matches;
  for (const {label, space} of labels) {
    const el = label.element;
    if (!compact || (selected === space.id && !safety.on)) {
      el.style.visibility = '';
      continue;
    }
    projected.setFromMatrixPosition(label.matrixWorld).project(camera);
    const x = (projected.x + 1) * innerWidth / 2;
    const y = (1 - projected.y) * innerHeight / 2;
    const half = el.offsetWidth / 2 + 2;
    const fits = String(space.floor) === floorMode || floorMode === 'all';
    const hidden = (safety.on && compact) || !fits || x < half || x > innerWidth - half || y < 84 || y > innerHeight - 88 ||
      occupied.some(other => Math.abs(other.x - x) < other.half + half && Math.abs(other.y - y) < 40);
    el.style.visibility = hidden ? 'hidden' : '';
    if (!hidden) occupied.push({x, y, half});
  }
}

let needsRender = true;
controls.addEventListener('change', () => { needsRender = true; });
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const animating = tweens.size > 0;
  stepTweens(now);
  stepSafety(now);
  if (tourTimer) $('#tourProgress').style.width = Math.min(100, ((now - tourStart) / CONFIG.tourStepMs) * 100) + '%';
  controls.update();
  if (!needsRender && !animating && !safety.on) return;
  needsRender = false;
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  arrangeLabels();
}

buildList();
buildLegend();
buildSafety();
controls.target.set(0, 0, 0);
requestAnimationFrame((t) => {
  frame(t);
  $('#loader').classList.add('is-done');
  const deep = location.hash.slice(1);
  if (compactView.matches) {
    setFloorMode(String(records[deep]?.space?.floor || 1), { fly: false });
    $('#hint').textContent = 'Gira con un dedo · Acerca con dos';
  }
  if (Object.hasOwn(records, deep)) select(deep);
  else overview(compactView.matches ? 650 : 2200);
});
