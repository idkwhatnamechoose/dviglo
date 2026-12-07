import { useEffect, useRef, useState } from 'react'
import { EditorProvider, useEditor } from './state/editorStore'
import { TopBar } from './components/TopBar'
import { ScenePanel } from './components/ScenePanel'
import { AssetsPanel } from './components/AssetsPanel'
import { Viewport } from './components/Viewport'
import { Inspector } from './components/Inspector'
import { BottomPanel } from './components/BottomPanel'
import { StatusBar } from './components/StatusBar'
import { DocsModal, SettingsModal } from './components/Modals'
import type { SceneDocument } from './engine/types'

function Studio() {
  const editor = useEditor()
  const fileRef = useRef<HTMLInputElement>(null)
  const [modal, setModal] = useState<'settings' | 'docs' | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      const editing = target.matches('input, textarea, select, [contenteditable="true"]')
      const mod = event.ctrlKey || event.metaKey
      if (mod && event.key.toLowerCase() === 's') { event.preventDefault(); editor.save(); return }
      if (mod && event.key.toLowerCase() === 'o') { event.preventDefault(); fileRef.current?.click(); return }
      if (mod && event.key.toLowerCase() === 'n') { event.preventDefault(); editor.newScene(); return }
      if (editing) return
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); event.shiftKey ? editor.redo() : editor.undo(); return }
      if (mod && event.key.toLowerCase() === 'd') { event.preventDefault(); if (editor.selectedId) editor.duplicateNode(editor.selectedId); return }
      if (event.key === 'Delete' && editor.selectedId) { event.preventDefault(); editor.deleteNode(editor.selectedId); return }
      if (event.key === 'F5') { event.preventDefault(); editor.setPlayState(editor.playState === 'playing' ? 'paused' : 'playing'); return }
      if (event.key === 'F6') { event.preventDefault(); editor.setPlayState('stopped'); return }
      if (event.key === 'Escape') { if (editor.playState !== 'stopped') editor.setPlayState('stopped'); else editor.selectNode(null); return }
      if (event.key.toLowerCase() === 'f') { editor.setZoom(1); return }
      if (event.key.toLowerCase() === 'g') { event.preventDefault(); event.shiftKey ? editor.setSnap(!editor.snap) : editor.setShowGrid(!editor.showGrid); return }
      const tools: Record<string, 'select' | 'hand' | 'move' | 'rotate' | 'scale'> = { q: 'select', h: 'hand', w: 'move', e: 'rotate', r: 'scale' }
      if (tools[event.key.toLowerCase()]) editor.setTool(tools[event.key.toLowerCase()])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editor])

  const openFile = async (file?: File) => {
    if (!file) return
    try {
      const scene = JSON.parse(await file.text()) as SceneDocument
      if (!scene || !Array.isArray(scene.nodes)) throw new Error('Неверный формат')
      editor.loadScene(scene)
    } catch { editor.log('Не удалось прочитать сцену. Нужен .dviglo.json файл.', 'error') }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="studio-app">
      <TopBar onOpenFile={() => fileRef.current?.click()} onSettings={() => setModal('settings')} onDocs={() => setModal('docs')} />
      <div className="workspace">
        <ScenePanel />
        <Viewport />
        <AssetsPanel />
        <Inspector />
        <BottomPanel />
      </div>
      <StatusBar />
      <input ref={fileRef} type="file" accept=".json,.dviglo.json,application/json" hidden onChange={(event) => void openFile(event.target.files?.[0])} />
      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} />}
      {modal === 'docs' && <DocsModal onClose={() => setModal(null)} />}
    </div>
  )
}

export default function App() {
  return <EditorProvider><Studio /></EditorProvider>
}
