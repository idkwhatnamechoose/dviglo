import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BUILTIN_ASSETS, createNode, createSampleScene, makeId } from '../engine/sampleScene'
import { findNode } from '../../../../shared/runtime.mjs'
import type { Asset, NodeType, PlayState, SceneDocument, SceneNode, Tool, Vec2 } from '../engine/types'

const STORAGE_KEY = 'dviglo.scene.v1'
const ASSET_STORAGE_KEY = 'dviglo.assets.v1'

export interface ConsoleEntry {
  id: number
  time: string
  type: 'info' | 'success' | 'warning' | 'error'
  message: string
}

interface RuntimeInfo {
  mode: 'csharp' | 'web'
  engine: string
  dotnet: boolean
  note: string
}

interface EditorStore {
  scene: SceneDocument
  selectedId: string | null
  selectedNode: SceneNode | null
  expanded: Set<string>
  assets: Asset[]
  tool: Tool
  playState: PlayState
  zoom: number
  showGrid: boolean
  snap: boolean
  snapSize: number
  dirty: boolean
  consoleEntries: ConsoleEntry[]
  bottomTab: 'console' | 'script' | 'output'
  runtimeInfo: RuntimeInfo
  canUndo: boolean
  canRedo: boolean
  selectNode: (id: string | null) => void
  toggleExpanded: (id: string) => void
  setTool: (tool: Tool) => void
  setPlayState: (state: PlayState) => void
  setZoom: (zoom: number) => void
  setShowGrid: (value: boolean) => void
  setSnap: (value: boolean) => void
  setSnapSize: (value: number) => void
  setBottomTab: (tab: 'console' | 'script' | 'output') => void
  updateNode: (id: string, patch: Partial<SceneNode>, recordHistory?: boolean) => void
  updateTransform: (id: string, patch: Partial<Pick<SceneNode, 'position' | 'rotation' | 'scale'>>) => void
  updatePosition: (id: string, position: Vec2) => void
  pushHistory: () => void
  addNode: (type: NodeType, parentId?: string | null) => string
  deleteNode: (id: string) => void
  duplicateNode: (id: string) => void
  renameNode: (id: string, name: string) => void
  setSceneName: (name: string) => void
  setSceneBackground: (color: string) => void
  undo: () => void
  redo: () => void
  save: () => void
  loadScene: (scene: SceneDocument) => void
  newScene: () => void
  exportScene: () => void
  importAsset: (asset: Asset) => void
  log: (message: string, type?: ConsoleEntry['type']) => void
  clearConsole: () => void
  refreshRuntimeInfo: () => Promise<void>
}

const EditorContext = createContext<EditorStore | null>(null)

function cloneScene<T>(scene: T): T {
  return JSON.parse(JSON.stringify(scene)) as T
}

function initialScene(): SceneDocument {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored) as SceneDocument
  } catch { /* use sample */ }
  return createSampleScene()
}

function initialAssets(): Asset[] {
  try {
    const stored = localStorage.getItem(ASSET_STORAGE_KEY)
    if (stored) return [...BUILTIN_ASSETS, ...JSON.parse(stored) as Asset[]]
  } catch { /* use built-ins */ }
  return BUILTIN_ASSETS
}

function allParents(nodes: SceneNode[], result = new Set<string>()): Set<string> {
  for (const node of nodes) {
    if (node.children?.length) {
      result.add(node.id)
      allParents(node.children, result)
    }
  }
  return result
}

function findFirstNode(nodes: SceneNode[], type: NodeType): SceneNode | null {
  for (const node of nodes) {
    if (node.type === type) return node
    const found = findFirstNode(node.children || [], type)
    if (found) return found
  }
  return null
}

function countNodes(nodes: SceneNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countNodes(node.children || []), 0)
}

function immutableUpdate(nodes: SceneNode[], id: string, patch: Partial<SceneNode>): SceneNode[] {
  return nodes.map((node) => {
    if (node.id === id) return { ...node, ...patch }
    if (node.children?.length) return { ...node, children: immutableUpdate(node.children, id, patch) }
    return node
  })
}

function findParent(nodes: SceneNode[], id: string, parent: SceneNode | null = null): SceneNode | null {
  for (const node of nodes) {
    if (node.id === id) return parent
    const found = findParent(node.children || [], id, node)
    if (found !== null) return found
  }
  return null
}

export function EditorProvider({ children }: { children: ReactNode }) {
  const [scene, setScene] = useState<SceneDocument>(initialScene)
  const [selectedId, setSelectedId] = useState<string | null>(() => findFirstNode(scene.nodes, 'CharacterBody2D')?.id ?? null)
  const [expanded, setExpanded] = useState<Set<string>>(() => allParents(scene.nodes))
  const [assets, setAssets] = useState<Asset[]>(initialAssets)
  const [tool, setTool] = useState<Tool>('select')
  const [playState, setPlayState] = useState<PlayState>('stopped')
  const [zoom, setZoom] = useState(1)
  const [showGrid, setShowGrid] = useState(true)
  const [snap, setSnap] = useState(false)
  const [snapSize, setSnapSize] = useState(16)
  const [dirty, setDirty] = useState(false)
  const [bottomTab, setBottomTab] = useState<'console' | 'script' | 'output'>('console')
  const [runtimeInfo, setRuntimeInfo] = useState<RuntimeInfo>({ mode: 'web', engine: 'Dviglo.Engine', dotnet: false, note: 'Проверка runtime…' })
  const [past, setPast] = useState<SceneDocument[]>([])
  const [future, setFuture] = useState<SceneDocument[]>([])
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([
    { id: 1, time: new Date().toLocaleTimeString('ru-RU'), type: 'info', message: 'Dviglo Studio 0.1 запущен. Проект Neon Meadow загружен.' },
    { id: 2, time: new Date().toLocaleTimeString('ru-RU'), type: 'success', message: `Сцена содержит ${countNodes(scene.nodes)} узлов. Runtime готов к запуску.` },
  ])
  const entryId = useRef(3)

  const log = useCallback((message: string, type: ConsoleEntry['type'] = 'info') => {
    const entry = { id: entryId.current++, time: new Date().toLocaleTimeString('ru-RU'), type, message }
    setConsoleEntries((entries) => [...entries.slice(-199), entry])
  }, [])

  const refreshRuntimeInfo = useCallback(async () => {
    try {
      const response = await fetch('/api/health')
      const info = await response.json()
      setRuntimeInfo(info)
      log(info.note, info.dotnet ? 'success' : 'warning')
    } catch {
      setRuntimeInfo({ mode: 'web', engine: 'Dviglo.Engine · local', dotnet: false, note: 'API недоступен, используется локальный runtime.' })
    }
  }, [log])

  useEffect(() => { void refreshRuntimeInfo() }, [refreshRuntimeInfo])

  useEffect(() => {
    try { localStorage.setItem(ASSET_STORAGE_KEY, JSON.stringify(assets.filter((asset) => asset.src))) }
    catch { /* Imported assets remain available for this session if storage is full. */ }
  }, [assets])

  const pushHistory = useCallback(() => {
    setPast((items) => [...items.slice(-49), cloneScene(scene)])
    setFuture([])
  }, [scene])

  const updateNode = useCallback((id: string, patch: Partial<SceneNode>, recordHistory = true) => {
    if (recordHistory) pushHistory()
    setScene((current) => ({ ...current, nodes: immutableUpdate(current.nodes, id, patch) }))
    setDirty(true)
  }, [pushHistory])

  const updateTransform = useCallback((id: string, patch: Partial<Pick<SceneNode, 'position' | 'rotation' | 'scale'>>) => {
    setScene((current) => ({ ...current, nodes: immutableUpdate(current.nodes, id, patch) }))
    setDirty(true)
  }, [])

  const updatePosition = useCallback((id: string, position: Vec2) => {
    updateTransform(id, { position })
  }, [updateTransform])

  const selectNode = useCallback((id: string | null) => {
    setSelectedId(id)
    if (!id) return
    let node = findNode(scene.nodes, id)
    let parent = findParent(scene.nodes, id)
    const next = new Set(expanded)
    while (node && parent) {
      next.add(parent.id)
      node = parent
      parent = findParent(scene.nodes, parent.id)
    }
    setExpanded(next)
  }, [scene.nodes, expanded])

  const toggleExpanded = useCallback((id: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const addNode = useCallback((type: NodeType, parentId?: string | null) => {
    pushHistory()
    const names: Record<NodeType, string> = { Node2D: 'Node2D', Sprite2D: 'Sprite2D', CharacterBody2D: 'CharacterBody2D', StaticBody2D: 'StaticBody2D', Camera2D: 'Camera2D', Label2D: 'Label2D' }
    const node = createNode(type, names[type], { x: 640, y: 360 })
    const targetParent = parentId === undefined ? (selectedId && findNode(scene.nodes, selectedId)?.type !== 'Sprite2D' ? selectedId : null) : parentId
    setScene((current) => {
      const next = cloneScene(current)
      if (!targetParent) next.nodes.push(node)
      else {
        const parent = findNode(next.nodes, targetParent)
        if (parent) parent.children.push(node)
        else next.nodes.push(node)
      }
      return next
    })
    if (targetParent) setExpanded((current) => new Set([...current, targetParent]))
    setSelectedId(node.id)
    setDirty(true)
    log(`Добавлен узел ${node.name}.`, 'success')
    return node.id
  }, [pushHistory, selectedId, scene.nodes, log])

  const deleteNode = useCallback((id: string) => {
    const node = findNode(scene.nodes, id)
    if (!node) return
    pushHistory()
    setScene((current) => {
      const next = cloneScene(current)
      const remove = (nodes: SceneNode[]): boolean => {
        const index = nodes.findIndex((item) => item.id === id)
        if (index >= 0) { nodes.splice(index, 1); return true }
        return nodes.some((item) => remove(item.children || []))
      }
      remove(next.nodes)
      return next
    })
    setSelectedId(null)
    setDirty(true)
    log(`Удалён узел ${node.name}.`, 'warning')
  }, [scene.nodes, pushHistory, log])

  const duplicateNode = useCallback((id: string) => {
    const source = findNode(scene.nodes, id)
    if (!source) return
    pushHistory()
    const copy = cloneScene(source)
    const reId = (node: SceneNode) => {
      node.id = makeId(node.type.toLowerCase())
      node.name = `${node.name}_copy`
      node.position.x += 32
      node.position.y += 32
      node.children?.forEach(reId)
    }
    reId(copy)
    const parentId = findParent(scene.nodes, id)?.id || null
    setScene((current) => {
      const next = cloneScene(current)
      if (parentId) findNode(next.nodes, parentId)?.children.push(copy)
      else next.nodes.push(copy)
      return next
    })
    setSelectedId(copy.id)
    setDirty(true)
    log(`Создана копия ${source.name}.`, 'success')
  }, [scene.nodes, pushHistory, log])

  const renameNode = useCallback((id: string, name: string) => {
    if (name.trim()) updateNode(id, { name: name.trim() })
  }, [updateNode])

  const setSceneName = useCallback((name: string) => {
    pushHistory()
    setScene((current) => ({ ...current, name }))
    setDirty(true)
  }, [pushHistory])

  const setSceneBackground = useCallback((background: string) => {
    pushHistory()
    setScene((current) => ({ ...current, background }))
    setDirty(true)
  }, [pushHistory])

  const undo = useCallback(() => {
    if (!past.length) return
    const previous = past[past.length - 1]
    setFuture((items) => [cloneScene(scene), ...items])
    setPast((items) => items.slice(0, -1))
    setScene(previous)
    setDirty(true)
    log('Действие отменено.')
  }, [past, scene, log])

  const redo = useCallback(() => {
    if (!future.length) return
    const next = future[0]
    setPast((items) => [...items, cloneScene(scene)])
    setFuture((items) => items.slice(1))
    setScene(next)
    setDirty(true)
    log('Действие повторено.')
  }, [future, scene, log])

  const save = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scene))
    setDirty(false)
    log(`Сцена «${scene.name}» сохранена в localStorage.`, 'success')
  }, [scene, log])

  const loadScene = useCallback((next: SceneDocument) => {
    pushHistory()
    setScene(next)
    setExpanded(allParents(next.nodes))
    setSelectedId(null)
    setPlayState('stopped')
    setDirty(false)
    log(`Сцена «${next.name}» загружена.`, 'success')
  }, [pushHistory, log])

  const newScene = useCallback(() => {
    const next: SceneDocument = { name: 'Untitled', width: 1280, height: 720, background: '#111d31', nodes: [] }
    loadScene(next)
    log('Создана новая сцена.', 'success')
  }, [loadScene, log])

  const exportScene = useCallback(() => {
    const blob = new Blob([JSON.stringify(scene, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${scene.name.toLowerCase().replace(/\s+/g, '_')}.dviglo.json`
    link.click()
    URL.revokeObjectURL(url)
    log('Сцена экспортирована в .dviglo.json.', 'success')
  }, [scene, log])

  const importAsset = useCallback((asset: Asset) => {
    setAssets((items) => [...items, asset])
    log(`Ассет ${asset.name} импортирован.`, 'success')
  }, [log])

  const value = useMemo<EditorStore>(() => ({
    scene, selectedId, selectedNode: selectedId ? findNode(scene.nodes, selectedId) : null,
    expanded, assets, tool, playState, zoom, showGrid, snap, snapSize, dirty,
    consoleEntries, bottomTab, runtimeInfo, canUndo: past.length > 0, canRedo: future.length > 0,
    selectNode, toggleExpanded, setTool, setPlayState, setZoom, setShowGrid, setSnap, setSnapSize, setBottomTab,
    updateNode, updateTransform, updatePosition, pushHistory, addNode, deleteNode, duplicateNode, renameNode,
    setSceneName, setSceneBackground, undo, redo, save, loadScene, newScene, exportScene, importAsset, log,
    clearConsole: () => setConsoleEntries([]), refreshRuntimeInfo,
  }), [scene, selectedId, expanded, assets, tool, playState, zoom, showGrid, snap, snapSize, dirty, consoleEntries, bottomTab, runtimeInfo, past.length, future.length, selectNode, toggleExpanded, setTool, setPlayState, setZoom, setShowGrid, setSnap, setSnapSize, setBottomTab, updateNode, updateTransform, updatePosition, pushHistory, addNode, deleteNode, duplicateNode, renameNode, setSceneName, setSceneBackground, undo, redo, save, loadScene, newScene, exportScene, importAsset, log, refreshRuntimeInfo])

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
}

export function useEditor() {
  const context = useContext(EditorContext)
  if (!context) throw new Error('useEditor must be used inside EditorProvider')
  return context
}
