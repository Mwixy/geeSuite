'use strict';
const { app, BrowserWindow, ipcMain, shell, screen, Menu, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, execFileSync } = require('child_process');

app.setName('geeSuite');
const isWin = process.platform === 'win32';
const iconPath = () => path.join(__dirname, '..', 'build', 'icons', '512x512.png');

const APPS = [
  { id: 'geemail', product: 'geeMail', exe: 'geemail', project: 'geeMail' },
  { id: 'geepresent', product: 'geePresent', exe: 'geepresent', project: 'geePresent' },
  { id: 'geewrite', product: 'geeWrite', exe: 'geewrite', project: 'geeWrite' },
];

const exists = (p) => { try { return !!p && fs.existsSync(p); } catch { return false; } };
const which = (cmd) => {
  try { return execFileSync(isWin ? 'where' : 'which', [cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/)[0].trim() || null; } catch { return null; }
};
// Folders that may hold the apps' source projects (dev setup) or their release builds.
function projectRoots() {
  const roots = [process.env.GEE_HOME, os.homedir(), path.join(os.homedir(), 'Projects'), path.resolve(app.getAppPath(), '..'), path.resolve(app.getAppPath(), '..', '..')];
  return [...new Set(roots.filter(Boolean))];
}
function projectDir(a) {
  for (const r of projectRoots()) { const d = path.join(r, a.project); if (exists(path.join(d, 'package.json')) && exists(path.join(d, 'src', 'main.js'))) return d; }
  return null;
}

// Returns how to start an app ({ cmd, args, how }) or null when it is not installed.
function findLaunch(a) {
  if (isWin) {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const cands = [
      path.join(local, 'Programs', a.product, `${a.product}.exe`),
      path.join(local, 'Programs', a.id, `${a.product}.exe`),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', a.product, `${a.product}.exe`),
    ];
    for (const c of cands) if (exists(c)) return { cmd: c, args: [], how: 'installed' };
  } else {
    const cands = [`/opt/${a.product}/${a.exe}`, `/usr/bin/${a.exe}`, `/usr/local/bin/${a.exe}`, which(a.exe)];
    for (const c of cands) if (exists(c)) return { cmd: c, args: [], how: 'installed' };
    const appimgDirs = [path.join(os.homedir(), 'Applications'), path.join(os.homedir(), 'Downloads'), path.join(os.homedir(), 'Desktop')];
    for (const d of appimgDirs) {
      try { const f = fs.readdirSync(d).find((n) => n.startsWith(`${a.product}-`) && n.endsWith('.AppImage')); if (f) return { cmd: path.join(d, f), args: [], how: 'installed' }; } catch { /* folder missing */ }
    }
  }
  const proj = projectDir(a);
  if (proj) {
    const unpacked = isWin ? path.join(proj, 'release', 'win-unpacked', `${a.product}.exe`) : path.join(proj, 'dist', 'linux-unpacked', a.exe);
    if (exists(unpacked)) return { cmd: unpacked, args: [], how: 'build' };
    const electron = path.join(proj, 'node_modules', 'electron', 'dist', isWin ? 'electron.exe' : 'electron');
    if (exists(electron)) return { cmd: electron, args: [proj], how: 'source' };
  }
  return null;
}
// An installer for the app, if one sits next to the launcher or in the app's project.
function findInstaller(a) {
  const exeDir = path.dirname(process.execPath);
  const dirs = [path.join(process.resourcesPath || '', 'installers'), path.join(exeDir, 'installers'), exeDir, path.join(os.homedir(), 'Downloads')];
  const proj = projectDir(a); if (proj) dirs.push(path.join(proj, 'release'), path.join(proj, 'dist'));
  const test = isWin ? (n) => n.startsWith(`${a.product} Setup`) && n.endsWith('.exe') : (n) => (n.startsWith(`${a.exe}_`) && n.endsWith('.deb')) || (n.startsWith(`${a.product}-`) && n.endsWith('.AppImage'));
  for (const d of dirs) { try { const f = fs.readdirSync(d).find(test); if (f) return path.join(d, f); } catch { /* none */ } }
  return null;
}

// Inside a Snap or Flatpak sandbox, other apps can't be started directly; their store page is opened instead.
const SANDBOX = process.env.SNAP ? 'snap' : process.env.FLATPAK_ID ? 'flatpak' : null;
const FLATPAK_IDS = { geemail: 'io.github.Mwixy.geeMail', geepresent: 'io.github.Mwixy.geePresent', geewrite: 'io.github.Mwixy.geeWrite' };
const storeUrl = (a) => (SANDBOX === 'snap' ? `snap://${a.id}` : `https://flathub.org/apps/${FLATPAK_IDS[a.id]}`);

function status() {
  if (SANDBOX) return APPS.map((a) => ({ id: a.id, installed: true, how: SANDBOX, installer: false }));
  return APPS.map((a) => { const l = findLaunch(a); return { id: a.id, installed: !!l, how: l?.how || null, installer: !!findInstaller(a) }; });
}

let win;
function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1360, width), height: Math.min(880, height), minWidth: 900, minHeight: 600,
    title: 'geeSuite', icon: iconPath(), backgroundColor: nativeTheme.shouldUseDarkColors ? '#202020' : '#f3f3f3', frame: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('focus', () => win.webContents.send('suite:refresh'));
  win.on('maximize', () => win.webContents.send('suite:max', true));
  win.on('unmaximize', () => win.webContents.send('suite:max', false));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

ipcMain.handle('suite:status', () => status());
ipcMain.handle('suite:sandbox', () => SANDBOX);
ipcMain.handle('suite:launch', (_e, id) => {
  const a = APPS.find((x) => x.id === id); if (!a) return { ok: false, error: 'Unknown app' };
  if (SANDBOX) { shell.openExternal(storeUrl(a)).catch(() => {}); return { ok: true, how: SANDBOX, store: true }; }
  const l = findLaunch(a); if (!l) return { ok: false, error: 'not-installed' };
  try {
    const child = spawn(l.cmd, l.args, { detached: true, stdio: 'ignore', cwd: path.dirname(l.cmd), env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } });
    child.on('error', () => {});
    child.unref();
    return { ok: true, how: l.how };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('suite:install', async (_e, id) => {
  const a = APPS.find((x) => x.id === id); if (!a) return { ok: false };
  const inst = findInstaller(a);
  if (!inst) return { ok: false, error: 'no-installer' };
  if (inst.endsWith('.AppImage')) { try { fs.chmodSync(inst, 0o755); } catch { /* read-only */ } shell.showItemInFolder(inst); return { ok: true, shown: true }; }
  const err = await shell.openPath(inst);
  return err ? { ok: false, error: err } : { ok: true };
});
ipcMain.handle('win:minimize', () => win.minimize());
ipcMain.handle('win:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.handle('win:close', () => win.close());

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { Menu.setApplicationMenu(null); createWindow(); });
  app.on('window-all-closed', () => app.quit());
}
