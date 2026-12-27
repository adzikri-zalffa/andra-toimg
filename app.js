const $ = s => document.querySelector(s);
const ready = fetch('/api/upload').then(r => r.json()).then(j => !!j.ok).catch(() => false);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('andra:' + k)) ?? d } catch { return d } };
const save = (k, v) => { try { localStorage.setItem('andra:' + k, JSON.stringify(v)) } catch {} };
let items = load('history', []);
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };
const btn = (label, fn, cls = 'btn ghost') => { const b = el('button', cls, label); b.onclick = fn; return b };

function toast(t) {
  const e = $('#toast'); e.textContent = t; e.classList.add('show');
  clearTimeout(e.t); e.t = setTimeout(() => e.classList.remove('show'), 2000);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t) }
  catch { const a = el('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove() }
  toast('Tersalin');
}
function qr(url, box) {
  const old = box.querySelector('.qr'); if (old) return old.remove();
  if (!window.QRCode) return toast('QR belum bisa dimuat');
  const d = el('div', 'qr'); box.append(d); new QRCode(d, { text: url, width: 160, height: 160 });
}
function actions(it, box) {
  const wrap = el('div'), linkbar = el('div', 'linkbar'), row = el('div', 'row');
  const use = fn => () => it.demo ? toast('Pratinjau, link belum aktif') : fn();
  const open = el('a', 'btn ghost', 'Buka'); open.href = it.url; open.target = '_blank'; open.rel = 'noopener';
  const html = it.video ? `<video src="${it.url}" controls></video>` : `<img src="${it.url}" alt="">`;
  const md = (it.video ? '' : '!') + `[file](${it.url})`;
  const shown = it.demo ? 'andra-toimg.vercel.app/' + (it.short || 'aB3xK9.jpg') : it.url.replace('https://', '');
  linkbar.append(el('span', null, shown), btn('Salin', use(() => copy(it.url)), 'btn'));
  row.append(open, btn('QR', use(() => qr(it.url, box))), btn('HTML', use(() => copy(html))), btn('Markdown', use(() => copy(md))));
  if (navigator.share) row.append(btn('Bagikan', use(() => navigator.share({ url: it.url }).catch(() => {}))));
  wrap.append(linkbar, row); return wrap;
}

async function shrink(f) {
  if (!$('#zip').checked || !/image\/(jpeg|png|webp)/.test(f.type)) return f;
  try {
    const img = await createImageBitmap(f), s = Math.min(1, 2560 / Math.max(img.width, img.height));
    const c = el('canvas'); c.width = img.width * s; c.height = img.height * s;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/webp', .92));
    return b && b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, '') + '.' + b.type.split('/')[1], { type: b.type }) : f;
  } catch { return f }
}
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const ABC = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => ABC[n % ABC.length]).join('');
async function send(file, progress, live) {
  if (!live) {
    for (let p = 20; p <= 100; p += 20) { await new Promise(r => setTimeout(r, 90)); progress(p) }
    return URL.createObjectURL(file);
  }
  const ext = TYPES[file.type];
  if (!ext) throw new Error('Format belum didukung');
  if (file.size > 50 * 1048576) throw new Error('Maksimal 50 MB per file');
  const { uploadPresigned } = await import('./blob-client.js');
  const name = rand() + '.' + ext;
  await uploadPresigned(name, file, { access: 'public', handleUploadUrl: '/api/upload', contentType: file.type, onUploadProgress: e => progress(e.percentage) });
  return location.origin + '/' + name;
}
async function handle(files) {
  for (const raw of files) {
    const video = raw.type.startsWith('video/');
    if (!video && !raw.type.startsWith('image/')) { toast('Hanya gambar atau video'); continue }
    const card = el('div', 'card'), title = el('b', null, raw.name), bar = el('div', 'bar'), fill = el('i'), info = el('small', null, 'Menyiapkan…');
    bar.append(fill); card.append(title, bar, info); $('#results').prepend(card);
    try {
      const f = await shrink(raw);
      const live = await ready;
      const url = await send(f, p => { fill.style.width = p + '%'; info.textContent = Math.round(p) + '%' }, live);
      const it = { id: Date.now() + Math.random(), name: raw.name, url, size: f.size, video, time: Date.now(), demo: !live, short: Math.random().toString(36).slice(2, 8) + (video ? '.mp4' : '.jpg') };
      items.unshift(it); save('history', items);
      const media = el(video ? 'video' : 'img'); media.src = url; if (video) media.controls = true; else media.alt = raw.name;
      info.textContent = size(f.size) + (it.demo ? ', pratinjau' : '');
      card.replaceChildren(media, title, info, actions(it, card));
    } catch (e) { bar.remove(); info.textContent = 'Gagal: ' + e.message + '. Coba lagi.' }
  }
}
$('#file').onchange = e => { handle([...e.target.files]); e.target.value = '' };
const drop = $('#drop');
['dragenter', 'dragover'].forEach(n => drop.addEventListener(n, e => { e.preventDefault(); drop.classList.add('over') }));
['dragleave', 'drop'].forEach(n => drop.addEventListener(n, e => { e.preventDefault(); drop.classList.remove('over') }));
drop.addEventListener('drop', e => handle([...e.dataTransfer.files]));
addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length) { go('home'); handle(f) } });

function count(b, v) {
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / 800)); b.textContent = Math.round(v * k); if (k < 1) requestAnimationFrame(step) };
  requestAnimationFrame(step);
}
function stats() {
  const vids = items.filter(i => i.video).length;
  const nums = [[items.length, 'Total unggahan'], [items.length - vids, 'Gambar'], [vids, 'Video'], [size(items.reduce((a, i) => a + i.size, 0)), 'Total ukuran']];
  $('#nums').replaceChildren(...nums.map(([v, l], i) => { const c = el('div', 'card num'), b = el('b', null, v); c.style.setProperty('--i', i); if (typeof v === 'number') count(b, v); c.append(b, el('small', null, l)); return c }));
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d });
  const n = days.map(d => items.filter(i => new Date(i.time).toDateString() === d.toDateString()).length), max = Math.max(1, ...n);
  $('#bars').replaceChildren(...days.map((d, i) => {
    const c = el('div'), b = el('i'); c.style.setProperty('--i', i); b.style.height = n[i] / max * 70 + '%';
    c.append(el('span', null, n[i]), b, el('small', null, d.toLocaleDateString('id', { weekday: 'short' }))); return c;
  }));
}
function list() {
  const q = $('#q').value.toLowerCase(), found = items.filter(i => i.name.toLowerCase().includes(q));
  $('#history').replaceChildren(...found.map(it => {
    const card = el('div', 'card'), head = el('div', 'item'), info = el('div');
    let thumb = el('span', 'ico', '▶');
    if (!it.video) { const img = el('img'); img.src = it.url; img.alt = ''; img.onerror = () => img.replaceWith(el('span', 'ico', '?')); thumb = img }
    info.append(el('b', null, it.name), el('small', null, new Date(it.time).toLocaleString('id') + (it.demo ? ' (pratinjau)' : '')));
    head.append(thumb, info);
    const row = actions(it, card);
    row.lastChild.append(btn('Hapus', () => { items = items.filter(x => x.id !== it.id); save('history', items); list() }));
    card.append(head, row); return card;
  }));
  [...$('#history').children].forEach((c, i) => c.style.setProperty('--i', i));
  if (!found.length) $('#history').append(el('p', 'card', items.length ? 'Tidak ditemukan' : 'Belum ada unggahan'));
}
$('#q').oninput = () => { $('#history').classList.add('still'); list() };
let armed;
$('#clear').onclick = e => {
  const b = e.target, reset = () => { clearTimeout(armed); armed = 0; b.textContent = 'Hapus semua' };
  if (!armed) { armed = setTimeout(reset, 3000); b.textContent = 'Yakin? Ketuk lagi'; return }
  reset(); items = []; save('history', items); list(); toast('Riwayat dihapus');
};
const nm = $('#nm'), hello = () => $('#hello').textContent = nm.value ? 'Halo, ' + nm.value : '';
nm.value = load('name', ''); nm.oninput = () => { save('name', nm.value); hello() }; hello();

const SKINS = { malam: ['Malam', '#211e47', '#f2f0ff', '#7865ff'], terang: ['Terang', '#ffffff', '#171a33', '#4353ff'], laut: ['Laut', '#0c3a46', '#e6fbff', '#ffd166'], sakura: ['Sakura', '#ffd9e6', '#3b1428', '#d6336c'] };
function skin(k) {
  document.documentElement.dataset.skin = k;
  document.querySelectorAll('.skin').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
}
for (const [k, [label, bg, fg, ac]] of Object.entries(SKINS)) {
  const b = btn(label, () => { skin(k); save('skin', k) }, 'skin'), s = el('span');
  b.dataset.k = k; b.style.background = bg; b.style.color = fg; s.style.background = ac;
  b.append(s); $('#skins').append(b);
}
skin(load('skin', matchMedia('(prefers-color-scheme: dark)').matches ? 'malam' : 'terang'));

// Menu: mengecil saat scroll, tahan lalu geser gelembung
const nav = $('#nav'), blob = $('#blob'), tabs = [...nav.querySelectorAll('.tab')];
let page = 'home', timer, dragging = false, px = 0, lastY = 0;
const mini = () => nav.classList.contains('mini');
function place() {
  const t = tabs.find(b => b.dataset.p === page);
  if (dragging || !t.offsetWidth) return;
  blob.style.width = t.offsetWidth + 'px'; blob.style.transform = `translateX(${t.offsetLeft}px)`;
}
const ORDER = ['home', 'stat', 'akun', 'tema', 'kontak'];
function wave() {
  const r = tabs.find(b => b.dataset.p === page).getBoundingClientRect();
  if (!r.width) return;
  const w = el('i', 'wave'); w.style.left = r.left + r.width / 2 + 'px'; w.style.top = r.top + r.height / 2 + 'px';
  w.onanimationend = () => w.remove(); document.body.append(w);
}
function go(p) {
  if (p === page) return;
  document.documentElement.style.setProperty('--dir', ORDER.indexOf(p) > ORDER.indexOf(page) ? 1 : -1);
  page = p;
  $('#history').classList.remove('still');
  document.querySelectorAll('[data-page]').forEach(s => s.hidden = s.dataset.page !== p);
  tabs.forEach(b => b.classList.toggle('on', b.dataset.p === p));
  if (p === 'stat') stats();
  if (p === 'akun') list();
  scrollTo(0, 0); place(); wave();
}
function follow() {
  const r = nav.getBoundingClientRect(), x = Math.max(38, Math.min(r.width - 38, px - r.left));
  blob.style.transform = `translateX(${x - 38}px)`;
  const dist = b => Math.abs(b.offsetLeft + b.offsetWidth / 2 - x);
  const near = tabs.reduce((a, b) => dist(b) < dist(a) ? b : a);
  if (near.dataset.p !== page) { navigator.vibrate?.(8); go(near.dataset.p) }
}
function stop() { clearTimeout(timer); dragging = false; nav.classList.remove('drag'); place() }
nav.addEventListener('pointerdown', e => {
  if (mini()) return;
  px = e.clientX; nav.setPointerCapture(e.pointerId);
  timer = setTimeout(() => { dragging = true; nav.classList.add('drag'); navigator.vibrate?.(20); follow() }, 300);
});
nav.addEventListener('pointermove', e => { px = e.clientX; if (dragging) follow() });
nav.addEventListener('pointerup', e => {
  if (mini()) return;
  if (!dragging) { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tab'); if (t) go(t.dataset.p) }
  stop();
});
nav.addEventListener('pointercancel', stop);
nav.addEventListener('contextmenu', e => e.preventDefault());
tabs.forEach(b => b.addEventListener('click', e => { if (!e.detail) go(b.dataset.p) }));
$('#mini').onclick = () => nav.classList.remove('mini');
addEventListener('scroll', () => {
  const y = scrollY;
  if (!dragging) { if (y > lastY + 3 && y > 20) nav.classList.add('mini'); else if (y < 10) nav.classList.remove('mini') }
  lastY = y;
}, { passive: true });
new ResizeObserver(place).observe(nav);
document.fonts?.ready.then(place);
place();

// Kotak kontak saat masuk
$('#wlinks').append(...[...document.querySelectorAll('.link')].map(a => a.cloneNode(true)));
const sws = document.querySelectorAll('[data-welcome]');
const setWelcome = v => { save('welcome', v); sws.forEach(s => s.checked = v) };
sws.forEach(s => s.onchange = () => { setWelcome(s.checked); toast(s.checked ? 'Kotak kontak dihidupkan' : 'Kotak kontak dimatikan') });
const showWelcome = load('welcome', true);
setWelcome(showWelcome);
$('#welcome').hidden = !showWelcome;
document.body.classList.toggle('locked', showWelcome);
const replay = s => { s.hidden = true; void s.offsetWidth; s.hidden = false };
$('#wclose').onclick = () => {
  const box = $('.box'); box.classList.add('bye');
  setTimeout(() => {
    $('#welcome').hidden = true; box.classList.remove('bye'); document.body.classList.remove('locked');
    go('home'); replay($('[data-page=home]'));
  }, 320);
};
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#welcome').hidden) $('#wclose').click() });

// Kilau kaca mengikuti sentuhan
addEventListener('pointermove', e => {
  const g = e.target.closest?.('.card,.drop,.box'); if (!g) return;
  const r = g.getBoundingClientRect();
  g.style.setProperty('--mx', e.clientX - r.left + 'px'); g.style.setProperty('--my', e.clientY - r.top + 'px');
});

// Urutan muncul untuk animasi
document.querySelectorAll('[data-page], #wlinks, #skins').forEach(s => [...s.children].forEach((c, i) => c.style.setProperty('--i', i)));
