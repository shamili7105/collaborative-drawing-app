// client/main.js
// Local drawing + batching + real-time sync via socket.io

document.addEventListener('DOMContentLoaded', () => {
  // Ask for a friendly name (optional)
  const name = prompt('Enter display name (optional)') || 'Guest';
  console.log(`Hello ${name} — connecting...`);

  // Setup socket
  const socket = io();

  // Elements
  const canvas = document.getElementById('drawingCanvas');
  const colorInput = document.getElementById('colorPicker');
  const widthInput = document.getElementById('widthSlider');
  const brushBtn = document.getElementById('brushBtn');
  const eraserBtn = document.getElementById('eraserBtn');
  const undoBtn = document.getElementById('undoBtn');
  const usersSpan = document.getElementById('users');

  // Canvas sizing
  function resizeCanvas() {
    // preserve current image when resizing: optional (simple approach resets)
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight - 55;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const ctx = canvas.getContext('2d');

  // Drawing state
  let drawing = false;
  let tool = 'brush';
  let color = colorInput.value || '#000';
  let width = parseInt(widthInput.value || 5, 10);

  // History for undo (local snapshots)
  let history = [];
  let step = -1;
  function saveState() {
    step++;
    history = history.slice(0, step);
    history.push(canvas.toDataURL());
  }
  function undoLocal() {
    if (step > 0) {
      step--;
      const img = new Image();
      img.src = history[step];
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      };
    } else {
      alert('Nothing to undo');
    }
  }
  // initial blank state
  saveState();

  // Tool UI handlers
  function setToolBrush() {
    tool = 'brush';
    brushBtn.classList.add('active');
    eraserBtn.classList.remove('active');
  }
  function setToolEraser() {
    tool = 'eraser';
    eraserBtn.classList.add('active');
    brushBtn.classList.remove('active');
  }

  brushBtn.addEventListener('click', setToolBrush);
  eraserBtn.addEventListener('click', setToolEraser);
  undoBtn.addEventListener('click', undoLocal);

  colorInput.addEventListener('input', (e) => { color = e.target.value; });
  widthInput.addEventListener('input', (e) => { width = parseInt(e.target.value, 10); });

  // Utility to get correct mouse/touch pos relative to canvas
  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX ?? (e.touches && e.touches[0].clientX);
    const clientY = e.clientY ?? (e.touches && e.touches[0].clientY);
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  // Draw sequence of points (used for local immediate draw and remote draw)
  function drawPoints(ctxTarget, points, tool_, color_, width_) {
    if (!points || points.length === 0) return;
    ctxTarget.save();
    ctxTarget.lineJoin = 'round';
    ctxTarget.lineCap = 'round';
    ctxTarget.lineWidth = width_ || 4;
    ctxTarget.strokeStyle = (tool_ === 'eraser') ? '#fff' : (color_ || '#000');
    ctxTarget.globalCompositeOperation = (tool_ === 'eraser') ? 'destination-out' : 'source-over';

    ctxTarget.beginPath();
    ctxTarget.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const midx = (points[i-1].x + points[i].x) / 2;
      const midy = (points[i-1].y + points[i].y) / 2;
      ctxTarget.quadraticCurveTo(points[i-1].x, points[i-1].y, midx, midy);
    }
    ctxTarget.stroke();
    ctxTarget.restore();
  }

  // Local in-progress point buffer & batching
  let currentPoints = [];
  const BATCH_MS = 80;
  let lastBatchTime = 0;

  // Mouse / pointer events
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    drawing = true;
    currentPoints = [];
    const p = getPointerPos(e);
    currentPoints.push(p);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    lastBatchTime = performance.now();
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = getPointerPos(e);
    // always send cursor (lightweight)
    socket.emit('cursor', { clientId: socket.id, x: p.x, y: p.y, name, color });

    if (!drawing) return;
    currentPoints.push(p);

    // immediate local rendering
    if (tool === 'brush') {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (tool === 'eraser') {
      ctx.clearRect(p.x - width, p.y - width, width * 2, width * 2);
    }

    // batch send by time
    const now = performance.now();
    if (now - lastBatchTime >= BATCH_MS) {
      sendBatch(false);
      lastBatchTime = now;
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!drawing) return;
    drawing = false;
    ctx.closePath();
    sendBatch(true);
    // save snapshot for undo
    saveState();
    currentPoints = [];
  });

  canvas.addEventListener('pointerleave', () => {
    if (drawing) {
      drawing = false;
      ctx.closePath();
      sendBatch(true);
      saveState();
      currentPoints = [];
    }
  });

  // Build payload and emit
  function sendBatch(finalBatch) {
    if (!currentPoints || currentPoints.length === 0) return;
    const payload = {
      clientId: socket.id,
      batchId: Date.now() + '-' + Math.random(),
      tool,
      color,
      width,
      points: currentPoints.slice()
    };
    socket.emit('stroke_batch', payload);
    if (!finalBatch) {
      // keep last point as start to avoid gaps
      currentPoints = [ currentPoints[currentPoints.length - 1] ];
    } else {
      currentPoints = [];
    }
  }

  // Remote drawing: receive and render
  socket.on('remote_stroke', (payload) => {
    if (!payload) return;
    if (payload.clientId === socket.id) return; // don't replay own strokes from server
    drawPoints(ctx, payload.points, payload.tool, payload.color, payload.width);
  });

  // Remote cursors
  const remoteCursors = {}; // clientId => dom
  socket.on('remote_cursor', (c) => {
    if (!c || c.clientId === socket.id) return;
    let el = remoteCursors[c.clientId];
    if (!el) {
      el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.zIndex = 30;
      el.style.pointerEvents = 'none';
      el.style.padding = '2px 6px';
      el.style.borderRadius = '12px';
      el.style.background = 'rgba(255,255,255,0.9)';
      el.style.border = '1px solid #ccc';
      el.style.fontSize = '12px';
      el.textContent = c.name ? c.name : c.clientId.slice(0,6);
      document.body.appendChild(el);
      remoteCursors[c.clientId] = el;
    }
    const rect = canvas.getBoundingClientRect();
    el.style.left = (rect.left + c.x + 8) + 'px';
    el.style.top = (rect.top + c.y + 8) + 'px';
  });

  socket.on('peer_disconnected', ({ clientId }) => {
    const el = remoteCursors[clientId];
    if (el) { el.remove(); delete remoteCursors[clientId]; }
  });

  // Simple users display (optional)
  // We don't maintain server list here; you can add a users endpoint later.
  usersSpan.textContent = 'Connected: ' + socket.id.slice(0,6);

  console.log('Realtime client ready, socket id:', socket.id);
});
