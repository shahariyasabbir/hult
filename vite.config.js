import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { createApiHandler } from './server/api.js'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'registration-api',
      configureServer(server) {
        const apiHandler = createApiHandler()
        server.middlewares.use(apiHandler)
        return () => {
          server.httpServer?.once('close', apiHandler.close)
        }
      },
    },
  ],
})
