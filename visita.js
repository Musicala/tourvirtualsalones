// El orden conserva los índices guardados por el reproductor anterior.
const visits = [
  { key: 'general', name: 'Visita general', rooms: [] },
  { key: 'estimulacion', name: 'Estimulación artística', rooms: [7] },
  { key: 'artesplasticas', name: 'Artes plásticas', rooms: [2, 6] },
  { key: 'danzas', name: 'Danza', rooms: [1, 9] },
  { key: 'musica', name: 'Música', rooms: [3, 4, 5, 8, 10] },
];

function visitContact(topic) {
  const message = '¡Hola Musicala! Vi ' + topic + ' y quiero agendar una visita a la sede.';
  return 'https://wa.me/' + SEDE.whatsapp + '?text=' + encodeURIComponent(message);
}

function visitActions(container, url, topic, video) {
  container.className = 'visit-links';
  container.replaceChildren();
  function link(title, href) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = title;
    container.append(a);
    return a;
  }
  if (video) link('▶ Ver video', 'index.html?video=' + video.key);
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copiar enlace';
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = '¡Enlace copiado!';
      setTimeout(() => { copy.textContent = 'Copiar enlace'; }, 2300);
    } catch {
      prompt('Copia este enlace', url);
    }
  };
  container.append(copy);
  const contact = link('Agendar por WhatsApp', visitContact(topic));
  contact.className = 'contact-link';
  contact.target = '_blank';
  contact.rel = 'noopener';
}

function originalLink(original, label = 'Ver original') {
  const link = document.createElement('a');
  link.href = original;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = label;
  return link;
}

function roomLinks(container, id, url) {
  const space = SPACES.find(item => item.id === id);
  const video = visits.find(item => item.rooms.some(number => id === 'salon-' + number));
  visitActions(container, url, space?.name || 'la sede', video || visits[0]);
}

function setupVideos() {
  const dialog = document.getElementById('cinema');
  const player = document.getElementById('movie');
  const playlist = document.getElementById('playlist');
  const areas = document.getElementById('areas');
  const related = document.getElementById('related');
  const params = new URLSearchParams(location.search);
  const key = params.get('video');
  let opener = document.querySelector('.watch');
  const resume = document.createElement('a');
  resume.className = 'automatic';
  resume.hidden = true;
  areas.before(resume);

  function remember(index) {
    resume.hidden = !index || !visits[index];
    if (!resume.hidden) {
      resume.href = '?video=' + visits[index].key;
      resume.textContent = 'Continuar con ' + visits[index].name;
    }
  }
  const savedKey = 'tour_musicala_idx';
  let currentIndex = 0;

  function playVisit(index) {
    currentIndex = (index + visits.length) % visits.length;
    const visit = visits[currentIndex];
    dialog.scrollTop = 0;
    const path = '?video=' + visit.key;
    history.replaceState(history.state, '', path);
    try { localStorage.setItem(savedKey, currentIndex); } catch {}
    document.getElementById('movieName').textContent = visit.name;
    document.getElementById('counter').textContent = (currentIndex + 1) + ' de ' + visits.length;
    remember(currentIndex);
    player.poster = 'assets/fotos/video-' + visit.key + '.webp';
    player.classList.toggle('portrait', !currentIndex);
    player.src = 'videos/' + visit.key + '.mp4';
    document.getElementById('openMovie').href = player.src;
    Array.from(playlist.children).forEach((button, i) => {
      button.setAttribute('aria-current', String(i === currentIndex));
    });
    related.replaceChildren();
    for (const number of visit.rooms) {
      const link = document.createElement('a');
      link.href = 'index.html#salon-' + number;
      link.textContent = 'Ver salón ' + number;
      related.append(link);
    }
    visitActions(document.getElementById('movieLinks'), location.href, 'el video de ' + visit.name);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    player.play().catch(() => { /* El navegador puede requerir tocar Reproducir. */ });
  }

  visits.forEach((visit, i) => {
    const button = document.createElement('button');
    button.textContent = visit.name;
    button.onclick = () => playVisit(i);
    playlist.append(button);
    if (!i) return;
    const card = document.createElement('a');
    card.href = '?video=' + visit.key;
    card.innerHTML = '<div><img loading="lazy" alt="" src="assets/fotos/video-' + visit.key + '.webp"></div>' + visit.name;
    areas.append(card);
  });
  document.getElementById('prevMovie').onclick = () => playVisit(currentIndex - 1);
  document.getElementById('nextMovie').onclick = () => playVisit(currentIndex + 1);
  document.getElementById('expandMovie').onclick = () => {
    if (player.requestFullscreen) player.requestFullscreen().catch(() => window.open(player.src, '_blank'));
    else if (player.webkitEnterFullscreen) player.webkitEnterFullscreen();
    else window.open(player.src, '_blank');
  };
  document.getElementById('dismiss').onclick = () => dialog.close();
  dialog.onclose = () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    history.replaceState(null, '', location.pathname);
    if (opener.hidden) opener = document.querySelector('.watch');
    opener.focus({ preventScroll:true });
  };
  // Reproducir dentro del gesto del usuario también en navegadores móviles.
  document.getElementById('home').addEventListener('click', event => {
    const link = event.target.closest('a[href^="?video="]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const index = visits.findIndex(item => item.key === new URL(link.href).searchParams.get('video'));
    if (index < 0) return;
    event.preventDefault();
    opener = link;
    playVisit(index);
  });
  document.getElementById('openMovie').onclick = () => player.pause();
  const requested = visits.findIndex(item => item.key === key);
  if (requested >= 0) playVisit(requested);
  else {
    try {
      remember(Number(localStorage.getItem(savedKey)));
    } catch {}
  }
}

if (document.getElementById('cinema')) setupVideos();
