import { useEffect, useRef, useState } from 'react'
import { Box, Check, ChevronDown, CircleHelp, FilePlus2, FolderOpen, Grid2X2, Magnet, Pause, Play, Redo2, Save, Settings2, Square, Undo2, Download, Keyboard, Sparkles } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import { IconButton } from './ui'

interface Props {
  onOpenFile: () => void
  onSettings: () => void
  onDocs: () => void
}

export function TopBar({ onOpenFile, onSettings, onDocs }: Props) {
  const editor = useEditor()
  const [menu, setMenu] = useState<string | null>(null)
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setMenu(null)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [])

  const run = (action: () => void) => { action(); setMenu(null) }
  const menuItems: Record<string, { label: string; shortcut?: string; icon?: React.ReactNode; action: () => void; disabled?: boolean; checked?: boolean; separator?: boolean }[]> = {
    Файл: [
      { label: 'Новая сцена', shortcut: 'Ctrl N', icon: <FilePlus2 size={14} />, action: editor.newScene },
      { label: 'Открыть…', shortcut: 'Ctrl O', icon: <FolderOpen size={14} />, action: onOpenFile },
      { label: 'Сохранить', shortcut: 'Ctrl S', icon: <Save size={14} />, action: editor.save },
      { label: 'Экспорт сцены', icon: <Download size={14} />, action: editor.exportScene, separator: true },
    ],
    Правка: [
      { label: 'Отменить', shortcut: 'Ctrl Z', icon: <Undo2 size={14} />, action: editor.undo, disabled: !editor.canUndo },
      { label: 'Повторить', shortcut: 'Ctrl ⇧ Z', icon: <Redo2 size={14} />, action: editor.redo, disabled: !editor.canRedo },
      { label: 'Дублировать', shortcut: 'Ctrl D', icon: <Box size={14} />, action: () => editor.selectedId && editor.duplicateNode(editor.selectedId), disabled: !editor.selectedId, separator: true },
      { label: 'Удалить узел', shortcut: 'Del', action: () => editor.selectedId && editor.deleteNode(editor.selectedId), disabled: !editor.selectedId },
    ],
    Вид: [
      { label: 'Сетка', shortcut: 'G', icon: <Grid2X2 size={14} />, action: () => editor.setShowGrid(!editor.showGrid), checked: editor.showGrid },
      { label: 'Привязка к сетке', shortcut: '⇧ G', icon: <Magnet size={14} />, action: () => editor.setSnap(!editor.snap), checked: editor.snap },
      { label: 'Сбросить масштаб', shortcut: 'F', action: () => editor.setZoom(1), separator: true },
    ],
    Сцена: [
      { label: 'Добавить узел', icon: <Box size={14} />, action: () => editor.addNode('Node2D') },
      { label: 'Добавить спрайт', icon: <Sparkles size={14} />, action: () => editor.addNode('Sprite2D') },
      { label: 'Добавить тело', icon: <Box size={14} />, action: () => editor.addNode('CharacterBody2D') },
      { label: 'Запустить сцену', shortcut: 'F5', icon: <Play size={14} />, action: () => editor.setPlayState(editor.playState === 'playing' ? 'paused' : 'playing'), separator: true },
      { label: 'Остановить', shortcut: 'F6', icon: <Square size={14} />, action: () => editor.setPlayState('stopped') },
    ],
    Помощь: [
      { label: 'Документация', icon: <CircleHelp size={14} />, action: onDocs },
      { label: 'Горячие клавиши', icon: <Keyboard size={14} />, action: onDocs },
    ],
  }

  return (
    <header className="topbar" ref={barRef}>
      <div className="brand">
        <div className="brand-mark"><span /><span /></div>
        <span className="brand-name">dviglo</span>
        <span className="brand-badge">STUDIO</span>
      </div>
      <nav className="main-menu">
        {Object.entries(menuItems).map(([name, items]) => (
          <div className="menu-root" key={name}>
            <button className={menu === name ? 'open' : ''} onClick={() => setMenu(menu === name ? null : name)}>{name}</button>
            {menu === name && (
              <div className="menu-popover">
                {items.map((item) => (
                  <button key={item.label} className={`${item.separator ? 'separator' : ''} ${item.checked ? 'checked' : ''}`} disabled={item.disabled} onClick={() => run(item.action)}>
                    <span className="menu-item-icon">{item.checked ? <Check size={14} /> : item.icon}</span>
                    <span>{item.label}</span>
                    {item.shortcut && <kbd>{item.shortcut}</kbd>}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="project-crumb"><span>Neon Meadow</span><i>/</i><strong>{editor.scene.name}.tscn</strong>{editor.dirty && <b title="Есть несохранённые изменения" />}</div>
      <div className="topbar-actions">
        <IconButton label="Отменить (Ctrl+Z)" disabled={!editor.canUndo} onClick={editor.undo}><Undo2 size={16} /></IconButton>
        <IconButton label="Повторить (Ctrl+Shift+Z)" disabled={!editor.canRedo} onClick={editor.redo}><Redo2 size={16} /></IconButton>
        <span className="toolbar-divider" />
        <IconButton label="Сохранить сцену (Ctrl+S)" onClick={editor.save}><Save size={16} /></IconButton>
        <div className="play-controls">
          <IconButton label={editor.playState === 'playing' ? 'Пауза (F5)' : 'Запустить (F5)'} active={editor.playState === 'playing'} onClick={() => editor.setPlayState(editor.playState === 'playing' ? 'paused' : 'playing')}>
            {editor.playState === 'playing' ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          </IconButton>
          <IconButton label="Остановить (F6)" disabled={editor.playState === 'stopped'} onClick={() => editor.setPlayState('stopped')}><Square size={13} fill="currentColor" /></IconButton>
        </div>
        <IconButton label="Настройки" onClick={onSettings}><Settings2 size={16} /></IconButton>
        <button className="avatar" title="Локальный профиль">D</button>
      </div>
      <ChevronDown size={12} className="hidden-chevron" />
    </header>
  )
}
