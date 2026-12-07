import { useMemo, useState } from 'react'
import { Box, ChevronDown, ChevronRight, Copy, Eye, EyeOff, FileCode2, Lock, MoreHorizontal, Plus, Search, Trash2, Unlock, X } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import type { NodeType, SceneNode } from '../engine/types'
import { IconButton, NodeIcon } from './ui'

const ADD_ITEMS: { type: NodeType; label: string }[] = [
  { type: 'Node2D', label: 'Node2D' },
  { type: 'Sprite2D', label: 'Sprite2D' },
  { type: 'CharacterBody2D', label: 'CharacterBody2D' },
  { type: 'StaticBody2D', label: 'StaticBody2D' },
  { type: 'Camera2D', label: 'Camera2D' },
  { type: 'Label2D', label: 'Label2D' },
]

export function ScenePanel() {
  const editor = useEditor()
  const [query, setQuery] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState('')
  const [context, setContext] = useState<{ id: string; x: number; y: number } | null>(null)

  const count = useMemo(() => {
    let total = 0
    const walk = (nodes: SceneNode[]) => nodes.forEach((node) => { total++; walk(node.children || []) })
    walk(editor.scene.nodes)
    return total
  }, [editor.scene.nodes])

  const matches = (node: SceneNode): boolean => {
    if (node.name.toLowerCase().includes(query.toLowerCase()) || node.type.toLowerCase().includes(query.toLowerCase())) return true
    return (node.children || []).some(matches)
  }

  const renderNode = (node: SceneNode, depth: number) => {
    if (query && !matches(node)) return null
    const hasChildren = Boolean(node.children?.length)
    const isOpen = query ? true : editor.expanded.has(node.id)
    const selected = editor.selectedId === node.id
    return (
      <div key={node.id}>
        <div
          className={`tree-row ${selected ? 'selected' : ''} ${!node.visible ? 'is-hidden' : ''}`}
          style={{ paddingLeft: 8 + depth * 15 }}
          onClick={() => editor.selectNode(node.id)}
          onDoubleClick={() => { setRenaming(node.id); setNameDraft(node.name) }}
          onContextMenu={(event) => { event.preventDefault(); editor.selectNode(node.id); setContext({ id: node.id, x: event.clientX, y: event.clientY }) }}
        >
          <button className="tree-expander" onClick={(event) => { event.stopPropagation(); editor.toggleExpanded(node.id) }} aria-label={isOpen ? 'Свернуть' : 'Развернуть'}>
            {hasChildren ? (isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span />}
          </button>
          <NodeIcon type={node.type} />
          {renaming === node.id ? (
            <input className="rename-input" autoFocus value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} onClick={(event) => event.stopPropagation()} onBlur={() => { editor.renameNode(node.id, nameDraft); setRenaming(null) }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') setRenaming(null) }} />
          ) : <span className="tree-name">{node.name}</span>}
          {node.script && node.script.type !== 'None' && <FileCode2 size={12} className="script-attached" />}
          <div className="row-actions">
            <button title={node.locked ? 'Разблокировать' : 'Заблокировать'} onClick={(event) => { event.stopPropagation(); editor.updateNode(node.id, { locked: !node.locked }) }}>{node.locked ? <Lock size={12} /> : <Unlock size={12} />}</button>
            <button title={node.visible ? 'Скрыть' : 'Показать'} onClick={(event) => { event.stopPropagation(); editor.updateNode(node.id, { visible: !node.visible }) }}>{node.visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>
          </div>
        </div>
        {hasChildren && isOpen && <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>}
      </div>
    )
  }

  return (
    <aside className="panel scene-panel">
      <div className="panel-header">
        <span>Сцена</span>
        <div className="panel-header-actions">
          <div className="relative">
            <IconButton label="Добавить узел" active={addOpen} onClick={() => setAddOpen(!addOpen)}><Plus size={15} /></IconButton>
            {addOpen && <div className="add-node-menu">
              <div className="menu-caption">ДОБАВИТЬ УЗЕЛ</div>
              {ADD_ITEMS.map((item) => <button key={item.type} onClick={() => { editor.addNode(item.type); setAddOpen(false) }}><NodeIcon type={item.type} /><span>{item.label}</span></button>)}
            </div>}
          </div>
          <IconButton label="Действия со сценой" onClick={() => editor.setBottomTab('output')}><MoreHorizontal size={16} /></IconButton>
        </div>
      </div>
      <div className="scene-search"><Search size={13} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск узлов…" />{query && <button onClick={() => setQuery('')}><X size={12} /></button>}</div>
      <div className="scene-tree">
        <div className="scene-root-row"><ChevronDown size={13} /><Box size={14} /><span>{editor.scene.name}</span><small>{count}</small></div>
        {editor.scene.nodes.map((node) => renderNode(node, 0))}
        {!editor.scene.nodes.length && <div className="tree-empty">Сцена пуста<br /><span>Добавьте первый узел через +</span></div>}
      </div>
      <div className="panel-footer"><span><i className="status-dot" /> Локальная сцена</span><span>{count} узлов</span></div>
      {context && <>
        <div className="context-backdrop" onClick={() => setContext(null)} onContextMenu={(event) => { event.preventDefault(); setContext(null) }} />
        <div className="context-menu" style={{ left: Math.min(context.x, window.innerWidth - 210), top: Math.min(context.y, window.innerHeight - 180) }}>
          <button onClick={() => { editor.duplicateNode(context.id); setContext(null) }}><Copy size={14} />Дублировать</button>
          <button onClick={() => { const node = editor.scene.nodes.find((item) => item.id === context.id); if (node) { setRenaming(node.id); setNameDraft(node.name) } setContext(null) }}><Box size={14} />Переименовать</button>
          <button className="danger" onClick={() => { editor.deleteNode(context.id); setContext(null) }}><Trash2 size={14} />Удалить</button>
        </div>
      </>}
    </aside>
  )
}
