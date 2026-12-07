// Opens the real interface in a hidden window and writes the README
// screenshots to docs/screenshots/: npm run screenshots
const { app, BrowserWindow, nativeTheme } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const out = process.env.SHOTS || path.join(root, 'docs', 'screenshots');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'nandor-shots-')));

const converter = 's2 = /e2·e1 + e2·/e1·/e0\ns1 = e1·/e0 + e2·/e1·e0\ns0 = e2·/e0 + e2·e1';
const shots = [
  ['equations-light', 'light', { source: converter, together: true, dismissed: ['s0 = e2·/e0 + e2·e1'] }],
  ['equations-dark', 'dark', { source: converter, together: true, dismissed: ['s0 = e2·/e0 + e2·e1'] }],
  ['shorter', 'light', { source: 'S = a·b + a·/b·c' }],
  ['table', 'light', { source: 'V = a·b + a·c + b·c', tab: 'table' }],
  ['european', 'light', { source: 'S = A ⊕ B ⊕ Cin\nCout = A·B + Cin·(A ⊕ B)', together: true, symbols: 'european' }],
  ['export', 'light', { source: 'S = a·b + /c', withTable: true }, "document.getElementById('open-export').click()"],
];

app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    show: false,
    frame: false,
    webPreferences: { preload: path.join(root, 'src', 'preload.js'), sandbox: true, backgroundThrottling: false },
  });
  win.webContents.on('console-message', (event) => console.log(event.message));
  const page = path.join(root, 'src', 'renderer', 'index.html');
  await win.loadFile(page);
  for (const [name, theme, state, action] of shots) {
    nativeTheme.themeSource = theme;
    await win.webContents.executeJavaScript(`localStorage.setItem('nandor', ${JSON.stringify(JSON.stringify(state))})`);
    await win.loadFile(page);
    await win.webContents.executeJavaScript(`document.body.classList.remove('mac'); ${action || ''}; new Promise((done) => setTimeout(done, 900))`);
    fs.writeFileSync(path.join(out, `${name}.png`), (await win.webContents.capturePage()).toPNG());
    console.log(name);
  }
  // What Nandor really exports, shown in the README as is.
  await win.webContents.executeJavaScript(`localStorage.setItem('nandor', ${JSON.stringify(JSON.stringify({ source: 'S = a·b + /c', withTable: true }))})`);
  await win.loadFile(page);
  const png = await win.webContents.executeJavaScript('toPng(exportPicture()).then((data) => Array.from(new Uint8Array(data)))');
  fs.writeFileSync(path.join(out, 'result.png'), Buffer.from(png));
  console.log('result');
  app.quit();
});
