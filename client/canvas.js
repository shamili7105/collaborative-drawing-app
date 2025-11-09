// client/canvas.js
// Basic local drawing functionality

const canvas = document.getElementById("drawingCanvas");
const ctx = canvas.getContext("2d");

// Resize the canvas to fill the window
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight - 50; // leave space for toolbar
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

let drawing = false;
let currentTool = "brush";
let brushColor = "#000000";
let brushWidth = 5;

// toolbar elements
const colorPicker = document.getElementById("colorPicker");
const widthSlider = document.getElementById("widthSlider");
const brushBtn = document.getElementById("brushBtn");
const eraserBtn = document.getElementById("eraserBtn");

if (colorPicker)
  colorPicker.addEventListener("change", (e) => (brushColor = e.target.value));
if (widthSlider)
  widthSlider.addEventListener("input", (e) => (brushWidth = e.target.value));
if (brushBtn) brushBtn.addEventListener("click", () => (currentTool = "brush"));
if (eraserBtn)
  eraserBtn.addEventListener("click", () => (currentTool = "eraser"));

// Drawing logic
canvas.addEventListener("mousedown", (e) => {
  drawing = true;
  ctx.beginPath();
  ctx.moveTo(e.clientX, e.clientY);
});

canvas.addEventListener("mousemove", (e) => {
  if (!drawing) return;
  if (currentTool === "brush") {
    ctx.lineWidth = brushWidth;
    ctx.strokeStyle = brushColor;
    ctx.lineCap = "round";
    ctx.lineTo(e.clientX, e.clientY);
    ctx.stroke();
  } else if (currentTool === "eraser") {
    ctx.clearRect(e.clientX - 5, e.clientY - 5, 20, 20);
  }
});

canvas.addEventListener("mouseup", () => {
  drawing = false;
  ctx.closePath();
});

canvas.addEventListener("mouseleave", () => {
  drawing = false;
});
