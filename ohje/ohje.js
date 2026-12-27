'use strict';
const chapters = [
  ['Tervetuloa LC-Tallille', 15],
  ['Pelin avaus ja kartta-alueet', 15],
  ['Oma ratsastaja', 20],
  ['Hevosen valinta', 20],
  ['Ohjaus ja askellajit', 20],
  ['Hevosen hoito ja mieliala', 40],
  ['Tehtävät, kisat ja peliraha', 20],
  ['Ostoksilla kauppakeskuksessa', 20],
  ['Pelitili ja kaverikutsut', 30],
];
const $ = selector => document.querySelector(selector);
const video = $('video');
const number = i => String(i + 1).padStart(2, '0');
const hash = i => '#osa-' + (i + 1);
const links = chapters.map(([title, duration], i) => {
  const item = document.createElement('li');
  const link = document.createElement('a');
  const image = new Image();
  image.src = number(i) + '.jpg';
  image.alt = '';
  const time = document.createElement('time');
  time.dateTime = 'PT' + duration + 'S';
  time.textContent = '0:' + duration;
  link.href = hash(i);
  link.append(image, title, time);
  item.append(link);
  $('ol').append(item);
  return link;
});

let active = -1;
function neighbor(link, i) {
  link.hidden = !chapters[i];
  if (link.hidden) {
    link.removeAttribute('href');
    return;
  }
  link.href = hash(i);
  link.querySelector('span').textContent = chapters[i][0];
}
function ended(done) {
  $('#player').classList.toggle('ended', done);
  $('#replay').hidden = !done;
}
function play() {
  const requested = active;
  video.play().catch(error => {
    if (active === requested && !['NotAllowedError', 'AbortError'].includes(error.name)) $('#error').hidden = false;
  });
}
function select(i, start) {
  if (i !== active) {
    video.pause();
    active = i;
    ended(false);
    $('#error').hidden = true;
    video.poster = number(i) + '.jpg';
    video.src = number(i) + '.mp4';
    $('#topic').textContent = chapters[i][0];
    $('#number').textContent = number(i) + ' / ' + number(chapters.length - 1);
    document.title = chapters[i][0] + ' | LC-Tallin video-ohjeet';
    links.forEach((a, n) => n === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'));
    neighbor($('#prev'), i - 1);
    neighbor($('#next'), i + 1);
  }
  if (start) {
    window.scrollTo(0, 0);
    video.focus({preventScroll:true});
    play();
  }
}
function indexOfHash(value) { return chapters.findIndex((_, i) => hash(i) === value); }
document.addEventListener('click', event => {
  const a = event.target.closest('a');
  if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  if (a.matches('.jump')) {
    event.preventDefault();
    $('#contents').scrollIntoView();
    links[active].focus({preventScroll:true});
    return;
  }
  const i = indexOfHash(a.hash);
  if (i < 0) return;
  event.preventDefault();
  history.replaceState(null, '', hash(i));
  select(i, true);
});
window.addEventListener('hashchange', () => select(Math.max(0, indexOfHash(location.hash)), false));
video.addEventListener('ended', () => ended(true));
video.addEventListener('play', () => ended(false));
video.addEventListener('error', () => { $('#error').hidden = false; });
$('#retry').onclick = () => { $('#error').hidden = true; video.load(); play(); };
$('#replay').onclick = () => { video.currentTime = 0; play(); };
const dialog = window.frameElement?.closest('dialog#videoGuide');
if (dialog) {
  $('#back').textContent = '× Sulje ohje';
  $('#back').onclick = event => { event.preventDefault(); dialog.close(); };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.fullscreenElement) dialog.close();
  });
}
select(Math.max(0, indexOfHash(location.hash)), false);
