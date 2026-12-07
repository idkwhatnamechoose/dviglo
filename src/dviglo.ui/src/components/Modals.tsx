import { useEffect, type ReactNode } from 'react'
import { BookOpen, Box, Check, Code2, Cpu, Download, Keyboard, Monitor, Play, Settings2, Sparkles, X } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import { Toggle } from './ui'

function Modal({ title, subtitle, icon, onClose, children, wide = false }: { title: string; subtitle?: string; icon: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><div className={`modal ${wide ? 'wide' : ''}`}><div className="modal-header"><span className="modal-icon">{icon}</span><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="modal-close" onClick={onClose}><X size={18} /></button></div><div className="modal-body">{children}</div></div></div>
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const editor = useEditor()
  return <Modal title="Настройки проекта" subtitle="Neon Meadow · локальная конфигурация" icon={<Settings2 size={20} />} onClose={onClose}>
    <div className="settings-section"><h3><Monitor size={14} />Редактор</h3>
      <div className="setting-row"><div><strong>Показывать сетку</strong><span>Сетка поверх игрового холста</span></div><Toggle checked={editor.showGrid} onChange={editor.setShowGrid} /></div>
      <div className="setting-row"><div><strong>Привязка к сетке</strong><span>Перемещение объектов с шагом {editor.snapSize} px</span></div><Toggle checked={editor.snap} onChange={editor.setSnap} /></div>
      <div className="setting-row"><div><strong>Шаг привязки</strong><span>Размер ячейки сетки</span></div><select value={editor.snapSize} onChange={(event) => editor.setSnapSize(Number(event.target.value))}><option value={8}>8 px</option><option value={16}>16 px</option><option value={32}>32 px</option><option value={64}>64 px</option></select></div>
      <div className="setting-row"><div><strong>Цвет фона сцены</strong><span>Видим за пределами объектов</span></div><label className="settings-color"><input type="color" value={editor.scene.background} onChange={(event) => editor.setSceneBackground(event.target.value)} /><span>{editor.scene.background.toUpperCase()}</span></label></div>
    </div>
    <div className="settings-section"><h3><Cpu size={14} />Runtime</h3>
      <div className={`runtime-card ${editor.runtimeInfo.dotnet ? 'connected' : ''}`}><span className="runtime-card-icon">{editor.runtimeInfo.dotnet ? <Check size={18} /> : <Code2 size={18} />}</span><div><strong>{editor.runtimeInfo.engine}</strong><p>{editor.runtimeInfo.note}</p></div><button onClick={() => void editor.refreshRuntimeInfo()}>Проверить</button></div>
      {!editor.runtimeInfo.dotnet && <div className="command-block"><span>Запуск с настоящим C# ядром</span><code>npm run dev</code><small>Установите .NET 8 SDK и перезапустите сервер. Режим определится автоматически.</small></div>}
    </div>
    <div className="modal-footer"><span>Настройки применяются сразу</span><button className="primary-button" onClick={onClose}>Готово</button></div>
  </Modal>
}

export function DocsModal({ onClose }: { onClose: () => void }) {
  return <Modal title="Dviglo Studio" subtitle="Ваш минимальный 2D-движок на C#" icon={<BookOpen size={20} />} onClose={onClose} wide>
    <div className="docs-hero"><div className="docs-logo"><Sparkles size={28} /></div><div><h3>От идеи до играбельной сцены</h3><p>Редактор сцен, инспектор компонентов, C# поведение и кроссплатформенное ядро — в одном проекте.</p></div><button className="primary-button" onClick={onClose}><Play size={13} fill="currentColor" />Начать</button></div>
    <div className="docs-grid">
      <div className="docs-card"><span className="docs-number">01</span><Box size={19} /><h4>Соберите сцену</h4><p>Добавляйте узлы через <kbd>+</kbd> в панели «Сцена». Перетаскивайте ассеты из панели «Файлы» на холст.</p></div>
      <div className="docs-card"><span className="docs-number">02</span><Settings2 size={19} /><h4>Настройте компоненты</h4><p>Выберите объект и меняйте Transform, спрайт, физику и Export-параметры в инспекторе.</p></div>
      <div className="docs-card"><span className="docs-number">03</span><Code2 size={19} /><h4>Напишите C#</h4><p>Поведение находится в <code>src/Dviglo.Engine/Scripts</code>. Пересоберите решение через <code>dotnet build</code>.</p></div>
      <div className="docs-card"><span className="docs-number">04</span><Play size={19} /><h4>Запустите</h4><p>Нажмите <kbd>F5</kbd>. Управление: <kbd>WASD</kbd> или стрелки, прыжок — <kbd>Space</kbd>.</p></div>
    </div>
    <div className="docs-bottom"><div><h3><Keyboard size={14} />Горячие клавиши</h3><div className="shortcut-grid"><span>Сохранить<kbd>Ctrl S</kbd></span><span>Отменить<kbd>Ctrl Z</kbd></span><span>Дублировать<kbd>Ctrl D</kbd></span><span>Запуск / пауза<kbd>F5</kbd></span><span>Остановить<kbd>F6</kbd></span><span>Вписать сцену<kbd>F</kbd></span></div></div><div className="docs-architecture"><h3><Cpu size={14} />Архитектура</h3><code>Dviglo.Engine</code><span>Сцена · физика · скрипты · render commands</span><code>Dviglo.Runner</code><span>JSON-lines протокол для редактора</span><code>dviglo.ui</code><span>React редактор + Canvas рендерер</span></div></div>
    <div className="modal-footer"><span><Download size={12} /> Сцену можно экспортировать в .dviglo.json</span><button className="primary-button" onClick={onClose}>Понятно</button></div>
  </Modal>
}
