import test from 'node:test'
import assert from 'node:assert/strict'
import { WebRuntime, buildCommands, flattenNodes, findNode, insertNode, removeNode } from '../shared/runtime.mjs'

function fixture() {
  return {
    name: 'Test', width: 800, height: 600, background: '#111111',
    nodes: [
      { id: 'ground', name: 'Ground', type: 'StaticBody2D', visible: true, position: { x: 400, y: 560 }, rotation: 0, scale: { x: 1, y: 1 }, zIndex: 0,
        body: { velocity: { x: 0, y: 0 }, gravity: 0, isStatic: true }, sprite: { assetId: 'platform', color: '#69d6ae', width: 800, height: 80 }, children: [] },
      { id: 'player', name: 'Player', type: 'CharacterBody2D', visible: true, position: { x: 200, y: 300 }, rotation: 0, scale: { x: 1, y: 1 }, zIndex: 2,
        body: { velocity: { x: 0, y: 0 }, gravity: 1200, isStatic: false }, script: { type: 'PlayerController', speed: 260, jumpForce: 520, amplitude: 0, frequency: 1 },
        sprite: { assetId: 'player', color: '#ff9256', width: 48, height: 56 }, children: [] },
      { id: 'crystal', name: 'Crystal', type: 'Sprite2D', visible: true, position: { x: 500, y: 300 }, rotation: 0, scale: { x: 1, y: 1 }, zIndex: 1,
        script: { type: 'Orbiter', speed: 0, jumpForce: 0, amplitude: 10, frequency: 1 }, sprite: { assetId: 'crystal', color: '#69e5ff', width: 32, height: 48 }, children: [] },
    ],
  }
}

test('flattenNodes applies parent transforms', () => {
  const nodes = [{ id: 'p', name: 'P', type: 'Node2D', visible: true, position: { x: 10, y: 20 }, rotation: Math.PI / 2, scale: { x: 2, y: 2 }, zIndex: 0, children: [
    { id: 'c', name: 'C', type: 'Sprite2D', visible: true, position: { x: 5, y: 0 }, rotation: 0, scale: { x: 1, y: 1 }, zIndex: 0, children: [] },
  ] }]
  const child = flattenNodes(nodes).find((item) => item.node.id === 'c')
  assert.ok(Math.abs(child.x - 10) < 1e-6)
  assert.ok(Math.abs(child.y - 25) < 1e-6)
  assert.equal(child.scaleX, 2)
})

test('buildCommands emits renderable scene commands', () => {
  const commands = buildCommands(fixture())
  assert.ok(commands.some((command) => command.type === 'rect'))
  assert.ok(commands.some((command) => command.type === 'polygon'))
  assert.ok(commands.some((command) => command.type === 'circle'))
})

test('player falls and lands on a static platform', () => {
  const runtime = new WebRuntime()
  const scene = fixture()
  for (let i = 0; i < 120; i++) runtime.tick(scene, {}, 1 / 60, 'physics')
  const player = findNode(runtime.sessions.get('physics').scene.nodes, 'player')
  assert.ok(Math.abs(player.position.y - 492) < 0.1, `player y=${player.position.y}`)
})

test('player controller moves right and jumps on an edge', () => {
  const runtime = new WebRuntime()
  const scene = fixture()
  for (let i = 0; i < 120; i++) runtime.tick(scene, {}, 1 / 60, 'controls')
  const state = runtime.sessions.get('controls').scene.nodes
  const startX = findNode(state, 'player').position.x
  for (let i = 0; i < 30; i++) runtime.tick(scene, { right: true }, 1 / 60, 'controls')
  assert.ok(findNode(state, 'player').position.x > startX + 100)
  runtime.tick(scene, { jump: true }, 1 / 60, 'controls')
  assert.ok(findNode(state, 'player').body.velocity.y < 0)
  const firstVelocity = findNode(state, 'player').body.velocity.y
  runtime.tick(scene, { jump: true }, 1 / 60, 'controls')
  assert.ok(findNode(state, 'player').body.velocity.y > firstVelocity)
})

test('orbiter oscillates around its original position', () => {
  const runtime = new WebRuntime()
  const scene = fixture()
  runtime.tick(scene, {}, 0.25, 'orbit')
  assert.ok(findNode(runtime.sessions.get('orbit').scene.nodes, 'crystal').position.y > 300)
  for (let i = 0; i < 20; i++) runtime.tick(scene, {}, 0.04, 'orbit')
  assert.ok(findNode(runtime.sessions.get('orbit').scene.nodes, 'crystal').position.y < 300)
})

test('scene tree helpers insert, find and remove nodes', () => {
  const scene = fixture()
  const child = { id: 'new', name: 'New', type: 'Node2D', visible: true, position: { x: 0, y: 0 }, rotation: 0, scale: { x: 1, y: 1 }, zIndex: 0, children: [] }
  insertNode(scene.nodes, 'player', child)
  assert.equal(findNode(scene.nodes, 'new'), child)
  assert.equal(removeNode(scene.nodes, 'new'), true)
  assert.equal(findNode(scene.nodes, 'new'), null)
})
