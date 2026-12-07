import { runtimeManager } from './runtime-manager.mjs'

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 4_000_000) reject(new Error('Тело запроса слишком большое'))
    })
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}) }
      catch { reject(new Error('Некорректный JSON')) }
    })
    req.on('error', reject)
  })
}

export function dvigloRuntimePlugin() {
  const middleware = async (req, res, next) => {
    const url = new URL(req.url || '/', 'http://localhost')
    if (url.pathname === '/api/health') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ ok: true, ...runtimeManager.info() }))
      return
    }
    if (url.pathname !== '/api/runtime') {
      next()
      return
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    try {
      const payload = await readBody(req)
      const response = await runtimeManager.handle(payload)
      res.end(JSON.stringify(response))
    } catch (error) {
      res.statusCode = 400
      res.end(JSON.stringify({ error: error.message }))
    }
  }
  return {
    name: 'dviglo-runtime',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}
