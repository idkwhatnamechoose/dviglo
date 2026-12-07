export type Vec2 = { x: number; y: number }
export type NodeType = 'Node2D' | 'Sprite2D' | 'CharacterBody2D' | 'StaticBody2D' | 'Camera2D' | 'Label2D'

export interface SpriteData {
  assetId: string
  color: string
  width: number
  height: number
}

export interface BodyData {
  velocity: Vec2
  gravity: number
  isStatic: boolean
}

export interface ScriptData {
  type: 'PlayerController' | 'Orbiter' | 'None'
  speed: number
  jumpForce: number
  amplitude: number
  frequency: number
}

export interface SceneNode {
  id: string
  name: string
  type: NodeType
  visible: boolean
  locked: boolean
  position: Vec2
  rotation: number
  scale: Vec2
  zIndex: number
  sprite?: SpriteData
  body?: BodyData
  script?: ScriptData
  text?: string
  fontSize?: number
  color?: string
  children: SceneNode[]
}

export interface SceneDocument {
  name: string
  width: number
  height: number
  background: string
  nodes: SceneNode[]
}

export interface InputState {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
  jump: boolean
}

export type RenderCommand =
  | { type: 'rect'; x: number; y: number; width: number; height: number; rotation?: number; color: string; radius?: number; alpha?: number }
  | { type: 'circle'; x: number; y: number; radius: number; color: string; alpha?: number }
  | { type: 'polygon'; points: Vec2[]; color: string; alpha?: number }
  | { type: 'line'; from: Vec2; to: Vec2; color: string; width: number }
  | { type: 'text'; x: number; y: number; text: string; size: number; color: string }

export interface RuntimeResponse {
  runtime: 'csharp' | 'web'
  commands: RenderCommand[]
  elapsed: number
  message?: string
}

export interface Asset {
  id: string
  name: string
  kind: 'sprite' | 'script'
  color: string
  description: string
  src?: string
}

export type Tool = 'select' | 'hand' | 'move' | 'rotate' | 'scale'
export type PlayState = 'stopped' | 'playing' | 'paused'
