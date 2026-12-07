const TAU = Math.PI * 2

export function flattenNodes(nodes, parentVisible = true, parentX = 0, parentY = 0, parentRotation = 0, parentScaleX = 1, parentScaleY = 1) {
  const result = []
  for (const node of nodes || []) {
    const visible = parentVisible && node.visible !== false
    const rotation = parentRotation + (node.rotation || 0)
    const scaleX = parentScaleX * (node.scale?.x ?? 1)
    const scaleY = parentScaleY * (node.scale?.y ?? 1)
    const cos = Math.cos(parentRotation)
    const sin = Math.sin(parentRotation)
    const x = parentX + (node.position?.x || 0) * cos - (node.position?.y || 0) * sin
    const y = parentY + (node.position?.x || 0) * sin + (node.position?.y || 0) * cos
    result.push({ node, visible, x, y, rotation, scaleX, scaleY })
    result.push(...flattenNodes(node.children, visible, x, y, rotation, scaleX, scaleY))
  }
  return result
}

export function findNode(nodes, id) {
  for (const node of nodes || []) {
    if (node.id === id) return node
    const found = findNode(node.children, id)
    if (found) return found
  }
  return null
}

export function removeNode(nodes, id) {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) {
      nodes.splice(i, 1)
      return true
    }
    if (removeNode(nodes[i].children, id)) return true
  }
  return false
}

export function insertNode(nodes, parentId, child, index = -1) {
  if (!parentId) {
    if (index < 0) nodes.push(child)
    else nodes.splice(index, 0, child)
    return
  }
  const parent = findNode(nodes, parentId)
  if (!parent) return
  parent.children ||= []
  if (index < 0) parent.children.push(child)
  else parent.children.splice(index, 0, child)
}

function seeded(seed) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

function assetCommands(item) {
  const { node, x, y, rotation, scaleX, scaleY } = item
  const sprite = node.sprite || { assetId: 'platform', width: 160, height: 40, color: '#69d6ae' }
  const w = sprite.width * scaleX
  const h = sprite.height * scaleY
  const color = sprite.color || '#69d6ae'
  const commands = []
  const rect = (width, height, dx, dy, fill, radius = 0, alpha = 1) => {
    const cos = Math.cos(rotation), sin = Math.sin(rotation)
    commands.push({ type: 'rect', x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos, width, height, rotation, color: fill, radius, alpha })
  }
  const circle = (radius, dx, dy, fill, alpha = 1) => {
    const cos = Math.cos(rotation), sin = Math.sin(rotation)
    commands.push({ type: 'circle', x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos, radius, color: fill, alpha })
  }
  const polygon = (points, fill, alpha = 1) => {
    const cos = Math.cos(rotation), sin = Math.sin(rotation)
    commands.push({ type: 'polygon', points: points.map(([px, py]) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos })), color: fill, alpha })
  }

  if (sprite.assetId === 'background') {
    commands.push({ type: 'rect', x: 640, y: 360, width: 1280, height: 720, color: '#111d31' })
    const random = seeded(42)
    for (let i = 0; i < 70; i++) {
      const sx = random() * 1280
      const sy = random() * 390
      circle(0.7 + random() * 1.4, sx - 640, sy - 360, i % 5 === 0 ? '#9be8df' : '#8ba7c7', 0.25 + random() * 0.55)
    }
    circle(54, 405, -202, '#c9f7e8', 0.09)
    circle(42, 405, -202, '#d8fff2', 0.13)
    circle(31, 405, -202, '#e4fff6', 0.95)
    circle(8, 394, -212, '#b9e7dc', 0.55)
    circle(5, 416, -193, '#b9e7dc', 0.45)
    polygon([[-680, 330], [-460, 60], [-250, 230], [-40, -10], [180, 270], [400, 30], [680, 330]], '#1a3147')
    polygon([[-680, 360], [-430, 170], [-210, 320], [40, 130], [300, 330], [540, 160], [680, 300], [680, 400], [-680, 400]], '#173042')
    polygon([[-680, 400], [-400, 270], [-140, 390], [160, 240], [460, 390], [680, 290], [680, 450], [-680, 450]], '#142d3b')
    rect(1280, 330, 0, 165, '#102635', 0, 0.6)
    return commands
  }

  if (sprite.assetId === 'player') {
    circle(w * 0.72, 0, 2, '#ff9256', 0.07)
    rect(w, h, 0, 4, '#09131e', 11, 0.45)
    rect(w, h, 0, 0, '#ef7847', 10)
    rect(w - 8, h - 10, 0, -2, '#ffa267', 7)
    rect(w * 0.62, 12, -w * 0.12, -h * 0.12, '#172435', 4)
    rect(5, 7, -w * 0.05, -h * 0.12, '#c9fff4', 2)
    rect(5, 7, w * 0.2, -h * 0.12, '#c9fff4', 2)
    rect(w * 0.8, 5, 0, h * 0.27, '#b84d35', 2)
    rect(w * 0.25, h * 0.22, -w * 0.31, h * 0.37, '#29384a', 3)
    rect(w * 0.25, h * 0.22, w * 0.31, h * 0.37, '#29384a', 3)
    return commands
  }

  if (sprite.assetId === 'platform') {
    rect(w, h, 0, 5, '#07151f', 9, 0.5)
    rect(w, h, 0, 0, '#284b4b', 8)
    rect(w, Math.min(10, h * 0.28), 0, -h / 2 + 5, '#69d6ae', 5)
    rect(w - 8, h - 15, 0, 5, '#315a55', 5, 0.9)
    const count = Math.max(2, Math.floor(w / 42))
    for (let i = 0; i < count; i++) {
      const gx = -w / 2 + 22 + i * (w - 44) / Math.max(1, count - 1)
      polygon([[gx - 5, -h / 2 + 5], [gx, -h / 2 - 5], [gx + 3, -h / 2 + 5]], '#8ce7bb')
    }
    return commands
  }

  if (sprite.assetId === 'crystal') {
    circle(w * 0.9, 0, 0, '#69e5ff', 0.08)
    polygon([[-w * 0.38, h * 0.45], [-w * 0.5, -h * 0.05], [-w * 0.16, -h * 0.5], [w * 0.28, -h * 0.42], [w * 0.48, h * 0.05], [w * 0.2, h * 0.45]], '#4fd8f2')
    polygon([[-w * 0.16, -h * 0.5], [w * 0.02, h * 0.4], [-w * 0.38, h * 0.45], [-w * 0.5, -h * 0.05]], '#a4f4ff')
    return commands
  }

  if (sprite.assetId === 'tree') {
    rect(10, h * 0.28, 0, h * 0.36, '#5b4650', 3)
    polygon([[-w * 0.5, h * 0.18], [0, -h * 0.5], [w * 0.5, h * 0.18]], '#2f7e70')
    polygon([[-w * 0.4, -h * 0.02], [0, -h * 0.64], [w * 0.4, -h * 0.02]], '#3f9f83')
    polygon([[-w * 0.3, -h * 0.22], [0, -h * 0.78], [w * 0.3, -h * 0.22]], '#55b99a')
    return commands
  }

  rect(w, h, 0, 0, color, 6)
  return commands
}

export function buildCommands(scene) {
  const items = flattenNodes(scene.nodes)
    .filter((item) => item.visible)
    .sort((a, b) => (a.node.zIndex || 0) - (b.node.zIndex || 0))
  const commands = []
  for (const item of items) {
    if (item.node.type === 'Label2D') {
      commands.push({ type: 'text', x: item.x, y: item.y, text: item.node.text || '', size: (item.node.fontSize || 24) * Math.abs(item.scaleY), color: item.node.color || '#ffffff' })
    } else if (item.node.sprite) {
      commands.push(...assetCommands(item))
    }
  }
  return commands
}

function clone(value) {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value))
}

export class WebRuntime {
  constructor() {
    this.sessions = new Map()
  }

  load(scene, session) {
    const state = {
      scene: clone(scene), elapsed: 0, lastJump: false,
      bodies: new Map(), orbiters: new Map(),
    }
    for (const item of flattenNodes(state.scene.nodes)) {
      const node = item.node
      if (node.body && !node.body.isStatic) state.bodies.set(node.id, { x: item.x, y: item.y, vx: node.body.velocity?.x || 0, vy: node.body.velocity?.y || 0, grounded: false })
      if (node.script?.type === 'Orbiter') state.orbiters.set(node.id, { x: item.x, y: item.y })
    }
    this.sessions.set(session, state)
    return state
  }

  tick(scene, input = {}, delta = 1 / 60, session = 'default') {
    let state = this.sessions.get(session)
    if (!state || state.scene !== scene) {
      // Scene objects arrive as fresh JSON over HTTP. Reload when its content changed.
      const signature = JSON.stringify(scene)
      if (!state || state.signature !== signature) {
        state = this.load(scene, session)
        state.signature = signature
      }
    }
    const dt = Math.max(0, Math.min(0.04, Number(delta) || 1 / 60))
    state.elapsed += dt
    const nodes = flattenNodes(state.scene.nodes)
    const platforms = nodes.filter((item) => item.node.body?.isStatic && item.node.sprite)
    const bodyNodes = nodes.filter((item) => item.node.body && !item.node.body.isStatic)

    for (const item of bodyNodes) {
      const node = item.node
      const body = state.bodies.get(node.id)
      if (!body) continue
      const script = node.script
      if (script?.type === 'PlayerController') {
        const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0)
        body.vx = direction * (script.speed || 260)
        if (input.jump && !state.lastJump && body.grounded) body.vy = -(script.jumpForce || 520)
      }
      body.vy += (node.body.gravity || 0) * dt
      const previousBottom = body.y + (node.sprite?.height || 40) / 2
      body.x += body.vx * dt
      body.y += body.vy * dt
      body.grounded = false
      if (body.vy >= 0) {
        for (const platform of platforms) {
          const pw = platform.node.sprite.width * Math.abs(platform.scaleX)
          const ph = platform.node.sprite.height * Math.abs(platform.scaleY)
          const halfW = (node.sprite?.width || 40) / 2
          const halfH = (node.sprite?.height || 40) / 2
          const top = platform.y - ph / 2
          const withinX = body.x + halfW > platform.x - pw / 2 && body.x - halfW < platform.x + pw / 2
          if (withinX && previousBottom <= top + 8 && body.y + halfH >= top) {
            body.y = top - halfH
            body.vy = 0
            body.grounded = true
          }
        }
      }
      body.x = Math.max(20, Math.min(state.scene.width - 20, body.x))
      if (body.y > state.scene.height + 200) {
        body.x = 100; body.y = 100; body.vx = 0; body.vy = 0
      }
      node.position.x = body.x
      node.position.y = body.y
      node.body.velocity.x = body.vx
      node.body.velocity.y = body.vy
    }
    state.lastJump = Boolean(input.jump)

    for (const [id, base] of state.orbiters) {
      const node = findNode(state.scene.nodes, id)
      if (!node) continue
      const script = node.script
      node.position.y = base.y + Math.sin(state.elapsed * (script.frequency || 1) * TAU) * (script.amplitude || 0)
    }

    return { runtime: 'web', commands: buildCommands(state.scene), elapsed: state.elapsed }
  }

  reset(session = 'default') {
    this.sessions.delete(session)
  }
}

export function drawCommand(ctx, command) {
  ctx.save()
  ctx.globalAlpha = command.alpha ?? 1
  ctx.fillStyle = command.color
  ctx.strokeStyle = command.color
  if (command.type === 'rect') {
    ctx.translate(command.x, command.y)
    ctx.rotate(command.rotation || 0)
    ctx.beginPath()
    ctx.roundRect(-command.width / 2, -command.height / 2, command.width, command.height, command.radius || 0)
    ctx.fill()
  } else if (command.type === 'circle') {
    ctx.beginPath()
    ctx.arc(command.x, command.y, command.radius, 0, TAU)
    ctx.fill()
  } else if (command.type === 'polygon') {
    ctx.beginPath()
    command.points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y))
    ctx.closePath()
    ctx.fill()
  } else if (command.type === 'line') {
    ctx.lineWidth = command.width
    ctx.beginPath()
    ctx.moveTo(command.from.x, command.from.y)
    ctx.lineTo(command.to.x, command.to.y)
    ctx.stroke()
  } else if (command.type === 'text') {
    ctx.font = `600 ${command.size}px Inter, system-ui, sans-serif`
    ctx.textBaseline = 'middle'
    ctx.fillText(command.text, command.x, command.y)
  }
  ctx.restore()
}
