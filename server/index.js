import { createServer } from 'node:http'
import { createApiHandler } from './api.js'

const port = Number(process.env.PORT || 3001)
const host = process.env.HOST || '127.0.0.1'
const handler = createApiHandler()

const server = createServer((request, response) => {
  handler(request, response, () => {
    response.statusCode = 404
    response.end('Not found')
  })
})

server.once('close', handler.close)

server.listen(port, host, () => {
  console.log(`Hult Prize registration API listening on http://${host}:${port}`)
})
