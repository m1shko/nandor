const { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

let win = null;
let lastFolder = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 820,
    minHeight: 560,
    title: 'Nandor',
    backgroundColor: '#eceef3',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.on('closed', () => (win = null));
}

// Returns the saved path, or null when the user cancels.
ipcMain.handle('image:save', async (event, { name, extension, data }) => {
  if (!['png', 'svg'].includes(extension)) throw new Error('Unknown format');
  const { canceled, filePath } = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {
    defaultPath: path.join(lastFolder || app.getPath('downloads'), `${path.basename(name)}.${extension}`),
    filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
  });
  if (canceled || !filePath) return null;
  lastFolder = path.dirname(filePath);
  await fs.writeFile(filePath, typeof data === 'string' ? data : Buffer.from(data));
  return filePath;
});

ipcMain.handle('image:copy', (_event, data) => {
  const image = nativeImage.createFromBuffer(Buffer.from(data));
  if (image.isEmpty()) throw new Error('Empty image');
  clipboard.writeImage(image);
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (!win) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
