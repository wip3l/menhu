import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, normalizePath } from 'vite'
import vue from '@vitejs/plugin-vue'

const rootDir = fileURLToPath(new URL('.', import.meta.url))
const SUBSYSTEM_DIRS = ['fusion', 'intel', 'situation', 'ontology']

function subsystemAliasPlugin() {
  const fusionSrc = resolve(rootDir, 'fusion/src')
  const intelSrc = resolve(rootDir, 'intel/src')
  const ontologySrc = resolve(rootDir, 'ontology/src')
  const fusionPrefix = `${normalizePath(fusionSrc)}/`
  const intelPrefix = `${normalizePath(intelSrc)}/`
  const ontologyPrefix = `${normalizePath(ontologySrc)}/`

  return {
    name: 'subsystem-at-alias',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || !source.startsWith('@/')) return null
      const cleanImporter = normalizePath(importer.split('?')[0])
      let baseDir = null
      if (cleanImporter.startsWith(fusionPrefix)) baseDir = fusionSrc
      else if (cleanImporter.startsWith(intelPrefix)) baseDir = intelSrc
      else if (cleanImporter.startsWith(ontologyPrefix)) baseDir = ontologySrc
      if (!baseDir) return null
      const target = resolve(baseDir, source.slice(2))
      return this.resolve(target, importer, { ...options, skipSelf: true })
    },
  }
}

function subsystemTrailingSlashPlugin() {
  const rewrite = (req, res, next) => {
    if (!req.url) return next()
    const [pathname, search = ''] = req.url.split('?')
    const matched = SUBSYSTEM_DIRS.find((dir) => pathname === `/${dir}`)
    if (matched) {
      res.statusCode = 302
      res.setHeader('Location', `/${matched}/${search ? `?${search}` : ''}`)
      res.end()
      return
    }
    next()
  }

  return {
    name: 'subsystem-trailing-slash',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

function createMultimodalProxy(env) {
  const target = (env.TARGET_RECOGNITION_BASE_URL || 'https://api.mooko.ai/v1').replace(/\/$/, '')
  const apiKey = env.TARGET_RECOGNITION_API_KEY || ''

  return {
    '/api/multimodal': {
      target,
      changeOrigin: true,
      secure: true,
      rewrite: (path) => path.replace(/^\/api\/multimodal/, ''),
      configure: (proxy) => {
        proxy.on('proxyReq', (proxyReq) => {
          proxyReq.removeHeader('authorization')
          if (apiKey) proxyReq.setHeader('Authorization', `Bearer ${apiKey}`)
        })
      },
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, rootDir, '')
  const multimodalProxy = createMultimodalProxy(env)

  return {
    base: command === 'build' ? './' : '/',
    plugins: [subsystemAliasPlugin(), subsystemTrailingSlashPlugin(), vue()],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy: multimodalProxy,
    },
    preview: {
      host: true,
      proxy: multimodalProxy,
    },
    build: {
      chunkSizeWarningLimit: 6000,
      rollupOptions: {
        input: {
          main: resolve(rootDir, 'index.html'),
          fusion: resolve(rootDir, 'fusion/index.html'),
          intel: resolve(rootDir, 'intel/index.html'),
          situation: resolve(rootDir, 'situation/index.html'),
          ontology: resolve(rootDir, 'ontology/index.html'),
        },
      },
    },
  }
})
