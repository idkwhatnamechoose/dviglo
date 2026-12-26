/**
 * 🔥 Dviglo Hub — UI Logic (Real Data)
 */
const { ipcRenderer } = require('electron');

let projects = [], recent = [], releases = [], repoStats = {}, selectedTpl = '3d';

async function init() {
  projects = await ipc('projects:getAll') || [];
  recent = await ipc('projects:getRecent') || [];
  releases = await ipc('github:releases') || [];
  repoStats = await ipc('github:stats') || {};

  const info = await ipc('app:info');
  document.getElementById('tb-version').textContent = 'v' + info.version;
  document.getElementById('s-version').textContent = info.version;
  document.getElementById('s-electron').textContent = info.electron;
  document.getElementById('s-node').textContent = info.node;
  document.getElementById('s-github').href = `https://github.com/${info.repo}`;

  render();
  bind();
  loadSettings();

  // Poll for release updates every 10 min
  setInterval(async () => {
    releases = await ipc('github:releases') || [];
    renderReleases();
    renderLatestRelease();
  }, 600000);
}

function ipc(ch, ...args) { return ipcRenderer.invoke(ch, ...args); }

function render() {
  renderRecent();
  renderProjects();
  renderReleases();
  renderLatestRelease();
  renderRepoStats();
}

// === Render Functions ===
function renderRecent() {
  const el = document.getElementById('recent-grid');
  if (!recent.length) { el.innerHTML = '<div class="empty"><span>🎮</span><p>Нет недавних проектов</p></div>'; return; }
  el.innerHTML = recent.map(p => projCard(p)).join('');
  bindCards(el);
}

function renderProjects(filter = '') {
  const el = document.getElementById('proj-grid');
  let list = projects;
  if (filter) list = list.filter(p => p.name.toLowerCase().includes(filter));
  if (!list.length) { el.innerHTML = `<div class="empty"><span>📁</span><p>${filter ? 'Ничего не найдено' : 'Нет проектов'}</p><p style="margin-top:8px"><button class="btn btn-accent" onclick="showNewModal()">➕ Создать</button></p></div>`; return; }
  el.innerHTML = list.map(p => projCard(p)).join('');
  bindCards(el);
}

function projCard(p) {
  const tplClass = p.template === '2d' ? 't2d' : 't3d';
  const tplLabel = p.template === '2d' ? '2D' : '3D';
  const opened = p.lastOpened ? new Date(p.lastOpened).toLocaleDateString('ru-RU') : '';
  return `<div class="proj-card" data-id="${p.id}" data-path="${esc(p.path)}">
    <div class="p-name">${esc(p.name)}</div>
    <div class="p-path" title="${esc(p.path)}">${esc(p.path)}</div>
    <div class="p-meta">
      <span class="p-tag ${tplClass}">${tplLabel}</span>
      <span class="p-tag">v${p.engineVersion || '0.1.0'}</span>
      ${opened ? `<span class="p-tag">${opened}</span>` : ''}
    </div>
  </div>`;
}

function bindCards(container) {
  container.querySelectorAll('.proj-card').forEach(card => {
    card.addEventListener('click', async () => {
      const p = projects.find(x => x.id === card.dataset.id) || recent.find(x => x.id === card.dataset.id);
      if (p) { await ipc('project:open', p); toast('Открываю ' + p.name, 'ok'); }
    });
  });
}

function renderReleases() {
  const el = document.getElementById('releases-list');
  if (!releases.length) { el.innerHTML = '<div class="empty"><span>📦</span><p>Нет данных. Проверь подключение к интернету.</p></div>'; return; }
  el.innerHTML = releases.map(r => `<div class="rel-card">
    <div class="rel-head">
      <span class="rel-badge ${r.status}">${r.status === 'stable' ? 'Стабильная' : 'Nightly'}</span>
      <b style="font-size:17px">${esc(r.label || r.version)}</b>
      <span style="color:var(--tx3);font-size:12px;margin-left:auto">${r.date || ''}</span>
    </div>
    <div class="rel-body">${esc((r.body || '').split('\n').slice(0, 6).join('\n'))}</div>
    ${r.assets && r.assets.length ? `<div class="rel-assets">${r.assets.map(a => `<span class="rc-asset" data-url="${esc(a.download_url)}">${esc(a.name)} (${a.size})</span>`).join('')}</div>` : ''}
    <div class="rel-foot">
      ${r.html_url ? `<a class="btn btn-sm btn-ghost" href="${esc(r.html_url)}" onclick="openUrl('${esc(r.html_url)}');return false">GitHub Release →</a>` : ''}
      <span style="color:var(--tx3);font-size:12px">${r.size || ''}</span>
    </div>
  </div>`).join('');

  el.querySelectorAll('.rc-asset').forEach(a => {
    a.addEventListener('click', () => { if (a.dataset.url) openUrl(a.dataset.url); });
  });
}

function renderLatestRelease() {
  const el = document.getElementById('latest-release');
  if (!releases.length) { el.innerHTML = '<p style="color:var(--tx3)">Загрузка...</p>'; return; }
  const r = releases[0];
  el.innerHTML = `
    <div class="rc-head">
      <span class="rc-ver">${esc(r.label || r.version)}</span>
      <span class="rel-badge ${r.status}">${r.status === 'stable' ? 'Стабильная' : 'Nightly'}</span>
      <span class="rc-date">${r.date || ''}</span>
    </div>
    <div class="rc-body">${esc((r.body || '').split('\n').slice(0, 4).join('\n'))}</div>
    <div class="rc-assets">
      ${(r.assets || []).slice(0, 5).map(a => `<span class="rc-asset" data-url="${esc(a.download_url)}">${esc(a.name)} (${a.size})</span>`).join('')}
    </div>
    ${r.html_url ? `<div style="margin-top:12px"><a class="btn btn-sm btn-ghost" href="${esc(r.html_url)}" onclick="openUrl('${esc(r.html_url)}');return false">Все релизы →</a></div>` : ''}
  `;
  el.querySelectorAll('.rc-asset').forEach(a => {
    a.addEventListener('click', () => { if (a.dataset.url) openUrl(a.dataset.url); });
  });
}

function renderRepoStats() {
  const el = document.getElementById('repo-stats');
  if (!repoStats.stars && repoStats.stars !== 0) { el.innerHTML = ''; return; }
  el.innerHTML = `⭐ <b>${repoStats.stars}</b> stars · 🍴 <b>${repoStats.forks}</b> forks<br>📦 ${repoStats.size} · 🕐 ${repoStats.lastPush || '—'}`;
}

// === Event Bindings ===
function bind() {
  // Navigation
  document.querySelectorAll('[data-page]').forEach(btn => {
    btn.addEventListener('click', () => switchPage(btn.dataset.page));
  });

  // Window controls
  document.getElementById('btn-min').onclick = () => ipcRenderer.send('window:minimize');
  document.getElementById('btn-max').onclick = () => ipcRenderer.send('window:maximize');
  document.getElementById('btn-close').onclick = () => ipcRenderer.send('window:close');

  // Home actions
  document.getElementById('btn-new').onclick = showNewModal;
  document.getElementById('btn-open').onclick = async () => {
    const f = await ipc('dialog:openProject');
    if (f) { toast('Проект открыт', 'ok'); projects = await ipc('projects:getAll'); recent = await ipc('projects:getRecent'); render(); }
  };

  // Projects page
  document.getElementById('btn-new2').onclick = showNewModal;
  document.getElementById('btn-scan').onclick = async () => {
    const dir = await ipc('dialog:selectDir');
    if (dir) { const found = await ipc('projects:scan', dir); projects = await ipc('projects:getAll'); render(); toast(`Найдено ${found.length} проектов`, 'info'); }
  };
  document.getElementById('proj-search').oninput = (e) => renderProjects(e.target.value.toLowerCase());

  // Engines page
  document.getElementById('btn-refresh-releases').onclick = async () => {
    toast('Загрузка из GitHub...', 'info');
    releases = await ipc('github:releases') || [];
    renderReleases(); renderLatestRelease();
    toast('Обновлено', 'ok');
  };

  // Learn links
  const repoUrl = 'https://github.com/idkwhatnamechoose/dviglo';
  const learnUrls = { readme: repoUrl + '#readme', script: repoUrl + '/tree/main/engine/scripting', rust: repoUrl + '/tree/main/rust', blueprint: repoUrl + '/tree/main/engine/scripting/BlueprintEngine.js', build: repoUrl + '/tree/main/build', releases: repoUrl + '/releases' };
  document.querySelectorAll('.learn-card').forEach(c => {
    c.addEventListener('click', () => { const key = c.dataset.url; if (learnUrls[key]) openUrl(learnUrls[key]); });
  });

  // New Project Modal
  document.getElementById('m-close').onclick = hideNewModal;
  document.getElementById('m-cancel').onclick = hideNewModal;
  document.querySelector('#modal-new .modal-bg').onclick = hideNewModal;
  document.getElementById('m-browse').onclick = async () => {
    const dir = await ipc('dialog:selectDir');
    if (dir) document.getElementById('m-path').value = dir;
  };
  document.querySelectorAll('.tpl').forEach(b => {
    b.onclick = () => { document.querySelectorAll('.tpl').forEach(x => x.classList.remove('active')); b.classList.add('active'); selectedTpl = b.dataset.tpl; };
  });
  document.getElementById('m-create').onclick = async () => {
    const name = document.getElementById('m-name').value.trim();
    const path = document.getElementById('m-path').value.trim();
    if (!name) return toast('Введи название', 'err');
    if (!path) return toast('Выбери папку', 'err');
    try {
      await ipc('project:create', { name, template: selectedTpl, location: path });
      projects = await ipc('projects:getAll'); recent = await ipc('projects:getRecent');
      render(); hideNewModal(); toast(`Проект "${name}" создан!`, 'ok');
    } catch(e) { toast('Ошибка: ' + e.message, 'err'); }
  };

  // Settings
  document.getElementById('s-change-path').onclick = async () => {
    const dir = await ipc('dialog:selectDir');
    if (dir) { await ipcRenderer.invoke('settings:set', 'downloadPath', dir); document.getElementById('s-path-display').textContent = dir; }
  };
  document.getElementById('s-check-update').onclick = () => { ipcRenderer.send('update:check'); toast('Проверка обновлений...', 'info'); };
  document.getElementById('s-autoupdate').onchange = (e) => ipcRenderer.invoke('settings:set', 'autoUpdate', e.target.checked);

  // Update modal
  document.getElementById('u-later').onclick = () => document.getElementById('modal-update').classList.add('hidden');
  document.getElementById('u-download').onclick = () => {
    ipcRenderer.send('update:download');
    document.getElementById('u-progress').classList.remove('hidden');
    document.getElementById('u-download').disabled = true;
    document.getElementById('u-download').textContent = 'Загрузка...';
  };

  // IPC listeners
  ipcRenderer.on('update:available', (e, info) => {
    document.getElementById('u-ver').textContent = info.version;
    document.getElementById('modal-update').classList.remove('hidden');
  });
  ipcRenderer.on('update:progress', (e, d) => {
    document.getElementById('u-fill').style.width = d.percent + '%';
    document.getElementById('u-status').textContent = `${d.percent}% — ${d.speed} — ${d.downloaded}/${d.total}`;
  });
  ipcRenderer.on('update:downloaded', () => {
    document.getElementById('u-fill').style.width = '100%';
    document.getElementById('u-status').textContent = 'Готово!';
    document.getElementById('u-download').textContent = 'Установить';
    document.getElementById('u-download').disabled = false;
    document.getElementById('u-download').onclick = () => ipcRenderer.send('update:install');
    toast('Обновление скачано! Перезапусти для установки.', 'ok');
  });
  ipcRenderer.on('update:not-available', () => toast('У тебя последняя версия!', 'ok'));
  ipcRenderer.on('update:error', (e, d) => toast('Ошибка: ' + d.message, 'err'));
  ipcRenderer.on('menu:newProject', showNewModal);
}

function switchPage(page) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'pg-' + page));
}

function showNewModal() {
  document.getElementById('modal-new').classList.remove('hidden');
  document.getElementById('m-name').value = '';
  document.getElementById('m-name').focus();
  ipc('settings:get').then(s => { if (s?.downloadPath) document.getElementById('m-path').value = s.downloadPath; });
}
function hideNewModal() { document.getElementById('modal-new').classList.add('hidden'); }

function loadSettings() {
  ipc('settings:get').then(s => {
    if (!s) return;
    document.getElementById('s-autoupdate').checked = s.autoUpdate !== false;
    document.getElementById('s-path-display').textContent = s.downloadPath || '—';
  });
}

function openUrl(url) { ipcRenderer.send('open:external', url); }
window.openUrl = openUrl;

function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = 'toast ' + (type === 'ok' ? 'ok' : type === 'err' ? 'err' : 'info');
  el.innerHTML = `<span>${type === 'ok' ? '✅' : type === 'err' ? '❌' : 'ℹ️'}</span><span>${msg}</span>`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(100px)'; setTimeout(() => el.remove(), 300); }, 4000);
}

function esc(s) { if (!s) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

document.addEventListener('DOMContentLoaded', init);
