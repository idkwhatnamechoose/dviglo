import type { Asset, SceneDocument, SceneNode } from './types'

export const BUILTIN_ASSETS: Asset[] = [
  { id: 'player', name: 'player.svg', kind: 'sprite', color: '#ff9256', description: 'Герой · 48 × 56' },
  { id: 'platform', name: 'grass_tile.svg', kind: 'sprite', color: '#69d6ae', description: 'Платформа · тайл' },
  { id: 'crystal', name: 'crystal.svg', kind: 'sprite', color: '#69e5ff', description: 'Кристалл · 32 × 48' },
  { id: 'background', name: 'aurora_bg.svg', kind: 'sprite', color: '#273f63', description: 'Фон · 1280 × 720' },
  { id: 'tree', name: 'pine_tree.svg', kind: 'sprite', color: '#3f9f83', description: 'Декор · дерево' },
  { id: 'PlayerController.cs', name: 'PlayerController.cs', kind: 'script', color: '#a78bfa', description: 'C# · движение и прыжок' },
]

export const PLAYER_SCRIPT = `using Dviglo.Engine;

public sealed class PlayerController : Behaviour2D
{
    [Export] public float Speed = 260f;
    [Export] public float JumpForce = 520f;

    public override void PhysicsUpdate(float delta)
    {
        float direction = Input.GetAxis("left", "right");
        Body.Velocity = new Vector2(direction * Speed, Body.Velocity.Y);

        if (Input.IsActionJustPressed("jump") && Body.IsGrounded)
            Body.Velocity = new Vector2(Body.Velocity.X, -JumpForce);

        MoveAndSlide();
    }
}`

let sequence = 100
export function makeId(prefix = 'node') {
  sequence += 1
  return `${prefix}_${Date.now().toString(36)}_${sequence}`
}

export function createNode(type: SceneNode['type'], name: string, position = { x: 0, y: 0 }): SceneNode {
  const base: SceneNode = {
    id: makeId(type.toLowerCase()), name, type, visible: true, locked: false,
    position, rotation: 0, scale: { x: 1, y: 1 }, zIndex: 0, children: [],
  }
  if (type === 'Sprite2D') {
    base.sprite = { assetId: 'platform', color: '#69d6ae', width: 160, height: 40 }
  }
  if (type === 'CharacterBody2D') {
    base.body = { velocity: { x: 0, y: 0 }, gravity: 1200, isStatic: false }
    base.script = { type: 'PlayerController', speed: 260, jumpForce: 520, amplitude: 0, frequency: 1 }
    base.sprite = { assetId: 'player', color: '#ff9256', width: 48, height: 56 }
  }
  if (type === 'StaticBody2D') {
    base.body = { velocity: { x: 0, y: 0 }, gravity: 0, isStatic: true }
    base.sprite = { assetId: 'platform', color: '#69d6ae', width: 200, height: 40 }
  }
  if (type === 'Label2D') {
    base.text = 'Новый текст'
    base.fontSize = 24
    base.color = '#e8f1ff'
  }
  return base
}

function node(type: SceneNode['type'], name: string, x: number, y: number, extra: Partial<SceneNode> = {}): SceneNode {
  return { ...createNode(type, name, { x, y }), ...extra }
}

export function createSampleScene(): SceneDocument {
  return {
    name: 'Neon Meadow',
    width: 1280,
    height: 720,
    background: '#111d31',
    nodes: [
      node('Node2D', 'World', 0, 0, {
        children: [
          node('Sprite2D', 'Background', 0, 0, {
            zIndex: -100,
            sprite: { assetId: 'background', color: '#273f63', width: 1280, height: 720 },
          }),
          node('Node2D', 'Platforms', 0, 0, {
            children: [
              node('StaticBody2D', 'Ground', 640, 632, {
                sprite: { assetId: 'platform', color: '#69d6ae', width: 1280, height: 88 },
              }),
              node('StaticBody2D', 'Platform_Left', 300, 500, {
                sprite: { assetId: 'platform', color: '#69d6ae', width: 270, height: 42 },
              }),
              node('StaticBody2D', 'Platform_Right', 930, 430, {
                sprite: { assetId: 'platform', color: '#69d6ae', width: 330, height: 42 },
              }),
              node('StaticBody2D', 'Floating_Island', 665, 315, {
                sprite: { assetId: 'platform', color: '#69d6ae', width: 210, height: 38 },
              }),
            ],
          }),
          node('Node2D', 'Decorations', 0, 0, {
            children: [
              node('Sprite2D', 'Pine_01', 155, 632, {
                sprite: { assetId: 'tree', color: '#3f9f83', width: 92, height: 132 },
              }),
              node('Sprite2D', 'Pine_02', 1110, 632, {
                sprite: { assetId: 'tree', color: '#3f9f83', width: 112, height: 160 },
              }),
              node('Sprite2D', 'Crystal', 935, 386, {
                zIndex: 2,
                sprite: { assetId: 'crystal', color: '#69e5ff', width: 34, height: 52 },
                script: { type: 'Orbiter', speed: 0, jumpForce: 0, amplitude: 7, frequency: 1.8 },
              }),
            ],
          }),
          node('CharacterBody2D', 'Player', 285, 448, {
            zIndex: 5,
            body: { velocity: { x: 0, y: 0 }, gravity: 1200, isStatic: false },
            script: { type: 'PlayerController', speed: 260, jumpForce: 520, amplitude: 0, frequency: 1 },
            sprite: { assetId: 'player', color: '#ff9256', width: 48, height: 56 },
          }),
          node('Label2D', 'Title', 64, 92, {
            text: 'AURORA VALLEY', fontSize: 38, color: '#d9f8ef', zIndex: 4,
          }),
          node('Label2D', 'Subtitle', 66, 132, {
            text: 'Собери кристаллы. Найди свой путь.', fontSize: 18, color: '#84b9b2', zIndex: 4,
          }),
          node('Camera2D', 'Camera2D', 640, 360),
        ],
      }),
    ],
  }
}

export const DEFAULT_SCENE = createSampleScene()
