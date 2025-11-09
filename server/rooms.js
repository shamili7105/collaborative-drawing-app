// server/rooms.js
// RoomManager keeps an in-memory map of rooms, operations, and clients.
// Each room has an opLog where ops are appended and assigned an incremental opId.
// This file also enforces simple permissions for undo (only origin can undo own op).

const { v4: uuidv4 } = require('crypto'); // use crypto for simple uuid-like id

class Room {
  constructor(id) {
    this.id = id;
    this.opLog = []; // ordered list of ops
    this.nextOpId = 1;
    this.clients = {}; // socketId -> { name, clientId, color }
    this.clientToSocket = {}; // clientId -> socketId
  }

  addClient(socket, name) {
    const color = this._assignColor(Object.keys(this.clients).length);
    const clientInfo = { socketId: socket.id, name: name || socket.id, clientId: socket.id, color };
    this.clients[socket.id] = clientInfo;
    this.clientToSocket[clientInfo.clientId] = socket.id;
  }

  removeClient(socketId) {
    const info = this.clients[socketId];
    if (!info) return;
    delete this.clientToSocket[info.clientId];
    delete this.clients[socketId];
  }

  getUserList() {
    return Object.values(this.clients).map(c => ({ clientId: c.clientId, name: c.name, color: c.color }));
  }

  getOpLog() {
    return this.opLog;
  }

  appendStroke(payload, socketId) {
    // create op object
    const op = {
      opId: this.nextOpId++,
      type: 'stroke',
      origin: socketId,
      clientId: payload.clientId || socketId,
      batchId: payload.batchId || (Date.now() + '-' + Math.random()),
      tool: payload.tool || 'brush',
      color: payload.color || '#000000',
      width: payload.width || 3,
      points: payload.points || [],
      timestamp: Date.now(),
      tombstoned: false
    };
    this.opLog.push(op);
    return op;
  }

  appendUndo(requestingSocketId, targetOpId) {
    const targetOp = this.opLog.find(o => o.opId === targetOpId);
    if (!targetOp) return null;
    // enforce policy: only origin can undo their own op
    if (targetOp.origin !== requestingSocketId) return null;
    // create undo op which "tombstones" target
    const undoOp = {
      opId: this.nextOpId++,
      type: 'undo',
      origin: requestingSocketId,
      timestamp: Date.now(),
      targetOpId: targetOpId
    };
    // mark tombstone on the target op in server's log
    targetOp.tombstoned = true;
    this.opLog.push(undoOp);
    return undoOp;
  }

  getRoomSocketIdForClient(clientId) {
    return this.clientToSocket[clientId];
  }

  getRoomForSocketId(socketId) {
    return this.clients[socketId] ? this.id : null;
  }

  _assignColor(i) {
    // simple color palette rotation
    const palette = ['#e6194b','#3cb44b','#ffe119','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6'];
    return palette[i % palette.length];
  }
}

class RoomManager {
  constructor() {
    this.rooms = {}; // roomId -> Room
    this.socketToRoom = {}; // socketId -> roomId
  }

  getOrCreateRoom(roomId) {
    if (!this.rooms[roomId]) this.rooms[roomId] = new Room(roomId);
    return this.rooms[roomId];
  }

  getRoom(roomId) {
    return this.rooms[roomId];
  }

  addClientToRoom(socket, roomId, name) {
    const room = this.getOrCreateRoom(roomId);
    room.addClient(socket, name);
    this.socketToRoom[socket.id] = roomId;
  }

  getRoomBySocket(socket) {
    const id = this.socketToRoom[socket.id];
    if (!id) return null;
    return this.getRoom(id);
  }

  getRoomForSocket(socket) {
    return this.getRoomBySocket(socket);
  }

  // convenience used by server.js
  getRoomForSocketId(socketId) {
    const roomId = this.socketToRoom[socketId];
    if (!roomId) return null;
    return this.rooms[roomId];
  }

  // helper used in server to add client and map socket->room
  join(socket, roomId, name) {
    this.addClientToRoom(socket, roomId, name);
    this.socketToRoom[socket.id] = roomId;
  }
}

module.exports = { RoomManager };
