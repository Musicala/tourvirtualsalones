/* =================================================================
   MUSICALA · VISITA VIRTUAL — game.js
   Modo juego sobre el plano 2D: "Musi" (el personaje) camina por la
   sede, reacciona en cada espacio y va sellando un pasaporte artístico.

   - Toca un espacio → Musi camina hasta allá por los pasillos
     (y sube o baja escaleras si está en otro piso).
   - Teclado / flechas → movimiento libre (como antes).
   - Al llegar: animación + sonido según el tipo de espacio, burbuja
     con acciones y un sello en el pasaporte (salones visitables).
   - Con todos los sellos: celebración + invitación a agendar visita.

   Se carga DESPUÉS de app.js y usa sus funciones globales
   (state, placeAvatar, updateNear, setFloor, openSheet, rectOf...).
================================================================= */
'use strict';

/* ----------------------------------------------------------------
   Ajustes
---------------------------------------------------------------- */
const GAME = {
  walkSpeed: 42,          // unidades de grilla por segundo al caminar solo
  storeKey: 'musicala-pasaporte',
};

/* Pasillos por los que camina Musi (segmentos en coordenadas de la grilla) */
const SPINES = {
  1: [[[40.5, 8], [40.5, 219]]],
  2: [[[9, 170.5], [90, 170.5]], [[28, 132], [28, 205]]],
};

/* Qué pasa en cada tipo de espacio */
const REACTIONS = {
  'musica':          { anim: 'play',  fx: ['♪', '♫', '♩', '♬'], sound: 'melody',  say: '¡Suena increíble aquí! 🎶' },
  'danza-teatro':    { anim: 'dance', fx: ['✨', '💫', '⭐'],     sound: 'claps',   say: '¡A moverse! 💃' },
  'artes-plasticas': { anim: 'paint', fx: ['🎨', '🖌️', '🟠', '🔵', '🟡'], sound: 'bloop', say: '¡Manos a la obra! 🎨' },
  'exploracion':     { anim: 'jump',  fx: ['🌈', '⭐', '🫧'],     sound: 'chimes',  say: '¡A explorar! 🌈' },
  'recepcion':       { anim: 'wave',  fx: ['👋'],                 sound: 'ding',    say: '¡Bienvenida, bienvenido a Musicala!' },
  'cafeteria':       { anim: 'wave',  fx: ['☕', '🍪'],           sound: 'bloop',   say: 'Un descanso entre clases ☕' },
  'oficina':         { anim: 'wave',  fx: ['📋'],                 sound: 'ding',    say: 'Aquí se organiza todo 📋' },
  'jardin':          { anim: 'jump',  fx: ['🌿', '🌸', '🦋'],     sound: 'chimes',  say: 'Un respiro verde 🌿' },
  'entrada':         { anim: 'wave',  fx: ['🚪'],                 sound: null,      say: '¡Hola! Soy Musi. Toca un salón y te llevo 👋' },
  'escaleras':       { anim: 'jump',  fx: ['⬆️'],                 sound: null,      say: null },
};

/* Salones que dan sello en el pasaporte */
const STAMPS = SPACES.filter((s) => s.visitable || s.type === 'recepcion' || s.type === 'cafeteria').map((s) => s.id);

/* ----------------------------------------------------------------
   Estado del juego
---------------------------------------------------------------- */
const game = {
  path: [],              // puntos pendientes {x, y}
  target: null,          // id del espacio destino
  pendingFloorTarget: null,
  lastPos: { x: 0, y: 0 },
  lastTime: 0,
  facing: 1,             // 1 derecha, -1 izquierda
  visited: loadVisited(),
  muted: false,
  audio: null,
  bubbleTimer: null,
  celebrated: false,
};
// Si ya completó el pasaporte en una visita anterior, no repetir la celebración
game.celebrated = game.visited.size >= STAMPS.length;

function loadVisited() {
  try { return new Set(JSON.parse(localStorage.getItem(GAME.storeKey) || '[]')); }
  catch { return new Set(); }
}
function saveVisited() {
  try { localStorage.setItem(GAME.storeKey, JSON.stringify([...game.visited])); } catch { /* sin almacenamiento */ }
}

/* ----------------------------------------------------------------
   Personaje
---------------------------------------------------------------- */
function buildCharacter() {
  dom.avatar.innerHTML = `
    <span class="musi__shadow"></span>
    <svg class="musi" viewBox="0 0 60 80" aria-hidden="true">
      <g class="musi__legs">
        <rect class="musi__leg musi__leg--l" x="21" y="56" width="7" height="16" rx="3.5"/>
        <rect class="musi__leg musi__leg--r" x="32" y="56" width="7" height="16" rx="3.5"/>
      </g>
      <g class="musi__body">
        <rect x="15" y="36" width="30" height="26" rx="12" fill="#5729FF"/>
        <path d="M24 40 h12" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
        <g class="musi__arm musi__arm--l"><rect x="8" y="39" width="8" height="18" rx="4" fill="#5729FF"/></g>
        <g class="musi__arm musi__arm--r"><rect x="44" y="39" width="8" height="18" rx="4" fill="#5729FF"/></g>
      </g>
      <g class="musi__head">
        <circle cx="30" cy="24" r="16" fill="#ffd9b8"/>
        <path d="M14 22 C14 8 46 6 46 22 C42 14 34 13 30 16 C26 12 18 14 14 22Z" fill="#220A63"/>
        <circle class="musi__eye" cx="24" cy="25" r="2.2" fill="#220A63"/>
        <circle class="musi__eye" cx="36" cy="25" r="2.2" fill="#220A63"/>
        <path d="M25 31 Q30 35 35 31" stroke="#220A63" stroke-width="2" fill="none" stroke-linecap="round"/>
        <circle cx="19" cy="30" r="2.5" fill="#CE0071" opacity=".5"/>
        <circle cx="41" cy="30" r="2.5" fill="#CE0071" opacity=".5"/>
        <g class="musi__phones"><path d="M13 24 a17 17 0 0 1 34 0" stroke="#0C41C4" stroke-width="3" fill="none"/>
          <rect x="10" y="21" width="6" height="9" rx="3" fill="#0C41C4"/><rect x="44" y="21" width="6" height="9" rx="3" fill="#0C41C4"/></g>
      </g>
    </svg>
    <div class="bubble" id="bubble" hidden>
      <p class="bubble__title" id="bubbleTitle"></p>
      <p class="bubble__say" id="bubbleSay"></p>
      <div class="bubble__actions" id="bubbleActions"></div>
    </div>`;
  dom.avatar.classList.add('avatar--musi');
}

/* ----------------------------------------------------------------
   Caminos: proyección sobre los pasillos y ruta entre dos puntos
---------------------------------------------------------------- */
function projectOnSeg(p, [a, b]) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy)));
  return { x: a[0] + t * dx, y: a[1] + t * dy };
}
function nearestOnSpine(p, floor) {
  let best = null;
  SPINES[floor].forEach((seg, i) => {
    const q = projectOnSeg(p, seg);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (!best || d < best.d) best = { ...q, d, seg: i };
  });
  return best;
}
/* Cruce entre dos segmentos de pasillo (si son perpendiculares) */
function crossing(floor, i, j) {
  const [a1, b1] = SPINES[floor][i], [a2, b2] = SPINES[floor][j];
  const horizontal = a1[1] === b1[1] ? [a1, b1] : [a2, b2];
  const vertical = horizontal[0] === a1 ? [a2, b2] : [a1, b1];
  return { x: vertical[0][0], y: horizontal[0][1] };
}
function routeBetween(from, to, floor) {
  const a = nearestOnSpine(from, floor), b = nearestOnSpine(to, floor);
  const pts = [a];
  if (a.seg !== b.seg) pts.push(crossing(floor, a.seg, b.seg));
  pts.push(b, to);
  // Quita puntos casi repetidos
  return pts.filter((p, i, arr) => i === 0 || Math.hypot(p.x - arr[i - 1].x, p.y - arr[i - 1].y) > 0.5)
    .map(({ x, y }) => ({ x, y }));
}

/* Camina hasta un espacio (cambiando de piso si hace falta) */
function walkTo(id) {
  const s = byId(id);
  if (!s || s.blocked) return;
  hideBubble();
  if (s.floor !== state.floor) {
    const stairs = SPACES.find((x) => x.type === 'escaleras' && x.floor === state.floor);
    game.pendingFloorTarget = id;
    game.target = stairs.id;
    game.path = routeBetween(state.pos, centerOf(stairs), state.floor);
    drawRoute();
    return;
  }
  game.pendingFloorTarget = null;
  game.target = id;
  game.path = routeBetween(state.pos, centerOf(s), state.floor);
  drawRoute();
}

/* Línea punteada con el camino que va a seguir Musi + marcador de destino */
function drawRoute() {
  clearRoute();
  if (!game.path.length) return;
  const pts = [state.pos, ...game.path].map((p) => rectOf(p.x, p.y, 0, 0));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'route');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `<polyline points="${pts.map((r) => `${r.left * 100},${r.top * 100}`).join(' ')}"/>`;
  const end = pts[pts.length - 1];
  const pin = document.createElement('span');
  pin.className = 'route-pin';
  pin.style.left = `${end.left * 100}%`;
  pin.style.top = `${end.top * 100}%`;
  dom.viewport.append(svg, pin);
}
function clearRoute() { dom.viewport.querySelectorAll('.route, .route-pin').forEach((n) => n.remove()); }

/* ----------------------------------------------------------------
   Bucle del juego (corre junto al de app.js)
---------------------------------------------------------------- */
function gameLoop(time) {
  const dt = Math.min((time - (game.lastTime || time)) / 1000, 0.05);
  game.lastTime = time;

  if (!dom.app.hidden) {
    // Las teclas cancelan la caminata automática
    if (state.keys.size && game.path.length) { game.path = []; game.target = null; game.pendingFloorTarget = null; clearRoute(); }

    if (game.path.length && !modalOpen() && !state.presenting) {
      const next = game.path[0];
      const dx = next.x - state.pos.x, dy = next.y - state.pos.y;
      const dist = Math.hypot(dx, dy);
      const step = GAME.walkSpeed * dt;
      if (dist <= step) {
        state.pos = { ...next };
        game.path.shift();
        if (!game.path.length) arrive();
      } else {
        state.pos = { x: state.pos.x + (dx / dist) * step, y: state.pos.y + (dy / dist) * step };
      }
      placeAvatar();
      updateNear();
    }

    // Animación de caminar + hacia dónde mira (en coordenadas de pantalla)
    const a = rectOf(game.lastPos.x, game.lastPos.y, 0, 0), b = rectOf(state.pos.x, state.pos.y, 0, 0);
    const moved = Math.hypot(b.left - a.left, b.top - a.top) > 0.00005;
    if (moved && !$('#bubble').hidden) placeBubble();
    dom.avatar.classList.toggle('is-walking', moved);
    if (Math.abs(b.left - a.left) > 0.00005) game.facing = b.left > a.left ? 1 : -1;
    dom.avatar.style.setProperty('--face', game.facing);
    game.lastPos = { ...state.pos };
  }
  if (!dom.app.hidden) game.frame = requestAnimationFrame(gameLoop);
}

/* Llegada al destino de una caminata */
function arrive() {
  clearRoute();
  const id = game.target;
  game.target = null;
  if (game.pendingFloorTarget) {
    const next = game.pendingFloorTarget;
    game.pendingFloorTarget = null;
    react(byId(id), { silent: true });
    setTimeout(() => { setFloor(byId(next).floor); walkTo(next); }, 450);
    return;
  }
  react(byId(id));
}

/* Al entrar caminando con teclado a un espacio nuevo */
const baseUpdateNear = updateNear;
updateNear = function () {
  const before = state.near?.id;
  baseUpdateNear();
  const now = state.near;
  if (now && now.id !== before && !game.path.length && state.keys.size) react(now);
  if (!now && state.keys.size) hideBubble();
};

/* ----------------------------------------------------------------
   Reacciones: animación, partículas, sonido, burbuja y sello
---------------------------------------------------------------- */
function react(s, { silent = false } = {}) {
  if (!s) return;
  const r = REACTIONS[s.type] || { anim: 'wave', fx: [], sound: null, say: null };
  playAnim(r.anim);
  if (!silent) {
    burst(r.fx);
    sound(r.sound);
  }
  const isNew = STAMPS.includes(s.id) && !game.visited.has(s.id);
  if (isNew) {
    game.visited.add(s.id);
    saveVisited();
    setTimeout(() => { sound('stamp'); renderPassport(s.id); }, 500);
  }
  if (!silent) showBubble(s, r.say, isNew);
  if (game.visited.size === STAMPS.length && !game.celebrated) {
    game.celebrated = true;
    setTimeout(celebrate, 1600);
  }
}

function playAnim(name) {
  if (state.reduceMotion) return;
  dom.avatar.dataset.anim = '';
  void dom.avatar.offsetWidth;          // reinicia la animación
  dom.avatar.dataset.anim = name;
  clearTimeout(playAnim.t);
  playAnim.t = setTimeout(() => (dom.avatar.dataset.anim = ''), 1800);
}

/* Partículas que salen del personaje */
function burst(symbols) {
  if (!symbols?.length || state.reduceMotion) return;
  const r = rectOf(state.pos.x, state.pos.y, 0, 0);
  for (let i = 0; i < 9; i++) {
    const p = document.createElement('span');
    p.className = 'fx';
    p.textContent = symbols[i % symbols.length];
    p.style.left = `${r.left * 100}%`;
    p.style.top = `${r.top * 100}%`;
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 140}px`);
    p.style.setProperty('--dy', `${-50 - Math.random() * 90}px`);
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 80}deg`);
    p.style.animationDelay = `${i * 70}ms`;
    dom.viewport.appendChild(p);
    setTimeout(() => p.remove(), 1900);
  }
}

/* Burbuja de diálogo sobre Musi */
function showBubble(s, say, isNew) {
  const b = $('#bubble');
  const [title] = s.name.split(':');
  $('#bubbleTitle').textContent = isNew ? `🎉 ¡Sello: ${title}!` : s.name;
  $('#bubbleSay').textContent = say || s.use || '';
  const actions = [];
  if (s.type === 'escaleras') {
    actions.push(`<button data-g="floor">${state.floor === 1 ? 'Subir al 2.º piso ⬆' : 'Bajar al 1.er piso ⬇'}</button>`);
  } else if (s.type !== 'entrada') {
    actions.push(`<button data-g="sheet">Ver ficha</button>`);
    if (VISIT_SCENES.has(s.id)) actions.push(`<a href="tour360.html?scene=${s.id}">Ver foto</a>`);
  }
  $('#bubbleActions').innerHTML = actions.join('');
  $('#bubbleActions').querySelector('[data-g="sheet"]')?.addEventListener('click', () => { hideBubble(); openSheet(s.id); });
  $('#bubbleActions').querySelector('[data-g="floor"]')?.addEventListener('click', () => { hideBubble(); toggleFloor(); react(byId(SPACES.find((x) => x.type === 'escaleras' && x.floor === state.floor).id), { silent: true }); });
  b.hidden = false;
  b.scrollTop = 0;
  b.classList.remove('is-in'); void b.offsetWidth; b.classList.add('is-in');
  placeBubble();
  clearTimeout(game.bubbleTimer);
  game.bubbleTimer = setTimeout(hideBubble, 9000);
}
// El avatar se puede mover hasta el borde. Limitar la burbuja al área útil
// del escenario, también cuando se gira el teléfono con un salón abierto.
function placeBubble() {
  const bubble = $('#bubble');
  if (!bubble || bubble.hidden) return;
  const anchor = dom.avatar.getBoundingClientRect();
  const stage = $('.stage');
  const bounds = stage.getBoundingClientRect();
  const padding = getComputedStyle(stage);
  const left = anchor.left + anchor.width / 2;
  const top = bounds.top + parseFloat(padding.paddingTop);
  const bottom = bounds.bottom - parseFloat(padding.paddingBottom);
  const above = anchor.top - top;
  const below = bottom - anchor.bottom;
  bubble.dataset.v = above >= below ? 'above' : 'below';
  const margin = 8;
  const width = bubble.offsetWidth;
  const rightEdge = $('#dpad').getBoundingClientRect().left;
  const right = isWide() && rightEdge >= width + margin ? rightEdge - margin : innerWidth - margin;
  const shift = clamp(left, margin + width / 2, right - width / 2) - left;
  bubble.style.setProperty('--shift', shift + 'px');
  bubble.style.setProperty('--available', Math.max(90, Math.max(above, below) - 16) + 'px');
}
addEventListener('resize', placeBubble);
addEventListener('blur', () => state.keys.clear());
function hideBubble() { const b = $('#bubble'); if (b) b.hidden = true; }

/* ----------------------------------------------------------------
   Pasaporte artístico
---------------------------------------------------------------- */
function buildPassport() {
  const hud = document.createElement('section');
  hud.className = 'passport';
  hud.id = 'passport';
  hud.setAttribute('aria-label', 'Pasaporte artístico');
  dom.app.querySelector('.stage').appendChild(hud);
  renderPassport();
}
function renderPassport(justStamped) {
  const hud = $('#passport');
  const n = game.visited.size, total = STAMPS.length;
  hud.innerHTML = `
    <div class="passport__head">
      <span class="passport__title">Pasaporte artístico</span>
      <span class="passport__count"><b>${n}</b>/${total}</span>
    </div>
    <div class="passport__bar"><span style="width:${(n / total) * 100}%"></span></div>
    <div class="passport__stamps">
      ${STAMPS.map((id) => {
        const s = byId(id);
        const done = game.visited.has(id);
        return `<button class="stamp ${done ? 'is-done' : ''} ${id === justStamped ? 'is-new' : ''}"
          style="--c:${colorOf(s)}" title="${s.name}${done ? ' ✓' : ' · toca para ir'}" data-walk="${id}">
          ${styleOf(s.type).icon}</button>`;
      }).join('')}
    </div>
    ${n ? '<button class="passport__reset" data-reset>Reiniciar</button>' : '<p class="passport__hint">Visita cada salón para ganar su sello</p>'}`;
  hud.querySelectorAll('[data-walk]').forEach((b) => b.addEventListener('click', () => walkTo(b.dataset.walk)));
  hud.querySelector('[data-reset]')?.addEventListener('click', () => {
    game.visited.clear(); game.celebrated = false; saveVisited(); renderPassport();
  });
}

/* Celebración final */
function celebrate() {
  sound('fanfare');
  const wa = `https://wa.me/${SEDE.whatsapp}?text=${encodeURIComponent('¡Hola Musicala! Completé el pasaporte artístico de la visita virtual y quiero agendar una clase de prueba 🎉')}`;
  const m = document.createElement('div');
  m.className = 'win';
  m.innerHTML = `
    <div class="win__card" role="dialog" aria-modal="true" aria-labelledby="winTitle">
      <p class="win__emoji">🏆</p>
      <h2 class="win__title" id="winTitle">¡Recorriste toda la sede!</h2>
      <p class="win__text">Conociste los ${STAMPS.length} espacios de Musicala. El siguiente paso es vivirlo en persona.</p>
      <a class="win__cta" href="${wa}" target="_blank" rel="noopener">💬 Agendar clase de prueba</a>
      <button class="win__close">Seguir explorando</button>
    </div>`;
  document.body.appendChild(m);
  confetti(m);
  m.querySelector('.win__close').addEventListener('click', () => m.remove());
  m.addEventListener('click', (e) => { if (e.target === m) m.remove(); });
}
function confetti(host) {
  if (state.reduceMotion) return;
  const colors = ['#5729FF', '#0C41C4', '#CE0071', '#9fd394', '#f6cf74', '#c9b3e0'];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${Math.random() * 0.8}s`;
    c.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
    c.style.setProperty('--rot', `${Math.random() * 720}deg`);
    host.appendChild(c);
  }
}

/* ----------------------------------------------------------------
   Sonido (sintetizado con Web Audio, sin archivos)
---------------------------------------------------------------- */
function ctx() {
  if (!game.audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    game.audio = new AC();
  }
  if (game.audio.state === 'suspended') game.audio.resume();
  return game.audio;
}
function tone(freq, start, dur, type = 'triangle', vol = 0.18) {
  const ac = ctx(); if (!ac) return;
  const t = ac.currentTime + start;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(start, dur = 0.08, vol = 0.25) {
  const ac = ctx(); if (!ac) return;
  const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 1800;
  src.buffer = buf; g.gain.value = vol;
  src.connect(f).connect(g).connect(ac.destination);
  src.start(ac.currentTime + start);
}
function sound(name) {
  if (game.muted || !name) return;
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5;
  switch (name) {
    case 'melody': [C5, E5, G5, A5, G5, C6].forEach((f, i) => tone(f, i * 0.14, 0.3)); break;
    case 'claps':  [0, 0.25, 0.5, 0.62, 0.75].forEach((t) => noise(t)); break;
    case 'bloop':  [0, 0.12, 0.24].forEach((t, i) => tone(300 + i * 140, t, 0.18, 'sine', 0.2)); break;
    case 'chimes': [G5, C6, E5 * 2].forEach((f, i) => tone(f, i * 0.18, 0.7, 'sine', 0.12)); break;
    case 'ding':   tone(E5 * 2, 0, 0.5, 'sine', 0.14); tone(C6, 0.12, 0.6, 'sine', 0.12); break;
    case 'stamp':  tone(C5, 0, 0.12, 'square', 0.08); tone(G5, 0.1, 0.35, 'triangle', 0.16); break;
    case 'fanfare': [C5, E5, G5, C6, G5, C6].forEach((f, i) => tone(f, i * 0.16, i === 5 ? 0.9 : 0.25, 'triangle', 0.2)); break;
    default: break;
  }
}

function buildMuteButton() {
  const b = document.createElement('button');
  b.className = 'iconbtn';
  b.id = 'muteBtn';
  b.title = 'Sonido';
  b.setAttribute('aria-label', 'Activar o silenciar sonido');
  const paint = () => { b.textContent = game.muted ? '🔇' : '🔊'; b.setAttribute('aria-pressed', String(game.muted)); };
  b.addEventListener('click', () => { game.muted = !game.muted; paint(); if (!game.muted) sound('ding'); });
  paint();
  document.querySelector('.topbar__controls').prepend(b);
}

/* ----------------------------------------------------------------
   Conexión con el plano
---------------------------------------------------------------- */
function bindSpaces() {
  // Captura el clic antes que app.js (que abre la ficha) para caminar primero
  document.querySelectorAll('.floor').forEach((floorEl) => {
    floorEl.addEventListener('click', (e) => {
      const el = e.target.closest('.space');
      if (!el || state.presenting) return;
      e.stopPropagation();
      e.preventDefault();
      const s = byId(el.dataset.id);
      if (s.blocked) { showBubble(s, 'Es un tejado: por aquí no se puede pasar 🚧', false); return; }
      // Si ya está ahí, reacciona de nuevo
      if (state.near?.id === s.id && !game.path.length) { react(s); return; }
      walkTo(s.id);
    }, true);
  });
}

function startGame() {
  buildCharacter();
  buildPassport();
  buildMuteButton();
  bindSpaces();
  game.lastPos = { ...state.pos };
  if (!dom.app.hidden) game.frame = requestAnimationFrame(gameLoop);
  // El movimiento se detiene al salir y se reinicia solo al entrar.
  const leave = goHome;
  goHome = function () {
    hideBubble();
    cancelAnimationFrame(game.frame);
    game.lastTime = 0;
    game.path = [];
    game.target = null;
    game.pendingFloorTarget = null;
    clearRoute();
    leave();
  };
  const enter = enterApp;
  enterApp = function (startId) {
    const wasHidden = dom.app.hidden;
    enter(startId);
    if (wasHidden) {
      game.lastPos = { ...state.pos };
      cancelAnimationFrame(game.frame);
      game.frame = requestAnimationFrame(gameLoop);
    }
    if (state.presenting || location.hash) return;
    setTimeout(() => {
      if (dom.app.hidden || state.presenting || game.path.length || state.near?.id !== startId) return;
      const start = byId(startId);
      react(start, { silent: true });
      showBubble(start, REACTIONS[start.type]?.say, false);
    }, 350);
  };
}

document.addEventListener('DOMContentLoaded', startGame);
