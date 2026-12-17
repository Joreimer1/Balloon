// Procedural chalk & crocheted-felt texture helpers

export function createFeltPattern(ctx) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');

  const img = octx.createImageData(size, size);
  const d = img.data;

  // Deterministic pseudo-random fiber grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < d.length; i += 4) {
    const v = rand();
    if (v > 0.65) {
      d[i] = 255;
      d[i + 1] = 248;
      d[i + 2] = 235;
      d[i + 3] = 14;
    } else if (v < 0.3) {
      d[i] = 45;
      d[i + 1] = 35;
      d[i + 2] = 28;
      d[i + 3] = 14;
    } else {
      d[i + 3] = 0;
    }
  }
  octx.putImageData(img, 0, 0);

  // Subtle diagonal felt fibers
  octx.strokeStyle = 'rgba(255, 250, 240, 0.08)';
  octx.lineWidth = 1;
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 8;
    const ang = rand() * Math.PI * 2;
    octx.beginPath();
    octx.moveTo(x, y);
    octx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    octx.stroke();
  }

  return ctx.createPattern(off, 'repeat');
}

export function createFeltDataUrl() {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const d = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < d.length; i += 4) {
    const v = rand();
    if (v > 0.65) {
      d[i] = 255; d[i + 1] = 248; d[i + 2] = 235; d[i + 3] = 13;
    } else if (v < 0.3) {
      d[i] = 45; d[i + 1] = 35; d[i + 2] = 28; d[i + 3] = 13;
    } else {
      d[i + 3] = 0;
    }
  }
  octx.putImageData(img, 0, 0);
  return off.toDataURL();
}

export function createKnitPattern(ctx) {
  const w = 16;
  const h = 14;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');

  // Subtle V-shaped knit stitch
  octx.strokeStyle = 'rgba(255, 252, 245, 0.16)';
  octx.lineWidth = 1.6;
  octx.lineCap = 'round';
  octx.beginPath();
  octx.moveTo(3, 3);
  octx.lineTo(8, 10);
  octx.lineTo(13, 3);
  octx.stroke();

  octx.strokeStyle = 'rgba(40, 28, 20, 0.10)';
  octx.beginPath();
  octx.moveTo(3, 5);
  octx.lineTo(8, 12);
  octx.lineTo(13, 5);
  octx.stroke();

  return ctx.createPattern(off, 'repeat');
}

export function drawStitchedStroke(ctx, color = 'rgba(255, 248, 232, 0.72)', width = 2, dash = [6, 5]) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

export function drawChalkCircle(ctx, x, y, r, fill, stroke = 'rgba(55, 42, 34, 0.45)') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
  }
  ctx.restore();
}
