import { drawStitchedStroke } from './textures.js?v=6';
import { drawYorkie, FloatingText } from './entities.js?v=6';
import { sfx } from './audio.js?v=6';

// 5 Retro Mini-Games in chalky crocheted-felt style starring Bella!

// 1. TANK STAGE (After Boss 2)
export class TankStage {
  constructor(width, height, balloon) {
    this.width = width;
    this.height = height;
    this.balloon = balloon;
    this.dist = 0;
    this.target = 300;
    this.tx = 160;
    this.groundY = height - 72;
    this.ty = this.groundY;
    this.vy = 0;
    this.shells = [];
    this.enemies = [];
    this.coins = [];
    this.fireCd = 0;
    this.spawnTimer = 0.8;
    this.done = false;
  }

  getHudLabel() {
    return `🛡️ Stridsvagn (${Math.floor(this.dist)}/${this.target} m)`;
  }

  isDone() {
    return this.done;
  }

  update(dt, ctrl, game) {
    const speed = 175;
    this.dist += (speed * dt) / 18;
    if (this.fireCd > 0) this.fireCd -= dt;

    // Horizontal & jump
    this.tx = Math.max(70, Math.min(this.width - 90, this.tx + ctrl.x * 200 * dt));
    if ((ctrl.burner || ctrl.y < -0.3) && this.ty >= this.groundY - 2) {
      this.vy = -370;
      sfx.playCoin();
    }
    this.vy += 860 * dt;
    this.ty += this.vy * dt;
    if (this.ty >= this.groundY) {
      this.ty = this.groundY;
      this.vy = 0;
    }

    // Fire cannon (Space or action button)
    if (ctrl.action && this.fireCd <= 0) {
      this.fireCd = 0.34;
      this.shells.push({ x: this.tx + 34, y: this.ty - 20, vx: 460 });
      sfx.playHit();
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.65 + Math.random() * 0.45;
      const isDrone = Math.random() < 0.48;
      this.enemies.push({
        x: this.width + 50,
        y: isDrone ? this.groundY - 60 - Math.random() * 55 : this.groundY - 18,
        vx: isDrone ? 265 : 215,
        r: 20,
        hp: isDrone ? 1 : 2,
        isDrone,
        hit: false,
      });
      if (Math.random() < 0.65) {
        this.coins.push({ x: this.width + 80, y: this.groundY - 68, collected: false });
      }
    }

    for (const sh of this.shells) sh.x += sh.vx * dt;
    for (const en of this.enemies) en.x -= en.vx * dt;
    for (const c of this.coins) c.x -= speed * dt;

    // Shell vs enemy
    for (const sh of this.shells) {
      for (const en of this.enemies) {
        if (!en.hit && Math.hypot(sh.x - en.x, sh.y - en.y) < en.r + 10) {
          sh.x = 99999;
          en.hp -= 1;
          if (en.hp <= 0) {
            en.hit = true;
            game.runCoins += 2;
            sfx.playCoin();
            game.floatingTexts.push(new FloatingText(game.cameraX + en.x, en.y - 20, '+2 🧶', '#ffe88a'));
          }
        }
      }
    }

    // Tank vs enemy
    for (const en of this.enemies) {
      if (!en.hit && this.balloon.invulnTimer <= 0 && Math.hypot(this.tx - en.x, this.ty - 18 - en.y) < en.r + 22) {
        en.hit = true;
        this.balloon.hp = Math.max(0, this.balloon.hp - Math.round(18 * this.balloon.stats.damageMult));
        this.balloon.invulnTimer = 0.85;
        sfx.playHit();
        game._setStatus('💥 Stridsvagnen träffades!');
      }
    }

    // Collect coins
    for (const c of this.coins) {
      if (!c.collected && Math.hypot(this.tx - c.x, this.ty - 20 - c.y) < 38) {
        c.collected = true;
        game.runCoins += 2;
        sfx.playCoin();
      }
    }

    this.shells = this.shells.filter((s) => s.x < this.width + 40);
    this.enemies = this.enemies.filter((e) => e.x > -60 && !e.hit);
    this.coins = this.coins.filter((c) => c.x > -40 && !c.collected);

    if (this.dist >= this.target) this.done = true;
  }

  draw(ctx, w, h, time) {
    // Sunset battlefield felt sky
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#c48f6e');
    g.addColorStop(1, '#f0d8b6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Ground
    ctx.fillStyle = '#5e7a52';
    ctx.fillRect(0, this.groundY, w, h - this.groundY);
    ctx.beginPath();
    ctx.moveTo(0, this.groundY + 4);
    ctx.lineTo(w, this.groundY + 4);
    drawStitchedStroke(ctx, '#e8dcc4', 2.4, [8, 6]);

    // Coins
    for (const c of this.coins) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#e5aa42';
      ctx.fill();
      ctx.strokeStyle = '#6b4714';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Enemies (crates & drones)
    for (const en of this.enemies) {
      ctx.save();
      ctx.translate(en.x, en.y);
      ctx.fillStyle = en.isDrone ? '#5c6e85' : '#8c5338';
      ctx.strokeStyle = '#2b1c14';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-18, -18, 36, 36, 6);
      ctx.fill();
      ctx.stroke();
      drawStitchedStroke(ctx, '#f5e6cc', 1.6, [4, 3]);
      ctx.restore();
    }

    // Shells
    ctx.fillStyle = '#ffe57f';
    ctx.strokeStyle = '#4a3314';
    for (const sh of this.shells) {
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Bella's crocheted green tank
    ctx.save();
    ctx.translate(this.tx, this.ty);
    drawYorkie(ctx, -2, -32, time, { scale: 0.9, headOnly: true, hat: this.balloon.hat });
    // Barrel
    ctx.fillStyle = '#4b6340';
    ctx.strokeStyle = '#222e1d';
    ctx.lineWidth = 2.4;
    ctx.fillRect(10, -24, 28, 8);
    ctx.strokeRect(10, -24, 28, 8);
    // Turret & hull
    ctx.beginPath();
    ctx.roundRect(-24, -26, 44, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b4a34';
    ctx.beginPath();
    ctx.roundRect(-30, -12, 60, 14, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// 2. MINI SPACE INVADERS STAGE (After Boss 3)
export class InvadersStage {
  constructor(width, height, balloon) {
    this.width = width;
    this.height = height;
    this.balloon = balloon;
    this.px = width / 2;
    this.py = height - 68;
    this.bullets = [];
    this.enemyShots = [];
    this.invaders = [];
    this.dir = 1;
    this.fireCd = 0;
    this.shotTimer = 0.9;
    this.done = false;

    const cols = 7;
    const rows = 4;
    const startX = width / 2 - ((cols - 1) * 58) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.invaders.push({
          x: startX + c * 58,
          y: 95 + r * 44,
          alive: true,
          row: r,
        });
      }
    }
  }

  getHudLabel() {
    const left = this.invaders.filter((i) => i.alive).length;
    return `👾 Space Invaders (${28 - left}/28)`;
  }

  isDone() {
    return this.done;
  }

  update(dt, ctrl, game) {
    this.px = Math.max(50, Math.min(this.width - 50, this.px + ctrl.x * 290 * dt));
    if (this.fireCd > 0) this.fireCd -= dt;

    if ((ctrl.action || ctrl.burner) && this.fireCd <= 0) {
      this.fireCd = 0.28;
      this.bullets.push({ x: this.px, y: this.py - 24 });
      sfx.playCoin();
    }

    // March invaders
    const speed = 75 + (18 - this.invaders.filter((i) => i.alive).length) * 6;
    let hitEdge = false;
    for (const inv of this.invaders) {
      if (!inv.alive) continue;
      inv.x += this.dir * speed * dt;
      if (inv.x < 55 || inv.x > this.width - 55) hitEdge = true;
    }
    if (hitEdge) {
      this.dir *= -1;
      for (const inv of this.invaders) inv.y += 14;
    }

    // Random invader shot
    this.shotTimer -= dt;
    const alive = this.invaders.filter((i) => i.alive);
    if (this.shotTimer <= 0 && alive.length > 0) {
      this.shotTimer = 0.46;
      const shooter = alive[Math.floor(Math.random() * alive.length)];
      this.enemyShots.push({ x: shooter.x, y: shooter.y + 14 });
    }

    for (const b of this.bullets) b.y -= 470 * dt;
    for (const es of this.enemyShots) es.y += 310 * dt;

    // Bullet vs invader
    for (const b of this.bullets) {
      for (const inv of alive) {
        if (Math.hypot(b.x - inv.x, b.y - inv.y) < 22) {
          inv.alive = false;
          b.y = -999;
          game.runCoins += 2;
          sfx.playHit();
        }
      }
    }

    // Enemy shot vs Bella turret
    for (const es of this.enemyShots) {
      if (this.balloon.invulnTimer <= 0 && Math.hypot(es.x - this.px, es.y - this.py) < 24) {
        es.y = 99999;
        this.balloon.hp = Math.max(0, this.balloon.hp - Math.round(18 * this.balloon.stats.damageMult));
        this.balloon.invulnTimer = 0.8;
        sfx.playHit();
        game._setStatus('👾 Träffad av rymdgnista!');
      }
    }

    this.bullets = this.bullets.filter((b) => b.y > 0);
    this.enemyShots = this.enemyShots.filter((e) => e.y < this.height);

    if (this.invaders.every((i) => !i.alive)) {
      this.done = true;
    }
  }

  draw(ctx, w, h, time) {
    ctx.fillStyle = '#24293d';
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.fillStyle = 'rgba(255, 248, 220, 0.5)';
    for (let i = 0; i < 30; i++) {
      ctx.fillRect((i * 173) % w, (i * 97) % h, 2, 2);
    }

    // Invaders (felt alien bugs)
    const colors = ['#d95d47', '#eab344', '#6d9475'];
    for (const inv of this.invaders) {
      if (!inv.alive) continue;
      ctx.save();
      ctx.translate(inv.x, inv.y);
      ctx.fillStyle = colors[inv.row % 3];
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-16, -12, 32, 24, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1f1916';
      ctx.fillRect(-8, -4, 5, 5);
      ctx.fillRect(3, -4, 5, 5);
      ctx.restore();
    }

    // Bullets & enemy shots
    ctx.fillStyle = '#a8f0c6';
    for (const b of this.bullets) ctx.fillRect(b.x - 3, b.y - 8, 6, 14);
    ctx.fillStyle = '#ff7b6b';
    for (const es of this.enemyShots) {
      ctx.beginPath();
      ctx.arc(es.x, es.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bella turret
    ctx.save();
    ctx.translate(this.px, this.py);
    ctx.fillStyle = '#e7b455';
    ctx.strokeStyle = '#4a3318';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-24, -10, 48, 22, 7);
    ctx.fill();
    ctx.stroke();
    drawYorkie(ctx, 0, -14, time, { scale: 0.9, headOnly: true, hat: this.balloon.hat });
    ctx.restore();
  }
}

// 3. MINI PAC-MAN MAZE STAGE (After Boss 4)
export class PacManStage {
  constructor(width, height, balloon) {
    this.width = width;
    this.height = height;
    this.balloon = balloon;
    this.done = false;
    this.map = [
      '#############',
      '#o....#....o#',
      '#.##.###.##.#',
      '#...........#',
      '#.##.#.#.##.#',
      '#....#.#....#',
      '####.###.####',
      '#...........#',
      '#############',
    ];
    this.rows = this.map.length;
    this.cols = this.map[0].length;
    this.cell = Math.min(44, Math.floor((Math.min(width * 0.85, 580)) / this.cols));
    this.ox = (width - this.cols * this.cell) / 2;
    this.oy = Math.max(92, (height - this.rows * this.cell) / 2);

    this.pellets = [];
    this.totalPellets = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.map[r][c];
        if (ch === '.' || ch === 'o') {
          this.pellets.push({ r, c, power: ch === 'o', eaten: false });
          this.totalPellets += 1;
        }
      }
    }
    this.eatenCount = 0;
    this.targetEaten = Math.ceil(this.totalPellets * 0.85);

    this.px = 6 * this.cell + this.cell / 2;
    this.py = 7 * this.cell + this.cell / 2;
    this.powerTimer = 0;
    this.lives = 3;
    this.failed = false;
    this.ghosts = [
      { x: 1 * this.cell + this.cell / 2, y: 3 * this.cell + this.cell / 2, vx: 1, vy: 0, color: '#d95d47' },
      { x: 11 * this.cell + this.cell / 2, y: 3 * this.cell + this.cell / 2, vx: -1, vy: 0, color: '#6ba3be' },
      { x: 6 * this.cell + this.cell / 2, y: 3 * this.cell + this.cell / 2, vx: 0, vy: 1, color: '#967aa1' },
    ];
  }

  getHudLabel() {
    const hearts = '❤️'.repeat(Math.max(0, this.lives));
    return `🟡 Garnlabyrint (${this.eatenCount}/${this.targetEaten}) ${hearts}`;
  }

  isDone() {
    return this.done;
  }

  isFailed() {
    return this.failed;
  }

  _isWall(x, y) {
    const pad = this.cell * 0.32;
    const pts = [[x - pad, y - pad], [x + pad, y - pad], [x - pad, y + pad], [x + pad, y + pad]];
    for (const [px, py] of pts) {
      const c = Math.floor(px / this.cell);
      const r = Math.floor(py / this.cell);
      if (r < 0 || r >= this.rows || c < 0 || c >= this.cols || this.map[r][c] === '#') return true;
    }
    return false;
  }

  update(dt, ctrl, game) {
    if (this.powerTimer > 0) this.powerTimer = Math.max(0, this.powerTimer - dt);
    const spd = 182;
    const nx = this.px + ctrl.x * spd * dt;
    if (!this._isWall(nx, this.py)) this.px = nx;
    const ny = this.py + ctrl.y * spd * dt;
    if (!this._isWall(this.px, ny)) this.py = ny;

    // Eat pellets
    for (const p of this.pellets) {
      if (!p.eaten) {
        const px = p.c * this.cell + this.cell / 2;
        const py = p.r * this.cell + this.cell / 2;
        if (Math.hypot(this.px - px, this.py - py) < this.cell * 0.45) {
          p.eaten = true;
          this.eatenCount += 1;
          game.runCoins += p.power ? 5 : 1;
          if (p.power) {
            this.powerTimer = 4.8;
            sfx.playUpgrade();
          } else {
            sfx.playCoin();
          }
        }
      }
    }

    // Balanced intersection-chasing ghost cats (2 chasers, 1 wanderer)
    for (let gi = 0; gi < this.ghosts.length; gi++) {
      const g = this.ghosts[gi];
      const gSpd = this.powerTimer > 0 ? 75 : gi === 0 ? 122 : gi === 1 ? 112 : 104;
      const curC = Math.floor(g.x / this.cell);
      const curR = Math.floor(g.y / this.cell);
      const centerX = curC * this.cell + this.cell / 2;
      const centerY = curR * this.cell + this.cell / 2;
      const nearCenter = Math.hypot(g.x - centerX, g.y - centerY) < gSpd * dt * 1.1;

      const gx = g.x + g.vx * gSpd * dt;
      const gy = g.y + g.vy * gSpd * dt;
      const blocked = this._isWall(gx, gy);

      if (nearCenter || blocked) {
        if (blocked) {
          g.x = centerX;
          g.y = centerY;
        }
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const valid = dirs.filter(([dx, dy]) => {
          const nc = curC + dx;
          const nr = curR + dy;
          if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) return false;
          return this.map[nr][nc] !== '#';
        });
        const noReverse = valid.filter(([dx, dy]) => !(dx === -g.vx && dy === -g.vy));
        const choices = noReverse.length > 0 ? noReverse : valid;

        if (choices.length > 0 && (blocked || !g.lastCell || g.lastCell !== `${curC},${curR}`)) {
          g.lastCell = `${curC},${curR}`;
          // Ghost 0 & 1 chase moderately (65%), Ghost 2 wanders to keep lanes fair
          const chaseChance = gi < 2 ? 0.65 : 0.2;
          if (Math.random() < chaseChance) {
            choices.sort((a, b) => {
              const da = Math.hypot((curC + a[0]) * this.cell + this.cell / 2 - this.px, (curR + a[1]) * this.cell + this.cell / 2 - this.py);
              const db = Math.hypot((curC + b[0]) * this.cell + this.cell / 2 - this.px, (curR + b[1]) * this.cell + this.cell / 2 - this.py);
              return this.powerTimer > 0 ? db - da : da - db;
            });
            g.vx = choices[0][0];
            g.vy = choices[0][1];
          } else {
            const pick = choices[Math.floor(Math.random() * choices.length)];
            g.vx = pick[0];
            g.vy = pick[1];
          }
        }
      }

      const nxG = g.x + g.vx * gSpd * dt;
      const nyG = g.y + g.vy * gSpd * dt;
      if (!this._isWall(nxG, nyG)) {
        g.x = nxG;
        g.y = nyG;
      }

      if (Math.hypot(this.px - g.x, this.py - g.y) < this.cell * 0.55) {
        if (this.powerTimer > 0) {
          g.x = 6 * this.cell + this.cell / 2;
          g.y = 3 * this.cell + this.cell / 2;
          g.lastCell = null;
          game.runCoins += 8;
          sfx.playUpgrade();
        } else if (this.balloon.invulnTimer <= 0) {
          this.lives -= 1;
          this.balloon.invulnTimer = 1.2;
          // Respawn Bella at maze start
          this.px = 6 * this.cell + this.cell / 2;
          this.py = 7 * this.cell + this.cell / 2;
          sfx.playHit();
          if (this.lives <= 0) {
            this.failed = true;
            game._setStatus('💀 Spökkatterna tog alla 3 liv!');
          } else {
            game._setStatus(`👻 Spökkatt fångade Bella! ${this.lives} liv kvar!`);
          }
        }
      }
    }

    if (this.eatenCount >= this.targetEaten) this.done = true;
  }

  draw(ctx, w, h, time) {
    ctx.fillStyle = '#2b2638';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(this.ox, this.oy);

    // Maze walls
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.map[r][c] === '#') {
          ctx.fillStyle = '#4e5f8c';
          ctx.strokeStyle = '#9bb8f5';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(c * this.cell + 2, r * this.cell + 2, this.cell - 4, this.cell - 4, 6);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Pellets
    for (const p of this.pellets) {
      if (p.eaten) continue;
      ctx.beginPath();
      ctx.arc(p.c * this.cell + this.cell / 2, p.r * this.cell + this.cell / 2, p.power ? 7 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = p.power ? '#ffe57f' : '#f5e6cc';
      ctx.fill();
    }

    // Ghost cats
    for (const g of this.ghosts) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.fillStyle = this.powerTimer > 0 ? '#5c82d6' : g.color;
      ctx.beginPath();
      ctx.arc(0, 0, this.cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4, -2, 3, 0, Math.PI * 2);
      ctx.arc(4, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bella in maze
    drawYorkie(ctx, this.px, this.py, time, { scale: 1.05, headOnly: true, hat: this.balloon.hat });
    ctx.restore();
  }
}

// 4. BIPLANE / MINI DEFENDER STAGE (After Boss 5)
export class DefenderStage {
  constructor(width, height, balloon) {
    this.width = width;
    this.height = height;
    this.balloon = balloon;
    this.px = 140;
    this.py = height * 0.45;
    this.dist = 0;
    this.target = 320;
    this.lasers = [];
    this.enemies = [];
    this.puppies = [];
    this.fireCd = 0;
    this.spawnCd = 0.7;
    this.done = false;
  }

  getHudLabel() {
    return `✈️ Defender (${Math.floor(this.dist)}/${this.target} m)`;
  }

  isDone() {
    return this.done;
  }

  update(dt, ctrl, game) {
    const scroll = 225;
    this.dist += (scroll * dt) / 18;
    if (this.fireCd > 0) this.fireCd -= dt;

    this.px = Math.max(60, Math.min(this.width - 70, this.px + ctrl.x * 260 * dt));
    this.py = Math.max(85, Math.min(this.height - 65, this.py + ctrl.y * 250 * dt));

    if ((ctrl.action || ctrl.burner) && this.fireCd <= 0) {
      this.fireCd = 0.24;
      this.lasers.push({ x: this.px + 30, y: this.py });
      sfx.playCoin();
    }

    this.spawnCd -= dt;
    if (this.spawnCd <= 0) {
      this.spawnCd = 0.42 + Math.random() * 0.34;
      this.enemies.push({
        x: this.width + 40,
        y: 95 + Math.random() * (this.height - 190),
        vx: 310 + Math.random() * 110,
        hit: false,
      });
      if (Math.random() < 0.35) {
        this.puppies.push({ x: this.width + 60, y: 110 + Math.random() * (this.height - 220), saved: false });
      }
    }

    for (const l of this.lasers) l.x += 580 * dt;
    for (const en of this.enemies) en.x -= en.vx * dt;
    for (const p of this.puppies) p.x -= scroll * dt;

    for (const l of this.lasers) {
      for (const en of this.enemies) {
        if (!en.hit && Math.hypot(l.x - en.x, l.y - en.y) < 24) {
          en.hit = true;
          l.x = 99999;
          game.runCoins += 2;
          sfx.playHit();
        }
      }
    }

    for (const p of this.puppies) {
      if (!p.saved && Math.hypot(this.px - p.x, this.py - p.y) < 36) {
        p.saved = true;
        game.runCoins += 6;
        sfx.playUpgrade();
        game.floatingTexts.push(new FloatingText(game.cameraX + p.x, p.y - 16, '🐾 Räddad! +6 🧶', '#a8f0c6'));
      }
    }

    for (const en of this.enemies) {
      if (!en.hit && this.balloon.invulnTimer <= 0 && Math.hypot(this.px - en.x, this.py - en.y) < 28) {
        en.hit = true;
        this.balloon.hp = Math.max(0, this.balloon.hp - Math.round(18 * this.balloon.stats.damageMult));
        this.balloon.invulnTimer = 0.85;
        sfx.playHit();
      }
    }

    this.lasers = this.lasers.filter((l) => l.x < this.width + 40);
    this.enemies = this.enemies.filter((e) => e.x > -50 && !e.hit);
    this.puppies = this.puppies.filter((p) => p.x > -50 && !p.saved);

    if (this.dist >= this.target) this.done = true;
  }

  draw(ctx, w, h, time) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1c2541');
    g.addColorStop(1, '#3a506b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Lasers
    ctx.fillStyle = '#ffe57f';
    for (const l of this.lasers) ctx.fillRect(l.x - 10, l.y - 2, 24, 4);

    // Enemies
    for (const en of this.enemies) {
      ctx.save();
      ctx.translate(en.x, en.y);
      ctx.fillStyle = '#d95d47';
      ctx.beginPath();
      ctx.moveTo(-18, 0); ctx.lineTo(14, -14); ctx.lineTo(14, 14); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Stranded puppies
    for (const p of this.puppies) {
      drawYorkie(ctx, p.x, p.y, time, { scale: 0.85, headOnly: true });
    }

    // Bella's red biplane
    ctx.save();
    ctx.translate(this.px, this.py);
    ctx.fillStyle = '#d95d47';
    ctx.strokeStyle = '#3b1c14';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab344';
    ctx.fillRect(-10, -18, 22, 6);
    ctx.strokeRect(-10, -18, 22, 6);
    drawYorkie(ctx, 2, -10, time, { scale: 0.85, headOnly: true, hat: this.balloon.hat });
    ctx.restore();
  }
}

// 5. MINI TETRIS STAGE (After Boss 6, right before Final Boss!)
const TETRO = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
];
const TETRO_COLORS = ['#6ba3be', '#eab344', '#967aa1', '#d95d47', '#6d9475', '#e59226'];

export class TetrisStage {
  constructor(width, height, balloon) {
    this.width = width;
    this.height = height;
    this.balloon = balloon;
    this.cols = 10;
    this.rows = 16;
    this.cell = Math.min(30, Math.floor((height - 150) / this.rows));
    this.ox = (width - this.cols * this.cell) / 2;
    this.oy = Math.max(92, (height - this.rows * this.cell) / 2);
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    this.lines = 0;
    this.targetLines = 6;
    this.dropTimer = 0;
    this.moveCd = 0;
    this.rotLock = false;
    this.dropLock = false;
    this.done = false;
    this._spawnPiece();
  }

  getHudLabel() {
    return `🧩 Mini Tetris (${this.lines}/${this.targetLines} rader)`;
  }

  isDone() {
    return this.done;
  }

  _spawnPiece() {
    const idx = Math.floor(Math.random() * TETRO.length);
    this.piece = {
      shape: TETRO[idx].map((r) => [...r]),
      color: TETRO_COLORS[idx],
      x: 3,
      y: 0,
    };
    if (this._collides(this.piece.x, this.piece.y, this.piece.shape)) {
      // Board full -> clear top half gently & continue
      this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    }
  }

  _collides(px, py, shape) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const gx = px + c;
        const gy = py + r;
        if (gx < 0 || gx >= this.cols || gy >= this.rows) return true;
        if (gy >= 0 && this.grid[gy][gx]) return true;
      }
    }
    return false;
  }

  _lockPiece(game) {
    const { shape, x, y, color } = this.piece;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c] && y + r >= 0) {
          this.grid[y + r][x + c] = color;
        }
      }
    }
    // Check completed lines
    for (let r = this.rows - 1; r >= 0; r--) {
      if (this.grid[r].every(Boolean)) {
        this.grid.splice(r, 1);
        this.grid.unshift(Array(this.cols).fill(null));
        this.lines += 1;
        game.runCoins += 10;
        sfx.playUpgrade();
        r++;
      }
    }
    if (this.lines >= this.targetLines) {
      this.done = true;
    } else {
      this._spawnPiece();
    }
  }

  update(dt, ctrl, game) {
    if (this.moveCd > 0) this.moveCd -= dt;
    if (Math.abs(ctrl.x) > 0.3 && this.moveCd <= 0) {
      const dx = ctrl.x > 0 ? 1 : -1;
      if (!this._collides(this.piece.x + dx, this.piece.y, this.piece.shape)) {
        this.piece.x += dx;
        this.moveCd = 0.13;
      }
    }

    if (ctrl.burner && !this.rotLock) {
      this.rotLock = true;
      const rot = this.piece.shape[0].map((_, c) => this.piece.shape.map((r) => r[c]).reverse());
      if (!this._collides(this.piece.x, this.piece.y, rot)) {
        this.piece.shape = rot;
        sfx.playCoin();
      }
    } else if (!ctrl.burner) {
      this.rotLock = false;
    }

    if (ctrl.action && !this.dropLock) {
      this.dropLock = true;
      while (!this._collides(this.piece.x, this.piece.y + 1, this.piece.shape)) {
        this.piece.y += 1;
      }
      this._lockPiece(game);
      return;
    } else if (!ctrl.action) {
      this.dropLock = false;
    }

    const dropInterval = ctrl.vent ? 0.05 : 0.26;
    this.dropTimer += dt;
    if (this.dropTimer >= dropInterval) {
      this.dropTimer = 0;
      if (!this._collides(this.piece.x, this.piece.y + 1, this.piece.shape)) {
        this.piece.y += 1;
      } else {
        this._lockPiece(game);
      }
    }
  }

  draw(ctx, w, h, time) {
    ctx.fillStyle = '#332d29';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(this.ox, this.oy);

    // Board background
    ctx.fillStyle = '#473e38';
    ctx.strokeStyle = '#e8dcc4';
    ctx.lineWidth = 3;
    ctx.fillRect(0, 0, this.cols * this.cell, this.rows * this.cell);
    ctx.strokeRect(0, 0, this.cols * this.cell, this.rows * this.cell);

    const drawCell = (c, r, color) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#2b221c';
      ctx.lineWidth = 1.6;
      ctx.fillRect(c * this.cell + 1, r * this.cell + 1, this.cell - 2, this.cell - 2);
      ctx.strokeRect(c * this.cell + 1, r * this.cell + 1, this.cell - 2, this.cell - 2);
    };

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]) drawCell(c, r, this.grid[r][c]);
      }
    }

    if (this.piece) {
      for (let r = 0; r < this.piece.shape.length; r++) {
        for (let c = 0; c < this.piece.shape[r].length; c++) {
          if (this.piece.shape[r][c]) drawCell(this.piece.x + c, this.piece.y + r, this.piece.color);
        }
      }
    }

    drawYorkie(ctx, this.cols * this.cell + 42, 42, time, { scale: 1.15, headOnly: true, hat: this.balloon.hat });
    ctx.restore();
  }
}
