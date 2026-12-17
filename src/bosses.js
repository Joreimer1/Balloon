import { drawStitchedStroke } from './textures.js';

// Escalating Bosses with Mario-style stomp (jump on top) & push/knockback mechanics

export class BaseBoss {
  constructor(x, y, tier, name, maxHp) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.tier = tier;
    this.name = name;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.radius = 48;
    this.hurtTimer = 0;
    this.stunTimer = 0;
    this.entered = false;
    this.defeated = false;
    this.phase = 0;
  }

  takeDamage(amount, pushVx = 0, pushVy = 0) {
    if (this.hurtTimer > 0 || this.defeated) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTimer = 0.65;
    this.vx += pushVx;
    this.vy += pushVy;
    if (this.hp <= 0) {
      this.defeated = true;
    }
    return true;
  }

  canStomp() {
    return true;
  }
}

// Boss 1: Giant Crowned Bird — dashes horizontally and fires feather-birds
export class GiantBirdBoss extends BaseBoss {
  constructor(x, y, tier) {
    const maxHp = 6 + (tier - 1) * 3;
    super(x, y, tier, tier > 1 ? `Kung Kråka Mk.${tier}` : 'Kung Kråka', maxHp);
    this.radius = 50;
    this.state = 'patrol'; // 'patrol' | 'telegraph' | 'dash' | 'recover'
    this.stateTimer = 2.0;
    this.dashDir = -1;
  }

  update(dt, time, arenaLeft, arenaRight, groundY, playerX, playerY, spawnProjectile) {
    this.phase = time;
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.85, dt * 6);
      this.vy *= Math.pow(0.85, dt * 6);
      return;
    }

    const targetRight = arenaRight - 130;
    if (!this.entered) {
      this.x += (targetRight - this.x) * Math.min(1, dt * 3);
      if (Math.abs(this.x - targetRight) < 12) this.entered = true;
      return;
    }

    const speedMult = 1 + (this.tier - 1) * 0.16;
    this.stateTimer -= dt;

    if (this.state === 'patrol') {
      const midX = (arenaLeft + arenaRight) / 2;
      const spanX = (arenaRight - arenaLeft) * 0.32;
      const homeX = midX + Math.sin(time * 0.95) * spanX;
      this.x += (homeX - this.x) * Math.min(1, dt * 2.2) + this.vx * dt;
      this.vx *= Math.pow(0.88, dt * 6);
      const midY = groundY * 0.54;
      const targetY = Math.max(groundY * 0.28, Math.min(groundY - 95, midY + Math.sin(time * 2.1) * (groundY * 0.24)));
      this.y += (targetY - this.y) * Math.min(1, dt * 2.4);

      if (this.stateTimer <= 0) {
        this.state = 'telegraph';
        this.stateTimer = Math.max(0.55, 0.95 - (this.tier - 1) * 0.1);
        this.dashDir = playerX < this.x ? -1 : 1;
      }
    } else if (this.state === 'telegraph') {
      // Shake & aim before dashing
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.state = 'dash';
        this.stateTimer = 0.9;
        this.vx = this.dashDir * 390 * speedMult;
        // Fire mini feathers at higher tiers or on dash start
        if (spawnProjectile) {
          spawnProjectile(this.x - 30, this.y + 10, -210 * speedMult, -45);
          if (this.tier >= 2) {
            spawnProjectile(this.x - 30, this.y - 18, -220 * speedMult, 55);
          }
        }
      }
    } else if (this.state === 'dash') {
      this.x += this.vx * dt;
      // Gently steer toward player's altitude during dash so ceiling-camping isn't safe
      if (typeof playerY === 'number') {
        this.y += Math.max(-130, Math.min(130, (playerY - this.y) * 1.4)) * dt;
      }
      if (this.x < arenaLeft + 85) {
        this.x = arenaLeft + 85;
        this.vx = 90;
        this.state = 'recover';
        this.stateTimer = 1.1;
      } else if (this.x > arenaRight - 85) {
        this.x = arenaRight - 85;
        this.vx = -90;
        this.state = 'recover';
        this.stateTimer = 1.1;
      } else if (this.stateTimer <= 0) {
        this.state = 'recover';
        this.stateTimer = 1.0;
      }
    } else if (this.state === 'recover') {
      this.x += this.vx * dt;
      this.vx *= Math.pow(0.85, dt * 6);
      if (this.stateTimer <= 0) {
        this.state = 'patrol';
        this.stateTimer = Math.max(1.2, 2.1 - (this.tier - 1) * 0.15);
      }
    }

    this.y = Math.max(76, Math.min(groundY - 90, this.y));
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }
    if (this.state === 'telegraph') {
      ctx.translate(Math.sin(time * 50) * 4, 0);
    }

    const flap = Math.sin(time * 12) * 18;

    // Giant sharp beak (facing left)
    ctx.beginPath();
    ctx.moveTo(-36, -6);
    ctx.lineTo(-70, 6);
    ctx.lineTo(-36, 18);
    ctx.closePath();
    ctx.fillStyle = '#f0a830';
    ctx.fill();
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Felt body
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 32, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3d4f63';
    ctx.fill();
    ctx.strokeStyle = '#222b36';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Wing
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.quadraticCurveTo(10, -40 + flap, 36, -4);
    ctx.closePath();
    ctx.fillStyle = '#5c738c';
    ctx.fill();
    ctx.stroke();

    // Stitched belly
    ctx.beginPath();
    ctx.arc(0, 8, 24, 0.2, Math.PI - 0.2);
    drawStitchedStroke(ctx, 'rgba(244, 236, 220, 0.75)', 2, [5, 4]);

    // Little golden felt crown (stomp target!)
    ctx.save();
    ctx.translate(-4, -34);
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.lineTo(-16, -10);
    ctx.lineTo(-5, -2);
    ctx.lineTo(0, -13);
    ctx.lineTo(5, -2);
    ctx.lineTo(16, -10);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fillStyle = '#eab344';
    ctx.fill();
    ctx.strokeStyle = '#6b4714';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Angry eye
    ctx.beginPath();
    ctx.arc(-20, -8, 6, 0, Math.PI * 2);
    ctx.fillStyle = this.state === 'telegraph' ? '#ffe066' : '#fff8e8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-22, -8, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#1f1b18';
    ctx.fill();

    ctx.restore();
  }
}

// Boss 2: Storm Golem — hovers, drops hail & lightning, vulnerable to stomps & wall-pushes
export class StormGolemBoss extends BaseBoss {
  constructor(x, y, tier) {
    const maxHp = 7 + (tier - 1) * 3;
    super(x, y, tier, tier > 1 ? `Stormjätten Mk.${tier}` : 'Stormjätten', maxHp);
    this.radius = 54;
    this.attackTimer = 1.8;
    this.lightningTimer = 0;
    this.lightningActive = false;
  }

  update(dt, time, arenaLeft, arenaRight, groundY, playerX, playerY, spawnProjectile) {
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
    }

    const targetX = arenaRight - 170;
    if (!this.entered) {
      this.x += (targetX - this.x) * Math.min(1, dt * 2.8);
      if (Math.abs(this.x - targetX) < 12) this.entered = true;
      return;
    }

    const speedMult = 1 + (this.tier - 1) * 0.15;
    // Float & drift toward player X slowly, while keeping knockback velocity
    const desiredX = Math.max(arenaLeft + 110, Math.min(arenaRight - 110, playerX + Math.sin(time * 0.9) * 180));
    this.vx += (desiredX - this.x) * 0.9 * dt;
    this.vx *= Math.pow(0.9, dt * 5);
    this.x += this.vx * dt;

    // Wall-bump bonus: if pushed hard into arena wall, take 1 stun damage!
    if (this.x <= arenaLeft + 70 && this.vx < -140) {
      this.x = arenaLeft + 70;
      this.vx = 110;
      this.takeDamage(1, 0, 0);
    } else if (this.x >= arenaRight - 70 && this.vx > 140) {
      this.x = arenaRight - 70;
      this.vx = -110;
      this.takeDamage(1, 0, 0);
    }

    const baseHover = groundY * 0.52;
    const hoverY = Math.max(groundY * 0.28, Math.min(groundY - 120, baseHover + Math.sin(time * 1.7) * (groundY * 0.22)));
    this.y += (hoverY - this.y) * Math.min(1, dt * 2.5) + this.vy * dt;
    this.vy *= Math.pow(0.85, dt * 6);
    this.y = Math.max(80, Math.min(groundY - 150, this.y));

    this.attackTimer -= dt * speedMult;
    if (this.attackTimer <= 0) {
      this.attackTimer = 2.4;
      if (spawnProjectile) {
        // Drop a spread of hailstones
        for (let i = -1; i <= 1; i++) {
          spawnProjectile(this.x + i * 28, this.y + 34, i * 65 - 40, 170 * speedMult);
        }
      }
      this.lightningTimer = 1.05;
    }

    if (this.lightningTimer > 0) {
      this.lightningTimer -= dt;
      this.lightningActive = this.lightningTimer <= 0.25;
    } else {
      this.lightningActive = false;
    }
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }

    // Lightning strike under golem
    if (this.lightningTimer > 0.25) {
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.5)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(0, 35);
      ctx.lineTo(0, 340);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (this.lightningActive) {
      ctx.strokeStyle = '#ffe97d';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 35);
      for (let i = 1; i <= 6; i++) {
        ctx.lineTo(i % 2 === 0 ? -18 : 18, 35 + i * 50);
      }
      ctx.stroke();
    }

    // Fluffy stitched storm cloud body
    ctx.fillStyle = '#48566b';
    ctx.strokeStyle = '#252d3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-34, 6, 28, 0, Math.PI * 2);
    ctx.arc(0, -14, 38, 0, Math.PI * 2);
    ctx.arc(34, 6, 28, 0, Math.PI * 2);
    ctx.arc(0, 14, 30, 0, Math.PI * 2);
    ctx.fill();
    drawStitchedStroke(ctx, 'rgba(220, 232, 248, 0.55)', 2.2, [6, 5]);

    // Glowing eyes
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(-14, 0, 5, 0, Math.PI * 2);
    ctx.arc(14, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// Boss 3: Spiky Thistle King — alternates spiky/vulnerable states & bounces
export class SpikyKingBoss extends BaseBoss {
  constructor(x, y, tier) {
    const maxHp = 8 + (tier - 1) * 3;
    super(x, y, tier, tier > 1 ? `Tistelkungen Mk.${tier}` : 'Tistelkungen', maxHp);
    this.radius = 48;
    this.spiky = true;
    this.cycleTimer = 3.0;
    this.vx = -150;
    this.vy = 110;
  }

  canStomp() {
    return !this.spiky;
  }

  update(dt, time, arenaLeft, arenaRight, groundY) {
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);

    if (!this.entered) {
      const targetX = arenaRight - 140;
      this.x += (targetX - this.x) * Math.min(1, dt * 3);
      if (Math.abs(this.x - targetX) < 14) this.entered = true;
      return;
    }

    this.cycleTimer -= dt;
    if (this.cycleTimer <= 0) {
      this.spiky = !this.spiky;
      this.cycleTimer = this.spiky ? 2.8 : 2.6;
    }

    const speedMult = 1 + (this.tier - 1) * 0.14;
    this.x += this.vx * speedMult * dt;
    this.y += this.vy * speedMult * dt;

    if (this.x < arenaLeft + 75) {
      this.x = arenaLeft + 75;
      this.vx = Math.abs(this.vx);
    } else if (this.x > arenaRight - 75) {
      this.x = arenaRight - 75;
      this.vx = -Math.abs(this.vx);
    }

    if (this.y < 76) {
      this.y = 76;
      this.vy = Math.abs(this.vy);
    } else if (this.y > groundY - 85) {
      this.y = groundY - 85;
      this.vy = -Math.abs(this.vy);
    }
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }

    ctx.save();
    ctx.rotate(time * (this.spiky ? 1.8 : 0.4));

    if (this.spiky) {
      ctx.fillStyle = '#d95d47';
      ctx.strokeStyle = '#3b241c';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-8, -32);
        ctx.lineTo(0, -58);
        ctx.lineTo(8, -32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fillStyle = this.spiky ? '#7c4d6b' : '#967aa1';
    ctx.fill();
    ctx.strokeStyle = '#361f2e';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawStitchedStroke(ctx, '#f4e6d2', 2, [5, 4]);
    ctx.restore();

    // Eyes (dizzy X when vulnerable, fierce when spiky)
    ctx.strokeStyle = '#fff5e0';
    ctx.fillStyle = '#fff5e0';
    ctx.lineWidth = 2.5;
    if (this.spiky) {
      ctx.beginPath();
      ctx.arc(-12, -4, 5, 0, Math.PI * 2);
      ctx.arc(12, -4, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Vulnerable dizzy eyes -> stomp now!
      [[-12, -4], [12, -4]].forEach(([ex, ey]) => {
        ctx.beginPath();
        ctx.moveTo(ex - 4, ey - 4);
        ctx.lineTo(ex + 4, ey + 4);
        ctx.moveTo(ex + 4, ey - 4);
        ctx.lineTo(ex - 4, ey + 4);
        ctx.stroke();
      });
    }

    ctx.restore();
  }
}

// Boss 4: Paper Dragon — undulating multi-segment felt dragon sweeping in figure-8s
export class PaperDragonBoss extends BaseBoss {
  constructor(x, y) {
    super(x, y, 1, 'Pappersdraken', 9);
    this.radius = 44;
    this.t = 0;
    this.segments = Array.from({ length: 6 }, (_, i) => ({ x: x + (i + 1) * 34, y }));
    this.fireTimer = 2.0;
  }

  update(dt, time, arenaLeft, arenaRight, groundY, playerX, playerY, spawnProjectile) {
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    const midX = (arenaLeft + arenaRight) / 2;
    const spanX = (arenaRight - arenaLeft) * 0.36;
    const midY = groundY * 0.55;
    if (!this.entered) {
      const targetX = arenaRight - 140;
      this.x += (targetX - this.x) * Math.min(1, dt * 3);
      if (Math.abs(this.x - targetX) < 16) this.entered = true;
    } else {
      this.t += dt * 1.15;
      const desiredX = midX + Math.cos(this.t) * spanX;
      const desiredY = Math.max(groundY * 0.26, Math.min(groundY - 95, midY + Math.sin(this.t * 2) * (groundY * 0.25)));
      this.x += (desiredX - this.x) * Math.min(1, dt * 3.2) + this.vx * dt;
      this.y += (desiredY - this.y) * Math.min(1, dt * 3.2) + this.vy * dt;
      this.vx *= Math.pow(0.86, dt * 6);
      this.vy *= Math.pow(0.86, dt * 6);

      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = 2.2;
        if (spawnProjectile) {
          spawnProjectile(this.x - 24, this.y, -230, (playerY - this.y) * 0.4);
        }
      }
    }

    // Trailing dragon body segments follow head smoothly
    let prevX = this.x;
    let prevY = this.y;
    for (const seg of this.segments) {
      const dx = seg.x - prevX;
      const dy = seg.y - prevY;
      const d = Math.hypot(dx, dy) || 1;
      const gap = 30;
      seg.x = prevX + (dx / d) * gap;
      seg.y = prevY + (dy / d) * gap;
      prevX = seg.x;
      prevY = seg.y;
    }
  }

  draw(ctx, time) {
    ctx.save();
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) ctx.globalAlpha = 0.6;

    // Draw tail segments back-to-front
    for (let i = this.segments.length - 1; i >= 0; i--) {
      const seg = this.segments[i];
      const r = 24 - i * 2.2;
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#4d8b6b' : '#eab344';
      ctx.fill();
      ctx.strokeStyle = '#244032';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawStitchedStroke(ctx, 'rgba(255, 246, 224, 0.55)', 1.6, [4, 4]);
    }

    // Dragon head
    ctx.translate(this.x, this.y);
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3c7a5c';
    ctx.fill();
    ctx.strokeStyle = '#1f3d2e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Golden horns
    ctx.fillStyle = '#eab344';
    ctx.beginPath();
    ctx.moveTo(4, -20); ctx.lineTo(18, -38); ctx.lineTo(18, -16); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Fierce eye & whisker
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(-12, -5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Boss 5: Ice Zeppelin — armored frost airship with top propeller & icicle drops
export class IceZeppelinBoss extends BaseBoss {
  constructor(x, y) {
    super(x, y, 1, 'Isbjörns-Zeppelinaren', 10);
    this.radius = 56;
    this.dropTimer = 1.6;
    this.dir = -1;
  }

  update(dt, time, arenaLeft, arenaRight, groundY, playerX, playerY, spawnProjectile) {
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (!this.entered) {
      const targetX = arenaRight - 160;
      this.x += (targetX - this.x) * Math.min(1, dt * 2.8);
      if (Math.abs(this.x - targetX) < 14) this.entered = true;
      return;
    }

    this.x += (this.dir * 135 + this.vx) * dt;
    this.vx *= Math.pow(0.86, dt * 6);
    if (this.x < arenaLeft + 110) { this.x = arenaLeft + 110; this.dir = 1; }
    if (this.x > arenaRight - 110) { this.x = arenaRight - 110; this.dir = -1; }

    const targetY = groundY * 0.52 + Math.sin(time * 1.5) * (groundY * 0.22);
    this.y += (targetY - this.y) * Math.min(1, dt * 2.2) + this.vy * dt;
    this.vy *= Math.pow(0.85, dt * 6);
    this.y = Math.max(groundY * 0.26, Math.min(groundY - 110, this.y));

    this.dropTimer -= dt;
    if (this.dropTimer <= 0) {
      this.dropTimer = 1.75;
      if (spawnProjectile) {
        spawnProjectile(this.x - 20, this.y + 30, -180, 120);
        spawnProjectile(this.x + 20, this.y + 30, -250, 40);
      }
    }
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) ctx.globalAlpha = 0.6;

    // Top spinning propeller (stomp target!)
    const blade = Math.sin(time * 26) * 24;
    ctx.strokeStyle = '#d95d47';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-blade, -40);
    ctx.lineTo(blade, -40);
    ctx.moveTo(0, -40);
    ctx.lineTo(0, -28);
    ctx.stroke();

    // Frosty stitched zeppelin hull
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#9ec6db';
    ctx.fill();
    ctx.strokeStyle = '#334e5e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Horizontal white snow stripe
    ctx.beginPath();
    ctx.moveTo(-54, 0);
    ctx.lineTo(54, 0);
    drawStitchedStroke(ctx, '#f2f9fc', 3, [8, 5]);

    // Gondola underneath
    ctx.fillStyle = '#5a4332';
    ctx.beginPath();
    ctx.roundRect(-20, 28, 40, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// Boss 6: Night Owl — swoops between corners and emits expanding chalk sound-wave rings
export class NightOwlBoss extends BaseBoss {
  constructor(x, y) {
    super(x, y, 1, 'Nattugglan', 11);
    this.radius = 50;
    this.ringTimer = 2.0;
    this.rings = [];
    this.swoopTimer = 2.2;
    this.targetX = x;
    this.targetY = y;
  }

  update(dt, time, arenaLeft, arenaRight, groundY, playerX, playerY) {
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (!this.entered) {
      const entryX = arenaRight - 150;
      this.x += (entryX - this.x) * Math.min(1, dt * 3);
      if (Math.abs(this.x - entryX) < 14) {
        this.entered = true;
        this.targetX = entryX;
        this.targetY = 160;
      }
      return;
    }

    this.swoopTimer -= dt;
    if (this.swoopTimer <= 0) {
      this.swoopTimer = 2.1;
      this.targetX = arenaLeft + 120 + Math.random() * (arenaRight - arenaLeft - 240);
      this.targetY = Math.max(80, Math.min(groundY - 110, playerY + (Math.random() - 0.5) * 90));
    }

    this.x += (this.targetX - this.x) * Math.min(1, dt * 2.4) + this.vx * dt;
    this.y += (this.targetY - this.y) * Math.min(1, dt * 2.4) + this.vy * dt;
    this.x = Math.max(arenaLeft + 80, Math.min(arenaRight - 80, this.x));
    this.y = Math.max(78, Math.min(groundY - 95, this.y));
    this.vx *= Math.pow(0.85, dt * 6);
    this.vy *= Math.pow(0.85, dt * 6);

    this.ringTimer -= dt;
    if (this.ringTimer <= 0) {
      this.ringTimer = 2.3;
      this.rings.push({ x: this.x, y: this.y, r: 28, hit: false });
    }

    for (const ring of this.rings) {
      ring.r += 175 * dt;
    }
    this.rings = this.rings.filter((r) => r.r < 420);
  }

  draw(ctx, time) {
    ctx.save();

    // Expanding chalk sound-wave rings
    for (const ring of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - ring.r / 420);
      ctx.strokeStyle = '#ffe588';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(this.x, this.y);
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) ctx.globalAlpha = 0.6;
    const flap = Math.sin(time * 10) * 16;

    // Owl wings
    ctx.fillStyle = '#5a4269';
    ctx.strokeStyle = '#2a1d33';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(-36, flap * 0.4, 24, 14, -0.3, 0, Math.PI * 2);
    ctx.ellipse(36, flap * 0.4, 24, 14, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Owl body
    ctx.beginPath();
    ctx.ellipse(0, 0, 36, 40, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6c517d';
    ctx.fill();
    ctx.stroke();
    drawStitchedStroke(ctx, 'rgba(248, 232, 190, 0.5)', 2, [5, 4]);

    // Glowing lantern eyes
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(-13, -10, 10, 0, Math.PI * 2);
    ctx.arc(13, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f1916';
    ctx.beginPath();
    ctx.arc(-13, -10, 4, 0, Math.PI * 2);
    ctx.arc(13, -10, 4, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = '#e59226';
    ctx.beginPath();
    ctx.moveTo(-6, -2); ctx.lineTo(6, -2); ctx.lineTo(0, 10); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// Boss 7 (Final Boss at 3500m): Emperor Cat — tough multi-phase final boss!
export class FinalEmperorBoss extends BaseBoss {
  constructor(x, y) {
    super(x, y, 2, 'Kejsar Katt (Slutboss)', 16);
    this.isFinalBoss = true;
    this.radius = 56;
    this.mode = 'patrol'; // 'patrol' | 'shield' | 'dash'
    this.modeTimer = 2.4;
    this.fireTimer = 1.4;
    this.targetY = y;
    this.dashVx = 0;
  }

  canStomp() {
    return this.mode !== 'shield';
  }

  update(dt, time, arenaLeft, arenaRight, groundY, playerX, playerY, spawnProjectile) {
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (!this.entered) {
      const entryX = arenaRight - 160;
      this.x += (entryX - this.x) * Math.min(1, dt * 2.6);
      if (Math.abs(this.x - entryX) < 14) this.entered = true;
      return;
    }

    const enraged = this.hp <= 6;
    const speedMult = enraged ? 1.32 : 1.0;
    this.modeTimer -= dt;
    this.fireTimer -= dt * speedMult;

    if (this.fireTimer <= 0) {
      this.fireTimer = enraged ? 1.35 : 1.85;
      if (spawnProjectile) {
        spawnProjectile(this.x - 36, this.y - 12, -260 * speedMult, -40);
        spawnProjectile(this.x - 36, this.y + 18, -240 * speedMult, 50);
      }
    }

    if (this.mode === 'patrol') {
      const midX = (arenaLeft + arenaRight) / 2;
      const spanX = (arenaRight - arenaLeft) * 0.34;
      const homeX = midX + Math.sin(time * 1.1) * spanX;
      const midY = groundY * 0.55;
      this.x += (homeX - this.x) * Math.min(1, dt * 2.4) + this.vx * dt;
      this.vx *= Math.pow(0.86, dt * 6);
      this.targetY = Math.max(groundY * 0.28, Math.min(groundY - 95, midY + Math.cos(time * 1.8) * (groundY * 0.24)));
      this.y += (this.targetY - this.y) * Math.min(1, dt * 2.6);

      if (this.modeTimer <= 0) {
        this.mode = 'dash';
        this.modeTimer = 1.15;
        const dir = playerX < this.x ? -1 : 1;
        this.dashVx = dir * 320 * speedMult;
      }
    } else if (this.mode === 'dash') {
      this.x += this.dashVx * dt;
      this.y += Math.max(-135, Math.min(135, (playerY - this.y) * 1.4)) * dt;
      if (this.x <= arenaLeft + 85 || this.x >= arenaRight - 85) {
        this.dashVx = -this.dashVx;
      }
      if (this.modeTimer <= 0) {
        this.mode = 'shield';
        this.modeTimer = enraged ? 1.5 : 2.0;
      }
    } else if (this.mode === 'shield') {
      const midX = (arenaLeft + arenaRight) / 2;
      const driftX = midX + Math.cos(time * 1.2) * ((arenaRight - arenaLeft) * 0.25);
      this.x += (driftX - this.x) * Math.min(1, dt * 1.8);
      this.y += (groundY * 0.54 + Math.sin(time * 2.5) * (groundY * 0.20) - this.y) * Math.min(1, dt * 2.0);
      if (this.modeTimer <= 0) {
        this.mode = 'patrol';
        this.modeTimer = enraged ? 1.9 : 2.5;
      }
    }
    this.x = Math.max(arenaLeft + 80, Math.min(arenaRight - 80, this.x));
    this.y = Math.max(78, Math.min(groundY - 95, this.y));
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 20) % 2 === 0) ctx.globalAlpha = 0.6;

    // Crimson shield aura when invulnerable
    if (this.mode === 'shield') {
      ctx.beginPath();
      ctx.arc(0, 0, 66 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217, 93, 71, 0.22)';
      ctx.fill();
      drawStitchedStroke(ctx, '#ff9d80', 3, [8, 6]);
    }

    // Cat ears
    ctx.fillStyle = '#33293a';
    ctx.strokeStyle = '#1b1420';
    ctx.lineWidth = 3;
    [[-26, -30, -1], [26, -30, 1]].forEach(([ex, ey, dir]) => {
      ctx.beginPath();
      ctx.moveTo(ex - 12 * dir, ey + 10);
      ctx.lineTo(ex + 4 * dir, ey - 22);
      ctx.lineTo(ex + 14 * dir, ey + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Main dark purple-charcoal cat head/body
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#40344a';
    ctx.fill();
    ctx.stroke();
    drawStitchedStroke(ctx, 'rgba(248, 224, 168, 0.55)', 2.2, [6, 5]);

    // Golden Emperor Crown
    ctx.fillStyle = '#f2b840';
    ctx.strokeStyle = '#6b4714';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-20, -40);
    ctx.lineTo(-22, -60);
    ctx.lineTo(-8, -48);
    ctx.lineTo(0, -64);
    ctx.lineTo(8, -48);
    ctx.lineTo(22, -60);
    ctx.lineTo(20, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eyes & whiskers
    ctx.fillStyle = this.hp <= 6 ? '#ff6655' : '#ffe57f';
    ctx.beginPath();
    ctx.ellipse(-16, -6, 7, 5, -0.15, 0, Math.PI * 2);
    ctx.ellipse(16, -6, 7, 5, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f5e6cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, 8); ctx.lineTo(-52, 4);
    ctx.moveTo(-24, 14); ctx.lineTo(-50, 18);
    ctx.moveTo(24, 8); ctx.lineTo(52, 4);
    ctx.moveTo(24, 14); ctx.lineTo(50, 18);
    ctx.stroke();

    ctx.restore();
  }
}

export const TOTAL_UNIQUE_BOSSES = 7;

export function createBossForCount(bossCount, x, y) {
  if (bossCount === 0) return new GiantBirdBoss(x, y, 1);
  if (bossCount === 1) return new StormGolemBoss(x, y, 1);
  if (bossCount === 2) return new SpikyKingBoss(x, y, 1);
  if (bossCount === 3) return new PaperDragonBoss(x, y);
  if (bossCount === 4) return new IceZeppelinBoss(x, y);
  if (bossCount === 5) return new NightOwlBoss(x, y);
  if (bossCount === 6) return new FinalEmperorBoss(x, y);
  return null;
}
