/* =================================================================
   MUSICALA · VISITA VIRTUAL — app.js
   Recorrido navegable (mapa 2.5D superior) + vista simulada de salones.

   CÓMO ESTÁ ORGANIZADO ESTE ARCHIVO
   1.  CONFIG       → ajustes generales (velocidad, tiempos, ids clave)
   2.  SPACES       → TODA la información de los espacios (edita aquí)
   3.  TYPE_STYLES  → etiqueta + ícono por tipo de espacio
   4.  SCENES       → escenas SVG del interior de cada tipo de salón
   5.  Estado y referencias al DOM
   6.  Render del plano y de la lista de espacios
   7.  Movimiento del visitante (teclado / táctil)
   8.  Ficha de espacio (modal)
   9.  Vista interior del salón
   10. Cambio de piso
   11. Recorrido automático
   12. Navegación general / inicio
   13. Init

   ► La grilla virtual mide GRID.w x GRID.h "unidades". Cada espacio se
     ubica con x, y (esquina superior izquierda), width y height EN ESAS
     UNIDADES. Para mover un salón, cambia esos cuatro números.
================================================================= */

/* Secciones 1–3 (CONFIG, SPACES, TYPE_STYLES) viven en data.js */

/* ----------------------------------------------------------------
   4. SCENES — interior simulado por tipo de salón (SVG sencillo)
   Sólo se usan para espacios visitables.
---------------------------------------------------------------- */
const SCENE_MUSICA = `
<svg viewBox="0 0 400 240" role="img" aria-label="Salón de música">
  <rect x="0" y="170" width="400" height="70" fill="#f1e7d6"/>
  <rect x="0" y="0" width="400" height="170" fill="#eef6fb"/>
  <!-- ventana -->
  <rect x="36" y="34" width="70" height="60" rx="6" fill="#dcefff" stroke="#bcd9e8" stroke-width="3"/>
  <path d="M71 34v60M36 64h70" stroke="#bcd9e8" stroke-width="3"/>
  <!-- notas -->
  <g fill="#6db7c9"><circle cx="150" cy="55" r="6"/><rect x="155" y="30" width="3" height="26"/></g>
  <g fill="#e98b7b"><circle cx="190" cy="75" r="6"/><rect x="195" y="50" width="3" height="26"/></g>
  <!-- piano -->
  <rect x="120" y="120" width="150" height="60" rx="6" fill="#3a3340"/>
  <rect x="124" y="124" width="142" height="22" rx="3" fill="#fff"/>
  <g fill="#3a3340"><rect x="134" y="124" width="6" height="14"/><rect x="150" y="124" width="6" height="14"/><rect x="176" y="124" width="6" height="14"/><rect x="192" y="124" width="6" height="14"/><rect x="208" y="124" width="6" height="14"/><rect x="234" y="124" width="6" height="14"/></g>
  <rect x="150" y="180" width="90" height="44" fill="#2c2630"/>
  <!-- atril -->
  <path d="M310 180v-46" stroke="#9a8f7e" stroke-width="4"/>
  <rect x="292" y="96" width="48" height="34" rx="4" fill="#fff" stroke="#9a8f7e" stroke-width="3" transform="rotate(-8 316 113)"/>
  <path d="M298 168h24" stroke="#9a8f7e" stroke-width="4"/>
</svg>`;

const SCENE_DANZA = `
<svg viewBox="0 0 400 240" role="img" aria-label="Salón de danza y teatro">
  <rect x="0" y="170" width="400" height="70" fill="#efe0db"/>
  <rect x="0" y="0" width="400" height="170" fill="#fbeef0"/>
  <!-- cortina / escenario -->
  <path d="M0 0h70c0 60-20 80-20 120V0z" fill="#e98b7b" opacity=".55"/>
  <path d="M400 0h-70c0 60 20 80 20 120V0z" fill="#e98b7b" opacity=".55"/>
  <!-- espejo -->
  <rect x="40" y="40" width="60" height="110" rx="30" fill="#eaf6f8" stroke="#cfe1e6" stroke-width="4"/>
  <!-- barra de danza -->
  <path d="M250 120h120" stroke="#caa37a" stroke-width="6" stroke-linecap="round"/>
  <path d="M262 120v40M358 120v40" stroke="#caa37a" stroke-width="6"/>
  <!-- figura danzando -->
  <g stroke="#3a3340" stroke-width="6" stroke-linecap="round" fill="none">
    <circle cx="180" cy="70" r="12" fill="#3a3340" stroke="none"/>
    <path d="M180 84v44"/><path d="M180 128l-22 34M180 128l24 30"/><path d="M180 96l-30-8M180 96l34 14"/>
  </g>
</svg>`;

const SCENE_ARTES = `
<svg viewBox="0 0 400 240" role="img" aria-label="Taller de artes plásticas">
  <rect x="0" y="170" width="400" height="70" fill="#efe6cf"/>
  <rect x="0" y="0" width="400" height="170" fill="#fff7e6"/>
  <!-- caballete con lienzo -->
  <path d="M70 200l28-110M150 200l-28-110M86 150h48" stroke="#b08a5a" stroke-width="5" stroke-linecap="round"/>
  <rect x="78" y="60" width="66" height="60" rx="4" fill="#fff" stroke="#d8c39a" stroke-width="4"/>
  <path d="M88 100c10-22 24-22 34 0" stroke="#6db7c9" stroke-width="5" fill="none"/>
  <circle cx="110" cy="80" r="8" fill="#f2a65a"/>
  <!-- mesa con materiales -->
  <rect x="230" y="120" width="130" height="14" rx="4" fill="#caa37a"/>
  <rect x="240" y="134" width="10" height="56" fill="#b08a5a"/><rect x="340" y="134" width="10" height="56" fill="#b08a5a"/>
  <!-- paleta -->
  <path d="M250 118c-18 0-30-10-30-22s14-18 30-18 28 8 28 18-4 12-14 12-12 10-14 10z" fill="#f4e3c2" stroke="#d8c39a" stroke-width="3"/>
  <circle cx="240" cy="84" r="4" fill="#e98b7b"/><circle cx="252" cy="78" r="4" fill="#6db7c9"/><circle cx="264" cy="84" r="4" fill="#7fc08a"/>
  <!-- vaso con pinceles -->
  <rect x="312" y="92" width="22" height="28" rx="3" fill="#dcefff" stroke="#bcd9e8" stroke-width="3"/>
  <path d="M318 92V66M326 92V72M332 92V70" stroke="#b08a5a" stroke-width="4" stroke-linecap="round"/>
</svg>`;

const SCENE_EXPLORACION = `
<svg viewBox="0 0 400 240" role="img" aria-label="Espacio de exploración artística">
  <rect x="0" y="170" width="400" height="70" fill="#e2efdc"/>
  <rect x="0" y="0" width="400" height="170" fill="#f1f9ee"/>
  <!-- móvil colgante -->
  <path d="M120 0v40M80 40h80M80 40v18M160 40v18M120 58v18" stroke="#9bbf90" stroke-width="3" fill="none"/>
  <circle cx="80" cy="64" r="8" fill="#f2a65a"/><circle cx="160" cy="64" r="8" fill="#6db7c9"/><polygon points="120,76 130,94 110,94" fill="#e98b7b"/>
  <!-- cubos y cojines flexibles -->
  <rect x="60" y="130" width="50" height="50" rx="8" fill="#fbe6b6" stroke="#e8cf90" stroke-width="3"/>
  <rect x="120" y="150" width="40" height="40" rx="8" fill="#f7d6cf" stroke="#e9b6ab" stroke-width="3"/>
  <ellipse cx="250" cy="178" rx="46" ry="22" fill="#cfe6f2" stroke="#aed2e6" stroke-width="3"/>
  <ellipse cx="320" cy="166" rx="36" ry="20" fill="#d4ecd0" stroke="#aed8a8" stroke-width="3"/>
</svg>`;

const SCENE_DEFAULT = `
<svg viewBox="0 0 400 240" role="img" aria-label="Espacio">
  <rect x="0" y="170" width="400" height="70" fill="#efe9dc"/>
  <rect x="0" y="0" width="400" height="170" fill="#f6f1e7"/>
  <rect x="150" y="40" width="100" height="70" rx="6" fill="#dcefff" stroke="#bcd9e8" stroke-width="4"/>
  <path d="M200 40v70M150 75h100" stroke="#bcd9e8" stroke-width="4"/>
</svg>`;

const SCENES = {
  'musica': SCENE_MUSICA,
  'danza-teatro': SCENE_DANZA,
  'artes-plasticas': SCENE_ARTES,
  'exploracion': SCENE_EXPLORACION,
};
const sceneOf = (type) => SCENES[type] || SCENE_DEFAULT;

/* ----------------------------------------------------------------
   5. ESTADO + REFERENCIAS AL DOM
---------------------------------------------------------------- */
const byId = (id) => SPACES.find((s) => s.id === id);
const $ = (sel) => document.querySelector(sel);

const state = {
  floor: 1,
  pos: { x: 39, y: 219 },    // posición del visitante en unidades (arranca en la entrada)
  keys: new Set(),           // teclas / direcciones activas
  near: null,                // espacio cercano actual
  presenting: false,
  presentIndex: 0,
  presentTimer: null,
  reduceMotion: false,
  lastTime: 0,
  running: false,
};

const dom = {
  body: document.body,
  home: $('#home'),
  app: $('#app'),
  viewport: $('#viewport'),
  floor1: $('#floor1'),
  floor2: $('#floor2'),
  avatar: $('#avatar'),
  floorLabel: $('#floorLabel'),
  floorToggleLabel: $('#floorToggleLabel'),
  enterPrompt: $('#enterPrompt'),
  enterPromptName: $('#enterPromptName'),
  panel: $('#panel'),
  panelList: $('#panelList'),
  overlay: $('#overlay'),
  sheet: $('#sheet'),
  room: $('#room'),
  roomName: $('#roomName'),
  roomScene: $('#roomScene'),
  roomCaption: $('#roomCaption'),
  presentBtn: $('#presentationBtn'),
  presentBanner: $('#presentBanner'),
  presentName: $('#presentName'),
  presentDesc: $('#presentDesc'),
  presentStep: $('#presentStep'),
  reduceMotion: $('#reduceMotion'),
};

/* ----------------------------------------------------------------
   6. RENDER DEL PLANO Y DE LA LISTA
---------------------------------------------------------------- */
/* En pantallas anchas el plano se gira 90° (entrada a la izquierda) para
   aprovechar el ancho. Los datos siguen en coordenadas de la grilla; aquí
   solo se transforma la posición en pantalla. */
const wideQuery = matchMedia('(min-aspect-ratio: 5/4)');
const isWide = () => wideQuery.matches;

/* Rectángulo en fracción del plano según la orientación */
function rectOf(x, y, w, h) {
  if (!isWide()) return { left: x / GRID.w, top: y / GRID.h, width: w / GRID.w, height: h / GRID.h };
  return { left: (GRID.h - y - h) / GRID.h, top: x / GRID.w, width: h / GRID.h, height: w / GRID.w };
}

function buildFloors() {
  dom.body.dataset.orient = isWide() ? 'wide' : 'tall';
  buildFloor(dom.floor1, 1);
  buildFloor(dom.floor2, 2);
}

function buildFloor(container, floorNum) {
  container.innerHTML = '';
  SPACES.filter((s) => s.floor === floorNum).forEach((s) => {
    const el = document.createElement('button');
    el.className = `space space--${s.type}`;
    if (s.visitable) el.classList.add('space--visitable');
    el.dataset.id = s.id;
    const r = rectOf(s.x, s.y, s.w, s.h);
    el.style.left = `${r.left * 100}%`;
    el.style.top = `${r.top * 100}%`;
    el.style.width = `${r.width * 100}%`;
    el.style.height = `${r.height * 100}%`;
    el.style.setProperty('--tint', colorOf(s));
    el.setAttribute('aria-label', `${s.name}. ${s.use}.`);
    el.title = s.area ? `${s.name} · ${s.area}` : s.name;

    const st = styleOf(s.type);
    const [title, sub] = s.name.split(':').map((t) => t.trim());
    // Foto real de fondo en salones y espacios de atención
    const photo = s.visitable || s.type === 'recepcion' || s.type === 'cafeteria' ? thumbnailOf(s.id) : null;
    el.innerHTML = `
      ${photo ? `<span class="space__thumb" style="background-image:url('${photo}')"></span>` : ''}
      <span class="space__badges"></span>
      <span class="space__body">
        ${s.type !== 'pasillo' ? `<span class="space__icon">${st.icon}</span>` : ''}
        <span class="space__text">
          <span class="space__name">${title}</span>
          ${sub ? `<span class="space__sub">${sub}</span>` : ''}
          ${s.blocked
            ? '<span class="space__meta">No transitable</span>'
            : s.area ? `<span class="space__meta">${s.area}</span>` : ''}
        </span>
      </span>
      ${s.visitable ? '<span class="space__cta">Ver salón →</span>' : ''}
    `;
    el.addEventListener('click', () => openSheet(s.id));
    container.appendChild(el);
  });
}

function renderPanel(floorNum) {
  dom.panelList.innerHTML = '';
  SPACES.filter((s) => s.floor === floorNum)
    .filter((s) => s.type !== 'pasillo')   // los pasillos no se listan
    .forEach((s) => {
      const card = document.createElement('button');
      card.className = 'spacecard';
      card.innerHTML = `
        <span class="spacecard__swatch" style="background:${colorOf(s)}">${styleOf(s.type).icon}</span>
        <span>
          <span class="spacecard__name">${s.name}</span><br>
          <span class="spacecard__use">${s.use}</span>
        </span>`;
      card.addEventListener('click', () => {
        closePanel();
        gotoSpace(s.id);
        openSheet(s.id);
      });
      dom.panelList.appendChild(card);
    });
}

/* Posiciona el avatar según state.pos */
function placeAvatar() {
  const r = rectOf(state.pos.x, state.pos.y, 0, 0);
  dom.avatar.style.left = `${r.left * 100}%`;
  dom.avatar.style.top = `${r.top * 100}%`;
}

/* ----------------------------------------------------------------
   7. MOVIMIENTO DEL VISITANTE
---------------------------------------------------------------- */
const KEY_MAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

function onKeyDown(e) {
  if (dom.app.hidden) return;
  if (e.code === 'Enter' && state.near) { triggerNear(); e.preventDefault(); return; }
  if (e.code === 'Escape') { closeAllModals(); return; }
  const dir = KEY_MAP[e.code];
  if (dir) { state.keys.add(dir); e.preventDefault(); }
}
function onKeyUp(e) {
  const dir = KEY_MAP[e.code];
  if (dir) state.keys.delete(dir);
}

/* Botones del dpad (mantener presionado) */
function bindDpad() {
  document.querySelectorAll('[data-move]').forEach((btn) => {
    const dir = btn.dataset.move;
    const press = (e) => { e.preventDefault(); state.keys.add(dir); };
    const release = (e) => { e.preventDefault(); state.keys.delete(dir); };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  });
}

/* ¿La posición (x,y) cae dentro de algún espacio bloqueado del piso actual? */
function hitsBlocked(x, y) {
  return SPACES.some((s) =>
    s.floor === state.floor && s.blocked &&
    x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h);
}

/* Bucle de animación */
function loop(time) {
  if (!state.running) return;
  const dt = Math.min((time - state.lastTime) / 1000, 0.05);
  state.lastTime = time;

  if (!state.presenting && !modalOpen()) {
    let dx = 0, dy = 0;
    if (state.keys.has('up')) dy -= 1;
    if (state.keys.has('down')) dy += 1;
    if (state.keys.has('left')) dx -= 1;
    if (state.keys.has('right')) dx += 1;
    // Plano girado: las flechas siguen la pantalla, no la grilla
    if (isWide()) [dx, dy] = [dy, -dx];

    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      const step = CONFIG.speed * dt;
      const r = CONFIG.avatarRadius;
      // Movemos cada eje por separado para deslizar contra los bordes/bloqueos
      let nx = clamp(state.pos.x + (dx / len) * step, r, GRID.w - r);
      let ny = clamp(state.pos.y + (dy / len) * step, r, GRID.h - r);
      if (!hitsBlocked(nx, state.pos.y)) state.pos.x = nx;
      if (!hitsBlocked(state.pos.x, ny)) state.pos.y = ny;
      placeAvatar();
      updateNear();
    }
  }
  requestAnimationFrame(loop);
}
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function startLoop() {
  if (state.running) return;
  state.running = true;
  state.lastTime = performance.now();
  requestAnimationFrame(loop);
}

/* Detecta el espacio bajo el visitante (el más pequeño = el más específico) */
function updateNear() {
  const here = SPACES
    .filter((s) => s.floor === state.floor && s.type !== 'pasillo')
    .filter((s) => state.pos.x > s.x && state.pos.x < s.x + s.w &&
                   state.pos.y > s.y && state.pos.y < s.y + s.h)
    .sort((a, b) => (a.w * a.h) - (b.w * b.h))[0] || null;

  if (here?.id === state.near?.id) return;
  state.near = here;

  // Resaltado visual
  document.querySelectorAll('.space.is-near').forEach((el) => el.classList.remove('is-near'));
  if (here) {
    const el = currentFloorEl().querySelector(`[data-id="${here.id}"]`);
    el?.classList.add('is-near');
  }

  // Botón flotante "Entrar / Cambiar de piso"
  if (here && (here.visitable || here.type === 'escaleras')) {
    dom.enterPromptName.textContent = here.type === 'escaleras' ? '' : here.name;
    dom.enterPrompt.firstChild.textContent =
      here.type === 'escaleras' ? 'Cambiar de piso ' : 'Entrar a ';
    dom.enterPrompt.hidden = false;
  } else {
    dom.enterPrompt.hidden = true;
  }
}

/* Acción al pulsar Enter o el botón flotante */
function triggerNear() {
  if (!state.near) return;
  if (state.near.type === 'escaleras') toggleFloor();
  else if (state.near.visitable) enterRoom(state.near.id);
}

/* ----------------------------------------------------------------
   8. FICHA DE ESPACIO (modal)
---------------------------------------------------------------- */
function openSheet(id) {
  const s = byId(id);
  if (!s) return;
  const st = styleOf(s.type);

  $('#sheetIcon').innerHTML = st.icon;
  $('#sheetIcon').style.background = colorOf(s);
  $('#sheetName').textContent = s.name;
  $('#sheetFloor').textContent = `${s.floor === 1 ? 'Primer' : 'Segundo'} piso · ${st.label}`;
  $('#sheetDesc').textContent = s.description;
  roomLinks($('#roomLinks'), id, new URL('index.html#' + id, location.href).href);
  if (VISIT_SCENES.has(id)) {
    const gallery = document.createElement('a');
    gallery.href = 'tour360.html?scene=' + id;
    gallery.textContent = 'Ver en fotos';
    $('#roomLinks').prepend(gallery);
  }
  const photo = photosOf(s.id)[0];
  const original = RESTORED_PHOTOS.get(photo);
  if (original) $('#roomLinks').prepend(originalLink(original, photoLabel(photo) + ' · Ver original'));
  $('#sheetPhoto').hidden = !photo;
  if (photo) { $('#sheetPhoto').src = photo; $('#sheetPhoto').alt = `Foto de ${s.name}`; }

  // Datos (uso, área, capacidad)
  const rows = [];
  rows.push(dataRow('Uso principal', s.use, true));
  rows.push(dataRow('Área aproximada', s.area || 'Por confirmar con planos'));
  if (s.capacity) rows.push(dataRow('Capacidad sugerida', s.capacity));
  $('#sheetData').innerHTML = rows.join('');

  // Dotación
  const eqWrap = $('#sheetEquipmentWrap');
  if (s.equipment && s.equipment.length) {
    eqWrap.hidden = false;
    $('#sheetEquipment').innerHTML = s.equipment.map((e) => `<li>${e}</li>`).join('');
  } else {
    eqWrap.hidden = true;
  }

  // Botones
  const gotoBtn = $('#gotoBtn');
  const enterBtn = $('#enterBtn');
  gotoBtn.dataset.id = s.id;
  enterBtn.dataset.id = s.id;
  gotoBtn.disabled = !!s.blocked;
  enterBtn.disabled = !s.visitable;
  enterBtn.textContent = s.visitable ? 'Entrar' : 'Solo informativo';

  dom.sheet.hidden = false;
}
function dataRow(dt, dd, full) {
  return `<div class="row${full ? ' row--full' : ''}"><dt>${dt}</dt><dd>${dd}</dd></div>`;
}
function closeSheet() { dom.sheet.hidden = true; }

/* ----------------------------------------------------------------
   9. VISTA INTERIOR DEL SALÓN
---------------------------------------------------------------- */
function enterRoom(id) {
  const s = byId(id);
  if (!s || !s.visitable) return;
  closeSheet();
  dom.roomName.textContent = s.name;
  dom.roomScene.innerHTML = sceneOf(s.type);
  dom.roomCaption.textContent =
    `${s.use}.` + (s.capacity ? ` Capacidad sugerida: ${s.capacity}.` : '') +
    (s.area ? ` Área aproximada: ${s.area}.` : '');
  dom.room.hidden = false;
}
function closeRoom() { dom.room.hidden = true; }

/* ----------------------------------------------------------------
   10. CAMBIO DE PISO
---------------------------------------------------------------- */
function setFloor(floorNum, placeAtStairs = true) {
  state.floor = floorNum;
  dom.floor1.hidden = floorNum !== 1;
  dom.floor2.hidden = floorNum !== 2;
  dom.floorLabel.textContent = floorNum === 1 ? 'Primer piso' : 'Segundo piso';
  dom.floorToggleLabel.textContent = floorNum === 1 ? 'Subir' : 'Bajar';

  if (placeAtStairs) {
    const stairs = SPACES.find((s) => s.type === 'escaleras' && s.floor === floorNum);
    if (stairs) state.pos = centerOf(stairs);
  }
  placeAvatar();
  state.near = null;
  updateNear();
}
function toggleFloor() { setFloor(state.floor === 1 ? 2 : 1); }
function currentFloorEl() { return state.floor === 1 ? dom.floor1 : dom.floor2; }
const centerOf = (s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });

/* Mueve al visitante a un espacio (cambiando de piso si hace falta) y lo resalta */
function gotoSpace(id) {
  const s = byId(id);
  if (!s) return;
  if (s.floor !== state.floor) setFloor(s.floor, false);
  state.pos = centerOf(s);
  placeAvatar();
  updateNear();

  // Parpadeo de resaltado
  const el = currentFloorEl().querySelector(`[data-id="${id}"]`);
  if (el && !state.reduceMotion) {
    el.classList.add('is-highlight');
    setTimeout(() => el.classList.remove('is-highlight'), 1400);
  }
}

/* ----------------------------------------------------------------
   11. MODO PRESENTACIÓN
---------------------------------------------------------------- */
function startPresentation() {
  if (state.presenting) return;
  closeAllModals();
  closePanel();
  state.presenting = true;
  state.presentIndex = 0;
  dom.body.dataset.presenting = 'true';
  dom.presentBtn?.classList.add('is-active');
  dom.presentBanner.hidden = false;
  presentStep();
}
function presentStep() {
  if (!state.presenting) return;
  const id = TOUR_SEQUENCE[state.presentIndex];
  const s = byId(id);
  if (s) {
    gotoSpace(id);
    dom.presentName.textContent = s.name;
    dom.presentDesc.textContent = s.description;
    dom.presentStep.textContent = `${state.presentIndex + 1} / ${TOUR_SEQUENCE.length}`;
  }
  state.presentTimer = setTimeout(() => {
    state.presentIndex++;
    if (state.presentIndex >= TOUR_SEQUENCE.length) { stopPresentation(); return; }
    presentStep();
  }, CONFIG.tourStepMs);
}
function stopPresentation() {
  state.presenting = false;
  clearTimeout(state.presentTimer);
  dom.body.dataset.presenting = 'false';
  dom.presentBtn?.classList.remove('is-active');
  dom.presentBanner.hidden = true;
}
function togglePresentation() {
  state.presenting ? stopPresentation() : startPresentation();
}

/* ----------------------------------------------------------------
   12. NAVEGACIÓN GENERAL / PANEL / INICIO
---------------------------------------------------------------- */
function enterApp(startId) {
  dom.body.dataset.screen = 'app';
  dom.app.hidden = false;
  setFloor(1, false);
  const start = byId(startId) || byId(CONFIG.receptionId);
  state.pos = centerOf(start);
  placeAvatar();
  updateNear();
  startLoop();
}
function goHome() {
  history.replaceState(null, '', location.pathname);
  state.running = false;
  state.keys.clear();
  stopPresentation();
  closeAllModals();
  closePanel();
  dom.app.hidden = true;
  dom.body.dataset.screen = 'home';
}
function openPanel(floorNum = state.floor) {
  setPanelTab(floorNum);
  dom.panel.hidden = false;
  dom.overlay.hidden = false;
}
function closePanel() { dom.panel.hidden = true; dom.overlay.hidden = true; }
function togglePanel() { dom.panel.hidden ? openPanel() : closePanel(); }
function setPanelTab(floorNum) {
  document.querySelectorAll('.panel__tab').forEach((t) =>
    t.classList.toggle('is-active', Number(t.dataset.panelFloor) === floorNum));
  renderPanel(floorNum);
}

function modalOpen() { return !dom.sheet.hidden || !dom.room.hidden; }
function closeAllModals() { closeSheet(); closeRoom(); }

function setReduceMotion(on) {
  state.reduceMotion = on;
  dom.body.dataset.reduceMotion = on ? 'true' : 'false';
  dom.reduceMotion.checked = on;
}

/* ----------------------------------------------------------------
   13. INIT — conecta todos los botones
---------------------------------------------------------------- */
function init() {
  buildFloors();
  placeAvatar();
  bindDpad();

  // Botones con data-action (delegación)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    switch (action) {
      case 'start-tour': enterApp(CONFIG.startSpaceId); break;
      case 'open-map': enterApp(CONFIG.receptionId); break;
      case 'go-home': goHome(); break;
      case 'toggle-floor': toggleFloor(); break;
      case 'go-reception': gotoSpace(CONFIG.receptionId); break;
      case 'toggle-presentation': togglePresentation(); break;
      case 'stop-presentation': stopPresentation(); break;
      case 'toggle-panel': togglePanel(); break;
      case 'close-sheet': closeSheet(); break;
      case 'goto-space': closeSheet(); gotoSpace(btn.dataset.id); break;
      case 'enter-space': enterRoom(btn.dataset.id); break;
      case 'close-room': closeRoom(); break;
    }
  });

  // Pestañas del panel
  document.querySelectorAll('.panel__tab').forEach((t) =>
    t.addEventListener('click', () => setPanelTab(Number(t.dataset.panelFloor))));

  // Botón flotante "Entrar / Cambiar de piso"
  dom.enterPrompt.addEventListener('click', triggerNear);

  // Cerrar panel al tocar el fondo
  dom.overlay.addEventListener('click', closePanel);

  // Reducir movimiento
  dom.reduceMotion.addEventListener('change', (e) => setReduceMotion(e.target.checked));

  // Teclado
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Añade un acceso al modo presentación dentro del panel (útil en móvil,
  // donde el botón de la barra superior se oculta por espacio).
  const presentInPanel = document.createElement('button');
  presentInPanel.className = 'btn btn--ghost btn--small';
  presentInPanel.textContent = 'Recorrido automático';
  presentInPanel.style.width = '100%';
  presentInPanel.style.marginTop = '12px';
  presentInPanel.addEventListener('click', () => { closePanel(); startPresentation(); });
  document.querySelector('.panel__foot').appendChild(presentInPanel);

  document.getElementById('homeWa').href = `https://wa.me/${SEDE.whatsapp}?text=${encodeURIComponent('¡Hola Musicala! Vi la visita virtual y quiero agendar una visita a la sede.')}`;

  // Re-dibuja el plano si cambia la orientación (girar el celular, redimensionar)
  wideQuery.addEventListener('change', () => { buildFloors(); placeAvatar(); updateNear(); });

  // Enlace directo desde la maqueta 3D: index.html#<id> abre ese espacio
  const deep = byId(decodeURIComponent(location.hash.slice(1)));
  const mode = new URLSearchParams(location.search).get('mapa');
  if (mode && !deep) {
    enterApp(CONFIG.startSpaceId);
    if (mode === 'auto') startPresentation();
  }
  if (deep) {
    enterApp(CONFIG.startSpaceId);
    setFloor(deep.floor, false);
    gotoSpace(deep.id);
    openSheet(deep.id);
  }
}

document.addEventListener('DOMContentLoaded', init);
