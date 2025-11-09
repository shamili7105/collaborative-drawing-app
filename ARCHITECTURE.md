# ARCHITECTURE.md

## Overview
Clients draw on a local canvas and send stroke batches to a Node.js server via Socket.io. The server assigns a monotonic `opId` for each stroke op and broadcasts it to all clients. Clients apply ops in server order.

## Data Flow
- Client draws -> local overlay shows stroke -> client sends `stroke_batch` to server.
- Server receives batch -> creates a canonical `op` (type=stroke) with `opId` -> appends to opLog -> broadcasts `op_applied`.
- Clients receive `op_applied` -> store op in local opMap -> draw op (unless tombstoned).

## WebSocket messages
- `join_room` (client -> server): join room (roomId, name).
- `full_state` (server -> client): contains `opLog` and `users`.
- `stroke_batch` (client -> server): batch of points, color, width.
- `op_applied` (server -> clients): op with assigned `opId`.
- `undo_request` (client -> server): request to undo `targetOpId`.
- `cursor` (client -> server -> clients): remote cursor positions.
- `user_list` (server -> clients): current online users.

## Undo/Redo Strategy
- Each stroke is immutable and gets an `opId`.
- Undo is modeled as a separate `undo` op referencing a target `opId`. The server sets `target.tombstoned = true`.
- On receiving `undo` op, clients mark the referenced op as tombstoned and re-render accordingly.

## Performance decisions
- Batch points every ~80ms to reduce network chatter.
- Overlay canvas for in-progress strokes, flattened to main canvas on batch send.
- Server maintains opLog in memory for demo; snapshotting/persistence recommended for production.

## Conflict resolution
- Linear server-assigned op order decides visual stacking.
- Undo is serialized as additional ops in the log, preserving determinism.
{
  "name": "collaborative-canvas",
  "version": "1.0.0",
  "description": "Real-time collaborative drawing app",
  "main": "server/server.js",
  "scripts": {
    "start": "node server/server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "socket.io": "^4.7.2"
  }
}
