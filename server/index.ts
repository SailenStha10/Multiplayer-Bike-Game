import { Server } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { ROOM, SERVER_PORT } from '../src/shared/protocol'
import { RideRoom } from './room'

const server = new Server({ transport: new WebSocketTransport() })
server.define(ROOM, RideRoom)
const port = Number(process.env.PORT) || SERVER_PORT
await server.listen(port)
console.log(`ride server listening on ${port}`)
