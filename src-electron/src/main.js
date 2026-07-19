const { app, BrowserWindow, protocol, session, shell } = require('electron');
const path = require('node:path');
const { registerStrudelProtocol, STRUDEL_SCHEME } = require('./protocol.js');

const isDev = process.env.STRUDEL_DESKTOP_DEV === '1';
const DEV_URL = 'http://localhost:4321';

// must be called before app is ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: STRUDEL_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
      // no allowServiceWorkers: chromium's Cache API rejects custom schemes,
      // so the pwa service worker could never install anyway
    },
  },
]);

const distRoot = () =>
  app.isPackaged ? path.join(process.resourcesPath, 'dist') : path.resolve(__dirname, '../../website/dist');

function setupPermissions() {
  // 'media' covers getUserMedia — mic for audio input, camera for e.g. hydra's initCam()
  const granted = ['midi', 'midiSysex', 'clipboard-sanitized-write', 'media'];
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(granted.includes(permission));
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => granted.includes(permission));
}

function loadDevUrlWithRetry(win) {
  win.loadURL(DEV_URL).catch(() => {});
  // astro dev might still be starting; retry until it's up
  win.webContents.on('did-fail-load', () => {
    setTimeout(() => win.loadURL(DEV_URL).catch(() => {}), 1000);
  });
}

app.whenReady().then(() => {
  registerStrudelProtocol(distRoot());
  setupPermissions();

  const win = new BrowserWindow({
    width: 1800,
    height: 1200,
    title: 'Strudel REPL',
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  // in-page navigations to external sites should also open in the system browser
  win.webContents.on('will-navigate', (e, url) => {
    const allowedOrigin = isDev ? DEV_URL : `${STRUDEL_SCHEME}://app`;
    if (!url.startsWith(allowedOrigin)) {
      e.preventDefault();
      if (url.startsWith('http:') || url.startsWith('https:')) {
        shell.openExternal(url);
      }
    }
  });

  if (isDev) {
    loadDevUrlWithRetry(win);
  } else {
    win.loadURL(`${STRUDEL_SCHEME}://app/`);
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
