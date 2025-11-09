// client/websocket.js
// Wraps socket.io client connection and exposes simple API used by main + canvas.

const socket = io(); // served by server

const WS = {
  joinRoom(roomId, name) {
    socket.emit('join_room', { roomId, name });
  },
  sendStrokeBatch(roomId, payload) {
    socket.emit('stroke_batch', Object.assign({ roomId }, payload));
  },
  requestUndo(roomId, targetOpId) {
    socket.emit('undo_request', { roomId, targetOpId });
  },
  sendCursor(roomId, x, y, clientId, color) {
    socket.emit('cursor', { roomId, x, y, clientId, color });
  },
  onFullState(cb) { socket.on('full_state', cb); },
  onOpApplied(cb) { socket.on('op_applied', cb); },
  onUserList(cb) { socket.on('user_list', cb); },
  onCursor(cb) { socket.on('cursor', cb); },
  onUndoFailed(cb) { socket.on('undo_failed', cb); }
};
