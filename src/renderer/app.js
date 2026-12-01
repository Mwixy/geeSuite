'use strict';
/* geeSuite: lists the gee apps, shows what they look like and starts them. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const host = window.suite || { status: async () => [], launch: async () => ({ ok: false, error: 'preview' }), install: async () => ({ ok: false, error: 'preview' }), on() {}, minimize() {}, maximize() {}, close() {}, platform: 'browser' };

  const APPS = [
    {
      id: 'geemail', name: 'geeMail', kind: 'Email', icon: 'apps/geemail.png', version: '1.0.2',
      about: 'Email client for any IMAP/SMTP account: Gmail, Outlook, Yandex, iCloud or your own server. The interface is in Turkish.',
      shots: [['shots/geemail-1.jpg', 'Inbox'], ['shots/geemail-2.jpg', 'Reading a message']],
      facts: [
        ['Accounts', 'Any IMAP/SMTP provider, several at once'],
        ['Offline', 'Your 100 newest emails are kept on disk (up to 250 MB)'],
        ['Inbox tabs', 'Primary, Promotions, Social, Updates'],
        ['Language', 'Turkish'],
      ],
    },
    {
      id: 'geepresent', name: 'geePresent', kind: 'Presentations', icon: 'apps/geepresent.png', version: '1.0.1',
      about: 'Opens, edits and saves PowerPoint files. Themes, layouts, shapes, tables, charts, transitions and animations, with a presenter view for the slide show.',
      shots: [['shots/geepresent-1.jpg', 'Editing a deck'], ['shots/geepresent-2.jpg', 'Start screen']],
      facts: [
        ['Files', '.pptx (open and save), PDF and PNG export'],
        ['Slide show', 'Full screen with presenter view'],
        ['Animations', 'Entrance, emphasis, exit, motion paths'],
        ['Language', 'English'],
      ],
    },
    {
      id: 'geewrite', name: 'geeWrite', kind: 'Documents', icon: 'apps/geewrite.png', version: '1.0.2',
      about: 'Word processor for .docx files. Type / to insert things, use Markdown shortcuts, and drag pictures anywhere on the page, including over the text.',
      shots: [['shots/geewrite-1.jpg', 'A document with a table and pictures'], ['shots/geewrite-2.jpg', 'Start screen']],
      facts: [
        ['Files', '.docx (open and save), PDF, HTML, Markdown, text'],
        ['Pictures', 'In line, wrapped, behind or in front of text'],
        ['Pages', 'Headers, footers, page numbers, margins'],
        ['Language', 'English'],
      ],
    },
  ];
  const status = {};
  let sandbox = null; // 'snap' | 'flatpak' | null
  const openLabel = () => (sandbox === 'snap' ? 'Show in App Center' : sandbox === 'flatpak' ? 'Show on Flathub' : 'Open');
  let current = localGet('suite.app') || 'geemail';
  let shotIdx = 0;

  function localGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function localSet(k, v) { try { localStorage.setItem(k, v); } catch { /* storage off */ } }
  const ms = (n) => `<span class="ms">${n}</span>`;
  const app = () => APPS.find((a) => a.id === current) || APPS[0];

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000);
  }
  function stateText(a) {
    const s = status[a.id];
    if (!s) return 'Checking…';
    if (!s.installed) return 'Not installed';
    return { installed: 'Installed', build: 'Local build', source: 'Running from source', snap: 'In the Snap Store', flatpak: 'On Flathub' }[s.how] || 'Installed';
  }

  function renderList() {
    $('#list').innerHTML = APPS.map((a, i) => `<button class="item ${a.id === current ? 'on' : ''}" data-id="${a.id}" title="${a.name} (${i + 1})">
      <img src="${a.icon}" alt=""><span class="item-text"><b>${a.name}</b><small>${stateText(a)}</small></span></button>`).join('');
  }

  function renderMain() {
    const a = app(); const s = status[a.id];
    const installed = s?.installed;
    const primary = !s ? '<button class="btn primary" disabled>Open</button>'
      : installed ? `<button class="btn primary" data-launch="${a.id}">${openLabel()}</button>`
        : `<button class="btn primary" data-install="${a.id}">${s.installer ? 'Install' : 'Get installer'}</button>`;
    shotIdx = Math.min(shotIdx, a.shots.length - 1);
    $('#main').innerHTML = `<div class="page">
      <div class="head">
        <img class="icon" src="${a.icon}" alt="">
        <div class="head-text">
          <h1>${a.name}</h1>
          <div class="sub">${a.kind} · version ${a.version} · <span class="state ${installed ? 'ok' : ''}">${stateText(a)}</span></div>
        </div>
        <div class="head-actions">${primary}</div>
      </div>
      <figure class="shot">
        <div class="frame">${a.shots.map(([src, cap], i) => `<img src="${src}" alt="${cap}" class="${i === shotIdx ? 'on' : ''}">`).join('')}</div>
        <figcaption>
          <span class="cap">${a.shots[shotIdx][1]}</span>
          <span class="pager">${a.shots.map((_, i) => `<button class="${i === shotIdx ? 'on' : ''}" data-shot="${i}" title="Screenshot ${i + 1}"></button>`).join('')}</span>
        </figcaption>
      </figure>
      <div class="cols">
        <section><h2>About</h2><p>${a.about}</p></section>
        <section><h2>Details</h2><dl>${a.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>
      </div>
    </div>`;
  }
  function render() { renderList(); renderMain(); }

  function select(id) {
    if (!APPS.some((a) => a.id === id)) return;
    if (id !== current) { current = id; shotIdx = 0; localSet('suite.app', id); }
    render();
    $('#main').scrollTop = 0;
  }
  function setShot(i) {
    shotIdx = i;
    $$('.frame img').forEach((im, k) => im.classList.toggle('on', k === i));
    $$('.pager button').forEach((b, k) => b.classList.toggle('on', k === i));
    $('.cap').textContent = app().shots[i][1];
  }

  async function launch(id, btn) {
    const a = APPS.find((x) => x.id === id);
    if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    const r = await host.launch(id);
    setTimeout(() => { if (btn) { btn.disabled = false; btn.textContent = openLabel(); } }, 1500);
    if (r.ok) return;
    if (r.error === 'not-installed') { toast(`${a.name} isn't installed.`); refresh(); } else toast(`Couldn't open ${a.name}${r.error ? ` (${r.error})` : ''}.`);
  }
  async function install(id) {
    const a = APPS.find((x) => x.id === id);
    const r = await host.install(id);
    if (r.ok) toast(r.shown ? `The ${a.name} AppImage is in the folder that just opened.` : `Opening the ${a.name} installer.`);
    else toast(host.platform === 'linux' ? `Install it with: sudo apt install ${a.id}` : `No ${a.name} installer found. Put "${a.name} Setup" next to geeSuite.`);
  }
  async function refresh() {
    try { (await host.status()).forEach((s) => { status[s.id] = s; }); } catch { /* preview */ }
    render();
  }

  document.addEventListener('click', (e) => {
    const it = e.target.closest('.item'); if (it) { select(it.dataset.id); return; }
    const l = e.target.closest('[data-launch]'); if (l) { launch(l.dataset.launch, l); return; }
    const i = e.target.closest('[data-install]'); if (i) { install(i.dataset.install); return; }
    const p = e.target.closest('[data-shot]'); if (p) { setShot(+p.dataset.shot); return; }
    if (e.target.closest('.frame')) setShot((shotIdx + 1) % app().shots.length);
  });
  document.addEventListener('keydown', (e) => {
    const n = { 1: 0, 2: 1, 3: 2 }[e.key];
    if (n !== undefined) select(APPS[n].id);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const k = APPS.findIndex((a) => a.id === current); select(APPS[(k + (e.key === 'ArrowDown' ? 1 : APPS.length - 1)) % APPS.length].id); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') setShot((shotIdx + (e.key === 'ArrowRight' ? 1 : app().shots.length - 1)) % app().shots.length);
    if (e.key === 'Enter') { const b = $('[data-launch]'); if (b) launch(b.dataset.launch, b); }
  });
  $('#refresh').onclick = () => { refresh(); toast('Checked for installed apps.'); };
  $('#wMin').onclick = () => host.minimize();
  $('#wMax').onclick = () => host.maximize();
  $('#wClose').onclick = () => host.close();
  host.on('suite:max', (m) => { $('#wMax .ms').textContent = m ? 'filter_none' : 'crop_square'; });
  host.on('suite:refresh', () => refresh());
  document.body.classList.add(`os-${host.platform}`);

  render();
  (host.sandbox ? host.sandbox() : Promise.resolve(null)).then((s) => { sandbox = s; }).catch(() => {}).finally(refresh);
})();
