/* MUSICALA · Visita guiada en fotos */
'use strict';

const $ = selector => document.querySelector(selector);
const spaces = new Map(SPACES.map(space => [space.id, space]));
const floors = ['Primer piso', 'Segundo piso'];
const names = {
  entrada: 'Entrada',
  'pasillo-recepcion': 'Pasillo de recepción',
  'escaleras-p1': 'Escaleras · primer piso',
  'escaleras-p2': 'Escaleras · segundo piso',
  'pasillo-p2': 'Pasillo del segundo piso',
};
const title = id => Object.hasOwn(names, id) ? names[id] : spaces.get(id).name.split(':')[0].split('/')[0].trim();
const stops = PHOTO_ROUTE.filter(id => photosOf(id).length);
const stepNumber = id => stops.indexOf(id) + 1;

// Acceso sugerido para cada espacio según los pasillos del plano.
// El orden de visita se guarda aparte en PHOTO_ROUTE.
const access = {
  entrada: ['recepcion'],
  recepcion: ['salon-1', 'pasillo-recepcion'],
  'pasillo-recepcion': ['pasillo-central', 'escaleras-p1'],
  'pasillo-central': ['salon-2', 'salon-6', 'cafeteria', 'salon-3', 'salon-4', 'salon-5', 'oficina'],
  'escaleras-p1': ['escaleras-p2'],
  'escaleras-p2': ['hall-p2'],
  'hall-p2': ['salon-10', 'pasillo-p2'],
  'pasillo-p2': ['salon-7', 'salon-8', 'salon-9'],
};
const accessOf = new Map();
for (const [hub, destinations] of Object.entries(access)) {
  for (const destination of destinations) accessOf.set(destination, hub);
}

function ancestors(id) {
  const path = [];
  while (id) {
    path.push(id);
    id = accessOf.get(id);
  }
  return path;
}

function passage(from, to) {
  const start = ancestors(from);
  const end = ancestors(to);
  const common = start.find(id => end.includes(id));
  return [...start.slice(0, start.indexOf(common)), common, ...end.slice(0, end.indexOf(common)).reverse()];
}

function requestedScene() {
  const scene = new URLSearchParams(location.search).get('scene');
  return accessOf.has(scene) || scene === 'entrada' ? scene : stops[0];
}

let current = requestedScene();
let timer = null;
let activePhoto;
const fullName = id => Object.hasOwn(names, id) ? names[id] : spaces.get(id).name.replace(': ', ' · ');
const desktop = matchMedia('(min-width: 960px) and (min-height: 541px)');
const landscape = matchMedia('(orientation:landscape)');
const directory = $('#directory');
const zoom = $('#zoom');
const contents = $('#contents');
const rail = $('#rail');
const buttons = new Map();

function showPhoto(src, index) {
  const photo = $('#photo');
  const next = new Image();
  activePhoto = next;
  photo.hidden = true;
  $('#missing').hidden = true;
  $('#enlarge').hidden = false;
  $('#stagePhoto').setAttribute('aria-busy', 'true');
  $('#stagePhoto').style.backgroundImage = '';
  next.onload = () => {
    if (next !== activePhoto) return;
    photo.alt = fullName(current);
    photo.src = src;
    photo.hidden = false;
    $('#stagePhoto').style.backgroundImage = `url("${src}")`;
    $('#stagePhoto').removeAttribute('aria-busy');
    const following = photosOf(nextId())[0];
    if (following && !navigator.connection?.saveData && !document.hidden) {
      const preload = new Image();
      preload.fetchPriority = 'low';
      preload.src = following;
    }
  };
  next.onerror = () => {
    if (next === activePhoto) showMissing('No se pudo cargar esta foto.');
  };
  next.src = src;
  const original = RESTORED_PHOTOS.get(src);
  $('#credits').replaceChildren();
  if (original) $('#credits').append(photoLabel(src) + ' · ', originalLink(original));
  [...$('#angles').children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
}

function showMissing(message) {
  activePhoto = null;
  $('#stagePhoto').removeAttribute('aria-busy');
  $('#stagePhoto').style.backgroundImage = '';
  $('#enlarge').hidden = true;
  $('#missing').hidden = false;
  $('#missing p').textContent = message;
  $('#missingLink').href = 'tour3d.html#' + current;
  $('#credits').replaceChildren();
}

function renderMedia(id) {
  const urls = photosOf(id);
  $('#angles').replaceChildren();
  $('#angles').hidden = urls.length < 2;
  if (!urls.length) {
    showMissing('Este espacio todavía no tiene foto.');
    return;
  }
  if (urls.length > 1) urls.forEach((url, i) => {
    const btn = document.createElement('button');
    btn.textContent = i + 1;
    btn.setAttribute('aria-label', 'Foto ' + (i + 1) + ' de ' + urls.length);
    btn.onclick = () => { pause(); showPhoto(url, i); };
    $('#angles').append(btn);
  });
  showPhoto(urls[0], 0);
}

function nextId() {
  if (current === 'salon-9') return 'salon-8';
  if (current === 'hall-p2' || current === 'pasillo-p2') return 'salon-7';
  return stops[stepNumber(current)];
}

function prevId() {
  if (current === 'salon-9') return 'pasillo-p2';
  if (current === 'pasillo-p2') return 'hall-p2';
  if (current === 'hall-p2') return 'escaleras-p2';
  return stops[stepNumber(current) - 2];
}

function renderNavigation() {
  const prev = prevId();
  const next = nextId();
  $('#prev').disabled = !prev;
  $('#prevName').textContent = prev ? title(prev) : '';
  $('#prev').hidden = !prev;
  $('#nextLabel').textContent = next ? 'Siguiente' : 'Volver al inicio';
  $('#nextName').textContent = next ? title(next) : 'Musicala';
  const connection = $('#connection');
  connection.replaceChildren();
  if (!next) {
    const restart = document.createElement('button');
    restart.textContent = '↺ Repetir recorrido';
    restart.onclick = () => goTo(stops[0]);
    connection.append(restart);
    return;
  }
  const path = passage(current, next);
  if (spaces.get(current).floor !== spaces.get(next).floor) {
    $('#nextLabel').textContent = 'Subir al segundo piso';
    $('#nextName').textContent = '';
    connection.textContent = 'Las escaleras conectan los dos pisos.';
  } else if (path.length > 2) {
    connection.append('Ruta sugerida por ');
    path.slice(1, -1).forEach((id, i) => {
      if (i) connection.append(' → ');
      if (VISIT_SCENES.has(id)) {
        const link = document.createElement('button');
        link.textContent = title(id);
        link.onclick = () => goTo(id);
        connection.append(link);
      } else {
        const model = document.createElement('a');
        model.href = 'tour3d.html#' + id;
        model.textContent = title(id) + ' en 3D ↗';
        connection.append(model);
      }
    });
  } else {
    connection.textContent = current === 'entrada' ? 'Desliza la foto o toca Siguiente.' : '';
  }
  const exits = access[current]?.filter(id => VISIT_SCENES.has(id) && id !== prev && id !== next) || [];
  if (exits.length) {
    const options = document.createElement('div');
    options.className = 'choices-here';
    options.append('Desde aquí: ');
    for (const id of exits) {
      const button = document.createElement('button');
      button.textContent = title(id);
      button.onclick = () => goTo(id);
      options.append(button);
    }
    connection.append(options);
  }
}

function goTo(id, automatic = false) {
  if (!automatic) pause();
  if (!id) {
    location.assign('index.html');
    return;
  }
  closeList();
  if (id === current) {
    setFloor(spaces.get(current).floor);
    revealCurrent();
    return;
  }
  const url = '?scene=' + encodeURIComponent(id);
  if (automatic) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  render(id);
}

function render(id) {
  current = id;
  const space = spaces.get(id);
  const index = stepNumber(id);
  document.title = fullName(id) + ' · Musicala';
  $('#sceneFloor').textContent = floors[space.floor - 1];
  $('#count').textContent = index ? index + ' de ' + stops.length : 'En el plano';
  $('#progress').max = stops.length;
  $('#progress').value = index;
  $('#progress').setAttribute('aria-valuetext', $('#count').textContent);
  $('#infoIcon').innerHTML = styleOf(space.type).icon;
  $('#infoIcon').style.background = colorOf(space);
  $('#infoName').textContent = fullName(id);
  $('#infoDesc').textContent = space.description;
  $('#model').href = 'tour3d.html#' + id;
  roomLinks($('#photoLinks'), id, new URL('?scene=' + id, location.href).href);
  renderMedia(id);
  renderNavigation();
  setFloor(space.floor);
  if (desktop.matches) revealCurrent();
  const scroller = document.scrollingElement;
  if (scroller.scrollTop) scroller.scrollTop = 0;
}

function revealCurrent() {
  const button = buttons.get(current);
  if (!button) return;
  const list = $('#list');
  const offset = button.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (offset < 0 || offset + button.offsetHeight > list.clientHeight) {
    list.scrollTop += offset - list.clientHeight / 2;
  }
}

function buildList() {
  for (const id of stops) {
    const b = document.createElement('button');
    b.className = 'destination';
    b.dataset.floor = spaces.get(id).floor;
    b.innerHTML = `<span>${stepNumber(id)}</span><img loading="lazy" alt="" src="${thumbnailOf(id)}"><span>${fullName(id)}</span>`;
    b.onclick = () => {
      goTo(id);
      $('#infoName').focus({preventScroll:true});
    };
    buttons.set(id, b);
    $('#list').append(b);
  }
  for (const id of ['salon-9', 'pasillo-p2']) {
    const link = document.createElement('a');
    link.href = 'tour3d.html#' + id;
    link.dataset.floor = spaces.get(id).floor;
    link.textContent = title(id) + ' · Ver en 3D ↗';
    $('#list').append(link);
  }
}

function setFloor(floor) {
  for (const tab of document.querySelectorAll('.tabs button')) {
    tab.setAttribute('aria-pressed', String(Number(tab.dataset.floor) === floor));
  }
  for (const row of $('#list').children) {
    row.hidden = Number(row.dataset.floor) !== floor;
    if (buttons.get(current) === row) row.setAttribute('aria-current', 'step');
    else row.removeAttribute('aria-current');
  }
  $('#list').scrollTop = 0;
  // Girar el plano ancho igual que el mapa interactivo, con los números derechos.
  const wide = desktop.matches || landscape.matches;
  const w = wide ? GRID.h : GRID.w;
  const h = wide ? GRID.w : GRID.h;
  const rooms = SPACES.filter(s => s.floor === floor).map(s => {
    const here = s.id === current;
    const number = stepNumber(s.id);
    const label = number || '';
    const x = wide ? GRID.h - s.y - s.h : s.x;
    const y = wide ? s.x : s.y;
    const width = wide ? s.h : s.w;
    const height = wide ? s.w : s.h;
    return `<g ${number ? `data-destination="${s.id}"` : ''}><title>${s.name}</title>
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="2" fill="${here ? '#6028ed' : number ? colorOf(s) : '#edeaf5'}" stroke="white"/>
      <text x="${x + width / 2}" y="${y + height / 2}" fill="${here ? 'white' : '#39236f'}">${label}</text></g>`;
  });
  $('#plan').innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Ubicación de las paradas del ${floors[floor-1]}">
    ${rooms.join('')}</svg><p>Elige un número o un nombre de la lista.</p>`;
}

function placeDirectory() {
  if (directory.open && desktop.matches) directory.close();
  if (desktop.matches) rail.append(contents);
  else if (!directory.contains(contents)) directory.append(contents);
}

function openList() {
  pause();
  setFloor(spaces.get(current).floor);
  directory.showModal();
  revealCurrent();
}

function closeList() {
  if (directory.open) directory.close();
}

function pause() {
  if (timer === null) return;
  clearTimeout(timer);
  timer = null;
  $('#autoBtn').textContent = '▶ Automático';
  $('#autoBtn').setAttribute('aria-pressed', 'false');
}

function play() {
  if (timer) return pause();
  if (!nextId()) goTo(stops[0], true);
  document.scrollingElement.scrollTop = 0;
  $('#autoBtn').textContent = 'Ⅱ Pausar';
  $('#autoBtn').setAttribute('aria-pressed', 'true');
  function advance() {
    if (!$('#stagePhoto').hasAttribute('aria-busy')) goTo(nextId(), true);
    if (!nextId()) pause();
    else timer = setTimeout(advance, 7000);
  }
  timer = setTimeout(advance, 7000);
}

$('#plan').onclick = event => {
  const target = event.target.closest('[data-destination]');
  if (!target) return;
  goTo(target.dataset.destination);
  $('#infoName').focus({preventScroll:true});
};
buildList();
render(current);
placeDirectory();
function refreshLayout() {
  placeDirectory();
  setFloor(spaces.get(current).floor);
  if (desktop.matches || directory.open) revealCurrent();
}
desktop.addEventListener('change', refreshLayout);
landscape.addEventListener('change', refreshLayout);
$('#prev').onclick = () => goTo(prevId());
$('#next').onclick = () => goTo(nextId());
$('#autoBtn').onclick = play;
$('#listBtn').onclick = openList;
$('#planBtn').onclick = () => {
  if (!desktop.matches) openList();
  else {
    pause();
    setFloor(spaces.get(current).floor);
    revealCurrent();
    $('#plan').scrollIntoView({block:'nearest'});
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('#plan').animate([{opacity:0.45},{opacity:1}], 350);
    }
  }
};
$('#closeList').onclick = closeList;
document.querySelectorAll('.tabs button').forEach(button => {
  button.onclick = () => { pause(); setFloor(Number(button.dataset.floor)); };
});
$('#enlarge').onclick = () => {
  pause();
  if (!activePhoto || $('#photo').hidden) return;
  $('#largePhoto').src = activePhoto.src;
  $('#largePhoto').alt = $('#photo').alt;
  zoom.showModal();
  scalePhoto(false);
};
function scalePhoto(expanded) {
  const frame = $('#panPhoto');
  const photo = $('#largePhoto');
  $('#zoomLevel').textContent = expanded ? 'Alejar −' : 'Acercar +';
  $('#zoomLevel').setAttribute('aria-pressed', String(expanded));
  if (!expanded) {
    photo.style.width = '';
    photo.style.height = '';
    return;
  }
  const {naturalWidth, naturalHeight} = activePhoto;
  const scale = Math.min(frame.clientWidth / naturalWidth, frame.clientHeight / naturalHeight);
  const factor = naturalWidth > naturalHeight * 3 ? 3.5 : 2;
  photo.style.width = Math.max(frame.clientWidth, naturalWidth * scale * factor) + 'px';
  photo.style.height = Math.max(frame.clientHeight, naturalHeight * scale * factor) + 'px';
  frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
  frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
}
$('#zoomLevel').onclick = () => scalePhoto($('#zoomLevel').getAttribute('aria-pressed') !== 'true');
$('#largePhoto').ondblclick = $('#zoomLevel').onclick;
addEventListener('resize', () => { if (zoom.open) scalePhoto(false); });
$('#dismissPhoto').onclick = () => zoom.close();
zoom.onclick = event => { if (event.target === zoom) zoom.close(); };
directory.onclick = event => { if (event.target === directory) closeList(); };
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft' && prevId()) goTo(prevId());
  if (e.key === 'ArrowRight' && nextId()) goTo(nextId());
});
addEventListener('popstate', () => {
  pause();
  zoom.close();
  closeList();
  render(requestedScene());
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('.resources').addEventListener('click', pause);
// Si se sale de la página en modo automático, al regresar queda en pausa.
addEventListener('pagehide', pause);
let touchStart;
$('#stagePhoto').addEventListener('touchcancel', () => { touchStart = null; }, {passive:true});
const stage = $('#stagePhoto');
stage.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
  pause();
}, {passive:true});
stage.addEventListener('touchmove', event => {
  if (event.touches.length > 1) touchStart = null;
}, {passive:true});
stage.addEventListener('touchend', event => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart.clientX;
  const dy = event.changedTouches[0].clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
  event.preventDefault();
  if (dx < 0 && nextId()) goTo(nextId());
  if (dx > 0 && prevId()) goTo(prevId());
}, {passive:false});
