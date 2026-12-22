"use strict";

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function hit(p, box) {
  return p && box && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
}

export function drawPlaque(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "#f3e6c8";
  ctx.strokeStyle = "#7a5530";
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

const buttonFills = typeof WeakMap === "function" ? new WeakMap() : null;
let fallbackFill = null;

function buttonFill(ctx, box) {
  const key = box.x + ":" + box.y + ":" + box.w + ":" + box.h;
  const cached = buttonFills ? buttonFills.get(ctx) : fallbackFill;
  if (cached && cached.key === key) return cached.grad;
  const g = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
  g.addColorStop(0, "#c6f4e5");
  g.addColorStop(0.46, "#7ed9c4");
  g.addColorStop(1, "#4eae9b");
  const entry = { key: key, grad: g };
  if (buttonFills) buttonFills.set(ctx, entry);
  else fallbackFill = entry;
  return g;
}

export function drawButton(ctx, font, box, label) {
  ctx.save();
  ctx.fillStyle = buttonFill(ctx, box);
  ctx.strokeStyle = "#3f8f82";
  ctx.lineWidth = 3;
  roundRect(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#16312c";
  ctx.font = "36px " + font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2 + 1);
  ctx.restore();
}

export function drawChip(ctx, font, x, y, w, h, lines) {
  drawPlaque(ctx, x, y, w, h);
  ctx.fillStyle = "#3c2a16";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach(function (line, i) {
    ctx.font = (i === 0 ? "32px " : "28px ") + font;
    ctx.fillText(line, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * 34);
  });
}
