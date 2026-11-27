import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import http from 'node:http'

// Different installs/machines may have the backend on a different port, and a stale
// old backend can be sitting on 8000. Probe for the one that actually serves our API.
const CANDIDATE_BACKENDS = [
  { host: '127.0.0.1', port: 8005 },
  { host: 'localhost', port: 8005 },
  { host: '127.0.0.1', port: 8002 },
  { host: '127.0.0.1', port: 8000 },
  { host: '127.0.0.1', port: 8001 },
  { host: 'localhost', port: 8002 },
  { host: 'localhost', port: 8000 },
  { host: 'localhost', port: 8001 },
]

// Cache the probe briefly so we do not pay it on every single request
let cachedBackend: (typeof CANDIDATE_BACKENDS)[number] | null = null
let cachedAt = 0
const CACHE_MS = 5000

function probeBackend(backend: (typeof CANDIDATE_BACKENDS)[number]): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(
      { ...backend, path: '/openapi.json', timeout: 800 },
      (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => {
          const expectedRoutes = ['/api/papers/upload', '/api/plagiarism/check', '/api/chat', '/api/settings', '/api/improve']
          resolve(res.statusCode === 200 && expectedRoutes.every((route) => body.includes(route)))
        })
      }
    )
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

async function pickBackend(): Promise<(typeof CANDIDATE_BACKENDS)[number] | null> {
  if (cachedBackend && Date.now() - cachedAt < CACHE_MS && await probeBackend(cachedBackend)) return cachedBackend
  cachedBackend = null
  for (const backend of CANDIDATE_BACKENDS) {
    if (await probeBackend(backend)) {
      cachedBackend = backend
      cachedAt = Date.now()
      return backend
    }
  }
  cachedBackend = null
  return null
}

// Forward /api and /health to whichever backend is really running ResearchRadar.
function backendProxy(): Plugin {
  return {
    name: 'researchradar-backend-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || ''
        if (!url.startsWith('/api') && !url.startsWith('/health')) return next()

        const backend = await pickBackend()
        if (!backend) {
          res.statusCode = 503
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              detail: 'Backend not running. Start it with start_backend.bat in the project folder.',
            })
          )
          return
        }

        const forward = (target: (typeof CANDIDATE_BACKENDS)[number], retried = false) => {
          const proxyReq = http.request(
            {
              ...target,
              path: url,
              method: req.method,
              headers: { ...req.headers, host: `${target.host}:${target.port}` },
            },
            (proxyRes) => {
              res.writeHead(proxyRes.statusCode || 502, proxyRes.headers)
              proxyRes.pipe(res)
            }
          )
          proxyReq.on('error', async () => {
            cachedBackend = null
            if (retried || res.headersSent || res.destroyed) return res.destroy()
            const replacement = await pickBackend()
            if (replacement && (replacement.host !== target.host || replacement.port !== target.port)) return forward(replacement, true)
            res.statusCode = 502
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ detail: 'Lost connection to backend. Restart the backend and try again.' }))
          })
          req.pipe(proxyReq)
        }
        forward(backend)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), backendProxy()],
  server: {
    port: 5173,
  },
  build: {
    // The 3D renderer ships as an intentional, split WebGL vendor chunk (~753 kB / ~193 kB gzip).
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'vendor-three'
          if (id.includes('/node_modules/@react-three/') || /node_modules\/(suspend-react|zustand)\//.test(id)) return 'vendor-r3f'
          if (id.includes('/node_modules/gsap/')) return 'vendor-gsap'
          if (id.includes('/node_modules/lenis/')) return 'vendor-lenis'
        },
      },
    },
  },
})
