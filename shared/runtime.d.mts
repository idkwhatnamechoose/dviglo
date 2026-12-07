import type { RenderCommand, SceneDocument, SceneNode, Vec2, RuntimeResponse } from '../src/dviglo.ui/src/engine/types'

export interface FlatNode {
  node: SceneNode
  visible: boolean
  x: number
  y: number
  rotation: number
  scaleX: number
  scaleY: number
}

export function flattenNodes(nodes: SceneNode[], parentVisible?: boolean, parentX?: number, parentY?: number, parentRotation?: number, parentScaleX?: number, parentScaleY?: number): FlatNode[]
export function findNode(nodes: SceneNode[], id: string): SceneNode | null
export function removeNode(nodes: SceneNode[], id: string): boolean
export function insertNode(nodes: SceneNode[], parentId: string | null, child: SceneNode, index?: number): void
export function buildCommands(scene: SceneDocument): RenderCommand[]
export class WebRuntime {
  sessions: Map<string, any>
  load(scene: SceneDocument, session: string): any
  tick(scene: SceneDocument, input?: Record<string, boolean>, delta?: number, session?: string): RuntimeResponse
  reset(session?: string): void
}
export function drawCommand(ctx: CanvasRenderingContext2D, command: RenderCommand): void
