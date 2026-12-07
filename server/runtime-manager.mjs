import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { WebRuntime } from '../shared/runtime.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const webRuntime = new WebRuntime()

export class RuntimeManager {
  constructor() {
    this.mode = process.env.DVIGLO_RUNTIME === 'web' ? 'web' : null
    this.child = null
    this.readyPromise = null
    this.pending = new Map()
    this.loadedSessions = new Set()
    this.sequence = 0
    this.failed = false
  }

  detect() {
    if (this.mode) return this.mode
    const result = spawnSync('dotnet', ['--version'], { encoding: 'utf8', timeout: 3000 })
    this.mode = !result.error && result.status === 0 ? 'csharp' : 'web'
    return this.mode
  }

  info() {
    const mode = this.detect()
    return {
      mode,
      engine: mode === 'csharp' ? 'Dviglo.Engine · C# / .NET 8' : 'Dviglo.Engine · web compatibility',
      dotnet: mode === 'csharp',
      note: mode === 'csharp' ? 'Симуляция выполняется в C# ядре.' : '.NET SDK не найден. Используется совместимый runtime.',
    }
  }

  async ensureDotnet() {
    if (this.detect() !== 'csharp') return false
    if (this.readyPromise) return this.readyPromise
    this.readyPromise = new Promise((resolve) => {
      const child = spawn('dotnet', ['run', '--project', 'src/Dviglo.Runner/Dviglo.Runner.csproj', '--no-launch-profile'], {
        cwd: root,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' },
      })
      this.child = child
      let buffer = ''
      let resolved = false
      const startupTimeout = setTimeout(() => {
        if (!resolved) {
          resolved = true
          this.failed = true
          resolve(false)
        }
      }, 30000)

      child.stdout.on('data', (chunk) => {
        buffer += chunk.toString()
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const message = JSON.parse(line)
            if (message.ready && !resolved) {
              resolved = true
              clearTimeout(startupTimeout)
              resolve(true)
            } else if (message.id && this.pending.has(message.id)) {
              const pending = this.pending.get(message.id)
              this.pending.delete(message.id)
              clearTimeout(pending.timeout)
              if (message.error) pending.reject(new Error(message.error))
              else pending.resolve(message)
            }
          } catch {
            // Build output is not part of the JSON-lines protocol.
          }
        }
      })
      child.stderr.on('data', (chunk) => {
        const text = chunk.toString()
        if (process.env.DVIGLO_DEBUG) console.error('[Dviglo C#]', text)
      })
      child.on('error', () => {
        this.failed = true
        if (!resolved) { resolved = true; clearTimeout(startupTimeout); resolve(false) }
        for (const pending of this.pending.values()) {
          clearTimeout(pending.timeout)
          pending.reject(new Error('C# runtime unavailable'))
        }
        this.pending.clear()
      })
      child.on('exit', () => {
        this.failed = true
        this.child = null
        this.readyPromise = null
        if (!resolved) { resolved = true; clearTimeout(startupTimeout); resolve(false) }
        for (const pending of this.pending.values()) {
          clearTimeout(pending.timeout)
          pending.reject(new Error('C# runtime stopped'))
        }
        this.pending.clear()
      })
    })
    return this.readyPromise
  }

  async csharp(payload) {
    if (!(await this.ensureDotnet()) || !this.child?.stdin) return null
    const id = ++this.sequence
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error('C# runtime timeout'))
      }, 10000)
      this.pending.set(id, { resolve, reject, timeout })
      this.child.stdin.write(JSON.stringify({ ...payload, id }) + '\n')
    })
  }

  async handle(payload) {
    const session = payload.session || 'default'
    if (this.detect() === 'csharp' && !this.failed) {
      try {
        const csharpPayload = { ...payload, session }
        if (payload.op === 'load') this.loadedSessions.add(session)
        else if (payload.op === 'tick' && this.loadedSessions.has(session)) delete csharpPayload.scene
        const result = await this.csharp(csharpPayload)
        if (result) return result
      } catch (error) {
        if (process.env.DVIGLO_DEBUG) console.error('[Dviglo] C# fallback:', error.message)
        this.failed = true
        this.mode = 'web'
      }
    }
    if (payload.op === 'reset') {
      this.loadedSessions.delete(session)
      webRuntime.reset(session)
      return { runtime: 'web', commands: [], elapsed: 0 }
    }
    const response = webRuntime.tick(payload.scene, payload.input || {}, payload.delta || 1 / 60, session)
    return { ...response, message: this.info().note }
  }
}

export const runtimeManager = new RuntimeManager()
