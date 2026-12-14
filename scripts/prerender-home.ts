import { createServer } from 'vite'
import type { Plugin, ViteDevServer } from 'vite'

// Generate the HTML from the same portfolio React component in dev and build.
export function prerenderHome(): Plugin {
  let devServer: ViteDevServer | undefined

  return {
    name: 'prerender-portfolio-home',
    configureServer(server) {
      devServer = server
    },
    async transformIndexHtml(html) {
      if (!html.includes('<!-- portfolio-html -->')) return html

      const server = devServer ?? await createServer({
        configFile: false,
        appType: 'custom',
        esbuild: { jsx: 'automatic' },
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, hmr: false, watch: null },
      })

      try {
        const { renderPortfolio, renderSchema } = await server.ssrLoadModule('/src/prerender.tsx')
        return html
          .replace('<!-- portfolio-schema -->', () => renderSchema())
          .replace('<!-- portfolio-html -->', () => renderPortfolio())
      } finally {
        if (!devServer) await server.close()
      }
    },
  }
}
