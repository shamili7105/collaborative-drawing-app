# Collaborative Canvas - Starter

## What this does
A minimal multi-user drawing app using vanilla JavaScript + HTML5 Canvas + Node.js + Socket.io.
Features:
- Real-time drawing (brush + eraser, color, width)
- Client-side immediate rendering + batching of points
- Server-assigned opIds & operation log
- Global undo (users can undo their own previous stroke)
- Remote cursor indicators
- New user receives full opLog to rebuild canvas

## Setup
1. Ensure Node.js >= 16 installed.
2. In project folder:
