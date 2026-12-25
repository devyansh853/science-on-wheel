import { Server } from 'socket.io';
let io: Server | undefined;
export function setSocketServer(server: Server) { io = server; }
// Broadcast invalidation only. Never publish records/identities over a public socket.
export function emitDataChanged(type: string, payload: unknown) {
  const id = payload && typeof payload === 'object' && 'id' in payload && typeof (payload as { id?: unknown }).id === 'string' ? (payload as { id: string }).id : undefined;
  io?.emit('data:changed', { type, ...(id ? { id } : {}) });
}
