// Captures real product screenshots of geeMail, geePresent and geeWrite for the launcher showcase.
// Usage: npm run shots   (expects the three app projects in sibling folders next to this one)
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const parent = path.join(root, '..');
const out = path.join(root, 'src', 'renderer', 'shots');
const W = 1600, H = 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Stub IPC so the apps' renderers run without their own main processes.
const stubs = { 'app:recent': () => [], 'win:isMaximized': () => false };
['app:capture', 'app:confirmClose', 'app:forceClose', 'app:fullscreen', 'app:newWindow', 'app:openExternal', 'app:print', 'app:removeRecent', 'app:showItem',
  'file:exportImages', 'file:exportPdf', 'file:openDialog', 'file:pickImages', 'file:read', 'file:save', 'win:close', 'win:maximize', 'win:minimize'].forEach((c) => { stubs[c] = () => null; });
Object.entries(stubs).forEach(([c, fn]) => ipcMain.handle(c, fn));

async function open(project, withPreload) {
  const win = new BrowserWindow({
    width: W, height: H, show: false, frame: false, useContentSize: true,
    webPreferences: { offscreen: true, preload: withPreload ? path.join(parent, project, 'src', 'preload.js') : undefined, contextIsolation: true, sandbox: true },
  });
  win.webContents.setFrameRate(30);
  win.webContents.on('console-message', (_e, lvl, msg) => { if (lvl >= 2) console.log('[' + project + ']', msg); });
  try { await win.loadFile(path.join(parent, project, 'src', 'renderer', 'index.html')); } catch (e) { console.log('load warning', project, e.code); await sleep(1500); }
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  await sleep(1200);
  return win;
}
async function shot(win, name) {
  await sleep(900);
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: W, height: H });
  fs.writeFileSync(path.join(out, name), img.toJPEG(88));
  console.log('saved', name);
}
const js = (win, code) => win.webContents.executeJavaScript(`(async () => { ${code} })().catch((e) => String(e))`);

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  try {
    // geeMail: runs on its built-in demo data when no preload is present.
    const m = await open('geeMail', false);
    await shot(m, 'geemail-1.jpg');
    await js(m, `const row = document.querySelector('.row, .mail-row, tr.zA, [data-uid]'); if (row) row.click();`);
    await shot(m, 'geemail-2.jpg');
    m.destroy();

    // geePresent: open a themed sample deck.
    const p = await open('geePresent', true);
    const deck = fs.readFileSync(path.join(__dirname, 'samples', 'deck.pptx')).toString('base64');
    await js(p, `const b = Uint8Array.from(atob(${JSON.stringify(deck)}), (c) => c.charCodeAt(0)); await GP.openBuffer(b.buffer, 'Quarterly Review.pptx', null);`);
    await shot(p, 'geepresent-1.jpg');
    await js(p, `GP.showBackstage('home', true);`);
    await shot(p, 'geepresent-2.jpg');
    p.destroy();

    // geeWrite: a report template with a picture placed freely over the text.
    const w = await open('geeWrite', true);
    const docx = fs.readFileSync(path.join(__dirname, 'samples', 'doc.docx')).toString('base64');
    await js(w, `const b = Uint8Array.from(atob(${JSON.stringify(docx)}), (c) => c.charCodeAt(0)); await GW.openBuffer(b.buffer, 'Sindirim Sistemi.docx', null);`);
    await shot(w, 'geewrite-1.jpg');
    await js(w, `GW.showBackstage('home', true);`);
    await shot(w, 'geewrite-2.jpg');
    w.destroy();
  } catch (e) { console.error('capture failed', e); }
  app.quit();
});
