import { drawStitchedStroke } from './textures.js';

// Submarine & Underwater hazards (Sharks, Depth Charges, Rocks)

export class Submarine {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.tilt = 0;
    this.radius = 28;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);

    // Spinning propeller
    const propH = Math.sin(time * 28) * 11;
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-36, -propH);
    ctx.lineTo(-36, propH);
    ctx.stroke();

    // Conning tower & periscope
    ctx.fillStyle = '#d99a32';
    ctx.strokeStyle = '#3b2814';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-8, -28, 18, 14, 4);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(2, -28);
    ctx.lineTo(2, -37);
    ctx.lineTo(10, -37);
    ctx.stroke();

    // Main yellow crocheted hull
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#eab344';
    ctx.fill();
    ctx.strokeStyle = '#3b2814';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Stitched hull stripe
    ctx.beginPath();
    ctx.moveTo(-26, 2);
    ctx.lineTo(26, 2);
    drawStitchedStroke(ctx, '#fff4d4', 2, [5, 4]);

    // Porthole windows
    [-12, 4, 19].forEach((px, idx) => {
      ctx.beginPath();
      ctx.arc(px, -3, idx === 2 ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#9be2f5';
      ctx.fill();
      ctx.strokeStyle = '#4a3525';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });

    ctx.restore();
  }
}

export class SharkHazard {
  constructor(x, y, speed = 175) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.speed = speed;
    this.radius = 22;
    this.hit = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(dt, time) {
    this.x -= this.speed * dt;
    this.y = this.baseY + Math.sin(time * 2.8 + this.phase) * 18;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const tailWag = Math.sin(time * 12 + this.phase) * 7;

    // Tail fin
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(44, -12 + tailWag);
    ctx.lineTo(42, 12 + tailWag);
    ctx.closePath();
    ctx.fillStyle = '#536c82';
    ctx.fill();
    ctx.strokeStyle = '#24313d';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(8, -28);
    ctx.lineTo(14, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shark body
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#68839c';
    ctx.fill();
    ctx.stroke();

    // White chalk belly + sharp teeth
    ctx.beginPath();
    ctx.ellipse(-2, 6, 22, 6, 0, 0, Math.PI);
    ctx.fillStyle = '#eef4f8';
    ctx.fill();

    // Teeth
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-24, 3);
    ctx.lineTo(-20, 8);
    ctx.lineTo(-16, 3);
    ctx.lineTo(-12, 8);
    ctx.lineTo(-8, 3);
    ctx.fill();

    // Eye
    ctx.beginPath();
    ctx.arc(-17, -4, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2229';
    ctx.fill();

    ctx.restore();
  }
}

export class DepthChargeHazard {
  // Sinking naval mine / depth charge with blinking fuse
  constructor(x, y, sinkSpeed = 52) {
    this.x = x;
    this.y = y;
    this.sinkSpeed = sinkSpeed;
    this.radius = 20;
    this.hit = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.y += this.sinkSpeed * dt;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Parachute / float line above
    ctx.strokeStyle = 'rgba(220, 240, 245, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, -45);
    ctx.stroke();
    ctx.setLineDash([]);

    // Spikes
    ctx.fillStyle = '#3f4752';
    ctx.strokeStyle = '#1e2228';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + time * 0.4;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillRect(-3, -24, 6, 8);
      ctx.strokeRect(-3, -24, 6, 8);
      ctx.restore();
    }

    // Iron felt sphere
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#4e5866';
    ctx.fill();
    ctx.stroke();

    // Blinking red warning light
    const blink = Math.sin(time * 9 + this.phase) > 0;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = blink ? '#ff5947' : '#80231a';
    ctx.fill();

    ctx.restore();
  }
}

export class RockPillar {
  // Stitched underwater cliff/rock jutting from seabed or ceiling
  constructor(x, width, height, fromTop = false, canvasHeight = 700) {
    this.x = x;
    this.width = width;
    this.height = height;
    this.fromTop = fromTop;
    this.y = fromTop ? 0 : canvasHeight - height;
    this.hitCooldown = 0;
  }

  collides(px, py, pr) {
    const left = this.x - this.width / 2;
    const right = this.x + this.width / 2;
    const top = this.y;
    const bottom = this.y + this.height;
    const cx = Math.max(left, Math.min(right, px));
    const cy = Math.max(top, Math.min(bottom, py));
    return Math.hypot(px - cx, py - cy) < pr - 3;
  }

  draw(ctx, feltPattern) {
    ctx.save();
    const left = this.x - this.width / 2;
    const right = this.x + this.width / 2;

    ctx.beginPath();
    if (this.fromTop) {
      ctx.moveTo(left, 0);
      ctx.lineTo(left + 10, this.height * 0.78);
      ctx.lineTo(this.x, this.height);
      ctx.lineTo(right - 8, this.height * 0.74);
      ctx.lineTo(right, 0);
    } else {
      const base = this.y + this.height;
      ctx.moveTo(left, base);
      ctx.lineTo(left + 12, this.y + 24);
      ctx.lineTo(this.x, this.y);
      ctx.lineTo(right - 10, this.y + 28);
      ctx.lineTo(right, base);
    }
    ctx.closePath();

    ctx.fillStyle = '#3d4f52';
    ctx.fill();
    if (feltPattern) {
      ctx.fillStyle = feltPattern;
      ctx.fill();
    }
    ctx.strokeStyle = '#1f2b2d';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawStitchedStroke(ctx, 'rgba(180, 220, 215, 0.35)', 2, [6, 5]);
    ctx.restore();
  }
}

export function getCaveBounds(worldX, height, bossCount = 1, exitHoleX = null) {
  // Winding rocky corridor between ceiling and floor
  const center =
    height * 0.52 +
    Math.sin(worldX * 0.0026) * (height * 0.16) +
    Math.cos(worldX * 0.0062) * (height * 0.07);
  const baseGap = Math.max(175, Math.min(height * 0.44, 265 - (bossCount - 1) * 18));
  const gap = baseGap + Math.sin(worldX * 0.0045) * 28;
  let ceilingY = Math.max(48, center - gap / 2);
  let floorY = Math.min(height - 38, center + gap / 2);

  if (exitHoleX !== null) {
    const dx = Math.abs(worldX - exitHoleX);
    if (dx < 82) {
      // Open a clear vertical chimney/exit hole in the ceiling!
      const openT = Math.max(0, 1 - dx / 82);
      ceilingY = ceilingY * (1 - openT * openT);
    }
    if (worldX > exitHoleX + 95) {
      // Cave ends smoothly after the exit hole
      const closeT = Math.min(1, (worldX - (exitHoleX + 95)) / 120);
      floorY = floorY * (1 - closeT) + ceilingY * closeT;
    }
  }

  return { ceilingY, floorY };
}

export const UNDERWATER_ZONES = [
  {
    name: 'Korallgrottan',
    waterTop: '#4d9aa6',
    waterMid: '#2b6777',
    waterBot: '#193d4a',
    rockTop: '#263d42',
    rockBot: '#22363a',
    dark: false,
    hasJellyfish: false,
    hasCurrents: false,
  },
  {
    name: 'Skeppsvraket',
    waterTop: '#3e7a8a',
    waterMid: '#254f5e',
    waterBot: '#172f3a',
    rockTop: '#47362b',
    rockBot: '#382920',
    dark: false,
    hasJellyfish: true,
    hasCurrents: false,
  },
  {
    name: 'Djuphavsgraven',
    waterTop: '#1c3045',
    waterMid: '#101d2e',
    waterBot: '#08101a',
    rockTop: '#16202e',
    rockBot: '#101824',
    dark: true,
    hasJellyfish: true,
    hasCurrents: true,
  },
  {
    name: 'Isgrottan',
    waterTop: '#5ca7c2',
    waterMid: '#37738f',
    waterBot: '#1c4257',
    rockTop: '#a8d5e5',
    rockBot: '#8bbcd1',
    dark: false,
    hasJellyfish: false,
    hasCurrents: true,
  },
];

export function getUnderwaterZone(bossCount) {
  const idx = Math.max(0, (bossCount - 1) % UNDERWATER_ZONES.length);
  return UNDERWATER_ZONES[idx];
}

export class JellyfishHazard {
  // Electric pulsing felt jellyfish — glows bright yellow when zapping!
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.radius = 22;
    this.hit = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  isZapping(time) {
    return Math.sin(time * 2.8 + this.phase) > 0.2;
  }

  update(dt, time) {
    this.y = this.baseY + Math.sin(time * 2.2 + this.phase) * 24;
  }

  draw(ctx, time) {
    const zap = this.isZapping(time);
    ctx.save();
    ctx.translate(this.x, this.y);

    if (zap) {
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 232, 110, 0.25)';
      ctx.fill();
    }

    // Tentacles
    ctx.strokeStyle = zap ? '#ffe878' : '#e89ec4';
    ctx.lineWidth = 2.2;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(time * 8 + i + this.phase) * 5;
      ctx.beginPath();
      ctx.moveTo(i * 5, 4);
      ctx.quadraticCurveTo(i * 5 + sway, 16, i * 5 - sway * 0.5, 26);
      ctx.stroke();
    }

    // Dome
    ctx.beginPath();
    ctx.arc(0, 4, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = zap ? '#ffd95e' : '#d678ab';
    ctx.fill();
    ctx.strokeStyle = '#5c2846';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}
