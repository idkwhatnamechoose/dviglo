/**
 * 🔥 Dviglo Hub — Main Process
 * Desktop launcher with auto-updates, project management, engine downloads
 */

const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Tray, nativeImage } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const https = require('https');

// === Config Storage ===
let Store;
try { Store = require('electron-store'); } catch(e) { Store = null; }

const store = Store ? new Store({
  defaults: {
    projects: [],
    recentProjects: [],
    engineVersions: [],
    installedVersions: [],
    settings: {
      autoUpdate: true,
      downloadPath: path.join(app.getPath('home'), 'DvigloProjects'),
      editorPath: '',
      theme: 'dark',
      language: 'ru',
      telemetry: false
    },
    lastCheck: null,
    windowBounds: { width: 1200, height: 800 }
  }
}) : { get: (k) => null, set: (k, v) => {} };

let mainWindow = null;
let tray = null;
let isQuitting = false;

// === Auto Updater ===
function initAutoUpdater() {
  autoUpdater.autoDownload = store.get('settings.autoUpdate') !== false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendToUI('update:checking');
  });

  autoUpdater.on('update-available', (info) => {
    sendToUI('update:available', {
      version: info.version,
      releaseDate: info.releaseDate,
      releaseNotes: info.releaseNotes
    });
  });

  autoUpdater.on('update-not-available', () => {
    sendToUI('update:not-available');
  });

  autoUpdater.on('download-progress', (progress) => {
    sendToUI('update:progress', {
      percent: Math.round(progress.percent),
      speed: formatBytes(progress.bytesPerSecond),
      downloaded: formatBytes(progress.transferred),
      total: formatBytes(progress.total)
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendToUI('update:downloaded', { version: info.version });
  });

  autoUpdater.on('error', (err) => {
    sendToUI('update:error', { message: err.message });
  });

  // Check for updates on start (with delay)
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(err => {
      console.log('[Updater] Check failed:', err.message);
    });
  }, 3000);
}

// === Available Engine Versions ===
const ENGINE_VERSIONS = [
  {
    version: '0.1.0',
    label: 'v0.1.0 — Первый релиз',
    date: '2026-12-26',
    status: 'stable',
    size: '45 MB',
    features: ['DS Script v2', 'Rust Runtime', 'Blueprint', '15+ платформ', '2D/3D рендерер']
  },
  {
    version: '0.2.0-dev',
    label: 'v0.2.0 — Nightly Build',
    date: '2026-12-26',
    status: 'nightly',
    size: '52 MB',
    features: ['Новый физический движок', 'Улучшенный Blueprint', 'Particle System v2']
  }
];

// === Window Creation ===
function createWindow() {
  const bounds = store.get('windowBounds') || { width: 1200, height: 800 };

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    minWidth: 900,
    minHeight: 600,
    title: 'Dviglo Hub',
    backgroundColor: '#0f0f1a',
    frame: false,
    transparent: false,
    icon: path.join(__dirname, '..', 'icons', 'dviglo.png'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'ui', 'hub.html'));

  // Save window bounds on resize
  mainWindow.on('resize', () => {
    const bounds = mainWindow.getBounds();
    store.set('windowBounds', { width: bounds.width, height: bounds.height });
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  // Build menu
  const menuTemplate = [
    {
      label: 'File',
      submenu: [
        { label: 'New Project', accelerator: 'CmdOrCtrl+N', click: () => sendToUI('menu:newProject') },
        { label: 'Open Project', accelerator: 'CmdOrCtrl+O', click: () => sendToUI('menu:openProject') },
        { type: 'separator' },
        { label: 'Settings', accelerator: 'CmdOrCtrl+,', click: () => sendToUI('menu:settings') },
        { type: 'separator' },
        { label: 'Check for Updates', click: () => autoUpdater.checkForUpdates() },
        { type: 'separator' },
        { label: 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => { isQuitting = true; app.quit(); } }
      ]
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Documentation', click: () => shell.openExternal('https://github.com/idkwhatnamechoose/dviglo') },
        { label: 'Release Notes', click: () => shell.openExternal('https://github.com/idkwhatnamechoose/dviglo/releases') },
        { label: 'Report Bug', click: () => shell.openExternal('https://github.com/idkwhatnamechoose/dviglo/issues') },
        { type: 'separator' },
        { label: `About Dviglo Hub v${app.getVersion()}`, click: () => sendToUI('menu:about') }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
}

// === IPC Handlers ===
function initIPC() {
  // Window controls
  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) mainWindow.unmaximize();
    else mainWindow?.maximize();
  });
  ipcMain.on('window:close', () => { mainWindow?.hide(); });
  ipcMain.on('window:quit', () => { isQuitting = true; app.quit(); });

  // Project management
  ipcMain.handle('projects:getAll', () => {
    return store.get('projects') || [];
  });

  ipcMain.handle('projects:getRecent', () => {
    return (store.get('recentProjects') || []).slice(0, 10);
  });

  ipcMain.handle('projects:add', (event, project) => {
    const projects = store.get('projects') || [];
    project.id = Date.now().toString(36);
    project.addedAt = new Date().toISOString();
    projects.push(project);
    store.set('projects', projects);
    addToRecent(project);
    return project;
  });

  ipcMain.handle('projects:remove', (event, id) => {
    let projects = store.get('projects') || [];
    projects = projects.filter(p => p.id !== id);
    store.set('projects', projects);
    return projects;
  });

  ipcMain.handle('projects:update', (event, id, data) => {
    const projects = store.get('projects') || [];
    const idx = projects.findIndex(p => p.id === id);
    if (idx !== -1) {
      Object.assign(projects[idx], data);
      projects[idx].modifiedAt = new Date().toISOString();
      store.set('projects', projects);
    }
    return projects[idx];
  });

  // File dialogs
  ipcMain.handle('dialog:createProject', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Project Location',
      properties: ['openDirectory', 'createDirectory']
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle('dialog:openProject', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Dviglo Project',
      filters: [{ name: 'Dviglo Project', extensions: ['dviglo'] }],
      properties: ['openFile']
    });
    return result.canceled ? null : result.filePaths[0];
  });

  // Engine versions
  ipcMain.handle('engine:getVersions', () => ENGINE_VERSIONS);

  ipcMain.handle('engine:getInstalled', () => {
    return store.get('installedVersions') || [];
  });

  ipcMain.handle('engine:install', async (event, version) => {
    const ver = ENGINE_VERSIONS.find(v => v.version === version);
    if (!ver) throw new Error('Version not found');

    // Simulate download progress
    sendToUI('engine:download:start', { version });

    for (let i = 0; i <= 100; i += 5) {
      await sleep(100);
      sendToUI('engine:download:progress', {
        version,
        percent: i,
        speed: `${Math.round(Math.random() * 10 + 5)} MB/s`
      });
    }

    // Add to installed
    const installed = store.get('installedVersions') || [];
    installed.push({
      version: ver.version,
      installedAt: new Date().toISOString(),
      path: path.join(app.getPath('home'), '.dviglo', 'engines', ver.version)
    });
    store.set('installedVersions', installed);

    sendToUI('engine:download:complete', { version });
    return true;
  });

  ipcMain.handle('engine:uninstall', (event, version) => {
    let installed = store.get('installedVersions') || [];
    installed = installed.filter(v => v.version !== version);
    store.set('installedVersions', installed);
    return installed;
  });

  // Settings
  ipcMain.handle('settings:get', () => store.get('settings'));
  ipcMain.handle('settings:set', (event, key, value) => {
    const settings = store.get('settings') || {};
    settings[key] = value;
    store.set('settings', settings);
    return settings;
  });

  // Update controls
  ipcMain.on('update:check', () => autoUpdater.checkForUpdates());
  ipcMain.on('update:download', () => autoUpdater.downloadUpdate());
  ipcMain.on('update:install', () => autoUpdater.quitAndInstall());

  // Open in editor
  ipcMain.handle('project:openInEditor', (event, project) => {
    const editorPath = store.get('settings.editorPath') ||
      path.join(__dirname, '..', '..', 'editor', 'web-server.js');
    addToRecent(project);
    // Would launch the editor with the project path
    sendToUI('project:opened', { path: project.path });
    return true;
  });

  // App info
  ipcMain.handle('app:getInfo', () => ({
    version: app.getVersion(),
    name: app.getName(),
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    path: app.getPath('userData')
  }));

  // Create new project
  ipcMain.handle('project:create', async (event, options) => {
    const { name, template, location, version } = options;
    const projectDir = path.join(location, name);

    // Create directory structure
    fs.mkdirSync(projectDir, { recursive: true });
    fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(projectDir, 'assets', 'scenes'), { recursive: true });
    fs.mkdirSync(path.join(projectDir, 'assets', 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(projectDir, 'assets', 'textures'), { recursive: true });
    fs.mkdirSync(path.join(projectDir, 'assets', 'audio'), { recursive: true });
    fs.mkdirSync(path.join(projectDir, 'build'), { recursive: true });

    // project.dviglo config
    const config = {
      engine: 'dviglo',
      engineVersion: version || '0.1.0',
      name: name,
      displayName: name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' '),
      description: '',
      author: '',
      template: template || '3d',
      entry: 'src/main.ds',
      scene: 'assets/scenes/main.scene',
      build: {
        outputDir: './build',
        targets: {
          windows: { enabled: true }, linux: { enabled: true }, macos: { enabled: true },
          web: { enabled: true }, android: { enabled: true }, ios: { enabled: true },
          ps5: { enabled: false }, ps4: { enabled: false }, ps3: { enabled: false },
          psvita: { enabled: false }, xbox_series: { enabled: false }, xbox_one: { enabled: false },
          xbox360: { enabled: false }, switch: { enabled: false }
        },
        resolution: { width: 1920, height: 1080 }
      },
      settings: {
        renderMode: template || '3d',
        physics: { gravity: -9.81 }
      },
      createdAt: new Date().toISOString()
    };

    fs.writeFileSync(path.join(projectDir, 'project.dviglo'), JSON.stringify(config, null, 2));

    // Starter script
    const script = template === '2d' ? STARTER_2D : STARTER_3D;
    fs.writeFileSync(path.join(projectDir, 'src', 'main.ds'), script.replace(/GAME_NAME/g, config.displayName));

    // Starter scene
    const scene = template === '2d' ? SCENE_2D : SCENE_3D;
    fs.writeFileSync(path.join(projectDir, 'assets', 'scenes', 'main.scene'), JSON.stringify(scene, null, 2));

    // .gitignore
    fs.writeFileSync(path.join(projectDir, '.gitignore'), 'build/\ndist/\nnode_modules/\n.cache/\n');

    // Add to projects list
    const project = {
      id: Date.now().toString(36),
      name,
      path: projectDir,
      template: template || '3d',
      engineVersion: version || '0.1.0',
      addedAt: new Date().toISOString(),
      lastOpened: new Date().toISOString()
    };

    const projects = store.get('projects') || [];
    projects.push(project);
    store.set('projects', projects);
    addToRecent(project);

    return project;
  });

  // Scan for projects in a directory
  ipcMain.handle('projects:scan', async (event, dir) => {
    const found = [];
    function scan(d, depth = 0) {
      if (depth > 3) return;
      try {
        const entries = fs.readdirSync(d, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
          const fullPath = path.join(d, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === 'project.dviglo' || fs.existsSync(path.join(fullPath, 'project.dviglo'))) {
              const configFile = path.join(fullPath, 'project.dviglo');
              if (fs.existsSync(configFile)) {
                try {
                  const config = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
                  found.push({
                    name: config.name || entry.name,
                    path: fullPath,
                    template: config.template || '3d',
                    engineVersion: config.engineVersion || 'unknown'
                  });
                } catch (e) {}
              }
            } else {
              scan(fullPath, depth + 1);
            }
          }
        }
      } catch (e) {}
    }
    scan(dir);
    return found;
  });
}

// === Helpers ===
function sendToUI(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

function addToRecent(project) {
  let recent = store.get('recentProjects') || [];
  recent = recent.filter(p => p.path !== project.path);
  recent.unshift({ ...project, lastOpened: new Date().toISOString() });
  recent = recent.slice(0, 20);
  store.set('recentProjects', recent);
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

// === Starter Templates ===
const STARTER_3D = `// GAME_NAME — 3D Game
// Created with Dviglo Engine

entity Player {
  var speed = 5.0
  var jumpForce = 7.0
  var health = 100
  var isGrounded = false

  on start {
    print("Welcome to GAME_NAME!")
    setPosition(0, 1, 0)
  }

  on update {
    var mx = 0, mz = 0
    if input.key("KeyW") { mz = -1 }
    if input.key("KeyS") { mz = 1 }
    if input.key("KeyA") { mx = -1 }
    if input.key("KeyD") { mx = 1 }
    move(mx * speed, 0, mz * speed)

    if input.key("Space") and isGrounded {
      move(0, jumpForce, 0)
      isGrounded = false
    }
  }

  on collision(other) {
    if other.tags.has("ground") { isGrounded = true }
  }
}
`;

const STARTER_2D = `// GAME_NAME — 2D Game
// Created with Dviglo Engine

entity Player {
  var speed = 200.0
  var jumpForce = 400.0
  var gravity = 800.0
  var velY = 0
  var isGrounded = false

  on start {
    print("Welcome to GAME_NAME!")
  }

  on update {
    var mx = 0
    if input.key("KeyA") { mx = -1 }
    if input.key("KeyD") { mx = 1 }
    move(mx * speed, 0, 0)

    velY -= gravity * time.deltaTime
    move(0, velY * time.deltaTime, 0)

    if input.key("Space") and isGrounded {
      velY = jumpForce
      isGrounded = false
    }
  }

  on collision(other) {
    if other.tags.has("ground") { isGrounded = true; velY = 0 }
  }
}
`;

const SCENE_3D = {
  name: 'Main Scene',
  entities: [
    { name: 'Main Camera', position: [0, 3, 10], components: [{ type: 'Camera', isMain: true, fov: 60 }] },
    { name: 'Directional Light', position: [5, 10, 5], components: [{ type: 'Light', lightType: 'directional' }] },
    { name: 'Ground', position: [0, -0.5, 0], scale: [20, 1, 20], tags: ['ground'], components: [{ type: 'MeshRenderer', mesh: 'cube' }] },
    { name: 'Player', position: [0, 1, 0], tags: ['player'], components: [{ type: 'MeshRenderer', mesh: 'cube' }, { type: 'ScriptComponent', script: 'src/main.ds' }] }
  ]
};

const SCENE_2D = {
  name: 'Main Scene',
  entities: [
    { name: 'Main Camera', position: [0, 0, 0], components: [{ type: 'Camera', isMain: true, orthographic: true }] },
    { name: 'Player', position: [0, 0, 0], tags: ['player'], components: [{ type: 'SpriteRenderer' }, { type: 'ScriptComponent', script: 'src/main.ds' }] },
    { name: 'Ground', position: [0, -5, 0], scale: [20, 1, 1], tags: ['ground'], components: [{ type: 'SpriteRenderer' }] }
  ]
};

// === App Lifecycle ===
app.whenReady().then(() => {
  createWindow();
  initIPC();
  initAutoUpdater();
  console.log('[Dviglo Hub] Started v' + app.getVersion());
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on('before-quit', () => { isQuitting = true; });
