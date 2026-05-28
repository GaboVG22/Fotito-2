const els = {
  imageInput: document.getElementById('imageInput'),
  textureInput: document.getElementById('textureInput'),
  mainCanvas: document.getElementById('mainCanvas'),
  textureCanvas: document.getElementById('textureCanvas'),
  inpaintCanvas: document.getElementById('inpaintCanvas'),
  status: document.getElementById('status'),
  btnUndo: document.getElementById('btnUndo'),
  btnClose: document.getElementById('btnClose'),
  btnClearPoly: document.getElementById('btnClearPoly'),
  btnInpaint: document.getElementById('btnInpaint'),
  btnApply: document.getElementById('btnApply'),
  btnTogglePoly: document.getElementById('btnTogglePoly'),
  btnExport: document.getElementById('btnExport'),
  btnReset: document.getElementById('btnReset'),
  btnRestore: document.getElementById('btnRestore'),
  btnUseInpaint: document.getElementById('btnUseInpaint'),
  materialType: document.getElementById('materialType'),
  opacity: document.getElementById('opacity'),
  textureScale: document.getElementById('textureScale'),
  relief: document.getElementById('relief'),
  feather: document.getElementById('feather'),
  brightness: document.getElementById('brightness'),
  fillStrength: document.getElementById('fillStrength'),
  iterations: document.getElementById('iterations'),
  opacityOut: document.getElementById('opacityOut'),
  scaleOut: document.getElementById('scaleOut'),
  reliefOut: document.getElementById('reliefOut'),
  featherOut: document.getElementById('featherOut'),
  brightnessOut: document.getElementById('brightnessOut'),
  fillOut: document.getElementById('fillOut'),
  iterOut: document.getElementById('iterOut'),
};

const ctx = els.mainCanvas.getContext('2d', { willReadFrequently: true });
const textureCtx = els.textureCanvas.getContext('2d', { willReadFrequently: true });
const inpaintCtx = els.inpaintCanvas.getContext('2d', { willReadFrequently: true });

let baseImage = null;
let textureImage = null;
let originalImageData = null;
let workingImageData = null;
let inpaintedImageData = null;
let polygon = [];
let polygonClosed = false;
let showPolygon = true;
let displayScale = 1;
let lastRenderMode = 'working';

function setStatus(text) { els.status.textContent = text; }

function updateOutputs() {
  els.opacityOut.textContent = `${els.opacity.value}%`;
  els.scaleOut.textContent = `${els.textureScale.value}%`;
  els.reliefOut.textContent = `${els.relief.value}%`;
  els.featherOut.textContent = `${els.feather.value} px`;
  els.brightnessOut.textContent = `${els.brightness.value}%`;
  els.fillOut.textContent = `${els.fillStrength.value}%`;
  els.iterOut.textContent = els.iterations.value;
}
['opacity','textureScale','relief','feather','brightness','fillStrength','iterations'].forEach(id => {
  els[id].addEventListener('input', updateOutputs);
});
updateOutputs();

function fitCanvasToImage(img) {
  const maxW = 1800;
  const maxH = 1200;
  const ratio = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
  els.mainCanvas.width = Math.round(img.naturalWidth * ratio);
  els.mainCanvas.height = Math.round(img.naturalHeight * ratio);
  displayScale = ratio;
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

els.imageInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  baseImage = await loadImageFromFile(file);
  fitCanvasToImage(baseImage);
  ctx.clearRect(0, 0, els.mainCanvas.width, els.mainCanvas.height);
  ctx.drawImage(baseImage, 0, 0, els.mainCanvas.width, els.mainCanvas.height);
  originalImageData = ctx.getImageData(0, 0, els.mainCanvas.width, els.mainCanvas.height);
  workingImageData = cloneImageData(originalImageData);
  inpaintedImageData = null;
  polygon = [];
  polygonClosed = false;
  lastRenderMode = 'working';
  render();
  setStatus('Imagen cargada. Marca el polígono del mantel.');
});

els.textureInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  textureImage = await loadImageFromFile(file);
  drawTexturePreview();
  setStatus('Textura cargada. Puedes aplicar el nuevo mantel.');
});

function drawTexturePreview() {
  els.textureCanvas.width = 360;
  els.textureCanvas.height = 240;
  textureCtx.clearRect(0,0,360,240);
  if (textureImage) {
    const s = Math.max(360 / textureImage.naturalWidth, 240 / textureImage.naturalHeight);
    const w = textureImage.naturalWidth * s;
    const h = textureImage.naturalHeight * s;
    textureCtx.drawImage(textureImage, (360-w)/2, (240-h)/2, w, h);
  } else {
    drawPresetTexture(textureCtx, 360, 240, els.materialType.value);
  }
}

els.materialType.addEventListener('change', () => {
  drawTexturePreview();
});

drawTexturePreview();

function cloneImageData(imageData) {
  return new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height);
}

function render(imageData = workingImageData) {
  if (!imageData) {
    ctx.clearRect(0, 0, els.mainCanvas.width, els.mainCanvas.height);
    return;
  }
  ctx.putImageData(imageData, 0, 0);
  if (showPolygon) drawPolygonOverlay();
}

function drawPolygonOverlay() {
  if (polygon.length === 0) return;
  ctx.save();
  ctx.lineWidth = Math.max(2, els.mainCanvas.width / 700);
  ctx.strokeStyle = polygonClosed ? '#33cc66' : '#ffcc00';
  ctx.fillStyle = polygonClosed ? 'rgba(70, 220, 120, 0.18)' : 'rgba(255, 210, 0, 0.12)';
  ctx.beginPath();
  ctx.moveTo(polygon[0].x, polygon[0].y);
  for (let i = 1; i < polygon.length; i++) ctx.lineTo(polygon[i].x, polygon[i].y);
  if (polygonClosed) ctx.closePath();
  ctx.fill();
  ctx.stroke();
  polygon.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#00a8ff' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  ctx.restore();
}

function canvasPointFromEvent(e) {
  const rect = els.mainCanvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (els.mainCanvas.width / rect.width),
    y: (e.clientY - rect.top) * (els.mainCanvas.height / rect.height),
  };
}

els.mainCanvas.addEventListener('click', (e) => {
  if (!workingImageData) return;
  const p = canvasPointFromEvent(e);
  if (polygonClosed) return;
  polygon.push(p);
  render(lastRenderMode === 'inpaint' && inpaintedImageData ? inpaintedImageData : workingImageData);
  setStatus(`${polygon.length} punto(s) marcados. Cierra el polígono para procesar.`);
});

els.btnUndo.addEventListener('click', () => {
  if (polygonClosed) polygonClosed = false;
  polygon.pop();
  render(lastRenderMode === 'inpaint' && inpaintedImageData ? inpaintedImageData : workingImageData);
});

els.btnClose.addEventListener('click', () => {
  if (polygon.length < 3) {
    setStatus('Necesitas al menos 3 puntos para cerrar el polígono.');
    return;
  }
  polygonClosed = true;
  render(lastRenderMode === 'inpaint' && inpaintedImageData ? inpaintedImageData : workingImageData);
  setStatus('Polígono cerrado. Ahora puedes desaparecer el mantel o aplicar material.');
});

els.btnClearPoly.addEventListener('click', () => {
  polygon = [];
  polygonClosed = false;
  render(lastRenderMode === 'inpaint' && inpaintedImageData ? inpaintedImageData : workingImageData);
  setStatus('Selección limpia.');
});

els.btnTogglePoly.addEventListener('click', () => {
  showPolygon = !showPolygon;
  render(lastRenderMode === 'inpaint' && inpaintedImageData ? inpaintedImageData : workingImageData);
});

els.btnRestore.addEventListener('click', () => {
  if (!originalImageData) return;
  workingImageData = cloneImageData(originalImageData);
  inpaintedImageData = null;
  lastRenderMode = 'working';
  render(workingImageData);
  drawInpaintPreview();
  setStatus('Imagen original restaurada.');
});

els.btnUseInpaint.addEventListener('click', () => {
  if (!inpaintedImageData) return;
  workingImageData = cloneImageData(inpaintedImageData);
  lastRenderMode = 'working';
  render(workingImageData);
  setStatus('La mesa reconstruida quedó como base de trabajo.');
});

els.btnReset.addEventListener('click', () => {
  baseImage = null;
  textureImage = null;
  originalImageData = null;
  workingImageData = null;
  inpaintedImageData = null;
  polygon = [];
  polygonClosed = false;
  ctx.clearRect(0,0,els.mainCanvas.width,els.mainCanvas.height);
  inpaintCtx.clearRect(0,0,els.inpaintCanvas.width,els.inpaintCanvas.height);
  textureCtx.clearRect(0,0,els.textureCanvas.width,els.textureCanvas.height);
  els.imageInput.value = '';
  els.textureInput.value = '';
  drawTexturePreview();
  setStatus('Aplicación reiniciada.');
});

function pointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i].x, yi = points[i].y;
    const xj = points[j].x, yj = points[j].y;
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function createMask(width, height, points) {
  const mask = new Uint8Array(width * height);
  const bbox = polygonBounds(points, width, height);
  for (let y = bbox.minY; y <= bbox.maxY; y++) {
    for (let x = bbox.minX; x <= bbox.maxX; x++) {
      if (pointInPolygon(x + 0.5, y + 0.5, points)) mask[y * width + x] = 1;
    }
  }
  return mask;
}

function polygonBounds(points, width, height) {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  return {
    minX: Math.max(0, Math.floor(Math.min(...xs))),
    maxX: Math.min(width - 1, Math.ceil(Math.max(...xs))),
    minY: Math.max(0, Math.floor(Math.min(...ys))),
    maxY: Math.min(height - 1, Math.ceil(Math.max(...ys))),
  };
}

function ensurePolygon() {
  if (!workingImageData) { setStatus('Primero carga una imagen.'); return false; }
  if (!polygonClosed || polygon.length < 3) { setStatus('Primero cierra un polígono válido.'); return false; }
  return true;
}

els.btnInpaint.addEventListener('click', async () => {
  if (!ensurePolygon()) return;
  setStatus('Reconstruyendo la superficie de la mesa dentro del polígono...');
  await nextFrame();
  inpaintedImageData = inpaintPolygon(workingImageData, polygon, {
    iterations: parseInt(els.iterations.value, 10),
    fillStrength: parseInt(els.fillStrength.value, 10) / 100,
  });
  lastRenderMode = 'inpaint';
  render(inpaintedImageData);
  drawInpaintPreview();
  setStatus('Mantel eliminado de forma aproximada. Ajusta iteraciones/relleno si necesitas mejorar.');
});

function nextFrame() { return new Promise(resolve => requestAnimationFrame(resolve)); }

function inpaintPolygon(srcImageData, points, opts) {
  const { width, height } = srcImageData;
  const data = new Uint8ClampedArray(srcImageData.data);
  const mask = createMask(width, height, points);
  const known = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) known[i] = mask[i] ? 0 : 1;
  const bbox = polygonBounds(points, width, height);
  const pad = 2;
  const minX = Math.max(1, bbox.minX - pad), maxX = Math.min(width - 2, bbox.maxX + pad);
  const minY = Math.max(1, bbox.minY - pad), maxY = Math.min(height - 2, bbox.maxY + pad);

  const borderStats = sampleBorderStats(srcImageData.data, mask, width, height, bbox);
  prefillMaskedArea(data, mask, width, height, bbox, borderStats, opts.fillStrength);

  const neighbor = [
    [-1,0,1.0],[1,0,1.0],[0,-1,1.0],[0,1,1.0],[-1,-1,.7],[1,-1,.7],[-1,1,.7],[1,1,.7],
    [-2,0,.35],[2,0,.35],[0,-2,.35],[0,2,.35]
  ];

  const maxIterations = opts.iterations;
  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = 0;
    const toFill = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * width + x;
        if (!mask[idx] || known[idx]) continue;
        let wr = 0, r = 0, g = 0, b = 0;
        for (const [dx, dy, weight] of neighbor) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const ni = ny * width + nx;
          if (!known[ni]) continue;
          const o = ni * 4;
          r += data[o] * weight;
          g += data[o + 1] * weight;
          b += data[o + 2] * weight;
          wr += weight;
        }
        if (wr > 0) toFill.push([idx, r / wr, g / wr, b / wr]);
      }
    }
    for (const [idx, r, g, b] of toFill) {
      const o = idx * 4;
      const grain = pseudoNoise(idx + iter * 13) * 5 - 2.5;
      data[o] = clamp(r + grain);
      data[o + 1] = clamp(g + grain);
      data[o + 2] = clamp(b + grain);
      data[o + 3] = 255;
      known[idx] = 1;
      changed++;
    }
    if (changed === 0) break;
  }

  // Suavizado local para unir bordes y mantener tonos de mesa.
  for (let pass = 0; pass < 4; pass++) {
    smoothMasked(data, mask, width, height, bbox, 0.42);
  }
  // Reinyectar microtextura basada en el borde de la mesa.
  addTableGrain(data, mask, width, height, bbox, borderStats);
  return new ImageData(data, width, height);
}

function sampleBorderStats(data, mask, width, height, bbox) {
  let r = 0, g = 0, b = 0, n = 0;
  const samples = [];
  const radius = 8;
  for (let y = Math.max(0, bbox.minY - radius); y <= Math.min(height - 1, bbox.maxY + radius); y++) {
    for (let x = Math.max(0, bbox.minX - radius); x <= Math.min(width - 1, bbox.maxX + radius); x++) {
      const idx = y * width + x;
      if (mask[idx]) continue;
      const near = x >= bbox.minX - radius && x <= bbox.maxX + radius && y >= bbox.minY - radius && y <= bbox.maxY + radius;
      if (!near) continue;
      const o = idx * 4;
      r += data[o]; g += data[o + 1]; b += data[o + 2]; n++;
      if (samples.length < 5000 && pseudoNoise(idx) > .7) samples.push([data[o], data[o+1], data[o+2]]);
    }
  }
  if (n === 0) return { avg: [180, 160, 130], samples: [[180,160,130]] };
  return { avg: [r/n, g/n, b/n], samples };
}

function prefillMaskedArea(data, mask, width, height, bbox, stats, strength) {
  const [ar, ag, ab] = stats.avg;
  const samples = stats.samples.length ? stats.samples : [stats.avg];
  for (let y = bbox.minY; y <= bbox.maxY; y++) {
    for (let x = bbox.minX; x <= bbox.maxX; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      const o = idx * 4;
      const s = samples[Math.floor(pseudoNoise(idx * 17) * samples.length)] || stats.avg;
      const woodWave = Math.sin((x * 0.05 + y * 0.017) + pseudoNoise(y * 31) * 2.0) * 7;
      data[o] = clamp(data[o] * (1 - strength) + (s[0] * .55 + ar * .45 + woodWave) * strength);
      data[o + 1] = clamp(data[o+1] * (1 - strength) + (s[1] * .55 + ag * .45 + woodWave) * strength);
      data[o + 2] = clamp(data[o+2] * (1 - strength) + (s[2] * .55 + ab * .45 + woodWave) * strength);
      data[o + 3] = 255;
    }
  }
}

function smoothMasked(data, mask, width, height, bbox, amount) {
  const copy = new Uint8ClampedArray(data);
  for (let y = Math.max(1, bbox.minY); y <= Math.min(height - 2, bbox.maxY); y++) {
    for (let x = Math.max(1, bbox.minX); x <= Math.min(width - 2, bbox.maxX); x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const o = ((y + dy) * width + (x + dx)) * 4;
          r += copy[o]; g += copy[o+1]; b += copy[o+2]; n++;
        }
      }
      const o = idx * 4;
      data[o] = clamp(copy[o] * (1 - amount) + (r/n) * amount);
      data[o+1] = clamp(copy[o+1] * (1 - amount) + (g/n) * amount);
      data[o+2] = clamp(copy[o+2] * (1 - amount) + (b/n) * amount);
    }
  }
}

function addTableGrain(data, mask, width, height, bbox, stats) {
  const [ar, ag, ab] = stats.avg;
  const lum = (ar + ag + ab) / 3;
  for (let y = bbox.minY; y <= bbox.maxY; y++) {
    for (let x = bbox.minX; x <= bbox.maxX; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      const o = idx * 4;
      const wave = Math.sin(x * 0.038 + y * 0.011 + Math.sin(y * .025)) * 4;
      const noise = (pseudoNoise(idx * 91) - .5) * 4;
      const factor = lum < 120 ? .7 : 1;
      data[o] = clamp(data[o] + (wave + noise) * factor);
      data[o+1] = clamp(data[o+1] + (wave + noise) * factor);
      data[o+2] = clamp(data[o+2] + (wave + noise) * factor);
    }
  }
}

function drawInpaintPreview() {
  els.inpaintCanvas.width = 360;
  els.inpaintCanvas.height = 240;
  inpaintCtx.clearRect(0,0,360,240);
  if (!inpaintedImageData) return;
  const temp = document.createElement('canvas');
  temp.width = inpaintedImageData.width;
  temp.height = inpaintedImageData.height;
  temp.getContext('2d').putImageData(inpaintedImageData, 0, 0);
  const s = Math.min(360 / temp.width, 240 / temp.height);
  const w = temp.width * s;
  const h = temp.height * s;
  inpaintCtx.drawImage(temp, (360-w)/2, (240-h)/2, w, h);
}

els.btnApply.addEventListener('click', async () => {
  if (!ensurePolygon()) return;
  if (!inpaintedImageData) {
    setStatus('Primero se reconstruirá la mesa y luego se aplicará el material...');
    await nextFrame();
    inpaintedImageData = inpaintPolygon(workingImageData, polygon, {
      iterations: parseInt(els.iterations.value, 10),
      fillStrength: parseInt(els.fillStrength.value, 10) / 100,
    });
    drawInpaintPreview();
  }
  setStatus('Aplicando material y adaptándolo a la iluminación/relieve de la mesa...');
  await nextFrame();
  const result = applyMaterial(inpaintedImageData, polygon);
  workingImageData = cloneImageData(result);
  lastRenderMode = 'working';
  render(workingImageData);
  setStatus('Nuevo mantel aplicado. Ajusta controles y vuelve a aplicar si quieres otra prueba.');
});

function applyMaterial(baseData, points) {
  const { width, height } = baseData;
  const mask = createMask(width, height, points);
  const bbox = polygonBounds(points, width, height);
  const feather = parseInt(els.feather.value, 10);
  const opacity = parseInt(els.opacity.value, 10) / 100;
  const relief = parseInt(els.relief.value, 10) / 100;
  const brightness = parseInt(els.brightness.value, 10) / 100;
  const materialType = els.materialType.value;
  const result = new Uint8ClampedArray(baseData.data);
  const texCanvas = buildTextureCanvas(materialType, bbox);
  const texData = texCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, texCanvas.width, texCanvas.height).data;
  const scale = parseInt(els.textureScale.value, 10) / 100;
  const tw = Math.max(8, Math.round(texCanvas.width / scale));
  const th = Math.max(8, Math.round(texCanvas.height / scale));

  const featherMask = feather > 0 ? computeFeatherMask(mask, width, height, bbox, feather) : null;

  for (let y = bbox.minY; y <= bbox.maxY; y++) {
    for (let x = bbox.minX; x <= bbox.maxX; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      const o = idx * 4;
      const tx = mod(Math.floor((x - bbox.minX) * texCanvas.width / tw), texCanvas.width);
      const ty = mod(Math.floor((y - bbox.minY) * texCanvas.height / th), texCanvas.height);
      const to = (ty * texCanvas.width + tx) * 4;
      let tr = texData[to], tg = texData[to+1], tb = texData[to+2];

      const lum = (baseData.data[o] * .299 + baseData.data[o+1] * .587 + baseData.data[o+2] * .114) / 255;
      const reliefShade = 1 + (lum - .5) * relief * 0.75;
      const grad = localGradient(baseData.data, width, height, x, y);
      const reliefHighlight = 1 + grad * relief * 0.55;
      tr = clamp(tr * brightness * reliefShade * reliefHighlight);
      tg = clamp(tg * brightness * reliefShade * reliefHighlight);
      tb = clamp(tb * brightness * reliefShade * reliefHighlight);

      let alpha = opacity;
      if (materialType === 'glass') {
        alpha *= 0.45;
        const highlight = glassHighlight(x, y, bbox);
        tr = clamp(tr * .35 + 235 * .65 + highlight);
        tg = clamp(tg * .35 + 245 * .65 + highlight);
        tb = clamp(tb * .35 + 255 * .65 + highlight);
      } else if (materialType === 'linen') {
        const weave = linenWeave(x, y);
        tr = clamp(tr + weave); tg = clamp(tg + weave); tb = clamp(tb + weave);
      } else if (materialType === 'fabric') {
        const weave = Math.sin(x * .7) * 2 + Math.sin(y * .9) * 2;
        tr = clamp(tr + weave); tg = clamp(tg + weave); tb = clamp(tb + weave);
      } else if (materialType === 'plastic') {
        const gloss = plasticGloss(x, y, bbox);
        tr = clamp(tr + gloss); tg = clamp(tg + gloss); tb = clamp(tb + gloss);
      }

      const edge = featherMask ? featherMask[idx] : 1;
      alpha *= edge;
      result[o] = clamp(baseData.data[o] * (1 - alpha) + tr * alpha);
      result[o+1] = clamp(baseData.data[o+1] * (1 - alpha) + tg * alpha);
      result[o+2] = clamp(baseData.data[o+2] * (1 - alpha) + tb * alpha);
      result[o+3] = 255;
    }
  }

  return new ImageData(result, width, height);
}

function buildTextureCanvas(type, bbox) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const cctx = c.getContext('2d');
  if (textureImage) {
    cctx.drawImage(textureImage, 0, 0, c.width, c.height);
  } else {
    drawPresetTexture(cctx, c.width, c.height, type);
  }
  return c;
}

function drawPresetTexture(cctx, w, h, type) {
  cctx.clearRect(0,0,w,h);
  const grad = cctx.createLinearGradient(0,0,w,h);
  if (type === 'glass') {
    grad.addColorStop(0, 'rgba(210,235,255,0.80)');
    grad.addColorStop(0.5, 'rgba(250,255,255,0.95)');
    grad.addColorStop(1, 'rgba(180,220,245,0.75)');
    cctx.fillStyle = grad;
    cctx.fillRect(0,0,w,h);
    cctx.strokeStyle = 'rgba(255,255,255,.65)';
    cctx.lineWidth = 8;
    cctx.beginPath(); cctx.moveTo(w*.12, h*.88); cctx.lineTo(w*.82, h*.16); cctx.stroke();
    cctx.lineWidth = 3;
    cctx.beginPath(); cctx.moveTo(w*.22, h*.95); cctx.lineTo(w*.98, h*.25); cctx.stroke();
  } else if (type === 'linen') {
    cctx.fillStyle = '#d5c1a3';
    cctx.fillRect(0,0,w,h);
    cctx.globalAlpha = .25;
    for (let x=0;x<w;x+=8){ cctx.fillStyle = x%16===0?'#f2e6d0':'#9e8667'; cctx.fillRect(x,0,2,h); }
    for (let y=0;y<h;y+=8){ cctx.fillStyle = y%16===0?'#f2e6d0':'#9e8667'; cctx.fillRect(0,y,w,2); }
    cctx.globalAlpha = 1;
  } else if (type === 'plastic') {
    grad.addColorStop(0, '#a33f33');
    grad.addColorStop(.5, '#d76c55');
    grad.addColorStop(1, '#7f2d28');
    cctx.fillStyle = grad;
    cctx.fillRect(0,0,w,h);
    cctx.globalAlpha = .18;
    for (let y=0; y<h; y+=42) { cctx.fillStyle = '#fff'; cctx.fillRect(0,y,w,5); }
    cctx.globalAlpha = 1;
  } else {
    cctx.fillStyle = '#b84a3a';
    cctx.fillRect(0,0,w,h);
    cctx.globalAlpha = .15;
    for (let x=0; x<w; x+=22) { cctx.fillStyle = '#ffffff'; cctx.fillRect(x,0,4,h); }
    for (let y=0; y<h; y+=22) { cctx.fillStyle = '#33170f'; cctx.fillRect(0,y,w,3); }
    cctx.globalAlpha = 1;
    const g = cctx.createRadialGradient(w/2,h/2,20,w/2,h/2,w*.75);
    g.addColorStop(0,'rgba(255,255,255,.12)');
    g.addColorStop(1,'rgba(0,0,0,.12)');
    cctx.fillStyle = g;
    cctx.fillRect(0,0,w,h);
  }
}

function computeFeatherMask(mask, width, height, bbox, feather) {
  const edge = new Float32Array(mask.length);
  for (let y = bbox.minY; y <= bbox.maxY; y++) {
    for (let x = bbox.minX; x <= bbox.maxX; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      let minD = feather;
      outer: for (let dy = -feather; dy <= feather; dy++) {
        for (let dx = -feather; dx <= feather; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const d = Math.sqrt(dx*dx + dy*dy);
          if (d >= minD) continue;
          if (!mask[ny * width + nx]) {
            minD = d;
            if (minD <= 1) break outer;
          }
        }
      }
      edge[idx] = Math.max(0, Math.min(1, minD / feather));
    }
  }
  return edge;
}

function localGradient(data, width, height, x, y) {
  const x1 = Math.max(0, x - 1), x2 = Math.min(width - 1, x + 1);
  const y1 = Math.max(0, y - 1), y2 = Math.min(height - 1, y + 1);
  const lum = (xx, yy) => {
    const o = (yy * width + xx) * 4;
    return (data[o] * .299 + data[o+1] * .587 + data[o+2] * .114) / 255;
  };
  return ((lum(x2,y) - lum(x1,y)) + (lum(x,y2) - lum(x,y1))) * .5;
}

function glassHighlight(x, y, bbox) {
  const nx = (x - bbox.minX) / Math.max(1, bbox.maxX - bbox.minX);
  const ny = (y - bbox.minY) / Math.max(1, bbox.maxY - bbox.minY);
  const d = Math.abs(ny - (0.82 - nx * .68));
  return d < .035 ? (1 - d/.035) * 45 : 0;
}
function plasticGloss(x, y, bbox) {
  const nx = (x - bbox.minX) / Math.max(1, bbox.maxX - bbox.minX);
  const ny = (y - bbox.minY) / Math.max(1, bbox.maxY - bbox.minY);
  return Math.max(0, 24 * Math.sin((nx + ny) * Math.PI * 2.8));
}
function linenWeave(x, y) { return (Math.sin(x * 1.5) + Math.sin(y * 1.7)) * 3 + (pseudoNoise(x * 92821 + y * 31) - .5) * 5; }
function mod(n, m) { return ((n % m) + m) % m; }
function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))); }
function pseudoNoise(n) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

els.btnExport.addEventListener('click', () => {
  if (!workingImageData) { setStatus('No hay imagen para exportar.'); return; }
  const temp = document.createElement('canvas');
  temp.width = els.mainCanvas.width;
  temp.height = els.mainCanvas.height;
  const tctx = temp.getContext('2d');
  tctx.putImageData(workingImageData, 0, 0);
  const a = document.createElement('a');
  a.href = temp.toDataURL('image/png');
  a.download = 'mesa_mantel_reemplazado.png';
  a.click();
});
