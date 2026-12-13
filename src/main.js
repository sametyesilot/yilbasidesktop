// Yılbaşı Ağacı — Electron ana süreci (Windows + macOS)
// Dock'un (macOS) / görev çubuğunun (Windows) üstüne saydam, tıklamaları arkaya geçiren
// bir pencere açar. Sahnenin kendisi src/scene.js'de çizilir.
const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';
const TEST = process.env.YILBASI_TEST === '1';

const SCENE_H = 290;   // sahne şeridinin yüksekliği (px)
const BELOW = 24;      // pencerenin Dock/görev çubuğu kenarının altına taşan kısmı (kar sarkması için)

if (!TEST && !app.requestSingleInstanceLock()) { app.quit(); }

let win = null, tray = null;
let interactive = false;
let settings;

const DEFAULTS = { snow: true, sound: true, mode: 0, width: 'auto' };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() {
  if (TEST) return { ...DEFAULTS, sound: false };
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; }
  catch { return { ...DEFAULTS }; }
}
function saveSettings() {
  if (TEST) return;
  try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); }
  catch { /* ayar kaydedilemezse sessizce devam */ }
}

// Dock / görev çubuğunun yerini ve şeklini hesapla
function computeLayout() {
  const d = screen.getPrimaryDisplay();
  const b = d.bounds, wa = d.workArea;
  const bottomGap = (b.y + b.height) - (wa.y + wa.height);
  const hasBar = bottomGap > 2;                       // alt kenarda Dock / görev çubuğu var mı
  // macOS'ta Dock camının üst kenarı çalışma alanının 1 pt altından başlar
  const barTop = hasBar ? wa.y + wa.height + (isMac ? 1 : 0) : b.y + b.height;
  const below = hasBar ? BELOW : 0;
  // yatay sınırlar: macOS'ta Dock ortalanmış yuvarlak köşeli bir cam, Windows'ta görev çubuğu boydan boya
  const autoMargin = isMac ? 34.5 : 0;
  const margins = { auto: autoMargin, wide: 150, medium: 300, narrow: 450 };
  let margin = margins[settings.width] ?? autoMargin;
  margin = Math.min(margin, Math.max(0, b.width / 2 - 360));   // sahne en az ~720 px kalsın
  const radius = hasBar && isMac ? 16 : (margin > 0 ? 12 : 0);
  return {
    bounds: { x: b.x, y: Math.round(barTop - SCENE_H + below), width: b.width, height: SCENE_H },
    pillTop: below,             // pencere içinde, alttan ölçülen Dock/görev çubuğu üst kenarı
    barL: margin, barR: b.width - margin, radius,
    hasBar, platform: process.platform,
  };
}

function createWindow() {
  const L = computeLayout();
  win = new BrowserWindow({
    ...L.bounds,
    transparent: true, frame: false, resizable: false, movable: false, minimizable: false,
    maximizable: false, fullscreenable: false, hasShadow: false, skipTaskbar: true,
    focusable: false,             // odak çalmasın: tıklamalar çalışır ama uygulama öne gelmez (Cmd+H / Cmd+Q ile gizlenemez)
    ...(isMac ? { type: 'panel' } : {}),   // macOS: odak almayan panel, menü çubuğu kullanıcının uygulamasında kalır
    alwaysOnTop: true, show: false, backgroundColor: '#00000000',
    enableLargerThanScreen: true,  // macOS pencereyi Dock'un üstüne taşırmasın diye itmesin (kar sarkması için)
    title: 'Yılbaşı Ağacı',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required',
    },
  });
  applyTopLevel();
  // tüm masaüstlerinde görünsün; macOS'ta tam ekran bir alana kaydırınca kaybolsun
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false, skipTransformProcessType: true });
  if (isMac && typeof win.setHiddenInMissionControl === 'function') win.setHiddenInMissionControl(true);
  win.on('hide', () => { if (!hiddenForFullscreen) { setTimeout(keepVisible, 50); setTimeout(keepVisible, 300); } });
  win.on('minimize', () => { win.restore(); keepVisible(); setTimeout(keepVisible, 200); });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => { win.setBounds(L.bounds); win.showInactive(); });

  // Windows'ta görev çubuğuna tıklanınca öne geçebilir: düzenli olarak en üste geri al
  // Arka plana alınamasın: düzenli olarak görünür ve en üstte olduğundan emin ol
  setInterval(keepVisible, 1500);
}

// ---- Arka plana alınmayı engelle, sadece tam ekranda gizlen ----
let hiddenForFullscreen = false;
function keepVisible() {
  if (!win || win.isDestroyed()) return;
  const full = isWin && fullscreenAppActive();
  if (full !== hiddenForFullscreen) {
    hiddenForFullscreen = full;
    if (full) { win.hide(); return; }
  }
  if (hiddenForFullscreen) return;
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.showInactive();
  applyTopLevel();
  if (isWin) win.moveTop();
}

// Windows: tam ekran oyun / video / sunum açık mı? (sistemin "rahatsız etme" durumu)
// QUNS_BUSY = 2 (tam ekran uygulama), QUNS_RUNNING_D3D_FULL_SCREEN = 3, QUNS_PRESENTATION_MODE = 4
let queryNotificationState = null;
function fullscreenAppActive() {
  try {
    if (!queryNotificationState) {
      const koffi = require('koffi');
      const shell32 = koffi.load('shell32.dll');
      queryNotificationState = shell32.func('long __stdcall SHQueryUserNotificationState(_Out_ int *state)');
    }
    const out = [0];
    if (queryNotificationState(out) !== 0) return false;
    return out[0] === 2 || out[0] === 3 || out[0] === 4;
  } catch { return false; }
}
function notificationState() {   // testler için
  if (!isWin) return null;
  fullscreenAppActive();
  try { const o = [0]; queryNotificationState(o); return o[0]; } catch (e) { return 'hata: ' + e.message; }
}
function applyTopLevel() {
  // macOS: Dock'un da üstünde (kar Dock'a sarkabilsin); Windows: görev çubuğunun üstünde
  win.setAlwaysOnTop(true, isMac ? 'pop-up-menu' : 'screen-saver');
}

function relayout() {
  if (!win || win.isDestroyed()) return;
  const L = computeLayout();
  win.setBounds(L.bounds);
  win.webContents.send('scene:layout', L);
}

function setInteractive(on) {
  if (!win || on === interactive) return;
  interactive = on;
  win.setIgnoreMouseEvents(!on, { forward: true });
}

function sendSettings() { if (win && !win.isDestroyed()) win.webContents.send('scene:settings', settings); }
function setSetting(k, v) { settings[k] = v; saveSettings(); sendSettings(); buildTray(); if (k === 'width') relayout(); }

const MODES = ['Pırıltı', 'Kovalamaca', 'Gökkuşağı', 'Nefes'];
function buildTray() {
  if (TEST) return;
  if (!tray) {
    const img = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'));
    tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img);
    tray.setToolTip('Yılbaşı Ağacı');
    if (isWin) tray.on('click', () => tray.popUpContextMenu());
  }
  const login = app.getLoginItemSettings().openAtLogin;
  const widths = [['auto', 'Otomatik'], ['wide', 'Geniş'], ['medium', 'Orta'], ['narrow', 'Dar']];
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Noel Baba\'yı yolla 🎅', click: () => win.webContents.send('scene:send') },
    { type: 'separator' },
    ...MODES.map((m, i) => ({ label: `Işık: ${m}`, type: 'radio', checked: settings.mode === i, click: () => setSetting('mode', i) })),
    { type: 'separator' },
    { label: 'Kar yağsın', type: 'checkbox', checked: settings.snow, click: (it) => setSetting('snow', it.checked) },
    { label: 'Sesler', type: 'checkbox', checked: settings.sound, click: (it) => setSetting('sound', it.checked) },
    { label: 'Sahne genişliği', submenu: widths.map(([k, l]) => ({ label: l, type: 'radio', checked: settings.width === k, click: () => setSetting('width', k) })) },
    { label: 'Başlangıçta aç', type: 'checkbox', checked: login, click: (it) => { app.setLoginItemSettings({ openAtLogin: it.checked }); buildTray(); } },
    { type: 'separator' },
    { label: 'Çıkış', role: 'quit' },
  ]));
}

ipcMain.handle('scene:init', () => ({ layout: computeLayout(), settings, test: TEST }));
ipcMain.on('scene:interactive', (_e, on) => setInteractive(!!on));
ipcMain.on('scene:mode', (_e, m) => { settings.mode = m; saveSettings(); buildTray(); });

// Testler için ana süreç durumuna erişim
globalThis.__yilbasi = { isInteractive: () => interactive, layout: () => computeLayout(), window: () => win,
  notificationState, hiddenForFullscreen: () => hiddenForFullscreen, keepVisible };

app.whenReady().then(() => {
  if (isMac && app.dock) app.dock.hide();   // Dock'ta ayrı ikon olmasın
  settings = loadSettings();
  createWindow();
  buildTray();
  screen.on('display-metrics-changed', relayout);
  screen.on('display-added', relayout);
  screen.on('display-removed', relayout);
});
app.on('second-instance', () => relayout());
app.on('window-all-closed', () => app.quit());
