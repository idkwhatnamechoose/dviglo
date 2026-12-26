/**
 * 🔥 Dviglo Hub — Main Process
 * Real data from GitHub, real auto-updates, project management
 */

const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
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
    settings: {
      autoUpdate: true,
      downloadPath: path.join(app.getPath('home'), 'DvigloProjects'),
      theme: 'dark',
      language: 'ru'
    },
    windowBounds: { width: 1280, height: 860 }
  }
}) : { get: (k, d) => d, set: () => {} };

let mainWindow = null;
let isQuitting = false;

// === GitHub API — Real data ===
const GITHUB_REPO = 'idkwhatnamechoose/dviglo';
const GITHUB_API = `https://api.github.com/repos/${GITHUB_REPO}`;

function githubFetch(endpoint) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.github.com',
      path: `/repos/${GITHUB_REPO}${endpoint}`,
      headers: {
        'User-Agent': 'Dviglo-Hub',
        'Accept': 'application/vnd.github.v3+json'
      }
    };
    https.get(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

// Real engine versions from GitHub releases
async function fetchRealEngineVersions() {
  try {
    const releases = await githubFetch('/releases');
    if (!Array.isArray(releases)) return getFallbackVersions();

    return releases.map(r => ({
      version: r.tag_name.replace('v', ''),
      label: r.name || r.tag_name,
      date: r.published_at?.split('T')[0] || '',
      status: r.prerelease ? 'nightly' : 'stable',
      body: r.body || '',
      html_url: r.html_url,
      assets: (r.assets || []).map(a => ({
        name: a.name,
        size: formatBytes(a.size),
        download_url: a.browser_download_url
      })),
      size: formatBytes((r.assets || []).reduce((s, a) => s + a.size, 0) || 0)
    }));
  } catch (e) {
    console.log('[Hub] GitHub API failed, using fallback:', e.message);
    return getFallbackVersions();
  }
}

function getFallbackVersions() {
  return [{
    version: '0.1.0',
    label: 'Dviglo Engine v0.1.0',
    date: '2026-12-26',
    status: 'stable',
    body: 'Первый релиз: DS Script v2, Rust Runtime, Blueprint, 15+ платформ',
    html_url: `https://github.com/${GITHUB_REPO}/releases/tag/v0.1.0`,
    assets: [],
    size: '45 MB'
  }];
}

// Real repo stats
async function fetchRepoStats() {
  try {
    const repo = await githubFetch('');
    return {
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      issues: repo.open_issues_count || 0,
      watchers: repo.subscribers_count || 0,
      language: repo.language || 'JavaScript',
      size: formatBytes((repo.size || 0) * 1024),
      lastPush: repo.pushed_at?.split('T')[0] || '',
      description: repo.description || ''
    };
  } catch (e) {
    return { stars: 0, forks: 0, issues: 0, watchers: 0, language: 'JavaScript', size: '?', lastPush: '', description: '' };
  }
}

// === Auto Updater — Real updates from GitHub ===
function initAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => sendToUI('update:checking'));
  autoUpdater.on('update-available', (info) => {
    sendToUI('update:available', {
      version: info.version,
      releaseDate: info.releaseDate,
      releaseNotes: info.releaseNotes
    });
  });
  autoUpdater.on('update-not-available', () => sendToUI('update:not-available'));
  autoUpdater.on('download-progress', (progress) => {
    sendToUI('update:progress', {
      percent: Math.round(progress.percent),
      speed: formatBytes(progress.bytesPerSecond) + '/s',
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

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {});
  }, 5000);
}

// === Window ===
function createWindow() {
  const bounds = store.get('windowBounds') || { width: 1280, height: 860 };
  mainWindow = new BrowserWindow({
    width: bounds.width, height: bounds.height,
    minWidth: 960, minHeight: 640,
    title: 'Dviglo Hub',
    backgroundColor: '#0d0d1a',
    frame: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  mainWindow.loadFile(path.join(__dirname, '..', 'ui', 'hub.html'));

  mainWindow.on('resize', () => {
    const b = mainWindow.getBounds();
    store.set('windowBounds', { width: b.width, height: b.height });
  });
  mainWindow.on('close', (e) => { if (!isQuitting) { e.preventDefault(); mainWindow.hide(); } });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [
      { label: 'New Project', accelerator: 'CmdOrCtrl+N', click: () => sendToUI('menu:newProject') },
      { label: 'Open Project', accelerator: 'CmdOrCtrl+O', click: () => sendToUI('menu:openProject') },
      { type: 'separator' },
      { label: 'Check for Updates', click: () => autoUpdater.checkForUpdates() },
      { type: 'separator' },
      { label: 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => { isQuitting = true; app.quit(); } }
    ]},
    { label: 'Help', submenu: [
      { label: 'Documentation', click: () => shell.openExternal(`https://github.com/${GITHUB_REPO}#readme`) },
      { label: 'Releases', click: () => shell.openExternal(`https://github.com/${GITHUB_REPO}/releases`) },
      { label: 'Report Bug', click: () => shell.openExternal(`https://github.com/${GITHUB_REPO}/issues/new`) }
    ]}
  ]));
}

// === IPC ===
function initIPC() {
  // Window
  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:maximize', () => mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow?.maximize());
  ipcMain.on('window:close', () => mainWindow?.hide());
  ipcMain.on('window:quit', () => { isQuitting = true; app.quit(); });

  // Real GitHub data
  ipcMain.handle('github:releases', () => fetchRealEngineVersions());
  ipcMain.handle('github:stats', () => fetchRepoStats());

  // Projects
  ipcMain.handle('projects:getAll', () => store.get('projects') || []);
  ipcMain.handle('projects:getRecent', () => (store.get('recentProjects') || []).slice(0, 10));
  ipcMain.handle('projects:add', (e, p) => {
    const projects = store.get('projects') || [];
    p.id = Date.now().toString(36);
    p.addedAt = new Date().toISOString();
    projects.push(p);
    store.set('projects', projects);
    addToRecent(p);
    return p;
  });
  ipcMain.handle('projects:remove', (e, id) => {
    const projects = (store.get('projects') || []).filter(p => p.id !== id);
    store.set('projects', projects);
    return projects;
  });
  ipcMain.handle('projects:scan', async (e, dir) => {
    const found = [];
    function scan(d, depth) {
      if (depth > 3 || !fs.existsSync(d)) return;
      try {
        for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
          if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
          const full = path.join(d, entry.name);
          if (entry.isDirectory()) {
            const cfgPath = path.join(full, 'project.dviglo');
            if (fs.existsSync(cfgPath)) {
              try {
                const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
                found.push({ name: cfg.name || entry.name, path: full, template: cfg.template || '3d', engineVersion: cfg.engineVersion || cfg.version || '0.1.0' });
              } catch(e) {}
            } else if (depth < 3) scan(full, depth + 1);
          }
        }
      } catch(e) {}
    }
    scan(dir, 0);
    // Auto-add found projects
    const existing = store.get('projects') || [];
    for (const p of found) {
      if (!existing.some(ep => ep.path === p.path)) {
        existing.push({ ...p, id: Date.now().toString(36) + Math.random().toString(36).slice(2,5), addedAt: new Date().toISOString() });
      }
    }
    store.set('projects', existing);
    return found;
  });

  // Dialogs
  ipcMain.handle('dialog:selectDir', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'Выбери папку', properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });
  ipcMain.handle('dialog:openProject', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'Открыть проект', filters: [{ name: 'Dviglo', extensions: ['dviglo'] }], properties: ['openFile'] });
    return r.canceled ? null : r.filePaths[0];
  });

  // Create project — real files
  ipcMain.handle('project:create', async (e, opts) => {
    const { name, template, location } = opts;
    const dir = path.join(location, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(path.join(dir, 'src'));
    fs.mkdirSync(path.join(dir, 'assets', 'scenes'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'assets', 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'assets', 'textures'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'assets', 'audio'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'build'), { recursive: true });

    const config = {
      engine: 'dviglo', engineVersion: '0.1.0', name, displayName: name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' '),
      description: '', author: '', template: template || '3d',
      entry: 'src/main.ds', scene: 'assets/scenes/main.scene',
      build: { outputDir: './build', targets: { windows: {enabled:true}, linux: {enabled:true}, macos: {enabled:true}, web: {enabled:true}, android: {enabled:true}, ios: {enabled:true}, ps5:{enabled:false}, ps4:{enabled:false}, ps3:{enabled:false}, psvita:{enabled:false}, xbox_series:{enabled:false}, xbox_one:{enabled:false}, xbox360:{enabled:false}, switch:{enabled:false} }, resolution: {width:1920,height:1080} },
      settings: { renderMode: template || '3d', physics: { gravity: -9.81 } },
      createdAt: new Date().toISOString()
    };
    fs.writeFileSync(path.join(dir, 'project.dviglo'), JSON.stringify(config, null, 2));
    fs.writeFileSync(path.join(dir, 'src', 'main.ds'), template === '2d' ? STARTER_2D.replace(/GAME_NAME/g, config.displayName) : STARTER_3D.replace(/GAME_NAME/g, config.displayName));
    fs.writeFileSync(path.join(dir, 'assets', 'scenes', 'main.scene'), JSON.stringify(template === '2d' ? SCENE_2D : SCENE_3D, null, 2));
    fs.writeFileSync(path.join(dir, '.gitignore'), 'build/\ndist/\nnode_modules/\n');

    const project = { id: Date.now().toString(36), name, path: dir, template: template||'3d', engineVersion: '0.1.0', addedAt: new Date().toISOString(), lastOpened: new Date().toISOString() };
    const projects = store.get('projects') || [];
    projects.push(project);
    store.set('projects', projects);
    addToRecent(project);
    return project;
  });

  // Open in editor
  ipcMain.handle('project:open', (e, project) => {
    addToRecent(project);
    // Launch editor web server
    const editorServer = path.join(__dirname, '..', '..', 'editor', 'web-server.js');
    if (fs.existsSync(editorServer)) {
      const { exec } = require('child_process');
      exec(`node "${editorServer}"`, { cwd: project.path });
    }
    shell.openExternal('http://localhost:3000');
    return true;
  });

  // Settings
  ipcMain.handle('settings:get', () => store.get('settings'));
  ipcMain.handle('settings:set', (e, key, val) => {
    const s = store.get('settings') || {};
    s[key] = val;
    store.set('settings', s);
    return s;
  });

  // App info
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(), platform: process.platform, arch: process.arch,
    electron: process.versions.electron, node: process.versions.node, v8: process.versions.v8,
    repo: GITHUB_REPO
  }));

  // Open external
  ipcMain.on('open:external', (e, url) => shell.openExternal(url));

  // Updates
  ipcMain.on('update:check', () => autoUpdater.checkForUpdates());
  ipcMain.on('update:download', () => autoUpdater.downloadUpdate());
  ipcMain.on('update:install', () => autoUpdater.quitAndInstall());
}

// === Helpers ===
function sendToUI(ch, data) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(ch, data); }
function addToRecent(p) {
  let r = store.get('recentProjects') || [];
  r = r.filter(x => x.path !== p.path);
  r.unshift({ ...p, lastOpened: new Date().toISOString() });
  store.set('recentProjects', r.slice(0, 20));
}
function formatBytes(b) { if (!b || b === 0) return '0 B'; const k=1024, s=['B','KB','MB','GB']; const i=Math.floor(Math.log(b)/Math.log(k)); return (b/Math.pow(k,i)).toFixed(1)+' '+s[i]; }

const STARTER_3D = `// GAME_NAME — 3D Game\nentity Player {\n  var speed = 5.0\n  var health = 100\n  on start { setPosition(0, 1, 0); print("Welcome to GAME_NAME!") }\n  on update {\n    var mx = 0, mz = 0\n    if input.key("KeyW") { mz = -1 }\n    if input.key("KeyS") { mz = 1 }\n    if input.key("KeyA") { mx = -1 }\n    if input.key("KeyD") { mx = 1 }\n    move(mx * speed, 0, mz * speed)\n    if input.key("Space") { move(0, 7, 0) }\n  }\n}\n`;
const STARTER_2D = `// GAME_NAME — 2D Game\nentity Player {\n  var speed = 200.0\n  var velY = 0\n  on start { print("Welcome to GAME_NAME!") }\n  on update {\n    var mx = 0\n    if input.key("KeyA") { mx = -1 }\n    if input.key("KeyD") { mx = 1 }\n    move(mx * speed, 0, 0)\n    velY -= 800 * time.deltaTime\n    move(0, velY * time.deltaTime, 0)\n  }\n}\n`;
const SCENE_3D = { name:'Main Scene', entities:[ {name:'Camera',position:[0,3,10],components:[{type:'Camera',isMain:true}]}, {name:'Light',position:[5,10,5],components:[{type:'Light',lightType:'directional'}]}, {name:'Ground',position:[0,-0.5,0],scale:[20,1,20],tags:['ground'],components:[{type:'MeshRenderer',mesh:'cube'}]}, {name:'Player',position:[0,1,0],tags:['player'],components:[{type:'MeshRenderer',mesh:'cube'},{type:'ScriptComponent',script:'src/main.ds'}]}]};
const SCENE_2D = { name:'Main Scene', entities:[ {name:'Camera',position:[0,0,0],components:[{type:'Camera',isMain:true,orthographic:true}]}, {name:'Player',position:[0,0,0],tags:['player'],components:[{type:'SpriteRenderer'},{type:'ScriptComponent',script:'src/main.ds'}]}, {name:'Ground',position:[0,-5,0],scale:[20,1,1],tags:['ground'],components:[{type:'SpriteRenderer'}]}]};

// === Start ===
app.whenReady().then(() => { createWindow(); initIPC(); initAutoUpdater(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
app.on('before-quit', () => { isQuitting = true; });
