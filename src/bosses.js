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
    this.hurtTimer = 0.45;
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
    const maxHp = 4 + (tier - 1) * 3;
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
      const homeX = arenaRight - 150;
      this.x += (homeX - this.x) * Math.min(1, dt * 2.5) + this.vx * dt;
      this.vx *= Math.pow(0.88, dt * 6);
      const targetY = Math.max(78, Math.min(groundY - 110, playerY + Math.sin(time * 2.5) * 65));
      this.y += (targetY - this.y) * Math.min(1, dt * 2.8);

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
    const maxHp = 5 + (tier - 1) * 3;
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

    const baseHover = playerY < 140 ? 95 : 180;
    const hoverY = Math.max(82, Math.min(groundY - 150, baseHover + Math.sin(time * 1.7) * 80));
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
    const maxHp = 6 + (tier - 1) * 3;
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

export function createBossForCount(bossCount, x, y) {
  const typeIdx = bossCount % 3;
  const tier = Math.floor(bossCount / 3) + 1;
  if (typeIdx === 0) return new GiantBirdBoss(x, y, tier);
  if (typeIdx === 1) return new StormGolemBoss(x, y, tier);
  return new SpikyKingBoss(x, y, tier);
}
