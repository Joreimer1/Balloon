import { drawStitchedStroke } from './textures.js';

// Cartoon Yorkshire Terrier ("Bella") in chalky/felt style
export function drawYorkie(ctx, x, y, time, opts = {}) {
  const { scale = 1, headOnly = false, scarf = false, tilt = 0, hat = 'bow' } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(tilt);

  const wag = Math.sin(time * 18) * 0.35;
  const earFlop = Math.sin(time * 14) * 2;

  if (!headOnly) {
    // Wagging tail
    ctx.save();
    ctx.translate(-11, 2);
    ctx.rotate(-0.6 + wag);
    ctx.strokeStyle = '#3b424d';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-8, -7);
    ctx.stroke();
    ctx.restore();

    // Fluttering red yarn scarf when flying!
    if (scarf) {
      ctx.strokeStyle = '#d95d47';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2, -3);
      ctx.quadraticCurveTo(-11, -1 + earFlop, -20, 4 - earFlop * 0.7);
      ctx.stroke();
    }

    // Steel-blue/charcoal fluffy Yorkie body
    ctx.beginPath();
    ctx.ellipse(-2, 4, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#47505c';
    ctx.fill();
    ctx.strokeStyle = '#262b33';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Little golden-tan paws
    ctx.fillStyle = '#d9a45b';
    ctx.strokeStyle = '#4a3318';
    ctx.lineWidth = 1.6;
    [[-8, 10], [-2, 11], [5, 10], [10, 9]].forEach(([px, py], i) => {
      const kick = scarf ? Math.sin(time * 22 + i * 1.5) * 2.5 : 0;
      ctx.beginPath();
      ctx.ellipse(px, py + kick, 3, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Head
  const hx = headOnly ? 0 : 7;
  const hy = headOnly ? 0 : -5;
  ctx.save();
  ctx.translate(hx, hy);

  // Perky Yorkie ears (steel-grey & tan)
  [[-6, -7, -1], [6, -7, 1]].forEach(([ex, ey, dir]) => {
    ctx.beginPath();
    ctx.moveTo(ex - 3 * dir, ey + 2);
    ctx.lineTo(ex + 2 * dir, ey - 9 + (scarf ? earFlop * 0.5 : 0));
    ctx.lineTo(ex + 5 * dir, ey + 3);
    ctx.closePath();
    ctx.fillStyle = '#535c68';
    ctx.fill();
    ctx.strokeStyle = '#262b33';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  });

  // Fluffy golden-tan face
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e0ad63';
  ctx.fill();
  ctx.strokeStyle = '#4a3318';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bella's unlocked headgear (red bow, pilot goggles at 300m+, or Santa hat at 750m+!)
  if (hat === 'santa') {
    ctx.fillStyle = '#d94136';
    ctx.strokeStyle = '#5c1812';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.quadraticCurveTo(0, -21, 9, -12);
    ctx.lineTo(6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9f0';
    ctx.fillRect(-7.5, -8, 15, 3);
    ctx.beginPath();
    ctx.arc(9, -12, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'goggles') {
    ctx.fillStyle = '#6ba3be';
    ctx.strokeStyle = '#4a3318';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-3.5, -6.5, 2.7, 0, Math.PI * 2);
    ctx.arc(3.5, -6.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#d95d47';
    ctx.beginPath();
    ctx.arc(-2, -8, 2.5, 0, Math.PI * 2);
    ctx.arc(2, -8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shiny dark eyes
  ctx.fillStyle = '#1f1916';
  ctx.beginPath();
  ctx.arc(-3, -1, 1.7, 0, Math.PI * 2);
  ctx.arc(3, -1, 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Eye sparkles
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3.5, -1.6, 0.6, 0, Math.PI * 2);
  ctx.arc(2.5, -1.6, 0.6, 0, Math.PI * 2);
  ctx.fill();

  // Little black button nose
  ctx.fillStyle = '#1f1916';
  ctx.beginPath();
  ctx.ellipse(0, 1.8, 2, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy pink tongue
  ctx.fillStyle = '#f28599';
  ctx.beginPath();
  ctx.arc(0, 4.3, 1.7, 0, Math.PI);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

export class Balloon {
  constructor(x, y, stats) {
    this.x = x;
    this.y = y;
    this.vx = stats.baseSpeed;
    this.vy = 0;
    this.stats = stats;

    this.fuel = stats.maxFuel;
    this.hp = stats.maxHp;

    this.envelopeRadius = 34;
    this.burnerActive = false;
    this.tilt = 0;
    this.invulnTimer = 0;
    this.leakTimer = 0;
    this.patchPulse = 0;
    this.hasPilot = true;
    this.hat = 'bow';
    this.upgradeTier = 0;
  }

  getEnvelopeCenter() {
    return { x: this.x, y: this.y - 16 };
  }

  draw(ctx, knitPattern, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);

    // Invulnerability blink
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }

    // Ropes from envelope to basket
    ctx.strokeStyle = '#6c523e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 12);
    ctx.lineTo(-11, 34);
    ctx.moveTo(16, 12);
    ctx.lineTo(11, 34);
    ctx.moveTo(-6, 15);
    ctx.lineTo(-5, 34);
    ctx.moveTo(6, 15);
    ctx.lineTo(5, 34);
    ctx.stroke();

    // Burner flame (scales visually with burner/upgrade tier!)
    if (this.burnerActive && this.fuel > 0) {
      const flicker = Math.sin(time * 38) * 3;
      const boostH = Math.min(8, this.upgradeTier * 1.4);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-7 - boostH * 0.25, 24);
      ctx.quadraticCurveTo(0, 4 - boostH + flicker, 7 + boostH * 0.25, 24);
      ctx.closePath();
      ctx.fillStyle = this.upgradeTier >= 4 ? '#ff7733' : '#f28b30';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-4, 24);
      ctx.quadraticCurveTo(0, 11 - boostH * 0.5 + flicker * 0.6, 4, 24);
      ctx.closePath();
      ctx.fillStyle = this.upgradeTier >= 4 ? '#fff3a8' : '#ffe588';
      ctx.fill();
      ctx.restore();
    }

    // Bella peeking happily out of the basket!
    if (this.hasPilot) {
      drawYorkie(ctx, 0, 31, time, { scale: 0.92, headOnly: true, hat: this.hat });
    }

    // Crocheted / knitted basket
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-14, 34, 28, 19, 5);
    ctx.fillStyle = '#b98552';
    ctx.fill();
    if (knitPattern) {
      ctx.fillStyle = knitPattern;
      ctx.fill();
    }
    ctx.strokeStyle = '#4a3321';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Basket rim stitch
    ctx.beginPath();
    ctx.moveTo(-14, 39);
    ctx.lineTo(14, 39);
    drawStitchedStroke(ctx, '#f5e6cc', 1.8, [4, 3]);
    ctx.restore();

    // Balloon envelope (patchwork felt teardrop)
    const traceEnvelope = () => {
      ctx.beginPath();
      ctx.moveTo(-14, 14);
      ctx.bezierCurveTo(-38, 0, -40, -48, 0, -54);
      ctx.bezierCurveTo(40, -48, 38, 0, 14, 14);
      ctx.closePath();
    };

    ctx.save();
    traceEnvelope();

    // Base terracotta felt
    ctx.fillStyle = '#d95d47';
    ctx.fill();

    // Clip to envelope for patchwork stripes & knit texture
    ctx.save();
    ctx.clip();

    // Center cream/gold knitted stripe
    ctx.beginPath();
    ctx.ellipse(0, -20, 15, 36, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e7b455';
    ctx.fill();

    // Top sage cap
    ctx.beginPath();
    ctx.ellipse(0, -46, 32, 16, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6d9475';
    ctx.fill();

    // Knit texture overlay
    if (knitPattern) {
      ctx.fillStyle = knitPattern;
      ctx.fillRect(-45, -60, 90, 80);
    }

    // Chalky highlight on left side
    ctx.beginPath();
    ctx.ellipse(-18, -26, 7, 18, 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.22)';
    ctx.fill();

    ctx.restore();

    // Envelope chalky outline + blanket stitch
    traceEnvelope();
    ctx.strokeStyle = '#3b2e26';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Vertical yarn seam stitches
    ctx.beginPath();
    ctx.moveTo(-11, 13);
    ctx.quadraticCurveTo(-20, -22, 0, -53);
    ctx.moveTo(11, 13);
    ctx.quadraticCurveTo(20, -22, 0, -53);
    drawStitchedStroke(ctx, 'rgba(255, 246, 228, 0.72)', 1.8, [5, 4]);

    // Little stitched patch if damaged below 65%
    if (this.hp < this.stats.maxHp * 0.65) {
      ctx.save();
      ctx.translate(12, -22);
      ctx.rotate(0.2);
      ctx.fillStyle = '#f2e6cf';
      ctx.strokeStyle = '#5a4332';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-6, -5, 12, 10);
      ctx.strokeRect(-6, -5, 12, 10);
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(4, 3);
      ctx.moveTo(4, -3);
      ctx.lineTo(-4, 3);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }
}

export class BirdHazard {
  constructor(x, y, speed, swoopAmp = 18) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.speed = speed;
    this.swoopAmp = swoopAmp;
    this.phase = Math.random() * Math.PI * 2;
    this.radius = 16;
    this.hit = false;
  }

  update(dt, time) {
    this.x -= this.speed * dt;
    this.y = this.baseY + Math.sin(time * 3.2 + this.phase) * this.swoopAmp;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const flap = Math.sin(time * 14 + this.phase) * 9;

    // Sharp beak pointing left toward the player
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(-27, 2);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fillStyle = '#f0a830';
    ctx.fill();
    ctx.strokeStyle = '#3b2e26';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Felt bird body
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 10, -0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#4e6378';
    ctx.fill();
    ctx.strokeStyle = '#2d3742';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Wing
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(4, -14 + flap, 11, -1);
    ctx.closePath();
    ctx.fillStyle = '#6f879e';
    ctx.fill();
    ctx.stroke();

    // Stitched belly highlight
    ctx.beginPath();
    ctx.arc(0, 3, 8, 0.2, Math.PI - 0.2);
    drawStitchedStroke(ctx, 'rgba(244, 236, 220, 0.7)', 1.6, [3, 3]);

    // Eye
    ctx.beginPath();
    ctx.arc(-8, -3, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9ee';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-8.6, -3, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = '#1f1b18';
    ctx.fill();

    ctx.restore();
  }
}

export class WeatherZone {
  // type: 'rain' | 'hail' | 'cold'
  constructor(x, y, width, height, type) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.type = type;
    this.seed = Math.random() * 100;
  }

  contains(px, py) {
    return (
      px >= this.x - this.width / 2 &&
      px <= this.x + this.width / 2 &&
      py >= this.y &&
      py <= this.y + this.height
    );
  }

  draw(ctx, time) {
    ctx.save();
    const left = this.x - this.width / 2;

    if (this.type === 'cold') {
      // Icy upward draft column
      const grad = ctx.createLinearGradient(0, this.y + this.height, 0, this.y);
      grad.addColorStop(0, 'rgba(162, 228, 246, 0.04)');
      grad.addColorStop(0.5, 'rgba(162, 228, 246, 0.22)');
      grad.addColorStop(1, 'rgba(220, 248, 255, 0.06)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(left, this.y, this.width, this.height, 26);
      ctx.fill();

      ctx.strokeStyle = 'rgba(225, 250, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.stroke();

      // Rising chalk swirls & snowflakes
      ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        const progress = ((time * 0.55 + i * 0.17 + this.seed) % 1);
        const sy = this.y + this.height - progress * this.height;
        const sx = this.x + Math.sin(progress * 8 + i) * (this.width * 0.3);
        ctx.strokeStyle = `rgba(240, 252, 255, ${0.7 * (1 - Math.abs(progress - 0.5) * 1.6)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 10);
        ctx.lineTo(sx, sy - 10);
        ctx.moveTo(sx - 5, sy - 4);
        ctx.lineTo(sx, sy - 10);
        ctx.lineTo(sx + 5, sy - 4);
        ctx.stroke();
      }
    } else {
      // Rain or Hail cloud + falling precipitation
      const isHail = this.type === 'hail';
      const cloudY = this.y + 18;

      // Column tint
      ctx.fillStyle = isHail ? 'rgba(78, 92, 118, 0.16)' : 'rgba(92, 124, 152, 0.13)';
      ctx.fillRect(left + 12, cloudY, this.width - 24, this.height - 18);

      // Falling streaks
      const count = isHail ? 14 : 18;
      for (let i = 0; i < count; i++) {
        const p = ((time * (isHail ? 1.55 : 1.25) + i * 0.21 + this.seed) % 1);
        const dx = left + 16 + ((i * 37) % Math.max(20, this.width - 32));
        const dy = cloudY + 12 + p * (this.height - 30);

        if (isHail) {
          ctx.beginPath();
          ctx.arc(dx, dy, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#eef6ff';
          ctx.fill();
          ctx.strokeStyle = '#536880';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(210, 232, 248, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(dx, dy);
          ctx.lineTo(dx - 4, dy + 13);
          ctx.stroke();
        }
      }

      // Stitched storm cloud on top
      ctx.fillStyle = isHail ? '#556378' : '#6c8299';
      ctx.strokeStyle = '#313b47';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const r = this.width * 0.24;
      ctx.arc(this.x - r * 0.9, cloudY, r * 0.75, 0, Math.PI * 2);
      ctx.arc(this.x, cloudY - 10, r * 0.95, 0, Math.PI * 2);
      ctx.arc(this.x + r * 0.9, cloudY, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
      drawStitchedStroke(ctx, 'rgba(240, 244, 250, 0.5)', 2, [5, 4]);
    }

    ctx.restore();
  }
}

export class FuelPickup {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.radius = 20;
    this.collected = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(time) {
    this.y = this.baseY + Math.sin(time * 2.5 + this.phase) * 9;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Tiny felt parachute
    ctx.strokeStyle = '#5a4332';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.lineTo(-5, -4);
    ctx.moveTo(14, -18);
    ctx.lineTo(5, -4);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -18, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#f2e6cf';
    ctx.fill();
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Red fuel canister
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 24, 5);
    ctx.fillStyle = '#d95d47';
    ctx.fill();
    ctx.strokeStyle = '#3b241c';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Handle & cap
    ctx.fillStyle = '#dfa23b';
    ctx.fillRect(-5, -8, 10, 4);

    // Chalky fuel drop icon
    ctx.beginPath();
    ctx.arc(0, 9, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff5dc';
    ctx.fill();

    ctx.restore();
  }
}

export class CoinPickup {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 13;
    this.collected = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  draw(ctx, time) {
    const bob = Math.sin(time * 3.5 + this.phase) * 4;
    ctx.save();
    ctx.translate(this.x, this.y + bob);

    // Crocheted button / yarn coin
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#e5aa42';
    ctx.fill();
    ctx.strokeStyle = '#6b4714';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner button ring
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    drawStitchedStroke(ctx, '#fff6dc', 1.4, [3, 2]);

    // 4 button holes
    ctx.fillStyle = '#6b4714';
    [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(([hx, hy]) => {
      ctx.beginPath();
      ctx.arc(hx, hy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }
}


export class ThistleHazard {
  // Spiky wind-borne felt burr/thistle that tears balloon fabric
  constructor(x, y, speed = 75, bobAmp = 26) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.speed = speed;
    this.bobAmp = bobAmp;
    this.phase = Math.random() * Math.PI * 2;
    this.radius = 19;
    this.hit = false;
  }

  update(dt, time) {
    this.x -= this.speed * dt;
    this.y = this.baseY + Math.sin(time * 2.4 + this.phase) * this.bobAmp;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(time * 1.4 + this.phase);

    // 8 spiky thorns
    ctx.fillStyle = '#d95d47';
    ctx.strokeStyle = '#3b241c';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(0, -23);
      ctx.lineTo(4, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Center stitched felt core
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#7c4d6b';
    ctx.fill();
    ctx.strokeStyle = '#361f2e';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    drawStitchedStroke(ctx, '#f4e6d2', 1.5, [3, 3]);

    ctx.restore();
  }
}

export class LightningCloud {
  // Storm cloud that charges up and strikes downward with a chalk lightning bolt
  constructor(x, y, width = 150, boltHeight = 320) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.boltHeight = boltHeight;
    this.timer = Math.random() * 1.6;
    this.cycle = 3.2; // 0..1.7 idle, 1.7..2.85 charging, 2.85..3.2 strike
    this.hasHitThisStrike = false;
  }

  update(dt) {
    const prev = this.timer;
    this.timer = (this.timer + dt) % this.cycle;
    if (this.timer < prev) {
      this.hasHitThisStrike = false;
    }
  }

  isCharging() {
    return this.timer >= 1.7 && this.timer < 2.85;
  }

  isStriking() {
    return this.timer >= 2.85;
  }

  hitsPoint(px, py) {
    if (!this.isStriking()) return false;
    return (
      Math.abs(px - this.x) < 34 &&
      py >= this.y + 10 &&
      py <= this.y + this.boltHeight
    );
  }

  draw(ctx, time) {
    ctx.save();
    const charging = this.isCharging();
    const striking = this.isStriking();

    // Telegraph warning line when charging
    if (charging) {
      const pulse = 0.35 + Math.sin(time * 28) * 0.25;
      ctx.strokeStyle = `rgba(255, 224, 102, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + 20);
      ctx.lineTo(this.x, this.y + this.boltHeight);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active lightning bolt
    if (striking) {
      ctx.strokeStyle = '#ffe97d';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + 18);
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const sy = this.y + 18 + (i / steps) * (this.boltHeight - 18);
        const sx = this.x + (i % 2 === 0 ? -16 : 16);
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Dark thundercloud
    const r = this.width * 0.24;
    ctx.fillStyle = charging ? '#4d4c66' : '#3d4454';
    ctx.strokeStyle = '#232733';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.x - r * 0.95, this.y, r * 0.78, 0, Math.PI * 2);
    ctx.arc(this.x, this.y - 10, r, 0, Math.PI * 2);
    ctx.arc(this.x + r * 0.95, this.y, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    drawStitchedStroke(
      ctx,
      charging ? 'rgba(255, 226, 110, 0.85)' : 'rgba(210, 218, 235, 0.45)',
      2,
      [5, 4]
    );

    ctx.restore();
  }
}

export class WindGust {
  // Horizontal wind stream (headwind or tailwind)
  constructor(x, y, width = 210, height = 105, dir = -1) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.dir = dir; // -1 = headwind (pushes left), +1 = tailwind (pushes right)
  }

  contains(px, py) {
    return (
      px >= this.x - this.width / 2 &&
      px <= this.x + this.width / 2 &&
      py >= this.y - this.height / 2 &&
      py <= this.y + this.height / 2
    );
  }

  draw(ctx, time) {
    ctx.save();
    const left = this.x - this.width / 2;
    const top = this.y - this.height / 2;
    const isTail = this.dir > 0;

    ctx.fillStyle = isTail ? 'rgba(130, 214, 175, 0.12)' : 'rgba(235, 224, 200, 0.14)';
    ctx.beginPath();
    ctx.roundRect(left, top, this.width, this.height, 22);
    ctx.fill();

    // Animated chalky wind ribbons
    for (let i = 0; i < 4; i++) {
      const ry = top + 18 + i * ((this.height - 36) / 3);
      const offset = ((time * 120 * this.dir + i * 45) % this.width + this.width) % this.width;
      const sx = left + offset;
      const len = 34;

      ctx.strokeStyle = isTail ? 'rgba(195, 245, 220, 0.75)' : 'rgba(255, 248, 232, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(sx - len * 0.5, ry);
      ctx.lineTo(sx + len * 0.5, ry);
      ctx.stroke();

      // Arrowhead showing wind direction
      ctx.setLineDash([]);
      const tipX = sx + (this.dir > 0 ? len * 0.5 : -len * 0.5);
      ctx.beginPath();
      ctx.moveTo(tipX - this.dir * 6, ry - 4);
      ctx.lineTo(tipX, ry);
      ctx.lineTo(tipX - this.dir * 6, ry + 4);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#fff7e0') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 1.15;
    this.maxLife = 1.15;
  }

  update(dt) {
    this.y -= 38 * dt;
    this.life -= dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(42, 32, 24, 0.78)';
    ctx.lineWidth = 4;
    ctx.strokeText(this.text, this.x, this.y);
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}


export class HawkHazard {
  // Fast diving predator bird that swoops diagonally when approaching the balloon
  constructor(x, y, speed = 220) {
    this.x = x;
    this.y = y;
    this.speed = speed;
    this.vy = 0;
    this.diving = false;
    this.radius = 18;
    this.hit = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(dt, targetY, targetX) {
    this.x -= this.speed * dt;
    if (!this.diving && this.x - targetX < 360 && this.x > targetX) {
      this.diving = true;
      const dy = targetY - this.y;
      this.vy = Math.max(-210, Math.min(230, dy * 1.15));
    }
    if (this.diving) {
      this.y += this.vy * dt;
    }
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const tilt = this.diving ? Math.atan2(this.vy, -this.speed) + Math.PI : 0;
    ctx.rotate(Math.max(-0.45, Math.min(0.45, tilt)));
    const flap = Math.sin(time * 20 + this.phase) * 11;

    // Sharp hooked beak
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(-30, 3);
    ctx.lineTo(-16, 7);
    ctx.closePath();
    ctx.fillStyle = '#e59226';
    ctx.fill();
    ctx.strokeStyle = '#331d14';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Hawk body (rusty brown felt)
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8b4232';
    ctx.fill();
    ctx.strokeStyle = '#3b1c14';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Swept wings
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.quadraticCurveTo(6, -18 + flap, 15, -2);
    ctx.closePath();
    ctx.fillStyle = '#a85742';
    ctx.fill();
    ctx.stroke();

    // Fierce eye
    ctx.beginPath();
    ctx.arc(-9, -3, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe588';
    ctx.fill();

    ctx.restore();
  }
}

export class EmberHazard {
  // Rising hot ember/spark from below that burns fabric
  constructor(x, y, vy = -115, vx = -45) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = 14;
    this.hit = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(dt, time) {
    this.x += (this.vx + Math.sin(time * 4 + this.phase) * 25) * dt;
    this.y += this.vy * dt;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const pulse = 1 + Math.sin(time * 16 + this.phase) * 0.14;
    ctx.scale(pulse, pulse);

    // Outer glow
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(242, 110, 48, 0.28)';
    ctx.fill();

    // Flame teardrop
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(13, 0, 0, 13);
    ctx.quadraticCurveTo(-13, 0, 0, -16);
    ctx.fillStyle = '#eb6b34';
    ctx.fill();
    ctx.strokeStyle = '#4a1d10';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe680';
    ctx.fill();

    ctx.restore();
  }
}

export class IcicleDrop {
  // Heavy chalk-white icicle that telegraphs then drops straight down
  constructor(x, startY) {
    this.x = x;
    this.y = startY;
    this.vy = 0;
    this.waitTimer = 0.85;
    this.radius = 16;
    this.hit = false;
    this.falling = false;
  }

  update(dt, triggerX) {
    if (!this.falling) {
      if (this.x - triggerX < 280) {
        this.waitTimer -= dt;
        if (this.waitTimer <= 0) {
          this.falling = true;
        }
      }
    } else {
      this.vy = Math.min(380, this.vy + 460 * dt);
      this.y += this.vy * dt;
    }
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);

    if (!this.falling && this.waitTimer < 0.85) {
      // Shaking warning
      ctx.translate(Math.sin(time * 45) * 2.5, 0);
      ctx.strokeStyle = 'rgba(210, 245, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(0, 140);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Icicle spear
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(10, -18);
    ctx.lineTo(0, 22);
    ctx.closePath();
    ctx.fillStyle = '#dff5ff';
    ctx.fill();
    ctx.strokeStyle = '#5d84a1';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawStitchedStroke(ctx, 'rgba(255, 255, 255, 0.85)', 1.5, [4, 3]);
    ctx.restore();
  }
}

export class WebTrap {
  // Floating sticky crocheted yarn web that slows the balloon down
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 28;
    this.hit = false;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.fillStyle = 'rgba(248, 244, 236, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(248, 244, 236, 0.82)';
    ctx.lineWidth = 1.8;

    // Radial spokes
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * this.radius, Math.sin(ang) * this.radius);
      ctx.stroke();
    }

    // Concentric web rings
    [10, 19, 27].forEach((r) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.restore();
  }
}


export class SuperCoinPickup {
  // High-value golden star button (+5 coins!) placed in risk/reward spots
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 16;
    this.collected = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  draw(ctx, time) {
    const bob = Math.sin(time * 4 + this.phase) * 5;
    ctx.save();
    ctx.translate(this.x, this.y + bob);
    ctx.rotate(Math.sin(time * 2 + this.phase) * 0.2);

    // Glow
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 224, 102, 0.25)';
    ctx.fill();

    // 5-point stitched golden star
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 15 : 7;
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const sx = Math.cos(ang) * r;
      const sy = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd54f';
    ctx.fill();
    ctx.strokeStyle = '#7a4d0e';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}

export class PatchPickup {
  // Stitched felt repair patch (+18 fabric HP)
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 16;
    this.collected = false;
    this.phase = Math.random() * Math.PI * 2;
  }

  draw(ctx, time) {
    const bob = Math.sin(time * 3 + this.phase) * 5;
    ctx.save();
    ctx.translate(this.x, this.y + bob);

    ctx.beginPath();
    ctx.roundRect(-13, -11, 26, 22, 5);
    ctx.fillStyle = '#7db585';
    ctx.fill();
    ctx.strokeStyle = '#2d5233';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    drawStitchedStroke(ctx, '#f2faef', 1.6, [4, 3]);

    // Plus cross
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2.5, -6, 5, 12);
    ctx.fillRect(-6, -2.5, 12, 5);

    ctx.restore();
  }
}
