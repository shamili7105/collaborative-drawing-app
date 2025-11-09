// server/server.js
// Simple Express + Socket.io server for collaborative drawing

const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve client static files
app.use(express.static(path.join(__dirname, '../client')));

io.on('connection', (socket) => {
  console.log('⚡ socket connected:', socket.id);

  // join default room (you can extend to multi-room later)
  const ROOM = 'demo-room';
  socket.join(ROOM);

  // When client sends a batched stroke, forward to others in the room
  socket.on('stroke_batch', (payload) => {
    if (!payload) return;
    // attach sender for debugging if needed
    payload._from = socket.id;
    socket.to(ROOM).emit('remote_stroke', payload);
  });

  // Cursor updates (very lightweight)
  socket.on('cursor', (c) => {
    if (!c) return;
    socket.to(ROOM).emit('remote_cursor', c);
  });

  // Remove remote cursor when peer disconnects
  socket.on('disconnect', () => {
    console.log('⛔ socket disconnected:', socket.id);
    socket.to(ROOM).emit('peer_disconnected', { clientId: socket.id });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
