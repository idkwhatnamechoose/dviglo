/**
 * 🔥 Dviglo Hub — UI Logic
 */

const { ipcRenderer } = require('electron');

// === State ===
let currentPage = 'home';
let projects = [];
let recentProjects = [];
let engineVersions = [];
let installedVersions = [];
let selectedTemplate = '3d';

// === Init ===
async function init() {
  // Load data
  projects = await ipcRenderer.invoke('projects:getAll') || [];
  recentProjects = await ipcRenderer.invoke('projects:getRecent') || [];
  engineVersions = await ipcRenderer.invoke('engine:getVersions') || [];
  installedVersions = await ipcRenderer.invoke('engine:getInstalled') || [];

  const appInfo = await ipcRenderer.invoke('app:getInfo');
  document.getElementById('app-version').textContent = appInfo.version;
  document.getElementById('electron-version').textContent = appInfo.electronVersion;
  document.getElementById('node-version').textContent = appInfo.nodeVersion;

  // Render
  renderRecentProjects();
  renderAllProjects();
  renderEngineVersions();

  // Events
  initNavigation();
  initWindowControls();
  initProjectActions();
  initModalActions();
  initSettings();
  initUpdateListeners();

  console.log('[Hub] Initialized');
}

// === Navigation ===
function initNavigation() {
  document.querySelectorAll('.nav-item[data-page]').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = btn.dataset.page;
      switchPage(page);
    });
  });
}

function switchPage(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.querySelector(`.nav-item[data-page="${page}"]`)?.classList.add('active');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`)?.classList.add('active');
}

// === Window Controls ===
function initWindowControls() {
  document.getElementById('btn-minimize')?.addEventListener('click', () => ipcRenderer.send('window:minimize'));
  document.getElementById('btn-maximize')?.addEventListener('click', () => ipcRenderer.send('window:maximize'));
  document.getElementById('btn-close')?.addEventListener('click', () => ipcRenderer.send('window:close'));
}

// === Projects ===
function initProjectActions() {
  // New project buttons
  document.getElementById('btn-new-project')?.addEventListener('click', showNewProjectModal);
  document.getElementById('btn-new-project-2')?.addEventListener('click', showNewProjectModal);

  // Open project
  document.getElementById('btn-open-project')?.addEventListener('click', async () => {
    const filePath = await ipcRenderer.invoke('dialog:openProject');
    if (filePath) {
      showToast('Проект открыт', 'success');
    }
  });

  // Scan
  document.getElementById('btn-scan-projects')?.addEventListener('click', async () => {
    const dir = await ipcRenderer.invoke('dialog:createProject');
    if (dir) {
      const found = await ipcRenderer.invoke('projects:scan', dir);
      showToast(`Найдено ${found.length} проектов`, 'info');
      projects = await ipcRenderer.invoke('projects:getAll') || [];
      renderAllProjects();
    }
  });

  // Search
  document.getElementById('project-search')?.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    renderAllProjects(query);
  });

  // Check for engine updates
  document.getElementById('btn-check-updates')?.addEventListener('click', () => {
    ipcRenderer.send('update:check');
    showToast('Проверка обновлений...', 'info');
  });
}

function renderRecentProjects() {
  const container = document.getElementById('recent-projects');
  if (!container) return;

  if (recentProjects.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">🎮</span>
        <p>Нет недавних проектов</p>
        <p class="empty-hint">Создайте новый проект, чтобы начать</p>
      </div>`;
    return;
  }

  container.innerHTML = recentProjects.map(p => `
    <div class="project-card" data-id="${p.id}" data-path="${p.path}">
      <div class="project-actions">
        <button onclick="openProjectMenu(event, '${p.id}')" title="Меню">⋯</button>
      </div>
      <div class="project-name">${p.name}</div>
      <div class="project-path">${p.path}</div>
      <div class="project-meta">
        <span>${p.template === '2d' ? '🕹️ 2D' : '🎮 3D'}</span>
        <span>v${p.engineVersion || '0.1.0'}</span>
      </div>
    </div>
  `).join('');

  // Click to open
  container.querySelectorAll('.project-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.id;
      const project = recentProjects.find(p => p.id === id);
      if (project) {
        ipcRenderer.invoke('project:openInEditor', project);
        showToast(`Открываю "${project.name}"...`, 'success');
      }
    });
  });
}

function renderAllProjects(filter = '') {
  const container = document.getElementById('all-projects');
  if (!container) return;

  let filtered = projects;
  if (filter) {
    filtered = projects.filter(p => p.name.toLowerCase().includes(filter));
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📁</span>
        <p>${filter ? 'Ничего не найдено' : 'Нет проектов'}</p>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(p => `
    <div class="project-card" data-id="${p.id}" data-path="${p.path}">
      <div class="project-actions">
        <button title="Открыть">▶</button>
        <button onclick="removeProject(event, '${p.id}')" title="Удалить">✕</button>
      </div>
      <div class="project-name">${p.name}</div>
      <div class="project-path">${p.path}</div>
      <div class="project-meta">
        <span>${p.template === '2d' ? '🕹️ 2D' : '🎮 3D'}</span>
        <span>v${p.engineVersion || '0.1.0'}</span>
        <span>${p.lastOpened ? new Date(p.lastOpened).toLocaleDateString() : ''}</span>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.project-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      const id = card.dataset.id;
      const project = projects.find(p => p.id === id);
      if (project) {
        ipcRenderer.invoke('project:openInEditor', project);
        showToast(`Открываю "${project.name}"...`, 'success');
      }
    });
  });
}

window.removeProject = async function(e, id) {
  e.stopPropagation();
  projects = await ipcRenderer.invoke('projects:remove', id);
  recentProjects = await ipcRenderer.invoke('projects:getRecent');
  renderAllProjects();
  renderRecentProjects();
  showToast('Проект удалён', 'info');
};

// === Engine Versions ===
function renderEngineVersions() {
  const installed = document.getElementById('engine-versions');
  const available = document.getElementById('available-versions');
  if (!installed || !available) return;

  const installedV = installedVersions.map(iv => {
    const ver = engineVersions.find(v => v.version === iv.version);
    return ver || { version: iv.version, label: `v${iv.version}`, status: 'stable', features: [], size: '??' };
  });

  if (installedV.length === 0) {
    installed.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">⚙️</span>
        <p>Нет установленных версий</p>
      </div>`;
  } else {
    installed.innerHTML = installedV.map(v => `
      <div class="engine-card">
        <div class="engine-icon">🔥</div>
        <div class="engine-info">
          <h3>${v.label || v.version}</h3>
          <div class="engine-features">
            ${(v.features || []).map(f => `<span class="engine-feature">${f}</span>`).join('')}
          </div>
        </div>
        <span class="engine-status installed">Установлен</span>
        <div class="engine-actions">
          <button class="btn-small" onclick="uninstallEngine('${v.version}')">Удалить</button>
        </div>
      </div>
    `).join('');
  }

  const notInstalled = engineVersions.filter(v => !installedVersions.some(iv => iv.version === v.version));
  available.innerHTML = notInstalled.map(v => `
    <div class="engine-card">
      <div class="engine-icon">🔥</div>
      <div class="engine-info">
        <h3>${v.label || v.version}</h3>
        <div class="engine-features">
          ${(v.features || []).map(f => `<span class="engine-feature">${f}</span>`).join('')}
        </div>
      </div>
      <span class="engine-status ${v.status}">${v.status === 'stable' ? 'Стабильная' : 'Nightly'}</span>
      <span style="font-size:12px;color:var(--text-muted)">${v.size}</span>
      <div class="engine-actions">
        <button class="btn-primary" onclick="installEngine('${v.version}')">Установить</button>
      </div>
    </div>
  `).join('');
}

window.installEngine = async function(version) {
  showToast(`Установка ${version}...`, 'info');
  await ipcRenderer.invoke('engine:install', version);
  installedVersions = await ipcRenderer.invoke('engine:getInstalled');
  renderEngineVersions();
  showToast(`Версия ${version} установлена!`, 'success');
};

window.uninstallEngine = async function(version) {
  installedVersions = await ipcRenderer.invoke('engine:uninstall', version);
  renderEngineVersions();
  showToast('Версия удалена', 'info');
};

// === Modals ===
function initModalActions() {
  // New Project Modal
  document.getElementById('modal-close-new')?.addEventListener('click', hideNewProjectModal);
  document.getElementById('btn-cancel-new')?.addEventListener('click', hideNewProjectModal);
  document.querySelector('#modal-new-project .modal-overlay')?.addEventListener('click', hideNewProjectModal);

  document.getElementById('btn-browse-path')?.addEventListener('click', async () => {
    const dir = await ipcRenderer.invoke('dialog:createProject');
    if (dir) document.getElementById('new-project-path').value = dir;
  });

  document.querySelectorAll('.template-option').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.template-option').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTemplate = btn.dataset.template;
    });
  });

  document.getElementById('btn-create-project')?.addEventListener('click', async () => {
    const name = document.getElementById('new-project-name').value.trim();
    const path = document.getElementById('new-project-path').value.trim();
    const version = document.getElementById('new-project-engine').value;

    if (!name) { showToast('Введите название проекта', 'error'); return; }
    if (!path) { showToast('Выберите расположение', 'error'); return; }

    try {
      const project = await ipcRenderer.invoke('project:create', {
        name, template: selectedTemplate, location: path, version
      });
      projects.push(project);
      recentProjects = await ipcRenderer.invoke('projects:getRecent');
      renderRecentProjects();
      renderAllProjects();
      hideNewProjectModal();
      showToast(`Проект "${name}" создан!`, 'success');
    } catch (e) {
      showToast(`Ошибка: ${e.message}`, 'error');
    }
  });

  // Update Modal
  document.getElementById('btn-update-later')?.addEventListener('click', () => {
    document.getElementById('modal-update').classList.add('hidden');
  });
  document.getElementById('btn-update-now')?.addEventListener('click', () => {
    ipcRenderer.send('update:download');
    document.getElementById('update-progress').classList.remove('hidden');
    document.getElementById('btn-update-now').disabled = true;
  });
}

function showNewProjectModal() {
  document.getElementById('modal-new-project').classList.remove('hidden');
  document.getElementById('new-project-name').value = '';
  document.getElementById('new-project-name').focus();

  // Set default path
  ipcRenderer.invoke('settings:get').then(settings => {
    document.getElementById('new-project-path').value = settings?.downloadPath || '';
  });
}

function hideNewProjectModal() {
  document.getElementById('modal-new-project').classList.add('hidden');
}

// === Settings ===
function initSettings() {
  ipcRenderer.invoke('settings:get').then(settings => {
    if (!settings) return;
    document.getElementById('setting-autoUpdate').checked = settings.autoUpdate !== false;
    document.getElementById('setting-downloadPath').textContent = settings.downloadPath || '';
    document.getElementById('setting-theme').value = settings.theme || 'dark';
    document.getElementById('setting-language').value = settings.language || 'ru';
  });

  document.getElementById('setting-autoUpdate')?.addEventListener('change', (e) => {
    ipcRenderer.invoke('settings:set', 'autoUpdate', e.target.checked);
  });
  document.getElementById('setting-theme')?.addEventListener('change', (e) => {
    ipcRenderer.invoke('settings:set', 'theme', e.target.value);
  });
  document.getElementById('setting-language')?.addEventListener('change', (e) => {
    ipcRenderer.invoke('settings:set', 'language', e.target.value);
  });
  document.getElementById('btn-change-path')?.addEventListener('click', async () => {
    const dir = await ipcRenderer.invoke('dialog:createProject');
    if (dir) {
      await ipcRenderer.invoke('settings:set', 'downloadPath', dir);
      document.getElementById('setting-downloadPath').textContent = dir;
    }
  });
  document.getElementById('btn-check-update-manual')?.addEventListener('click', () => {
    ipcRenderer.send('update:check');
    showToast('Проверка обновлений...', 'info');
  });
}

// === Auto Update ===
function initUpdateListeners() {
  ipcRenderer.on('update:checking', () => {
    showToast('Проверка обновлений...', 'info');
  });

  ipcRenderer.on('update:available', (event, info) => {
    document.getElementById('update-version').textContent = info.version;
    document.getElementById('modal-update').classList.remove('hidden');
    document.getElementById('update-indicator').classList.remove('hidden');
  });

  ipcRenderer.on('update:not-available', () => {
    showToast('У вас последняя версия!', 'success');
  });

  ipcRenderer.on('update:progress', (event, data) => {
    document.getElementById('update-progress-fill').style.width = data.percent + '%';
    document.getElementById('update-progress-text').textContent =
      `${data.percent}% — ${data.speed} — ${data.downloaded} / ${data.total}`;
  });

  ipcRenderer.on('update:downloaded', (event, info) => {
    showToast(`Обновление ${info.version} готово! Перезапустите для установки.`, 'success');
    document.getElementById('update-progress-fill').style.width = '100%';
    document.getElementById('update-progress-text').textContent = 'Готово! Нажмите "Установить"';
    document.getElementById('btn-update-now').textContent = 'Установить и перезапустить';
    document.getElementById('btn-update-now').disabled = false;
    document.getElementById('btn-update-now').onclick = () => ipcRenderer.send('update:install');
  });

  ipcRenderer.on('update:error', (event, data) => {
    showToast(`Ошибка обновления: ${data.message}`, 'error');
  });
}

// === Toast Notifications ===
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Menu from IPC
ipcRenderer.on('menu:newProject', showNewProjectModal);
ipcRenderer.on('menu:settings', () => switchPage('settings'));
ipcRenderer.on('menu:about', () => {
  showToast(`Dviglo Hub v${document.getElementById('app-version').textContent}`, 'info');
});

// === Start ===
document.addEventListener('DOMContentLoaded', init);
