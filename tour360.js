/* =================================================================
   MUSICALA · RECORRIDO 360° / FOTOGRÁFICO
   Visor (Pannellum) para "ir pasando" de un espacio a otro.

   Cada espacio usa la mejor imagen disponible:
   1. Panorámica 360° real  → assets/360/<id>.jpg (equirectangular 2:1,
      mínimo 2000 px de ancho). Se puede girar 360°.
   2. Foto real del espacio  → assets/fotos/ (PHOTOS en data.js). Se
      muestra como panorámica parcial: se puede mirar alrededor dentro
      de la foto, con un leve efecto de profundidad.
   3. Si no hay ninguna      → tarjeta ilustrada "Foto en camino".

   CÓMO AÑADIR UNA 360° REAL
   - Con un celular: Google Street View / cámara en modo "Photo Sphere",
     o con una cámara 360. Exporta en formato equirectangular 2:1.
   - Guárdala como assets/360/<id>.jpg y añade su archivo a PANORAMAS.
================================================================= */
'use strict';

/* Centro de cada espacio en la grilla del plano (mismas unidades que data.js).
   Se usa para orientar las flechas y para el mini-plano. */
const NODES = {
  // --- Primer piso ---
  entrada:          { floor:1, title:'Entrada',                    c:[39.5,219] },
  recepcion:        { floor:1, title:'Recepción',                  c:[25.5,195] },
  'pasillo-central':{ floor:1, title:'Pasillo central',            c:[40.5,89]  },
  'salon-1':        { floor:1, title:'Salón 1 · Danza y Teatro',   c:[76.5,192.5] },
  'salon-2':        { floor:1, title:'Salón 2 · Artes plásticas',  c:[76.5,144] },
  'salon-3':        { floor:1, title:'Salón 3 · Muestras',         c:[76.5,93]  },
  'salon-4':        { floor:1, title:'Salón 4 · Música',           c:[76.5,53]  },
  'salon-5':        { floor:1, title:'Salón 5 · Música',           c:[81,17.5]  },
  'salon-6':        { floor:1, title:'Salón 6 · Artes plásticas',  c:[14.5,127.5] },
  cafeteria:        { floor:1, title:'Cafetería',                  c:[14.5,87.5] },
  oficina:          { floor:1, title:'Oficina administrativa',     c:[14.5,30.5] },
  'escaleras-p1':   { floor:1, title:'Escaleras',                  c:[9,156.5]  },
  // --- Segundo piso ---
  'escaleras-p2':   { floor:2, title:'Escaleras',                  c:[9,155]    },
  'pasillo-p2':     { floor:2, title:'Pasillo',                    c:[41.5,170.5] },
  'salon-10':       { floor:2, title:'Salón 10 · Música',          c:[25.5,124] },
  'salon-9':        { floor:2, title:'Salón 9 · Danza y Teatro',   c:[76.5,142.5] },
  'salon-8':        { floor:2, title:'Salón 8 · Música',           c:[76,195]   },
  'salon-7':        { floor:2, title:'Salón 7 · Exploración',      c:[18.5,199.5] },
};

/* Conexiones entre espacios (por dónde se puede "pasar"). Bidireccional. */
const LINKS = [
  ['entrada','recepcion'],
  ['recepcion','pasillo-central'],
  ['pasillo-central','oficina'],
  ['pasillo-central','cafeteria'],
  ['pasillo-central','salon-6'],
  ['pasillo-central','salon-5'],
  ['pasillo-central','salon-4'],
  ['pasillo-central','salon-3'],
  ['pasillo-central','salon-2'],
  ['pasillo-central','salon-1'],
  ['pasillo-central','escaleras-p1'],
  ['escaleras-p1','escaleras-p2'],
  ['escaleras-p2','pasillo-p2'],
  ['pasillo-p2','salon-10'],
  ['pasillo-p2','salon-9'],
  ['pasillo-p2','salon-8'],
  ['pasillo-p2','salon-7'],
];

/* Orden del recorrido automático */
const AUTO_SEQUENCE = ['entrada', 'recepcion', 'pasillo-central', 'salon-1', 'salon-2', 'salon-3', 'salon-4',
  'salon-5', 'salon-6', 'cafeteria', 'oficina', 'escaleras-p1', 'escaleras-p2', 'salon-10', 'salon-9', 'salon-8', 'salon-7'];
const AUTO_MS = 7000;

const urlScene = new URLSearchParams(location.search).get('scene');
const FIRST_SCENE = Object.hasOwn(NODES, urlScene) ? urlScene : 'entrada';

/* Ajustes finos por escena para panorámicas 360 reales (grados a sumar a sus flechas) */
const yawOffset = {
  // 'recepcion': 90,
};

/* ----------------------------------------------------------------
   Grafo de vecinos
---------------------------------------------------------------- */
const neighbors = {};
Object.keys(NODES).forEach((id) => (neighbors[id] = new Set()));
LINKS.forEach(([a, b]) => { neighbors[a]?.add(b); neighbors[b]?.add(a); });

const spaceOf = (id) => SPACES.find((s) => s.id === id);
const isStairJump = (a, b) => a.startsWith('escaleras') && b.startsWith('escaleras');

/* Dirección en el plano de A hacia B (grados; 0 = norte del plano) */
function yawTo(a, b) {
  const [ax, ay] = NODES[a].c, [bx, by] = NODES[b].c;
  return Math.atan2(bx - ax, -(by - ay)) * 180 / Math.PI;
}
function doorText(from, to) {
  if (isStairJump(from, to)) return NODES[to].floor === 2 ? 'Subir al 2.º piso' : 'Bajar al 1.er piso';
  return NODES[to].title;
}
/* Flecha de pantalla según la dirección en el plano */
function arrowFor(from, to) {
  if (isStairJump(from, to)) return NODES[to].floor === 2 ? '⤴' : '⤵';
  const d = ((yawTo(from, to) % 360) + 360) % 360;
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][Math.round(d / 45) % 8];
}

/* ----------------------------------------------------------------
   Imágenes: 360 real → foto real → tarjeta ilustrada
---------------------------------------------------------------- */
function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

const PANORAMAS = { recepcion: 'recepcion.png' };

async function resolveScene(id) {
  const panorama = PANORAMAS[id];
  if (panorama) {
    const img = await loadImage(`assets/360/${panorama}`);
    // Solo se considera 360 real si es equirectangular 2:1 y con buena resolución
    if (img && img.naturalWidth >= 2000 && Math.abs(img.naturalWidth / img.naturalHeight - 2) < 0.05) {
      return { kind: 'pano', url: img.src };
    }
  }
  const photo = photosOf(id)[0];
  if (photo) {
    const img = await loadImage(photo);
    // Fotos muy pequeñas o franjas delgadas: se enmarcan a su tamaño real en vez de estirarlas (se verían borrosas)
    if (img && (Math.max(img.naturalWidth, img.naturalHeight) < 700 || Math.min(img.naturalWidth, img.naturalHeight) < 500)) {
      return { kind: 'photo', url: framedPhoto(img), w: 1600, h: 1000, small: true };
    }
    if (img) return { kind: 'photo', url: photo, w: img.naturalWidth, h: img.naturalHeight };
  }
  return { kind: 'card', url: illustratedCard(id), w: 1200, h: 1200 };
}

/* Tarjeta ilustrada para espacios sin foto todavía */
/* Foto pequeña enmarcada sobre una versión desenfocada de sí misma */
function framedPhoto(img) {
  const w = 1600, h = 1000;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  // Fondo: la foto ampliada y desenfocada
  ctx.filter = 'blur(40px) brightness(.8) saturate(1.1)';
  const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.2;
  ctx.drawImage(img, (w - img.naturalWidth * cover) / 2, (h - img.naturalHeight * cover) / 2,
    img.naturalWidth * cover, img.naturalHeight * cover);
  ctx.filter = 'none';
  // Foto nítida: como máximo 2x su tamaño original
  const scale = Math.min(2, (w * 0.62) / img.naturalWidth, (h * 0.62) / img.naturalHeight);
  const fw = img.naturalWidth * scale, fh = img.naturalHeight * scale;
  const fx = (w - fw) / 2, fy = (h - fh) / 2;
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(fx - 14, fy - 14, fw + 28, fh + 28, 22); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.beginPath(); ctx.roundRect(fx, fy, fw, fh, 12); ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, fx, fy, fw, fh);
  ctx.restore();
  return cv.toDataURL('image/jpeg', 0.9);
}

function illustratedCard(id) {
  const s = spaceOf(id);
  const w = 1200, h = 1200;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const tint = getComputedStyle(document.documentElement).getPropertyValue(`--type-${s?.type}`).trim() || '#f3e3cf';
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, tint); g.addColorStop(1, '#fbf7f0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Notas musicales decorativas
  ctx.fillStyle = 'rgba(58,51,64,.08)';
  ctx.font = '220px Fraunces, Georgia, serif';
  ['♪', '♫', '♩', '♬'].forEach((n, i) => ctx.fillText(n, 120 + i * 380, 300 + (i % 2) * 420));
  ctx.fillStyle = '#3a3340';
  ctx.textAlign = 'center';
  // Título en dos líneas ("Salón 9" / "Danza y Teatro") para que quepa en celular
  const [l1, l2] = NODES[id].title.split(' · ');
  ctx.font = '700 96px Fraunces, Georgia, serif';
  ctx.fillText(l1, w / 2, h / 2 - (l2 ? 50 : 0));
  if (l2) { ctx.font = '600 60px Fraunces, Georgia, serif'; ctx.fillText(l2, w / 2, h / 2 + 30); }
  ctx.fillStyle = '#7a7280';
  ctx.font = '800 34px Nunito, sans-serif';
  ctx.fillText('Foto en camino', w / 2, h / 2 + 110);
  return cv.toDataURL('image/jpeg', 0.85);
}

/* ----------------------------------------------------------------
   Configuración de cada escena para Pannellum
---------------------------------------------------------------- */
const sceneInfo = {};

function buildScene(id, res) {
  const doors = [...neighbors[id]];
  if (res.kind === 'pano') {
    return {
      type: 'equirectangular', panorama: res.url, hfov: 105,
      hotSpots: doors.map((to) => hotspot(id, to, yawTo(id, to) + (yawOffset[id] || 0), -4)),
    };
  }
  // Foto plana mostrada como panorámica parcial (campo de visión típico de un celular)
  const landscape = res.w >= res.h;
  const haov = landscape ? 78 : 60;
  const vaov = Math.min(110, haov * (res.h / res.w));
  // Las puertas se reparten sobre la parte baja de la foto, ordenadas según su dirección en el plano
  const sorted = doors.slice().sort((a, b) => relYaw(id, a) - relYaw(id, b));
  const span = haov * 0.62;
  return {
    type: 'equirectangular', panorama: res.url,
    haov, vaov, vOffset: 0,
    minYaw: -haov / 2, maxYaw: haov / 2, minPitch: -vaov / 2, maxPitch: vaov / 2,
    avoidShowingBackground: true,
    // Zoom limitado: nunca ampliar la foto más de ~1.4x su resolución real
    hfov: Math.max(maxSharpHfov(res, haov), Math.min(haov * 0.8, 70)),
    minHfov: maxSharpHfov(res, haov), maxHfov: haov,
    yaw: -haov * 0.12,
    // Con muchas puertas (pasillos) solo se usa la barra inferior, para no saturar la foto
    hotSpots: sorted.length > 4 ? [] : sorted.map((to, i) => {
      const yaw = sorted.length === 1 ? 0 : -span / 2 + (span * i) / (sorted.length - 1);
      return hotspot(id, to, yaw, -vaov * 0.08);
    }),
  };
}
/* Campo de visión mínimo (zoom máximo) con el que la foto aún se ve nítida */
function maxSharpHfov(res, haov) {
  const screenPx = innerWidth * Math.min(devicePixelRatio || 1, 2);
  const pxPerDeg = res.w / haov;
  return Math.min(haov, Math.max(30, screenPx / (pxPerDeg * 1.4)));
}

/* Dirección relativa en (-180, 180]: ordena las puertas de izquierda a derecha */
const relYaw = (a, b) => ((((yawTo(a, b) + 180) % 360) + 360) % 360) - 180;

function hotspot(from, to, yaw, pitch) {
  return {
    pitch, yaw, type: 'scene', sceneId: to,
    cssClass: 't360-hs',
    createTooltipFunc: (div) => {
      div.innerHTML = `<span class="t360-hs__arrow">${arrowFor(from, to)}</span><span class="t360-hs__txt">${doorText(from, to)}</span>`;
    },
  };
}

/* ----------------------------------------------------------------
   Inicialización
---------------------------------------------------------------- */
let viewer = null;
let current = FIRST_SCENE;
const $ = (s) => document.querySelector(s);

async function init() {
  const ids = Object.keys(NODES);
  const resolved = await Promise.all(ids.map((id) => resolveScene(id)));
  const scenes = {};
  ids.forEach((id, i) => {
    sceneInfo[id] = resolved[i];
    scenes[id] = buildScene(id, resolved[i]);
  });

  viewer = pannellum.viewer('pano', {
    default: {
      firstScene: FIRST_SCENE,
      sceneFadeDuration: 900,
      autoLoad: true,
      showControls: false,
      compass: false,
      backgroundColor: [0.98, 0.97, 0.94],
    },
    scenes,
  });

  viewer.on('scenechange', (id) => updateUI(id));
  // En vertical el visor ajusta el ángulo al cargar. Centrar después el mostrador.
  viewer.on('load', () => {
    if (current === 'recepcion' && innerWidth < 720) viewer.setYaw(18, false);
  });
  viewer.on('mousedown', hideHint);
  viewer.on('touchstart', hideHint);
  updateUI(FIRST_SCENE);
  buildList(NODES[FIRST_SCENE].floor);
  startIdleDrift();
}

/* Movimiento suave de cámara para que la foto "respire" */
let driftDir = 1, driftTimer = null;
function startIdleDrift() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  clearInterval(driftTimer);
  driftTimer = setInterval(() => {
    if (!viewer || document.hidden) return;
    const cfg = viewer.getConfig();
    if (sceneInfo[current]?.kind === 'pano') return;
    const lim = (cfg.haov || 60) / 2 - viewer.getHfov() / 2;
    if (lim <= 1) return;
    const y = viewer.getYaw();
    if (y > lim - 1) driftDir = -1;
    if (y < -lim + 1) driftDir = 1;
    viewer.setYaw(y + driftDir * 0.12, false);
  }, 40);
}

/* ----------------------------------------------------------------
   Interfaz: ficha, puertas, mini-plano, lista
---------------------------------------------------------------- */
function goTo(id) {
  if (!viewer || id === current) return;
  viewer.loadScene(id);
}

function updateUI(id) {
  current = id;
  const n = NODES[id], s = spaceOf(id), st = styleOf(s?.type);
  const info = sceneInfo[id];
  history.replaceState(null, '', `?scene=${id}`);

  $('#sceneFloor').textContent = `${n.floor === 1 ? 'Primer' : 'Segundo'} piso`;
  $('#infoIcon').innerHTML = st.icon;
  $('#infoIcon').style.background = colorOf(s || { type: 'pasillo' });
  const original = RESTORED_PHOTOS.get(info.url);
  $('#infoKicker').textContent = [st.label, original ? photoLabel(info.url) : s?.area].filter(Boolean).join(' · ');
  $('#infoName').textContent = s?.name || n.title;
  $('#infoDesc').textContent = s?.description || '';
  roomLinks($('#photoLinks'), id, location.href);
  if (original) $('#photoLinks').prepend(originalLink(original));
  $('#infoBadge').textContent = info.kind === 'pano' ? '360°' : info.kind === 'photo' ? (original ? 'HD' : 'Foto real') : 'Próximamente';
  $('#infoBadge').dataset.kind = info.kind;
  $('#backdrop').style.backgroundImage = `url("${info.url}")`;

  // Puertas
  const doors = $('#doors');
  doors.innerHTML = '';
  [...neighbors[id]].sort((a, b) => relYaw(id, a) - relYaw(id, b)).forEach((to) => {
    const photo = sceneInfo[to]?.kind === 'card' ? null : sceneInfo[to]?.url;
    const b = document.createElement('button');
    b.className = 't360-door';
    b.innerHTML = `
      <span class="t360-door__img" style="${photo ? `background-image:url('${photo}')` : `background:${colorOf(spaceOf(to) || { type: 'pasillo' })}`}">
        <span class="t360-door__arrow">${arrowFor(id, to)}</span>
      </span>
      <span class="t360-door__txt">${doorText(id, to)}</span>`;
    b.addEventListener('click', () => { stopAuto(); goTo(to); });
    doors.appendChild(b);
  });

  drawMiniMap(id);
  document.querySelectorAll('#listPanel .panel__tab').forEach((t) =>
    t.classList.toggle('is-active', Number(t.dataset.flr) === n.floor));
  buildList(n.floor);
}

/* Mini-plano en SVG: piso actual, espacio actual y a dónde se puede pasar */
function drawMiniMap(id) {
  const floor = NODES[id].floor;
  const near = neighbors[id];
  const rects = SPACES.filter((s) => s.floor === floor).map((s) => {
    const node = NODES[s.id];
    const cls = s.id === id ? 'is-here' : near.has(s.id) ? 'is-door' : node ? 'is-node' : '';
    return `<rect x="${s.x + 0.6}" y="${s.y + 0.6}" width="${s.w - 1.2}" height="${s.h - 1.2}" rx="2.5"
      class="${cls}" style="--c:${colorOf(s)}" ${node ? `data-go="${s.id}"` : ''}><title>${s.name}</title></rect>`;
  }).join('');
  const [cx, cy] = NODES[id].c;
  $('#miniMap').innerHTML = `
    <svg viewBox="-2 -2 ${GRID.w + 4} ${GRID.h + 4}" role="img" aria-label="Plano del ${floor === 1 ? 'primer' : 'segundo'} piso">
      ${rects}
      <circle cx="${cx}" cy="${cy}" r="5" class="t360-map__you"/>
      <circle cx="${cx}" cy="${cy}" r="5" class="t360-map__pulse"/>
    </svg>
    <figcaption>${floor === 1 ? '1.er' : '2.º'} piso · estás aquí</figcaption>`;
  $('#miniMap').querySelectorAll('[data-go]').forEach((r) =>
    r.addEventListener('click', () => { stopAuto(); goTo(r.dataset.go); }));
}

function buildList(floor = 1) {
  const cont = $('#listItems');
  cont.innerHTML = '';
  Object.entries(NODES)
    .filter(([, n]) => n.floor === floor)
    .forEach(([id, n]) => {
      const info = sceneInfo[id];
      const b = document.createElement('button');
      b.className = 't360-item' + (id === current ? ' is-current' : '');
      const thumb = info && info.kind !== 'card' ? `background-image:url('${info.url}')` : `background:${colorOf(spaceOf(id) || { type: 'pasillo' })}`;
      const tag = !info ? '' : info.kind === 'pano' ? '360°' : info.kind === 'photo' ? (RESTORED_PHOTOS.has(info.url) ? 'HD · IA' : 'Foto') : 'Pronto';
      b.innerHTML = `<span class="t360-item__img" style="${thumb}"></span>
        <span class="t360-item__name">${n.title}</span>
        <span class="t360-item__tag" data-kind="${info?.kind}">${tag}</span>`;
      b.addEventListener('click', () => { stopAuto(); goTo(id); closeList(); });
      cont.appendChild(b);
    });
}

function openList() { $('#listPanel').hidden = false; $('#listOverlay').hidden = false; }
function closeList() { $('#listPanel').hidden = true; $('#listOverlay').hidden = true; }

/* ----------------------------------------------------------------
   Recorrido automático
---------------------------------------------------------------- */
let autoTimer = null;
function startAuto() {
  $('#autoBtn').classList.add('is-active');
  $('#autoBtn').innerHTML = '❚❚<span class="txt"> Pausar</span>';
  let i = Math.max(0, AUTO_SEQUENCE.indexOf(current));
  const step = () => {
    goTo(AUTO_SEQUENCE[i]);
    i = (i + 1) % AUTO_SEQUENCE.length;
    autoTimer = setTimeout(step, AUTO_MS);
  };
  if (current === AUTO_SEQUENCE[i]) i = (i + 1) % AUTO_SEQUENCE.length;
  autoTimer = setTimeout(step, 400);
}
function stopAuto() {
  if (!autoTimer && !$('#autoBtn').classList.contains('is-active')) return;
  clearTimeout(autoTimer);
  autoTimer = null;
  $('#autoBtn').classList.remove('is-active');
  $('#autoBtn').innerHTML = '▶<span class="txt"> Recorrido automático</span>';
}

let hintHidden = false;
function hideHint() { if (!hintHidden) { hintHidden = true; $('#hint').classList.add('is-hidden'); } }

$('#autoBtn').addEventListener('click', () => ($('#autoBtn').classList.contains('is-active') ? stopAuto() : startAuto()));
$('#listBtn').addEventListener('click', openList);
$('#listClose').addEventListener('click', closeList);
$('#listOverlay').addEventListener('click', closeList);
document.querySelectorAll('#listPanel .panel__tab').forEach((t) =>
  t.addEventListener('click', () => {
    document.querySelectorAll('#listPanel .panel__tab').forEach((x) => x.classList.remove('is-active'));
    t.classList.add('is-active');
    buildList(Number(t.dataset.flr));
  }));
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeList(); });

document.addEventListener('DOMContentLoaded', init);
