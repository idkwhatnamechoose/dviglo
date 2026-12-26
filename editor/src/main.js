/**
 * Dviglo Editor — Electron Main Process
 */

const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1024,
    minHeight: 600,
    title: 'Dviglo Editor',
    backgroundColor: '#1a1a2e',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    },
    icon: path.join(__dirname, '../icons/dviglo.png')
  });

  // Load editor HTML - handle both dev and built modes
  const indexPath = path.join(__dirname, '../index.html');
  if (fs.existsSync(indexPath)) {
    mainWindow.loadFile(indexPath);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });

  // Build menu
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Project',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.send('menu:action', 'newProject')
        },
        {
          label: 'Open Project',
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow.webContents.send('menu:action', 'openProject')
        },
        { type: 'separator' },
        {
          label: 'Save Scene',
          accelerator: 'CmdOrCtrl+S',
          click: () => mainWindow.webContents.send('menu:action', 'saveScene')
        },
        {
          label: 'Save Scene As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow.webContents.send('menu:action', 'saveSceneAs')
        },
        { type: 'separator' },
        {
          label: 'Build & Export',
          accelerator: 'CmdOrCtrl+B',
          click: () => mainWindow.webContents.send('menu:action', 'build')
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: () => mainWindow.webContents.send('menu:action', 'undo') },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Shift+Z', click: () => mainWindow.webContents.send('menu:action', 'redo') },
        { type: 'separator' },
        { label: 'Copy', accelerator: 'CmdOrCtrl+C', click: () => mainWindow.webContents.send('menu:action', 'copy') },
        { label: 'Paste', accelerator: 'CmdOrCtrl+V', click: () => mainWindow.webContents.send('menu:action', 'paste') },
        { label: 'Delete', accelerator: 'Delete', click: () => mainWindow.webContents.send('menu:action', 'delete') },
        { type: 'separator' },
        { label: 'Select All', accelerator: 'CmdOrCtrl+A', click: () => mainWindow.webContents.send('menu:action', 'selectAll') }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Scene View', click: () => mainWindow.webContents.send('menu:action', 'view:scene') },
        { label: 'Game View', click: () => mainWindow.webContents.send('menu:action', 'view:game') },
        { label: 'Blueprint Editor', click: () => mainWindow.webContents.send('menu:action', 'view:blueprint') },
        { label: 'Script Editor', click: () => mainWindow.webContents.send('menu:action', 'view:script') },
        { type: 'separator' },
        { label: 'Toggle Fullscreen', accelerator: 'F11', click: () => mainWindow.setFullScreen(!mainWindow.isFullScreen()) },
        { role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Game',
      submenu: [
        { label: '▶ Play', accelerator: 'F5', click: () => mainWindow.webContents.send('menu:action', 'play') },
        { label: '⏸ Pause', accelerator: 'F6', click: () => mainWindow.webContents.send('menu:action', 'pause') },
        { label: '⏹ Stop', accelerator: 'Shift+F5', click: () => mainWindow.webContents.send('menu:action', 'stop') },
        { type: 'separator' },
        { label: 'Step Frame', accelerator: 'F10', click: () => mainWindow.webContents.send('menu:action', 'step') }
      ]
    },
    {
      label: 'Build',
      submenu: [
        { label: 'Windows', click: () => mainWindow.webContents.send('menu:action', 'build:windows') },
        { label: 'Linux', click: () => mainWindow.webContents.send('menu:action', 'build:linux') },
        { label: 'macOS', click: () => mainWindow.webContents.send('menu:action', 'build:macos') },
        { label: 'Web (HTML5)', click: () => mainWindow.webContents.send('menu:action', 'build:web') },
        { label: 'Android', click: () => mainWindow.webContents.send('menu:action', 'build:android') },
        { label: 'iOS', click: () => mainWindow.webContents.send('menu:action', 'build:ios') },
        { type: 'separator' },
        { label: 'PlayStation 5', click: () => mainWindow.webContents.send('menu:action', 'build:ps5') },
        { label: 'PlayStation 4', click: () => mainWindow.webContents.send('menu:action', 'build:ps4') },
        { label: 'PlayStation 3', click: () => mainWindow.webContents.send('menu:action', 'build:ps3') },
        { label: 'PlayStation Vita', click: () => mainWindow.webContents.send('menu:action', 'build:psvita') },
        { type: 'separator' },
        { label: 'Xbox Series X|S', click: () => mainWindow.webContents.send('menu:action', 'build:xbox-series') },
        { label: 'Xbox One', click: () => mainWindow.webContents.send('menu:action', 'build:xbox-one') },
        { label: 'Xbox 360', click: () => mainWindow.webContents.send('menu:action', 'build:xbox360') },
        { type: 'separator' },
        { label: 'Nintendo Switch', click: () => mainWindow.webContents.send('menu:action', 'build:switch') },
        { label: 'PS Vita Homebrew', click: () => mainWindow.webContents.send('menu:action', 'build:psvita-homebrew') }
      ]
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Documentation', click: () => mainWindow.webContents.send('menu:action', 'help:docs') },
        { label: 'About Dviglo', click: () => mainWindow.webContents.send('menu:action', 'help:about') }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

// IPC handlers
ipcMain.handle('dialog:openFile', async (event, options) => {
  const result = await dialog.showOpenDialog(mainWindow, options);
  return result;
});

ipcMain.handle('dialog:saveFile', async (event, options) => {
  const result = await dialog.showSaveDialog(mainWindow, options);
  return result;
});

ipcMain.handle('fs:readFile', async (event, path) => {
  return fs.readFileSync(path, 'utf-8');
});

ipcMain.handle('fs:writeFile', async (event, path, content) => {
  fs.writeFileSync(path, content, 'utf-8');
  return true;
});

ipcMain.handle('fs:exists', async (event, path) => {
  return fs.existsSync(path);
});

ipcMain.handle('fs:readDir', async (event, path) => {
  return fs.readdirSync(path);
});
