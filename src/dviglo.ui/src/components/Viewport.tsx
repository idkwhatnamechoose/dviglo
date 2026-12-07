import { useCallback, useEffect, useRef, useState } from 'react'
import { Crosshair, Grid2X2, Hand, Magnet, Maximize, Minus, MousePointer2, Move, Pause, Play, Plus, RotateCw, Scaling, Square, Focus } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import { buildCommands, drawCommand, findNode, flattenNodes, WebRuntime } from '../../../../shared/runtime.mjs'
import type { RenderCommand, SceneNode, Tool, Vec2 } from '../engine/types'
import { IconButton } from './ui'

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Выбор (Q)', key: 'Q', icon: <MousePointer2 size={15} /> },
  { id: 'hand', label: 'Панорама (H)', key: 'H', icon: <Hand size={15} /> },
  { id: 'move', label: 'Перемещение (W)', key: 'W', icon: <Move size={15} /> },
  { id: 'rotate', label: 'Вращение (E)', key: 'E', icon: <RotateCw size={15} /> },
  { id: 'scale', label: 'Масштаб (R)', key: 'R', icon: <Scaling size={15} /> },
]

interface DragState {
  id: string
  mode: 'move' | 'rotate' | 'scale'
  start: Vec2
  origin: Vec2
  startRotation: number
  startScale: Vec2
  center: Vec2
}

export function Viewport() {
  const editor = useEditor()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef(editor.scene)
  const selectedRef = useRef(editor.selectedId)
  const assetsRef = useRef(editor.assets)
  const commandsRef = useRef<RenderCommand[] | null>(null)
  const localRuntime = useRef(new WebRuntime())
  const apiAvailable = useRef(true)
  const sessionRef = useRef(`viewport-${Math.random().toString(36).slice(2)}`)
  const imageCache = useRef(new Map<string, HTMLImageElement>())
  const keys = useRef(new Set<string>())
  const drag = useRef<DragState | null>(null)
  const pan = useRef<Vec2>({ x: 0, y: 0 })
  const panStart = useRef<{ point: Vec2; pan: Vec2 } | null>(null)
  const [stageSize, setStageSize] = useState({ width: 900, height: 560 })
  const [panVersion, setPanVersion] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [runtimeLabel, setRuntimeLabel] = useState(editor.runtimeInfo.dotnet ? 'C# runtime' : 'Web runtime')

  sceneRef.current = editor.scene
  selectedRef.current = editor.selectedId
  assetsRef.current = editor.assets

  useEffect(() => {
    const element = stageRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    for (const asset of editor.assets) {
      if (!asset.src || imageCache.current.has(asset.id)) continue
      const image = new Image()
      image.onload = () => setPanVersion((value) => value + 1)
      image.src = asset.src
      imageCache.current.set(asset.id, image)
    }
  }, [editor.assets])

  const fit = Math.min(stageSize.width / editor.scene.width, stageSize.height / editor.scene.height) * editor.zoom
  const displayWidth = editor.scene.width * fit
  const displayHeight = editor.scene.height * fit
  const offsetX = (stageSize.width - displayWidth) / 2 + pan.current.x
  const offsetY = (stageSize.height - displayHeight) / 2 + pan.current.y

  const paint = useCallback((commands?: RenderCommand[]) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const scene = sceneRef.current
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = scene.background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const frame = commands || buildCommands(scene)
    for (const command of frame) drawCommand(ctx, command)

    if (!commands) {
      const assets = new Map(assetsRef.current.map((asset) => [asset.id, asset]))
      for (const item of flattenNodes(scene.nodes)) {
        if (!item.visible || !item.node.sprite) continue
        const asset = assets.get(item.node.sprite.assetId)
        const image = asset?.src ? imageCache.current.get(asset.id) : null
        if (!image?.complete || !image.naturalWidth) continue
        ctx.save()
        ctx.translate(item.x, item.y)
        ctx.rotate(item.rotation)
        ctx.scale(item.scaleX, item.scaleY)
        ctx.drawImage(image, -item.node.sprite.width / 2, -item.node.sprite.height / 2, item.node.sprite.width, item.node.sprite.height)
        ctx.restore()
      }
    }
  }, [])

  const drawOverlay = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const scene = sceneRef.current
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = scene.background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const playing = editor.playState !== 'stopped'
    const frame = commandsRef.current || buildCommands(scene)
    for (const command of frame) drawCommand(ctx, command)

    if (!playing) {
      const assets = new Map(assetsRef.current.map((asset) => [asset.id, asset]))
      for (const item of flattenNodes(scene.nodes)) {
        if (!item.visible || !item.node.sprite) continue
        const asset = assets.get(item.node.sprite.assetId)
        const image = asset?.src ? imageCache.current.get(asset.id) : null
        if (!image?.complete || !image.naturalWidth) continue
        ctx.save()
        ctx.translate(item.x, item.y)
        ctx.rotate(item.rotation)
        ctx.scale(item.scaleX, item.scaleY)
        ctx.drawImage(image, -item.node.sprite.width / 2, -item.node.sprite.height / 2, item.node.sprite.width, item.node.sprite.height)
        ctx.restore()
      }
      if (editor.showGrid) drawGrid(ctx, scene.width, scene.height, editor.snapSize)
      const selectedId = selectedRef.current
      if (selectedId) {
        const item = flattenNodes(scene.nodes).find((entry) => entry.node.id === selectedId)
        if (item) drawSelection(ctx, item.node, item, editor.tool)
      }
    }
  }, [editor.playState, editor.showGrid, editor.snapSize, editor.tool])

  useEffect(() => { drawOverlay() }, [drawOverlay, editor.scene, editor.selectedId, editor.zoom, panVersion, editor.assets])

  useEffect(() => {
    if (editor.playState !== 'playing') return
    let cancelled = false
    let inFlight = false
    let last = performance.now()
    let raf = 0
    const session = sessionRef.current
    const input = () => ({
      left: keys.current.has('a') || keys.current.has('arrowleft'),
      right: keys.current.has('d') || keys.current.has('arrowright'),
      up: keys.current.has('w') || keys.current.has('arrowup'),
      down: keys.current.has('s') || keys.current.has('arrowdown'),
      jump: keys.current.has(' ') || keys.current.has('w') || keys.current.has('arrowup'),
    })
    const simulate = async (delta: number) => {
      if (apiAvailable.current) {
        try {
          const response = await fetch('/api/runtime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'tick', session, scene: sceneRef.current, input: input(), delta }) })
          if (!response.ok) throw new Error('Runtime API error')
          const result = await response.json()
          if (result.runtime) setRuntimeLabel(result.runtime === 'csharp' ? 'C# runtime' : 'Web runtime')
          return result as { commands: RenderCommand[]; elapsed: number }
        } catch { apiAvailable.current = false }
      }
      return localRuntime.current.tick(sceneRef.current, input(), delta, session)
    }
    const loop = async (now: number) => {
      if (cancelled) return
      const delta = Math.min(0.04, (now - last) / 1000)
      last = now
      if (!inFlight) {
        inFlight = true
        const result = await simulate(delta)
        inFlight = false
        if (cancelled) return
        commandsRef.current = result.commands
        setElapsed(result.elapsed)
        drawOverlay()
      }
      raf = requestAnimationFrame(loop)
    }
    void fetch('/api/runtime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'load', session, scene: sceneRef.current }) }).catch(() => { apiAvailable.current = false })
    raf = requestAnimationFrame(loop)
    return () => { cancelled = true; cancelAnimationFrame(raf) }
  }, [editor.playState, drawOverlay])

  useEffect(() => {
    if (editor.playState !== 'stopped') return
    commandsRef.current = null
    setElapsed(0)
    const session = sessionRef.current
    localRuntime.current.reset(session)
    void fetch('/api/runtime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'reset', session }) }).catch(() => {})
    drawOverlay()
  }, [editor.playState, drawOverlay])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (editor.playState !== 'playing' || (event.target as HTMLElement)?.matches('input, textarea, select')) return
      const key = event.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault()
        keys.current.add(key)
      }
    }
    const up = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase())
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [editor.playState])

  const toWorld = (event: React.PointerEvent): Vec2 => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width * editor.scene.width, y: (event.clientY - rect.top) / rect.height * editor.scene.height }
  }

  const hitTest = (point: Vec2): SceneNode | null => {
    const items = flattenNodes(editor.scene.nodes).filter((item) => item.visible && item.node.sprite && item.node.sprite.assetId !== 'background').reverse()
    for (const item of items) {
      const sprite = item.node.sprite!
      const dx = point.x - item.x
      const dy = point.y - item.y
      const cos = Math.cos(-item.rotation), sin = Math.sin(-item.rotation)
      const localX = dx * cos - dy * sin
      const localY = dx * sin + dy * cos
      if (Math.abs(localX) <= sprite.width * Math.abs(item.scaleX) / 2 && Math.abs(localY) <= sprite.height * Math.abs(item.scaleY) / 2) return item.node
    }
    return null
  }

  const pointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (editor.playState !== 'stopped') return
    event.currentTarget.setPointerCapture(event.pointerId)
    if (event.button === 1 || event.button === 2 || editor.tool === 'hand') {
      panStart.current = { point: { x: event.clientX, y: event.clientY }, pan: { ...pan.current } }
      return
    }
    const point = toWorld(event)
    const hit = hitTest(point)
    if (!hit) { editor.selectNode(null); return }
    editor.selectNode(hit.id)
    if (hit.locked) return
    const item = flattenNodes(editor.scene.nodes).find((entry) => entry.node.id === hit.id)!
    const mode = editor.tool === 'rotate' ? 'rotate' : editor.tool === 'scale' ? 'scale' : 'move'
    editor.pushHistory()
    drag.current = { id: hit.id, mode, start: point, origin: { ...hit.position }, startRotation: hit.rotation, startScale: { ...hit.scale }, center: { x: item.x, y: item.y } }
  }

  const pointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStart.current) {
      pan.current = { x: panStart.current.pan.x + event.clientX - panStart.current.point.x, y: panStart.current.pan.y + event.clientY - panStart.current.point.y }
      setPanVersion((value) => value + 1)
      return
    }
    const state = drag.current
    if (!state) return
    const point = toWorld(event)
    if (state.mode === 'move') {
      let x = state.origin.x + point.x - state.start.x
      let y = state.origin.y + point.y - state.start.y
      if (editor.snap) { x = Math.round(x / editor.snapSize) * editor.snapSize; y = Math.round(y / editor.snapSize) * editor.snapSize }
      editor.updatePosition(state.id, { x, y })
    } else if (state.mode === 'rotate') {
      const startAngle = Math.atan2(state.start.y - state.center.y, state.start.x - state.center.x)
      const angle = Math.atan2(point.y - state.center.y, point.x - state.center.x)
      let rotation = state.startRotation + angle - startAngle
      if (event.shiftKey) rotation = Math.round(rotation / (Math.PI / 12)) * (Math.PI / 12)
      editor.updateTransform(state.id, { rotation })
    } else {
      const startDistance = Math.hypot(state.start.x - state.center.x, state.start.y - state.center.y)
      const distance = Math.hypot(point.x - state.center.x, point.y - state.center.y)
      const factor = Math.max(0.05, distance / Math.max(1, startDistance))
      editor.updateTransform(state.id, { scale: { x: state.startScale.x * factor, y: state.startScale.y * factor } })
    }
  }

  const pointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = null
    panStart.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const onWheel = (event: React.WheelEvent) => {
    event.preventDefault()
    editor.setZoom(Math.max(0.25, Math.min(3, editor.zoom + (event.deltaY > 0 ? -0.1 : 0.1))))
  }

  const resetView = () => { pan.current = { x: 0, y: 0 }; editor.setZoom(1); setPanVersion((value) => value + 1) }

  return (
    <main className="viewport-panel">
      <div className="viewport-toolbar">
        <div className="tool-group">
          {TOOLS.map((tool) => <IconButton key={tool.id} label={tool.label} active={editor.tool === tool.id} onClick={() => editor.setTool(tool.id)}>{tool.icon}</IconButton>)}
        </div>
        <span className="toolbar-divider" />
        <div className="tool-group">
          <IconButton label="Показать сетку (G)" active={editor.showGrid} onClick={() => editor.setShowGrid(!editor.showGrid)}><Grid2X2 size={15} /></IconButton>
          <IconButton label="Привязка к сетке" active={editor.snap} onClick={() => editor.setSnap(!editor.snap)}><Magnet size={15} /></IconButton>
          <select className="snap-select" value={editor.snapSize} onChange={(event) => editor.setSnapSize(Number(event.target.value))} title="Шаг привязки"><option value={8}>8 px</option><option value={16}>16 px</option><option value={32}>32 px</option><option value={64}>64 px</option></select>
        </div>
        <span className="toolbar-divider" />
        <div className="tool-group zoom-controls">
          <IconButton label="Уменьшить" onClick={() => editor.setZoom(Math.max(0.25, editor.zoom - 0.1))}><Minus size={14} /></IconButton>
          <button className="zoom-value" onClick={resetView}>{Math.round(editor.zoom * 100)}%</button>
          <IconButton label="Увеличить" onClick={() => editor.setZoom(Math.min(3, editor.zoom + 0.1))}><Plus size={14} /></IconButton>
          <IconButton label="Вписать в окно (F)" onClick={resetView}><Focus size={14} /></IconButton>
        </div>
        <div className="viewport-toolbar-right">
          <span className={`runtime-pill ${editor.runtimeInfo.dotnet ? 'csharp' : ''}`}><i />{runtimeLabel}</span>
          <span className="resolution">{editor.scene.width} × {editor.scene.height}</span>
          <IconButton label="Полноэкранный режим" onClick={() => { if (!document.fullscreenElement) stageRef.current?.requestFullscreen?.(); else document.exitFullscreen?.() }}><Maximize size={14} /></IconButton>
        </div>
      </div>
      <div className="canvas-stage" ref={stageRef} onWheel={onWheel} onContextMenu={(event) => event.preventDefault()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        event.preventDefault()
        const assetId = event.dataTransfer.getData('application/dviglo-asset')
        const asset = editor.assets.find((item) => item.id === assetId)
        if (!asset || asset.kind !== 'sprite') return
        const rect = canvasRef.current!.getBoundingClientRect()
        const position = { x: (event.clientX - rect.left) / rect.width * editor.scene.width, y: (event.clientY - rect.top) / rect.height * editor.scene.height }
        const id = editor.addNode('Sprite2D', null)
        editor.updateNode(id, { position, sprite: { assetId, color: asset.color, width: asset.id === 'background' ? 1280 : 160, height: asset.id === 'background' ? 720 : asset.id === 'player' ? 56 : asset.id === 'crystal' ? 52 : 40 } })
      }}>
        <div className="ruler ruler-top"><span>0</span><span>320</span><span>640</span><span>960</span><span>1280</span></div>
        <div className="ruler ruler-left"><span>0</span><span>180</span><span>360</span><span>540</span><span>720</span></div>
        <canvas ref={canvasRef} width={editor.scene.width} height={editor.scene.height} style={{ width: displayWidth, height: displayHeight, left: offsetX, top: offsetY }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} />
        <div className="viewport-badge"><span>2D</span><i />{editor.playState === 'stopped' ? 'EDITOR' : editor.playState === 'playing' ? 'PLAYING' : 'PAUSED'}</div>
        {editor.playState !== 'stopped' && <div className="play-hud"><span className="play-dot" />{editor.playState === 'playing' ? 'Симуляция' : 'Пауза'}<b>{elapsed.toFixed(2)}s</b><button onClick={() => editor.setPlayState(editor.playState === 'playing' ? 'paused' : 'playing')}>{editor.playState === 'playing' ? <Pause size={13} /> : <Play size={13} />}</button><button onClick={() => editor.setPlayState('stopped')}><Square size={11} fill="currentColor" /></button></div>}
        <div className="viewport-hint">{editor.playState === 'playing' ? <><kbd>WASD</kbd> движение <kbd>Space</kbd> прыжок</> : <><MousePointer2 size={12} /> ЛКМ выбрать <span>·</span> перетащить переместить <span>·</span> колесо масштаб</>}</div>
        <div className="axis-gizmo"><span className="axis-y">Y</span><span className="axis-x">X</span><i /></div>
      </div>
    </main>
  )
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number, snap: number) {
  const minor = Math.max(16, snap)
  ctx.save()
  ctx.lineWidth = 1
  for (let x = 0; x <= width; x += minor) {
    ctx.strokeStyle = x % (minor * 4) === 0 ? 'rgba(151,190,203,0.13)' : 'rgba(151,190,203,0.055)'
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); ctx.stroke()
  }
  for (let y = 0; y <= height; y += minor) {
    ctx.strokeStyle = y % (minor * 4) === 0 ? 'rgba(151,190,203,0.13)' : 'rgba(151,190,203,0.055)'
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(255,137,82,0.18)'
  ctx.beginPath(); ctx.moveTo(0, height / 2); ctx.lineTo(width, height / 2); ctx.stroke()
  ctx.restore()
}

function drawSelection(ctx: CanvasRenderingContext2D, node: SceneNode, item: ReturnType<typeof flattenNodes>[number], tool: Tool) {
  const width = (node.sprite?.width || 80) * Math.abs(item.scaleX)
  const height = (node.sprite?.height || 80) * Math.abs(item.scaleY)
  ctx.save()
  ctx.translate(item.x, item.y)
  ctx.rotate(item.rotation)
  ctx.strokeStyle = '#ff9256'
  ctx.fillStyle = '#ff9256'
  ctx.lineWidth = 1.5
  ctx.setLineDash([5, 4])
  ctx.strokeRect(-width / 2 - 3, -height / 2 - 3, width + 6, height + 6)
  ctx.setLineDash([])
  const corners = [[-width / 2 - 3, -height / 2 - 3], [width / 2 + 3, -height / 2 - 3], [width / 2 + 3, height / 2 + 3], [-width / 2 - 3, height / 2 + 3]]
  corners.forEach(([x, y]) => ctx.fillRect(x - 3, y - 3, 6, 6))
  if (tool === 'move' || tool === 'select') {
    arrow(ctx, 0, 0, 62, 0, '#ff6b6b')
    arrow(ctx, 0, 0, 0, 62, '#72e2a5')
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill()
  } else if (tool === 'rotate') {
    ctx.beginPath(); ctx.arc(0, 0, Math.max(width, height) * 0.7, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.arc(Math.max(width, height) * 0.7, 0, 6, 0, Math.PI * 2); ctx.fill()
  } else if (tool === 'scale') {
    ctx.fillRect(width / 2 - 4, -4, 8, 8)
    ctx.fillRect(-4, height / 2 - 4, 8, 8)
  }
  ctx.restore()
  ctx.save()
  ctx.font = '600 12px Inter, system-ui, sans-serif'
  const label = node.name
  const textWidth = ctx.measureText(label).width
  ctx.fillStyle = '#ff9256'
  ctx.beginPath(); ctx.roundRect(item.x - textWidth / 2 - 8, item.y - height / 2 - 30, textWidth + 16, 20, 4); ctx.fill()
  ctx.fillStyle = '#201812'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, item.x, item.y - height / 2 - 20)
  ctx.restore()
}

function arrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 9 * Math.cos(angle - 0.45), y2 - 9 * Math.sin(angle - 0.45)); ctx.lineTo(x2 - 9 * Math.cos(angle + 0.45), y2 - 9 * Math.sin(angle + 0.45)); ctx.closePath(); ctx.fill()
}
