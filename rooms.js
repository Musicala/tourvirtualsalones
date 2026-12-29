/* =================================================================
   MUSICALA · VISITA VIRTUAL — rooms.js
   Mini-juegos dentro de los espacios, con 3 niveles, puntaje,
   récord y medallas (bronce / plata / oro):
     · Música          → xilófono: repite la melodía
     · Danza y Teatro  → ritmo: toca al compás
     · Artes plásticas → pinta contra el reloj (o libre)
     · Exploración     → descubre los sonidos y repite la secuencia
     · Recepción       → trivia: ¿cuánto sabes de Musicala?
     · Cafetería       → memoria de instrumentos

   Se carga después de app.js y game.js; reemplaza enterRoom/closeRoom.
================================================================= */
'use strict';

/* ----------------------------------------------------------------
   Medallas (se guardan en el navegador)
---------------------------------------------------------------- */
const MEDAL_KEY = 'musicala-medallas';
const MEDALS = [
  { id: 'oro',    min: 0.9, emoji: '🥇', name: 'Oro' },
  { id: 'plata',  min: 0.7, emoji: '🥈', name: 'Plata' },
  { id: 'bronce', min: 0.4, emoji: '🥉', name: 'Bronce' },
];
const LEVELS = ['Fácil', 'Medio', 'Difícil'];
const records = (() => {
  try { return JSON.parse(localStorage.getItem(MEDAL_KEY) || '{}'); } catch { return {}; }
})();
const medalFor = (ratio) => MEDALS.find((m) => ratio >= m.min) || null;
const medalRank = (id) => (id ? 3 - MEDALS.findIndex((m) => m.id === id) : 0);
function saveRecord(roomId, level, score, max) {
  const key = `${roomId}:${level}`;
  const prev = records[key];
  const medal = medalFor(score / max);
  const isRecord = !prev || score > prev.score;
  if (isRecord) records[key] = { score, max, medal: medal?.id || null };
  try { localStorage.setItem(MEDAL_KEY, JSON.stringify(records)); } catch { /* sin almacenamiento */ }
  renderPassport();
  markTiles();
  return { medal, isRecord, best: records[key] };
}
/* Mejor medalla de un espacio (en cualquier nivel) */
function bestMedal(roomId) {
  let best = null;
  LEVELS.forEach((_, lv) => {
    const r = records[`${roomId}:${lv}`];
    if (r?.medal && medalRank(r.medal) > medalRank(best)) best = r.medal;
  });
  return best;
}
const medalEmoji = (id) => MEDALS.find((m) => m.id === id)?.emoji || '';

const muted = () => game.muted;
const note = (f, start = 0, dur = 0.45, type = 'triangle', vol = 0.2) => { if (!muted()) tone(f, start, dur, type, vol); };
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

/* Juego por tipo de espacio */
const ROOM_GAMES = {
  'musica':          { icon: '🎹', title: 'Repite la melodía', build: buildXylophone },
  'danza-teatro':    { icon: '💃', title: 'Sigue el ritmo', build: buildRhythm },
  'artes-plasticas': { icon: '🎨', title: 'Pinta contra el reloj', build: buildPaint },
  'exploracion':     { icon: '🌈', title: 'Laboratorio de sonidos', build: buildPads },
  'recepcion':       { icon: '❓', title: '¿Cuánto sabes de Musicala?', build: buildTrivia },
  'cafeteria':       { icon: '🃏', title: 'Memoria de instrumentos', build: buildMemory },
};
const hasGame = (s) => !!(s && ROOM_GAMES[s.type]);

let cleanup = null;        // detiene timers/eventos del juego actual
let current = { id: null, level: 0 };

/* ----------------------------------------------------------------
   Vista del espacio
---------------------------------------------------------------- */
enterRoom = function (id, level = current.id === id ? current.level : 0) {
  const s = byId(id);
  if (!hasGame(s)) return;
  closeSheet();
  hideBubble();
  current = { id, level };
  const g = ROOM_GAMES[s.type];
  const photo = photosOf(id)[0];
  const [title, sub] = s.name.split(':').map((t) => t.trim());
  const best = records[`${id}:${level}`];

  dom.roomName.textContent = s.name;
  dom.roomCaption.textContent = '';
  dom.roomScene.innerHTML = `
    <div class="rg">
      <aside class="rg-info" style="--tint:${colorOf(s)}">
        <div class="rg-info__photo" style="${photo ? `background-image:url('${photo}')` : ''}">
          <span class="rg-info__icon">${styleOf(s.type).icon}</span>
        </div>
        <div class="rg-info__body">
          <p class="rg-info__kicker">${s.floor === 1 ? 'Primer' : 'Segundo'} piso${s.area ? ' · ' + s.area : ''}</p>
          <h3 class="rg-info__name">${title}${sub ? `<small>${sub}</small>` : ''}</h3>
          <p class="rg-info__desc">${s.description}</p>
          ${s.capacity ? `<p class="rg-info__chip">👥 ${s.capacity}</p>` : ''}
          <div class="rg-medals">${LEVELS.map((n, lv) => {
            const r = records[`${id}:${lv}`];
            return `<span class="rg-medals__item ${r?.medal ? 'is-on' : ''}" title="${n}">${r?.medal ? medalEmoji(r.medal) : '○'}<small>${n}</small></span>`;
          }).join('')}</div>
        </div>
      </aside>
      <section class="rg-game">
        <header class="rg-game__head">
          <span class="rg-game__icon">${g.icon}</span>
          <div class="rg-game__titles"><h3 class="rg-game__title">${g.title}</h3><p class="rg-game__help" id="rgHelp"></p></div>
          <div class="rg-levels" role="group" aria-label="Nivel">
            ${LEVELS.map((n, lv) => `<button class="rg-levels__btn ${lv === level ? 'is-on' : ''}" data-lv="${lv}">${n}</button>`).join('')}
          </div>
        </header>
        <div class="rg-hud">
          <span>Puntos <b id="rgScore">0</b></span>
          <span id="rgExtra"></span>
          <span>Récord <b>${best ? `${best.score}${best.medal ? ' ' + medalEmoji(best.medal) : ''}` : '—'}</b></span>
        </div>
        <div class="rg-game__play" id="rgPlay"></div>
        <p class="rg-game__status" id="rgStatus" aria-live="polite"></p>
        <div class="rg-result" id="rgResult" hidden></div>
      </section>
    </div>`;
  dom.room.hidden = false;
  dom.roomScene.querySelectorAll('[data-lv]').forEach((b) =>
    b.addEventListener('click', () => enterRoom(id, Number(b.dataset.lv))));
  cleanup?.();
  cleanup = g.build($('#rgPlay'), makeCtx(id, level)) || null;
};

const baseCloseRoom = closeRoom;
closeRoom = function () {
  cleanup?.();
  cleanup = null;
  baseCloseRoom();
};

/* Utilidades que recibe cada juego */
function makeCtx(id, level) {
  return {
    id, level,
    help: (t) => { $('#rgHelp').textContent = t; },
    status: (t, kind = '') => { const el = $('#rgStatus'); el.textContent = t; el.dataset.kind = kind; },
    score: (n) => { $('#rgScore').textContent = String(n); },
    extra: (html) => { $('#rgExtra').innerHTML = html; },
    finish: (score, max, msg) => showResult(id, level, score, max, msg),
  };
}

/* Pantalla de resultado con medalla */
function showResult(id, level, score, max, msg) {
  const { medal, isRecord } = saveRecord(id, level, score, max);
  if (!muted()) sound(medal ? 'fanfare' : 'bloop');
  const box = $('#rgResult');
  box.innerHTML = `
    <div class="rg-result__card">
      <p class="rg-result__medal ${medal ? 'is-' + medal.id : 'is-none'}">${medal ? medal.emoji : '💪'}</p>
      <h4 class="rg-result__title">${medal ? `¡Medalla de ${medal.name}!` : '¡Casi!'}</h4>
      <p class="rg-result__msg">${msg || ''}</p>
      <p class="rg-result__score"><b>${score}</b> / ${max} puntos ${isRecord && score > 0 ? '<span class="rg-result__rec">¡Nuevo récord!</span>' : ''}</p>
      <div class="rg-result__actions">
        <button class="rg-btn" data-r="again">↻ Jugar otra vez</button>
        ${level < 2 && medal ? `<button class="rg-btn rg-btn--alt" data-r="up">Nivel ${LEVELS[level + 1]} →</button>` : ''}
        <button class="rg-btn rg-btn--ghost" data-r="map">Volver al plano</button>
      </div>
    </div>`;
  box.hidden = false;
  box.querySelector('[data-r="again"]').addEventListener('click', () => enterRoom(id, level));
  box.querySelector('[data-r="up"]')?.addEventListener('click', () => enterRoom(id, level + 1));
  box.querySelector('[data-r="map"]').addEventListener('click', closeRoom);
  if (medal && !state.reduceMotion) {
    for (let i = 0; i < 36; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = ['#5729FF', '#0C41C4', '#CE0071', '#9fd394', '#f6cf74'][i % 5];
      c.style.animationDuration = `${1.6 + Math.random()}s`;
      c.style.setProperty('--rot', `${Math.random() * 720}deg`);
      box.appendChild(c);
    }
  }
}

/* Vidas (corazones) */
const hearts = (n, total) => '❤️'.repeat(n) + '🤍'.repeat(Math.max(0, total - n));

/* ----------------------------------------------------------------
   MÚSICA — xilófono: repite la melodía
---------------------------------------------------------------- */
function buildXylophone(host, ctx) {
  const NOTES = [
    { n: 'Do', f: 523.25, c: '#CE0071', k: 'KeyA' }, { n: 'Re', f: 587.33, c: '#5729FF', k: 'KeyS' },
    { n: 'Mi', f: 659.25, c: '#f6cf74', k: 'KeyD' }, { n: 'Fa', f: 698.46, c: '#9fd394', k: 'KeyF' },
    { n: 'Sol', f: 783.99, c: '#0C41C4', k: 'KeyG' }, { n: 'La', f: 880.0, c: '#8c9de3', k: 'KeyH' },
    { n: 'Si', f: 987.77, c: '#c9b3e0', k: 'KeyJ' }, { n: 'Do', f: 1046.5, c: '#f0a898', k: 'KeyK' },
  ];
  const CFG = [
    { rounds: 4, start: 2, gap: 650, bars: 5 },
    { rounds: 6, start: 3, gap: 520, bars: 8 },
    { rounds: 8, start: 3, gap: 400, bars: 8 },
  ][ctx.level];
  const notes = NOTES.slice(0, CFG.bars);
  ctx.help(`Escucha la melodía y repítela. ${CFG.rounds} rondas, 3 vidas. Teclas A S D F G H J K.`);
  host.innerHTML = `
    <div class="xylo">${notes.map((t, i) => `
      <button class="xylo__bar" data-i="${i}" style="--c:${t.c}; --h:${100 - i * 7}%">
        <span>${t.n}</span><kbd>${t.k.slice(3)}</kbd></button>`).join('')}
    </div>
    <div class="rg-actions"><button class="rg-btn rg-btn--big" id="xyloStart">▶ Empezar</button></div>`;

  let seq = [], input = [], listening = false, playing = false, round = 0, lives = 3, points = 0, timers = [];
  const bars = [...host.querySelectorAll('.xylo__bar')];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const hud = () => { ctx.score(points); ctx.extra(`Ronda <b>${Math.min(round + 1, CFG.rounds)}/${CFG.rounds}</b> ${hearts(lives, 3)}`); };
  const flash = (i) => {
    note(notes[i].f, 0, 0.6);
    const b = bars[i];
    b.classList.remove('is-hit'); void b.offsetWidth; b.classList.add('is-hit');
  };
  const press = (i) => {
    if (playing) return;
    flash(i);
    if (!listening) return;
    input.push(i);
    const pos = input.length - 1;
    if (input[pos] !== seq[pos]) {
      listening = false;
      lives--;
      bars[i].classList.add('is-wrong'); later(() => bars[i].classList.remove('is-wrong'), 400);
      hud();
      if (!lives) { ctx.finish(points, CFG.rounds * 10, `Llegaste a la ronda ${round + 1}.`); return; }
      ctx.status('¡Ups! Escucha otra vez…', 'err');
      later(playSeq, 1100);
      return;
    }
    if (input.length === seq.length) {
      listening = false;
      round++;
      points += 10;
      hud();
      if (round >= CFG.rounds) { ctx.finish(points, CFG.rounds * 10, '¡Tienes oído musical! 🎶'); return; }
      ctx.status(`¡Bien! +10 🎶`, 'ok');
      seq.push(Math.floor(Math.random() * notes.length));
      later(playSeq, 900);
    }
  };
  function playSeq() {
    playing = true; input = [];
    ctx.status(`Escucha… (${seq.length} notas)`);
    seq.forEach((i, k) => later(() => flash(i), CFG.gap * k + 250));
    later(() => { playing = false; listening = true; ctx.status('¡Tu turno!'); }, CFG.gap * seq.length + 300);
  }
  bars.forEach((b, i) => b.addEventListener('pointerdown', () => press(i)));
  $('#xyloStart').addEventListener('click', (e) => {
    e.currentTarget.parentElement.hidden = true;
    seq = Array.from({ length: CFG.start }, () => Math.floor(Math.random() * notes.length));
    hud();
    playSeq();
  });
  const onKey = (e) => {
    const i = notes.findIndex((t) => t.k === e.code);
    if (i >= 0 && !e.repeat) { press(i); e.preventDefault(); }
  };
  addEventListener('keydown', onKey);
  hud();
  return () => { timers.forEach(clearTimeout); removeEventListener('keydown', onKey); };
}

/* ----------------------------------------------------------------
   DANZA Y TEATRO — juego de ritmo con combos
---------------------------------------------------------------- */
function buildRhythm(host, ctx) {
  const CFG = [{ bpm: 84, beats: 12 }, { bpm: 104, beats: 16 }, { bpm: 124, beats: 20 }][ctx.level];
  const BEAT = 60000 / CFG.bpm;
  ctx.help(`Toca "¡Paso!" (o espacio) cuando el aro llegue a Musi. ${CFG.beats} tiempos a ${CFG.bpm} BPM.`);
  host.innerHTML = `
    <div class="beat">
      <div class="beat__stage">
        <div class="beat__ring" id="beatRing"></div>
        <div class="beat__dancer" id="beatDancer">${document.querySelector('.musi')?.outerHTML || '💃'}</div>
        <div class="beat__judge" id="beatJudge"></div>
      </div>
      <div class="beat__dots" id="beatDots">${'<i></i>'.repeat(CFG.beats)}</div>
    </div>
    <div class="rg-actions">
      <button class="rg-btn" id="beatStart">▶ Empezar</button>
      <button class="rg-btn rg-btn--big" id="beatTap" disabled>¡Paso!</button>
    </div>`;

  let t0 = 0, beat = -1, points = 0, combo = 0, bestCombo = 0, raf = 0, running = false, judged = new Set();
  const ring = $('#beatRing'), dancer = $('#beatDancer'), judge = $('#beatJudge');
  const dots = [...host.querySelectorAll('.beat__dots i')];
  const hud = () => { ctx.score(points); ctx.extra(`Combo <b>x${combo}</b>`); };
  const loop = (now) => {
    if (!running) return;
    const el = now - t0;
    const phase = (((el % BEAT) + BEAT) % BEAT) / BEAT;
    ring.style.transform = `translate(-50%, -50%) scale(${2.6 - 1.6 * phase})`;
    ring.style.opacity = String(0.35 + 0.65 * phase);
    const b = Math.floor(el / BEAT);
    if (b !== beat) {
      // Tiempo sin tocar = fallo
      if (beat >= 0 && beat < CFG.beats && !judged.has(beat)) { dots[beat].className = 'is-miss'; combo = 0; hud(); }
      beat = b;
      if (b >= 0 && b < CFG.beats) note(b % 4 === 0 ? 880 : 660, 0, 0.08, 'square', 0.06);
    }
    if (b > CFG.beats) return finish();
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    points = 0; combo = 0; bestCombo = 0; beat = -1; judged = new Set(); running = true;
    dots.forEach((d) => (d.className = ''));
    hud();
    $('#beatTap').disabled = false;
    $('#beatStart').hidden = true;
    ctx.status('¡Al compás! 3… 2… 1…');
    t0 = performance.now() + BEAT * 2;
    raf = requestAnimationFrame(loop);
  };
  const say = (t, kind) => { judge.textContent = t; judge.className = `beat__judge is-${kind}`; void judge.offsetWidth; judge.classList.add('is-show'); };
  const tap = () => {
    if (!running) return;
    const el = performance.now() - t0;
    const nearest = Math.round(el / BEAT);
    const off = Math.abs(el - nearest * BEAT);
    if (nearest < 0 || nearest >= CFG.beats || judged.has(nearest)) return;
    judged.add(nearest);
    dancer.classList.remove('is-dance', 'is-miss'); void dancer.offsetWidth;
    if (off < BEAT * 0.22) {
      const perfect = off < BEAT * 0.1;
      combo++; bestCombo = Math.max(bestCombo, combo);
      points += (perfect ? 2 : 1) + (combo >= 5 ? 1 : 0);
      dots[nearest].className = perfect ? 'is-perfect' : 'is-good';
      dancer.classList.add('is-dance');
      say(perfect ? '¡Perfecto!' : '¡Bien!', perfect ? 'perfect' : 'good');
      if (!muted()) noise(0, 0.06, 0.3);
    } else {
      combo = 0;
      dots[nearest].className = 'is-miss';
      dancer.classList.add('is-miss');
      say('Fuera de tiempo', 'miss');
    }
    hud();
  };
  const finish = () => {
    running = false;
    cancelAnimationFrame(raf);
    $('#beatTap').disabled = true;
    ctx.finish(points, CFG.beats * 3, `Mejor combo: x${bestCombo}`);
  };
  $('#beatStart').addEventListener('click', start);
  $('#beatTap').addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
  const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) tap(); } };
  addEventListener('keydown', onKey);
  hud();
  return () => { running = false; cancelAnimationFrame(raf); removeEventListener('keydown', onKey); };
}

/* ----------------------------------------------------------------
   ARTES PLÁSTICAS — pinta contra el reloj (o libre)
---------------------------------------------------------------- */
function buildPaint(host, ctx) {
  const COLORS = ['#220A63', '#CE0071', '#5729FF', '#f6cf74', '#9fd394', '#0C41C4', '#8c9de3', '#c9b3e0'];
  const CFG = [{ secs: 30, goal: 45 }, { secs: 22, goal: 55 }, { secs: 15, goal: 65 }][ctx.level];
  ctx.help(`Cubre el ${CFG.goal}% del lienzo en ${CFG.secs} segundos. Usa varios colores: ¡cada color nuevo da bonus!`);
  host.innerHTML = `
    <div class="paint">
      <div class="paint__wrap">
        <canvas class="paint__canvas" id="paintCanvas" width="900" height="560" aria-label="Lienzo para pintar"></canvas>
        <div class="paint__timer" id="paintTimer"><span></span></div>
      </div>
      <div class="paint__tools">
        ${COLORS.map((c, i) => `<button class="paint__color ${i === 1 ? 'is-on' : ''}" data-c="${c}" style="--c:${c}" aria-label="Color ${i + 1}"></button>`).join('')}
        <span class="paint__sep"></span>
        <button class="paint__size" data-s="14" aria-label="Pincel delgado"><i style="--s:8px"></i></button>
        <button class="paint__size is-on" data-s="34" aria-label="Pincel grueso"><i style="--s:16px"></i></button>
        <button class="paint__size" data-s="70" aria-label="Rodillo"><i style="--s:24px"></i></button>
      </div>
      <div class="rg-actions">
        <button class="rg-btn rg-btn--big" id="paintStart">⏱ Empezar reto</button>
        <button class="rg-btn rg-btn--ghost" id="paintFree">Pintar libre</button>
        <a class="rg-btn rg-btn--ghost" id="paintSave" download="mi-obra-musicala.png">⬇ Guardar</a>
      </div>
    </div>`;
  const cv = $('#paintCanvas'), c2 = cv.getContext('2d', { willReadFrequently: true });
  const blank = () => { c2.fillStyle = '#ffffff'; c2.fillRect(0, 0, cv.width, cv.height); };
  blank();
  let color = COLORS[1], size = 34, drawing = false, last = null, mode = 'idle', endAt = 0, timer = 0;
  const used = new Set();
  const coverage = () => {
    const d = c2.getImageData(0, 0, cv.width, cv.height).data;
    let painted = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 37) { n++; if (!(d[i] === 255 && d[i + 1] === 253 && d[i + 2] === 249)) painted++; }
    return Math.round((painted / n) * 100);
  };
  const pt = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
  const canPaint = () => mode === 'free' || mode === 'run';
  cv.addEventListener('pointerdown', (e) => { if (!canPaint()) return; drawing = true; last = pt(e); cv.setPointerCapture(e.pointerId); draw(e); });
  cv.addEventListener('pointermove', (e) => { if (drawing) draw(e); });
  const stop = () => { drawing = false; last = null; };
  cv.addEventListener('pointerup', stop);
  cv.addEventListener('pointercancel', stop);
  function draw(e) {
    const p = pt(e);
    c2.strokeStyle = color; c2.lineWidth = size; c2.lineCap = 'round'; c2.lineJoin = 'round';
    c2.beginPath(); c2.moveTo(last.x, last.y); c2.lineTo(p.x, p.y); c2.stroke();
    last = p;
    if (mode === 'run') used.add(color);
  }
  const tick = () => {
    const left = Math.max(0, endAt - performance.now());
    const pct = coverage();
    ctx.score(pct);
    ctx.extra(`⏱ <b>${Math.ceil(left / 1000)}s</b> · 🎨 ${used.size}`);
    $('#paintTimer span').style.width = `${(left / (CFG.secs * 1000)) * 100}%`;
    if (left <= 0) {
      mode = 'done';
      clearInterval(timer);
      const bonus = Math.min(10, Math.max(0, used.size - 1) * 2);
      const score = Math.min(100, Math.round((pct / CFG.goal) * 90) + bonus);
      ctx.finish(score, 100, `Cubriste ${pct}% con ${used.size} color${used.size === 1 ? '' : 'es'}.`);
    } else if (left < 5000 && Math.ceil(left / 1000) !== tick.last) { tick.last = Math.ceil(left / 1000); note(880, 0, 0.06, 'square', 0.05); }
  };
  host.querySelectorAll('.paint__color').forEach((b) => b.addEventListener('click', () => {
    color = b.dataset.c;
    host.querySelectorAll('.paint__color').forEach((x) => x.classList.toggle('is-on', x === b));
    note(500 + COLORS.indexOf(color) * 60, 0, 0.12, 'sine', 0.1);
  }));
  host.querySelectorAll('.paint__size').forEach((b) => b.addEventListener('click', () => {
    size = Number(b.dataset.s);
    host.querySelectorAll('.paint__size').forEach((x) => x.classList.toggle('is-on', x === b));
  }));
  $('#paintStart').addEventListener('click', () => {
    blank(); used.clear(); mode = 'run';
    endAt = performance.now() + CFG.secs * 1000;
    ctx.status('¡Pinta, pinta, pinta! 🎨', 'ok');
    clearInterval(timer);
    timer = setInterval(tick, 250);
  });
  $('#paintFree').addEventListener('click', () => { clearInterval(timer); mode = 'free'; ctx.status('Modo libre: pinta lo que quieras y guárdalo ✨'); });
  $('#paintSave').addEventListener('click', () => { $('#paintSave').href = cv.toDataURL('image/png'); });
  ctx.status('Elige “Empezar reto” o “Pintar libre”.');
  return () => clearInterval(timer);
}

/* ----------------------------------------------------------------
   EXPLORACIÓN — descubre los sonidos y repite la secuencia
---------------------------------------------------------------- */
function buildPads(host, ctx) {
  const PADS = [
    { e: '🥁', n: 'Tambor', c: '#CE0071', play: () => { if (!muted()) { tone(110, 0, 0.35, 'sine', 0.35); noise(0, 0.05, 0.2); } } },
    { e: '🔔', n: 'Campana', c: '#f6cf74', play: () => [1318, 1975].forEach((f, i) => note(f, i * 0.01, 1.2, 'sine', 0.12)) },
    { e: '🐦', n: 'Pájaro', c: '#9fd394', play: () => [1800, 2200, 1900, 2400].forEach((f, i) => note(f, i * 0.08, 0.07, 'sine', 0.1)) },
    { e: '🌊', n: 'Ola', c: '#0C41C4', play: () => { if (!muted()) [0, 0.15, 0.3].forEach((t) => noise(t, 0.4, 0.12)); } },
    { e: '🎺', n: 'Trompeta', c: '#5729FF', play: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.12, 0.25, 'sawtooth', 0.07)) },
    { e: '✨', n: 'Magia', c: '#c9b3e0', play: () => [1046, 1318, 1568, 2093].forEach((f, i) => note(f, i * 0.06, 0.4, 'triangle', 0.08)) },
  ];
  const CFG = [{ rounds: 4, gap: 800 }, { rounds: 6, gap: 650 }, { rounds: 8, gap: 500 }][ctx.level];
  ctx.help(`1) Descubre los 6 sonidos. 2) Repite la secuencia: ${CFG.rounds} rondas, 3 vidas.`);
  host.innerHTML = `
    <div class="pads">${PADS.map((p, i) => `
      <button class="pad" data-i="${i}" style="--c:${p.c}"><span class="pad__e">${p.e}</span><span class="pad__n">${p.n}</span></button>`).join('')}</div>
    <div class="rg-actions"><button class="rg-btn rg-btn--big" id="padStart" disabled>🔒 Descubre los 6 sonidos</button></div>`;
  const pads = [...host.querySelectorAll('.pad')];
  const found = new Set();
  let seq = [], input = [], listening = false, playing = false, round = 0, lives = 3, points = 0, timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const hud = () => { ctx.score(points); ctx.extra(seq.length ? `Ronda <b>${Math.min(round + 1, CFG.rounds)}/${CFG.rounds}</b> ${hearts(lives, 3)}` : `Sonidos <b>${found.size}/6</b>`); };
  const flash = (i) => { PADS[i].play(); const b = pads[i]; b.classList.remove('is-hit'); void b.offsetWidth; b.classList.add('is-hit', 'is-found'); };
  function playSeq() {
    playing = true; input = [];
    ctx.status(`Escucha y mira… (${seq.length})`);
    seq.forEach((i, k) => later(() => flash(i), CFG.gap * k + 300));
    later(() => { playing = false; listening = true; ctx.status('¡Tu turno!'); }, CFG.gap * seq.length + 300);
  }
  pads.forEach((b, i) => b.addEventListener('pointerdown', () => {
    if (playing) return;
    flash(i);
    if (!seq.length) {
      found.add(i);
      hud();
      if (found.size === PADS.length) {
        const btn = $('#padStart');
        btn.disabled = false;
        btn.textContent = '▶ ¡Reto de secuencia!';
        ctx.status('¡Descubriste todos los sonidos! Ahora el reto 🎯', 'ok');
      }
      return;
    }
    if (!listening) return;
    input.push(i);
    const pos = input.length - 1;
    if (input[pos] !== seq[pos]) {
      listening = false; lives--; hud();
      if (!lives) { ctx.finish(points, CFG.rounds * 10, `Llegaste a la ronda ${round + 1}.`); return; }
      ctx.status('¡Ups! Otra vez…', 'err');
      later(playSeq, 1000);
      return;
    }
    if (input.length === seq.length) {
      listening = false; round++; points += 10; hud();
      if (round >= CFG.rounds) { ctx.finish(points, CFG.rounds * 10, '¡Gran memoria sonora! 🌈'); return; }
      ctx.status('¡Bien! +10', 'ok');
      seq.push(Math.floor(Math.random() * PADS.length));
      later(playSeq, 900);
    }
  }));
  $('#padStart').addEventListener('click', (e) => {
    e.currentTarget.parentElement.hidden = true;
    seq = [Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)];
    hud();
    playSeq();
  });
  hud();
  return () => timers.forEach(clearTimeout);
}

/* ----------------------------------------------------------------
   RECEPCIÓN — trivia de Musicala
---------------------------------------------------------------- */
function buildTrivia(host, ctx) {
  const salones = SPACES.filter((s) => s.visitable).length;
  const musica = SPACES.filter((s) => s.type === 'musica').length;
  const POOL = [
    { q: '¿Cuántos salones de clase tiene la sede?', a: String(salones), o: ['6', '8', String(salones), '12'] },
    { q: '¿Cómo se llama la metodología de Musicala?', a: 'CREA', o: ['CREA', 'ARTE', 'SOL', 'RITMO'] },
    { q: '¿Qué áreas artísticas enseña Musicala?', a: 'Música, danza, teatro y artes plásticas', o: ['Solo música', 'Música, danza, teatro y artes plásticas', 'Música y deportes', 'Pintura y cocina'] },
    { q: '¿Cuántos pisos tiene la sede?', a: '2', o: ['1', '2', '3', '4'] },
    { q: '¿En qué salón se hacen muestras y conferencias?', a: 'Salón 3', o: ['Salón 1', 'Salón 3', 'Salón 7', 'Salón 10'] },
    { q: '¿Cuántos salones son de música?', a: String(musica), o: shuffle(['2', '3', String(musica), '7']).filter((v, i, a) => a.indexOf(v) === i).concat(['9']).slice(0, 4) },
    { q: '¿En qué ciudad queda Musicala?', a: 'Bogotá', o: ['Medellín', 'Cali', 'Bogotá', 'Barranquilla'] },
    { q: '¿Qué salón es de exploración artística?', a: 'Salón 7', o: ['Salón 2', 'Salón 5', 'Salón 7', 'Salón 9'] },
    { q: '¿Qué hay en los salones de danza para practicar?', a: 'Espejo y espacio libre', o: ['Pupitres', 'Espejo y espacio libre', 'Hornos', 'Computadores'] },
    { q: '¿Dónde te reciben al llegar a la sede?', a: 'Recepción', o: ['Cafetería', 'Recepción', 'Salón 5', 'Balcón'] },
  ];
  const CFG = [{ n: 5, secs: 0 }, { n: 7, secs: 15 }, { n: 8, secs: 8 }][ctx.level];
  const qs = shuffle(POOL).slice(0, CFG.n);
  ctx.help(`${CFG.n} preguntas${CFG.secs ? `, ${CFG.secs} segundos cada una` : ', sin límite de tiempo'}. Respuesta rápida = más puntos.`);
  let i = 0, points = 0, streak = 0, timer = 0, tStart = 0;
  const maxPts = CFG.n * (CFG.secs ? 15 : 10);
  const render = () => {
    const item = qs[i];
    host.innerHTML = `
      <div class="quiz">
        <div class="quiz__progress">${qs.map((_, k) => `<i class="${k < i ? 'is-done' : k === i ? 'is-now' : ''}"></i>`).join('')}</div>
        ${CFG.secs ? '<div class="quiz__time"><span id="quizTime"></span></div>' : ''}
        <p class="quiz__q">${item.q}</p>
        <div class="quiz__opts">${shuffle(item.o).map((o) => `<button class="quiz__opt" data-o="${o}">${o}</button>`).join('')}</div>
      </div>`;
    tStart = performance.now();
    host.querySelectorAll('.quiz__opt').forEach((b) => b.addEventListener('click', () => answer(b)));
    if (CFG.secs) {
      clearInterval(timer);
      timer = setInterval(() => {
        const left = CFG.secs * 1000 - (performance.now() - tStart);
        $('#quizTime').style.width = `${Math.max(0, left / (CFG.secs * 10))}%`;
        if (left <= 0) answer(null);
      }, 100);
    }
    ctx.score(points);
    ctx.extra(`Pregunta <b>${i + 1}/${CFG.n}</b>${streak > 1 ? ` · 🔥 x${streak}` : ''}`);
  };
  function answer(btn) {
    clearInterval(timer);
    const item = qs[i];
    const ok = btn && btn.dataset.o === item.a;
    host.querySelectorAll('.quiz__opt').forEach((b) => {
      b.disabled = true;
      if (b.dataset.o === item.a) b.classList.add('is-right');
    });
    if (btn && !ok) btn.classList.add('is-wrong');
    if (ok) {
      streak++;
      const speed = CFG.secs ? Math.max(0, Math.round(5 * (1 - (performance.now() - tStart) / (CFG.secs * 1000)))) : 0;
      points += 10 + speed;
      ctx.status(`¡Correcto! +${10 + speed}`, 'ok');
      sound('ding');
    } else {
      streak = 0;
      ctx.status(btn ? `Era: ${item.a}` : `¡Se acabó el tiempo! Era: ${item.a}`, 'err');
      note(220, 0, 0.25, 'sawtooth', 0.06);
    }
    ctx.score(points);
    setTimeout(() => {
      i++;
      if (i >= qs.length) ctx.finish(points, maxPts, '¡Ya conoces Musicala! 🎓');
      else { ctx.status(''); render(); }
    }, 1300);
  }
  render();
  return () => clearInterval(timer);
}

/* ----------------------------------------------------------------
   CAFETERÍA — memoria de instrumentos
---------------------------------------------------------------- */
function buildMemory(host, ctx) {
  const ALL = ['🎸', '🎹', '🥁', '🎻', '🎺', '🎷', '🪇', '🪈', '🎤', '🪗'];
  const CFG = [{ pairs: 4, cols: 4 }, { pairs: 6, cols: 4 }, { pairs: 8, cols: 4 }][ctx.level];
  ctx.help(`Encuentra las ${CFG.pairs} parejas de instrumentos con la menor cantidad de intentos.`);
  const cards = shuffle(shuffle(ALL).slice(0, CFG.pairs).flatMap((e) => [e, e]));
  host.innerHTML = `<div class="memo" style="--cols:${CFG.cols}">${cards.map((e, i) => `
    <button class="memo__card" data-i="${i}" aria-label="Carta ${i + 1}">
      <span class="memo__back">♪</span><span class="memo__front">${e}</span></button>`).join('')}</div>`;
  const els = [...host.querySelectorAll('.memo__card')];
  let open = [], moves = 0, matched = 0, lock = false, t0 = 0;
  const maxPts = CFG.pairs * 10;
  const hud = () => { ctx.score(Math.max(0, maxPts - Math.max(0, moves - CFG.pairs) * 3)); ctx.extra(`Intentos <b>${moves}</b> · Parejas <b>${matched}/${CFG.pairs}</b>`); };
  els.forEach((el) => el.addEventListener('click', () => {
    if (lock || el.classList.contains('is-open') || el.classList.contains('is-done')) return;
    if (!t0) t0 = performance.now();
    el.classList.add('is-open');
    note(600 + open.length * 200, 0, 0.1, 'sine', 0.1);
    open.push(el);
    if (open.length < 2) return;
    moves++;
    const [a, b] = open;
    if (cards[a.dataset.i] === cards[b.dataset.i]) {
      matched++;
      setTimeout(() => { a.classList.add('is-done'); b.classList.add('is-done'); }, 250);
      sound('ding');
      open = [];
      hud();
      if (matched === CFG.pairs) {
        const secs = Math.round((performance.now() - t0) / 1000);
        setTimeout(() => ctx.finish(Math.max(0, maxPts - Math.max(0, moves - CFG.pairs) * 3), maxPts, `${moves} intentos en ${secs} s.`), 700);
      }
    } else {
      lock = true;
      hud();
      setTimeout(() => { a.classList.remove('is-open'); b.classList.remove('is-open'); open = []; lock = false; }, 800);
    }
  }));
  hud();
}

/* ----------------------------------------------------------------
   Integración con Musi y el plano
---------------------------------------------------------------- */
const baseShowBubble = showBubble;
showBubble = function (s, say, isNew) {
  baseShowBubble(s, say, isNew);
  if (!hasGame(s)) return;
  const actions = $('#bubbleActions');
  const b = document.createElement('button');
  const m = bestMedal(s.id);
  b.textContent = m ? `${medalEmoji(m)} Jugar otra vez` : '🎮 Entrar a jugar';
  b.addEventListener('click', () => enterRoom(s.id));
  actions.prepend(b);
};

/* Medallas en el pasaporte */
const baseRenderPassport = renderPassport;
renderPassport = function (justStamped) {
  baseRenderPassport(justStamped);
  const head = document.querySelector('.passport__head');
  if (!head) return;
  const count = (id) => STAMPS.filter((r) => bestMedal(r) === id).length;
  const el = document.createElement('span');
  el.className = 'passport__medals';
  el.title = 'Medallas ganadas en los mini-juegos';
  el.innerHTML = MEDALS.map((m) => `<span>${m.emoji}<b>${count(m.id)}</b></span>`).join('');
  head.appendChild(el);
  // Medalla sobre cada sello
  document.querySelectorAll('.stamp[data-walk]').forEach((st) => {
    const m = bestMedal(st.dataset.walk);
    if (m) st.dataset.medal = medalEmoji(m);
  });
};

/* Estado de cada espacio en el plano: visitado / medalla */
function markTiles() {
  document.querySelectorAll('.space[data-id]').forEach((el) => {
    const id = el.dataset.id;
    el.classList.toggle('is-visited', game.visited.has(id));
    const m = bestMedal(id);
    if (m) el.dataset.medal = medalEmoji(m); else delete el.dataset.medal;
    el.classList.toggle('has-game', hasGame(byId(id)));
  });
}
const baseBuildFloors = buildFloors;
buildFloors = function () { baseBuildFloors(); markTiles(); };

document.addEventListener('DOMContentLoaded', () => { renderPassport(); markTiles(); });
