import { Server } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import express from 'express'
import { existsSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { ROOM, SERVER_PORT } from '../src/shared/protocol'
import { RideRoom } from './room'

// `npm run play` also hands out the built game, so other devices need only this one address.
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const serve = process.argv.includes('--serve') && existsSync(dist)
const server = new Server({ transport: new WebSocketTransport(), ...(serve ? { express: (app) => void app.use(express.static(dist)) } : {}) })
server.define(ROOM, RideRoom).filterBy(['open'])
const port = Number(process.env.PORT) || (serve ? 8080 : SERVER_PORT)
await server.listen(port)
console.log(`ride server listening on ${port}`)
if (serve) {
  console.log(`\n  Play on this computer:  http://localhost:${port}`)
  for (const n of Object.values(networkInterfaces()).flat()) if (n && n.family === 'IPv4' && !n.internal) console.log(`  Friends on your Wi-Fi:  http://${n.address}:${port}`)
  console.log('')
}
