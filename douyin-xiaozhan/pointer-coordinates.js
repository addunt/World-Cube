// 返回相对画布显示内容的比例坐标。画布外的点保留原值，供拖动和命中判断使用。
// 统一使用标准 PointerEvent 的 clientX/Y 与 getBoundingClientRect()。
export function pointerToCanvasUV(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0 && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }
  return null;
}

export function canvasPixelToDesign(px, py, view, designW, designH) {
  const scale = Math.min(view.canvasWidth / designW, view.canvasHeight / designH);
  const ox = (view.canvasWidth - designW * scale) / 2;
  const oy = (view.canvasHeight - designH * scale) / 2;
  return { x: (px - ox) / scale, y: (py - oy) / scale, scale: scale, ox: ox, oy: oy };
}

export function designToCanvasPixel(x, y, view, designW, designH) {
  const scale = Math.min(view.canvasWidth / designW, view.canvasHeight / designH);
  const ox = (view.canvasWidth - designW * scale) / 2;
  const oy = (view.canvasHeight - designH * scale) / 2;
  return { x: x * scale + ox, y: y * scale + oy, scale: scale, ox: ox, oy: oy };
}

export function cssToDesign(cssX, cssY, view, canvas, designW, designH) {
  return canvasPixelToDesign(cssX * view.dpr, cssY * view.dpr, {
    canvasWidth: canvas.width,
    canvasHeight: canvas.height
  }, designW, designH);
}

export function designToCss(x, y, view, designW, designH) {
  const mapped = designToCanvasPixel(x, y, {
    canvasWidth: view.canvasWidth,
    canvasHeight: view.canvasHeight
  }, designW, designH);
  return { x: mapped.x / view.dpr, y: mapped.y / view.dpr };
}
