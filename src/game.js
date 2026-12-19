import { InputManager } from './input.js?v=14';
import { sfx } from './audio.js?v=6';
import { createFeltPattern, createFeltDataUrl, createKnitPattern, drawStitchedStroke } from './textures.js?v=6';
import { getBiomeState } from './biomes.js?v=6';
import {
  UPGRADE_DEFS,
  loadSave,
  persistSave,
  getUpgradeCost,
  computeStats,
  getCurrentMission,
} from './upgrades.js?v=6';
import {
  Balloon,
  BirdHazard,
  WeatherZone,
  FuelPickup,
  CoinPickup,
  SuperCoinPickup,
  PatchPickup,
  ThistleHazard,
  LightningCloud,
  WindGust,
  FloatingText,
  HawkHazard,
  EmberHazard,
  IcicleDrop,
  WebTrap,
  drawYorkie,
} from './entities.js?v=6';
import { createBossForCount, TOTAL_UNIQUE_BOSSES } from './bosses.js?v=8';
import {
  Submarine,
  SharkHazard,
  DepthChargeHazard,
  RockPillar,
  JellyfishHazard,
  getCaveBounds,
  getUnderwaterZone,
} from './submarine.js?v=6';
import {
  getAuthSession,
  setAuthSession,
  fetchLeaderboard,
  registerAccount,
  loginAccount,
  notifyRunStart,
  sendHeartbeat,
  syncProgress,
} from './api.js?v=13';
import {
  TankStage,
  InvadersStage,
  PacManStage,
  DefenderStage,
  TetrisStage,
} from './minigames.js?v=12';

const PIXELS_PER_METER = 18;

class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.input = new InputManager();

    this.save = loadSave();
    this.state = 'start'; // 'start' | 'playing' | 'gameover' | 'shop'
    this.shopReturnState = 'start';

    this.feltPattern = createFeltPattern(this.ctx);
    this.knitPattern = createKnitPattern(this.ctx);
    const feltOverlay = document.getElementById('felt-overlay');
    if (feltOverlay) {
      feltOverlay.style.backgroundImage = `url(${createFeltDataUrl()})`;
    }
    this.leaderboardRows = [];

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this._resize();
    window.addEventListener('resize', () => this._resize());

    // World objects
    this.balloon = null;
    this.birds = [];
    this.hawks = [];
    this.embers = [];
    this.icicles = [];
    this.webs = [];
    this.weatherZones = [];
    this.thistles = [];
    this.lightnings = [];
    this.windGusts = [];
    this.fuels = [];
    this.coins = [];
    this.superCoins = [];
    this.patches = [];
    this.jellyfish = [];
    this.sonarRings = [];
    this.sonarCooldown = 0;
    this.masterMode = false;
    this.nextMiniEventMeter = 230;
    this.particles = [];
    this.floatingTexts = [];
    this.bgClouds = [];

    this.cameraX = 0;
    this.distanceMeters = 0;
    this.runCoins = 0;
    this.runFuels = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.nextMilestone = 250;
    this.slowTimer = 0;
    this.activeBoss = null;
    this.bossCount = 0;
    this.nextBossMeter = 500;
    this.bossFuelTimer = 0;
    this.phase = 'flight'; // 'flight' | 'landing' | 'underwater' | 'launch'
    this.landingPad = null;
    this.sub = null;
    this.sharks = [];
    this.depthCharges = [];
    this.rocks = [];
    this.subDistance = 0;
    this.subTarget = 220;
    this.subCoinsSpawned = 0;
    this.subCoinsCollected = 0;
    this.exitHoleX = null;
    this.activeMiniGame = null;
    this.nextSubHazardX = 0;
    this.nextSubCoinX = 0;
    this.launchTimer = 0;
    this.demoMode = false;
    this._hudCache = {};
    this.time = 0;
    this.lastFrame = performance.now();

    // Spawners
    this.nextHazardX = 650;
    this.nextFuelMeter = 160;
    this.nextCoinX = 420;
    this.statusMessage = '';
    this.statusTimer = 0;

    this._bindUI();
    this._refreshStartUI();
    this._seedBgClouds();

    requestAnimationFrame((ts) => this._loop(ts));
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _bindUI() {
    document.getElementById('start-btn').addEventListener('click', () => this.startRun());
    document.getElementById('retry-btn').addEventListener('click', () => this.startRun());

    document.getElementById('open-shop-start-btn').addEventListener('click', () => {
      this.shopReturnState = 'start';
      this.openShop();
    });
    document.getElementById('open-shop-over-btn').addEventListener('click', () => {
      this.shopReturnState = 'gameover';
      this.openShop();
    });

    document.getElementById('shop-fly-btn').addEventListener('click', () => this.startRun());
    document.getElementById('shop-back-btn').addEventListener('click', () => {
      document.getElementById('shop-screen').classList.add('hidden');
      if (this.shopReturnState === 'gameover') {
        document.getElementById('gameover-screen').classList.remove('hidden');
        this.state = 'gameover';
      } else {
        this._refreshStartUI();
        document.getElementById('start-screen').classList.remove('hidden');
        this.state = 'start';
      }
    });

    const openDemoBtn = document.getElementById('open-demo-btn');
    if (new URLSearchParams(window.location.search).get('demo') === '1') {
      openDemoBtn.classList.remove('hidden');
    }
    openDemoBtn.addEventListener('click', () => {
      document.getElementById('start-screen').classList.add('hidden');
      document.getElementById('demo-screen').classList.remove('hidden');
    });
    document.getElementById('demo-close-btn').addEventListener('click', () => {
      document.getElementById('demo-screen').classList.add('hidden');
      document.getElementById('start-screen').classList.remove('hidden');
    });
    document.querySelectorAll('.demo-pick').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.type;
        const idx = Number(btn.dataset.idx);
        this.startDemoStage(type, idx);
      });
    });

    document.getElementById('mute-btn').addEventListener('click', (e) => {
      const muted = sfx.toggleMute();
      e.currentTarget.textContent = muted ? '🔇' : '🔊';
    });

    document.getElementById('abort-btn').addEventListener('click', () => {
      this.returnToMenu();
    });
    document.getElementById('gameover-menu-btn').addEventListener('click', () => {
      this.returnToMenu();
    });

    // Auth & Leaderboard UI
    document.getElementById('open-auth-btn').addEventListener('click', () => {
      document.getElementById('auth-error').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      document.getElementById('auth-username').focus();
    });

    document.getElementById('auth-cancel-btn').addEventListener('click', () => {
      document.getElementById('auth-screen').classList.add('hidden');
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      setAuthSession(null);
      this.save = {
        coins: 0,
        bestDistance: 0,
        missionIndex: 0,
        levels: { tank: 0, burner: 0, fabric: 0, basket: 0, magnet: 0, weatherShield: 0, autoPatch: 0, luck: 0 },
      };
      persistSave(this.save);
      this._refreshStartUI();
      this._loadLeaderboard();
    });

    document.getElementById('refresh-lb-btn').addEventListener('click', () => {
      this._loadLeaderboard();
    });

    const handleAuth = async (isRegister) => {
      const username = document.getElementById('auth-username').value.trim();
      const password = document.getElementById('auth-password').value;
      const errEl = document.getElementById('auth-error');
      errEl.classList.add('hidden');

      try {
        const player = isRegister
          ? await registerAccount(username, password)
          : await loginAccount(username, password);
        this._applyCloudPlayer(player);
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('auth-password').value = '';
        this._refreshStartUI();
        this._loadLeaderboard();
        sfx.playUpgrade();
      } catch (err) {
        errEl.textContent = err.message || 'Något gick fel.';
        errEl.classList.remove('hidden');
      }
    };

    document.getElementById('auth-form').addEventListener('submit', (e) => {
      e.preventDefault();
      handleAuth(false);
    });
    document.getElementById('auth-register-btn').addEventListener('click', () => {
      handleAuth(true);
    });
  }

  _applyCloudPlayer(player) {
    if (!player) return;
    this.save.bestDistance = Number(player.bestDistance) || 0;
    this.save.coins = Number(player.coins) || 0;
    this.save.missionIndex = Number(player.missionIndex) || 0;
    this.save.levels = {
      ...this.save.levels,
      ...(player.levels || {}),
    };
    persistSave(this.save);
  }

  async _loadLeaderboard() {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    try {
      const rows = await fetchLeaderboard();
      this.leaderboardRows = rows;
      const session = getAuthSession();
      const me = session?.username?.toLowerCase();

      if (!rows.length) {
        list.innerHTML = '<li class="lb-empty">Inga rekord än — bli först!</li>';
        return;
      }

      list.innerHTML = '';
      rows.forEach((r, idx) => {
        const li = document.createElement('li');
        const isMe = me && r.username.toLowerCase() === me;
        li.className = `lb-row${isMe ? ' me' : ''}`;
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
        const badge = r.bestDistance >= 1000 ? ' 🎅' : r.bestDistance >= 500 ? ' 👑' : '';
        const left = document.createElement('span');
        left.textContent = `${medal} ${r.username}${badge}`;
        const right = document.createElement('strong');
        right.textContent = `${r.bestDistance} m`;
        li.appendChild(left);
        li.appendChild(right);
        list.appendChild(li);
      });
    } catch {
      list.innerHTML = '<li class="lb-empty">Kunde inte nå topplistan just nu.</li>';
    }
  }

  returnToMenu() {
    sfx.setBurner(false);
    this.state = 'start';
    this.phase = 'flight';
    this.activeBoss = null;
    this.balloon = null;
    this.sub = null;
    this.landingPad = null;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('touch-controls')?.classList.remove('active');
    document.getElementById('status-banner').classList.add('hidden');
    document.getElementById('boss-hud').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('shop-screen').classList.add('hidden');
    this._refreshStartUI();
    document.getElementById('start-screen').classList.remove('hidden');
  }

  _refreshStartUI() {
    document.getElementById('best-distance-start').textContent = `${this.save.bestDistance} m`;
    document.getElementById('total-coins-start').textContent = `${this.save.coins}`;
    const m = getCurrentMission(this.save);
    document.getElementById('start-mission').textContent = `🎯 Aktivt uppdrag: ${m.label} (+${m.reward} 🧶)`;

    const session = getAuthSession();
    const label = document.getElementById('account-label');
    const openBtn = document.getElementById('open-auth-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const loginMsg = document.getElementById('login-required-msg');
    const startBtn = document.getElementById('start-btn');
    if (session) {
      label.textContent = `👤 ${session.username}`;
      openBtn.classList.add('hidden');
      logoutBtn.classList.remove('hidden');
      if (loginMsg) loginMsg.classList.add('hidden');
      if (startBtn) startBtn.disabled = false;
    } else {
      label.textContent = 'Inte inloggad';
      openBtn.classList.remove('hidden');
      logoutBtn.classList.add('hidden');
      if (loginMsg) loginMsg.classList.remove('hidden');
      if (startBtn) startBtn.disabled = true;
    }
    this._loadLeaderboard();
  }

  _seedBgClouds() {
    this.bgClouds = [];
    for (let i = 0; i < 8; i++) {
      this.bgClouds.push({
        x: Math.random() * 1800,
        y: 65 + Math.random() * (this.height * 0.42),
        scale: 0.7 + Math.random() * 0.85,
        speed: 12 + Math.random() * 14,
      });
    }
  }

  startRun() {
    if (!getAuthSession()) {
      document.getElementById('auth-modal')?.classList.remove('hidden');
      return;
    }
    this.demoMode = false;
    const stats = computeStats(this.save);
    this.balloon = new Balloon(180, this._getGroundY(180) - 56, stats);
    this.balloon.hasPilot = false;
    this.balloon.hat =
      this.save.bestDistance >= 750 ? 'santa' : this.save.bestDistance >= 300 ? 'goggles' : 'bow';
    const totalLvls = Object.values(this.save.levels || {}).reduce((a, v) => a + (Number(v) || 0), 0);
    this.balloon.upgradeTier = Math.floor(totalLvls / 4);
    this.cameraX = 0;
    this.distanceMeters = 0;
    this.runCoins = 0;
    this.runFuels = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.nextMilestone = 250;
    this.activeBoss = null;
    this.bossCount = 0;
    this.nextBossMeter = 500;
    this.bossFuelTimer = 0;
    this.phase = 'intro';
    this.introTimer = 0;
    this.landingPad = null;
    this.sub = null;
    this.sharks = [];
    this.depthCharges = [];
    this.rocks = [];
    this.subDistance = 0;
    this.subTarget = 220;
    this.exitHoleX = null;
    this.activeMiniGame = null;
    this.launchTimer = 0;

    this.birds = [];
    this.hawks = [];
    this.embers = [];
    this.icicles = [];
    this.webs = [];
    this.weatherZones = [];
    this.thistles = [];
    this.lightnings = [];
    this.windGusts = [];
    this.fuels = [];
    this.coins = [];
    this.superCoins = [];
    this.patches = [];
    this.jellyfish = [];
    this.sonarRings = [];
    this.sonarCooldown = 0;
    this.masterMode = false;
    this.nextMiniEventMeter = 230;
    this.particles = [];
    this.floatingTexts = [];
    this.slowTimer = 0;

    this.nextHazardX = 640;
    this.nextFuelMeter = 115;
    this.nextCoinX = 380;
    this.heartbeatTimer = 0;
    this.statusMessage = '';
    this.statusTimer = 0;

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('shop-screen').classList.add('hidden');
    document.getElementById('boss-hud').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('touch-controls')?.classList.add('active');

    this.state = 'playing';
    notifyRunStart();
  }

  startDemoStage(type, idx) {
    this.startRun();
    this.demoMode = true;
    const b = this.balloon;
    b.hasPilot = true;
    b.stats.maxHp = 500;
    b.stats.maxFuel = 500;
    b.hp = 500;
    b.fuel = 500;
    b.y = this.height * 0.42;
    document.getElementById('demo-screen').classList.add('hidden');

    if (type === 'boss') {
      this.phase = 'flight';
      this.bossCount = idx;
      this.distanceMeters = (idx + 1) * 500;
      this.cameraX = this.distanceMeters * PIXELS_PER_METER;
      b.x = this.cameraX + 180;
      this.nextBossMeter = this.distanceMeters + 500;
      this.activeBoss = createBossForCount(idx, this.cameraX + this.width + 110, this.height * 0.35);
      document.getElementById('boss-name').textContent = `👾 ${this.activeBoss.name}`;
      document.getElementById('boss-hud').classList.remove('hidden');
      this._setStatus(`🧪 ÖVNING: ${this.activeBoss.name}`);
    } else if (idx === 0) {
      // Submarine Cave
      this.bossCount = 1;
      this.phase = 'underwater';
      const startSubX = this.cameraX + 170;
      const startCave = getCaveBounds(startSubX, this.height, this.bossCount);
      this.sub = new Submarine(startSubX, (startCave.ceilingY + startCave.floorY) / 2);
      this.subDistance = 0;
      this.subTarget = 160;
      this.subCoinsSpawned = 0;
      this.subCoinsCollected = 0;
      this.exitHoleX = null;
      this.nextSubHazardX = this.cameraX + this.width + 60;
      this.nextSubCoinX = this.cameraX + this.width + 140;
      this._setStatus('🧪 ÖVNING: Ubåtsgrottan (Space = Sonar!)');
    } else {
      this.phase = 'minigame';
      this.bossCount = idx;
      if (idx === 1) this.activeMiniGame = new TankStage(this.width, this.height, b);
      else if (idx === 2) this.activeMiniGame = new InvadersStage(this.width, this.height, b);
      else if (idx === 3) this.activeMiniGame = new PacManStage(this.width, this.height, b);
      else if (idx === 4) this.activeMiniGame = new DefenderStage(this.width, this.height, b);
      else this.activeMiniGame = new TetrisStage(this.width, this.height, b);
      this._setStatus(`🧪 ÖVNING: ${this.activeMiniGame.getHudLabel()}`);
    }
  }

  openShop() {
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('touch-controls')?.classList.remove('active');
    document.getElementById('shop-screen').classList.remove('hidden');
    this.state = 'shop';
    this._renderShop();
  }

  _renderShop() {
    document.getElementById('shop-wallet').textContent = `${this.save.coins}`;
    const list = document.getElementById('upgrades-list');
    list.innerHTML = '';

    UPGRADE_DEFS.forEach((def) => {
      const lvl = this.save.levels[def.id] || 0;
      const maxed = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def, lvl);
      const canAfford = this.save.coins >= cost;

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div>
          <div class="upgrade-top">
            <span class="upgrade-name">${def.icon} ${def.name}</span>
            <span class="upgrade-lvl">Nivå ${lvl}/${def.maxLevel}</span>
          </div>
          <p class="upgrade-desc">${def.desc(lvl)}</p>
        </div>
        <button class="upgrade-buy-btn" ${maxed || !canAfford ? 'disabled' : ''}>
          ${maxed ? 'Fullt uppgraderad ✓' : `Uppgradera (${cost} 🧶)`}
        </button>
      `;

      const btn = card.querySelector('.upgrade-buy-btn');
      btn.addEventListener('click', () => {
        if (!maxed && this.save.coins >= cost) {
          this.save.coins -= cost;
          this.save.levels[def.id] = lvl + 1;
          persistSave(this.save);
          syncProgress(this.save);
          sfx.playUpgrade();
          this._renderShop();
        }
      });

      list.appendChild(card);
    });
  }

  _endRun(reasonText, isVictory = false) {
    sfx.setBurner(false);
    this.state = 'gameover';
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('touch-controls')?.classList.remove('active');
    document.getElementById('status-banner').classList.add('hidden');
    document.getElementById('boss-hud').classList.add('hidden');

    const dist = Math.floor(this.distanceMeters);
    const distanceBonus = Math.floor(dist / 25) + (isVictory ? 200 : 0);
    const totalEarned = this.runCoins + distanceBonus;

    if (!this.demoMode) {
      this.save.coins += totalEarned;
      if (dist > this.save.bestDistance) {
        this.save.bestDistance = dist;
      }
      persistSave(this.save);
      syncProgress(this.save, true).then(() => this._loadLeaderboard());
    }

    // Rival-pep banner comparing against live family leaderboard!
    const rivalEl = document.getElementById('rival-banner');
    if (rivalEl && this.leaderboardRows.length > 0) {
      const session = getAuthSession();
      const meLower = session?.username?.toLowerCase() || '';
      const myBest = Math.max(dist, this.save.bestDistance);
      const ahead = this.leaderboardRows
        .filter((r) => r.username.toLowerCase() !== meLower && r.bestDistance > myBest)
        .sort((a, b) => a.bestDistance - b.bestDistance);

      if (ahead.length > 0) {
        const nextRival = ahead[0];
        const diffM = nextRival.bestDistance - myBest;
        rivalEl.textContent = `🔥 Bara ${diffM} m kvar för att slå ${nextRival.username} (${nextRival.bestDistance} m)!`;
        rivalEl.classList.remove('hidden');
      } else {
        rivalEl.textContent = '🏆 Du har bästa rekordet i familjeligan!';
        rivalEl.classList.remove('hidden');
      }
    } else if (rivalEl) {
      rivalEl.classList.add('hidden');
    }

    document.getElementById('gameover-reason').textContent = reasonText;
    document.getElementById('gameover-title').textContent = isVictory
      ? '🏆 Grattis! Bella klarade hela äventyret!'
      : dist >= this.save.bestDistance && dist > 0
        ? 'Nytt rekord!'
        : 'Färden avslutad!';
    document.getElementById('final-distance').textContent = `${dist} m`;
    document.getElementById('final-best').textContent = `${this.save.bestDistance} m`;
    document.getElementById('final-coins').textContent = `+${totalEarned} 🧶`;
    document.getElementById('shop-coins-badge').textContent = `${this.save.coins}`;
    const nextM = getCurrentMission(this.save);
    document.getElementById('gameover-mission').textContent = `🎯 Aktivt uppdrag: ${nextM.label} (+${nextM.reward} 🧶)`;

    document.getElementById('gameover-screen').classList.remove('hidden');
  }

  _setStatus(msg) {
    this.statusMessage = msg;
    this.statusTimer = 1.1;
  }

  _spawnParticles(x, y, color, count = 8, speed = 80) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        r: 2.5 + Math.random() * 3.5,
        color,
      });
    }
  }

  _getGroundY(worldX) {
    const base = this.height - 54;
    return (
      base +
      Math.sin(worldX * 0.0032) * 18 +
      Math.cos(worldX * 0.0075) * 9
    );
  }

  _spawnSingleHazard(spawnX, diff) {
    const roll = Math.random();

    if (roll < 0.20) {
      // Bird or bird flock
      const flockSize =
        this.distanceMeters > 220 && Math.random() < 0.35 + diff * 0.45
          ? 2 + (Math.random() < diff * 0.65 ? 1 : 0)
          : 1;
      const baseY = 90 + Math.random() * (this.height - 250);
      const speed = 130 + diff * 165 + Math.random() * 55;
      for (let i = 0; i < flockSize; i++) {
        this.birds.push(
          new BirdHazard(spawnX + i * 50, baseY + (i % 2 === 0 ? -18 : 22) * i, speed, 16 + diff * 20)
        );
      }
    } else if (roll < 0.31 && this.distanceMeters > 180) {
      // Diving Hawk predator!
      const hy = 70 + Math.random() * 90;
      this.hawks.push(new HawkHazard(spawnX, hy, 200 + diff * 130));
    } else if (roll < 0.46) {
      // Heavy Rain or Hail storm cloud
      const isHail = Math.random() < 0.4 + diff * 0.35;
      const w = 150 + Math.random() * 85;
      const h = this.height * (0.52 + Math.random() * 0.28);
      const y = 30 + Math.random() * 65;
      this.weatherZones.push(new WeatherZone(spawnX + w / 2, y, w, h, isHail ? 'hail' : 'rain'));
    } else if (roll < 0.57) {
      // Cold updraft that makes the balloon rise!
      const w = 125 + Math.random() * 60;
      const h = this.height * 0.64;
      const y = this.height * 0.2;
      this.weatherZones.push(new WeatherZone(spawnX + w / 2, y, w, h, 'cold'));
    } else if (roll < 0.68) {
      // Spiky wind-borne thistle
      const ty = 95 + Math.random() * (this.height - 240);
      this.thistles.push(new ThistleHazard(spawnX, ty, 75 + diff * 95, 22 + diff * 22));
    } else if (roll < 0.77 && this.distanceMeters > 100) {
      // Telegraphed lightning storm cloud
      const w = 145;
      const ly = 55 + Math.random() * 55;
      const bh = Math.min(360, this.height - ly - 90);
      this.lightnings.push(new LightningCloud(spawnX + w / 2, ly, w, bh));
    } else if (roll < 0.85 && this.distanceMeters > 260) {
      // Rising fiery embers from below
      const count = 1 + (Math.random() < diff * 0.6 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        this.embers.push(
          new EmberHazard(spawnX + i * 65, this.height - 70, -(105 + diff * 55), -(45 + diff * 40))
        );
      }
    } else if (roll < 0.92 && this.distanceMeters > 340) {
      // Dropping icicle from above
      this.icicles.push(new IcicleDrop(spawnX + 40, 62));
    } else if (roll < 0.96 && this.distanceMeters > 140) {
      // Sticky yarn web trap
      const wy = 110 + Math.random() * (this.height - 260);
      this.webs.push(new WebTrap(spawnX, wy));
    } else {
      // Horizontal wind gust
      const dir = Math.random() < 0.76 ? -1 : 1;
      const wy = 110 + Math.random() * (this.height - 260);
      this.windGusts.push(new WindGust(spawnX + 100, wy, 210, 105, dir));
    }
  }

  _updateSpawners() {
    const spawnRightX = this.cameraX + this.width + 140;

    // 1. Fuel canisters every ~125-205m
    if (this.distanceMeters >= this.nextFuelMeter) {
      const fy = 110 + Math.random() * (this.height - 270);
      this.fuels.push(new FuelPickup(spawnRightX, fy));
      const spacing = 125 + Math.min(80, this.distanceMeters * 0.02);
      this.nextFuelMeter = this.distanceMeters + spacing;
    }

    // 2. Yarn coins
    if (spawnRightX >= this.nextCoinX) {
      const cy = 95 + Math.random() * (this.height - 250);
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        this.coins.push(new CoinPickup(spawnRightX + i * 38, cy + Math.sin(i * 0.7) * 18));
      }
      this.nextCoinX = spawnRightX + 320 + Math.random() * 240;
    }

    // 3. Escalating multi-layered Hazards
    if (spawnRightX >= this.nextHazardX) {
      // Smooth endless difficulty curve (a bit gentler before first boss, keeps scaling!)
      const diff = 1 - Math.exp(-this.distanceMeters / 1700);
      this._spawnSingleHazard(spawnRightX, diff);

      // Chance for a second simultaneous hazard at different height/offset as you go further
      if (this.distanceMeters > 450 && Math.random() < 0.12 + diff * 0.44) {
        this._spawnSingleHazard(spawnRightX + 115 + Math.random() * 80, diff);
      }

      const minGap = 245 - diff * 130;
      this.nextHazardX = spawnRightX + minGap + Math.random() * (145 - diff * 50);
    }

    // 4. Risk/Reward Mini-Events every ~250m (Coin Rain, Wind Tunnel, or V-Flock + Super Button!)
    if (this.distanceMeters >= this.nextMiniEventMeter) {
      this.nextMiniEventMeter = this.distanceMeters + 245 + Math.random() * 85;
      const ev = Math.floor(Math.random() * 3);
      if (ev === 0) {
        this._setStatus('✨ MYNTREGN! Plocka så många du hinner!');
        for (let i = 0; i < 9; i++) {
          this.coins.push(new CoinPickup(spawnRightX + i * 34, 90 + ((i * 53) % (this.height - 230))));
        }
        this.superCoins.push(new SuperCoinPickup(spawnRightX + 150, 95));
      } else if (ev === 1) {
        this._setStatus('🍃 VINDTUNNEL! Medvind & bonusknappar!');
        const wy = 140 + Math.random() * (this.height - 300);
        this.windGusts.push(new WindGust(spawnRightX + 120, wy, 290, 120, 1));
        this.superCoins.push(new SuperCoinPickup(spawnRightX + 120, wy));
      } else {
        this._setStatus('🐦 FÅGELFLOCK! Guldknapp & laglapp högt upp!');
        const baseY = 170 + Math.random() * (this.height - 340);
        for (let i = 0; i < 3; i++) {
          this.birds.push(new BirdHazard(spawnRightX + i * 48, baseY + (i - 1) * 34, 165, 10));
        }
        this.superCoins.push(new SuperCoinPickup(spawnRightX + 60, 88));
        if (this.balloon && this.balloon.hp < this.balloon.stats.maxHp * 0.85) {
          this.patches.push(new PatchPickup(spawnRightX + 140, 105));
        }
      }
    }
  }

  _updatePlaying(dt, nowMs) {
    const b = this.balloon;
    const stats = b.stats;
    const ctrl = this.input.getAxes();

    // Non-blocking background heartbeat every 8s to validate distance & coin progression
    if (!this.demoMode) {
      this.heartbeatTimer = (this.heartbeatTimer || 0) + dt;
      if (this.heartbeatTimer >= 8.0) {
        this.heartbeatTimer = 0;
        sendHeartbeat(this.distanceMeters, this.runCoins);
      }
    }

    // Update gamepad badge (cached)
    if (this._hudCache.padConn !== this.input.gamepadConnected) {
      const padBadge = document.getElementById('gamepad-badge');
      const padStatus = document.getElementById('gamepad-status');
      if (this.input.gamepadConnected) {
        padBadge.classList.add('connected');
        padBadge.classList.remove('muted');
        padStatus.textContent = 'Joystick ansluten';
      } else {
        padBadge.classList.remove('connected');
        padBadge.classList.add('muted');
        padStatus.textContent = 'Tangentbord';
      }
      this._hudCache.padConn = this.input.gamepadConnected;
    }

    if (this.phase === 'intro') {
      this._updateIntro(dt);
      return;
    }
    if (this.phase === 'underwater') {
      sfx.setBurner(false);
      this._updateUnderwater(dt, ctrl);
      return;
    }
    if (this.phase === 'minigame' && this.activeMiniGame) {
      sfx.setBurner(false);
      this._updateMiniGame(dt, ctrl);
      return;
    }
    if (this.phase === 'launch') {
      sfx.setBurner(false);
      this._updateLaunch(dt);
      return;
    }

    // Classic arcade side-scroller: camera scrolls steadily, balloon moves freely left/right on screen
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    const slowMult = this.slowTimer > 0 ? 0.42 : 1;

    // Lock camera scrolling during boss fights and landing!
    if (this.activeBoss) {
      // Tighter emergency fuel drop during boss fights: only below 30% fuel, every 14s, restores +25%
      this.bossFuelTimer += dt;
      if (this.bossFuelTimer >= 14.0 && b.fuel < stats.maxFuel * 0.30) {
        this.bossFuelTimer = 0;
        const fx = this.cameraX + 120 + Math.random() * (this.width - 240);
        const drop = new FuelPickup(fx, 110 + Math.random() * (this.height * 0.4));
        drop.isBossDrop = true;
        this.fuels.push(drop);
      }
    } else if (this.phase === 'flight' && !this.masterMode && this.distanceMeters >= this.nextBossMeter) {
      // Trigger next unique Boss encounter (6 unique bosses, never repeating!)
      const nextBoss = createBossForCount(
        this.bossCount,
        this.cameraX + this.width + 110,
        this.height * 0.35
      );
      if (nextBoss) {
        this.activeBoss = nextBoss;
        this.bossFuelTimer = 0;
        document.getElementById('boss-name').textContent = `👾 ${this.activeBoss.name}`;
        document.getElementById('boss-hud').classList.remove('hidden');
        this._setStatus(`⚠️ BOSS: ${this.activeBoss.name}!`);
      } else {
        this.masterMode = true;
        this._setStatus('👑 MÄSTARLÄGE! Alla 6 bossar besegrade — 2x garnmynt!');
        this.floatingTexts.push(new FloatingText(b.x, b.y - 60, '👑 MÄSTARLÄGE (2x 🧶)', '#ffe88a'));
      }
    }

    const scrollSpeed = (this.activeBoss || this.phase === 'landing') ? 0 : stats.baseSpeed;
    const moveSpeed = stats.steerSpeed * slowMult;
    const targetSteerVx = ctrl.x * moveSpeed;
    b.steerVx = (b.steerVx || 0) + (targetSteerVx - (b.steerVx || 0)) * Math.min(1, dt * 8.5);
    b.vx = scrollSpeed + b.steerVx;

    // Self-healing seam upgrade
    if (stats.regenPerSec > 0 && b.hp > 0 && b.hp < stats.maxHp) {
      b.hp = Math.min(stats.maxHp, b.hp + stats.regenPerSec * dt);
    }

    // Vertical forces
    const gravity = 165;
    let ay = gravity;

    b.burnerActive = ctrl.burner && b.fuel > 0;
    sfx.setBurner(b.burnerActive);
    if (b.burnerActive) {
      ay -= stats.burnerPower * Math.max(0.55, Math.abs(ctrl.y));
      b.fuel = Math.max(0, b.fuel - stats.fuelBurnRate * dt);
      if (Math.random() < 0.45) {
        this._spawnParticles(b.x, b.y + 18, '#ffd470', 1, 35);
      }
    } else if (ctrl.vent) {
      ay += 170;
    }

    // Weather zone effects
    const env = b.getEnvelopeCenter();
    let inRain = false;
    let inHail = false;
    let inCold = false;

    for (const wz of this.weatherZones) {
      if (wz.contains(env.x, env.y)) {
        if (wz.type === 'rain') {
          inRain = true;
          ay += 390 * stats.weatherResist;
        } else if (wz.type === 'hail') {
          inHail = true;
          ay += 490 * stats.weatherResist;
          b.hp = Math.max(0, b.hp - 14 * stats.damageMult * stats.weatherResist * dt);
        } else if (wz.type === 'cold') {
          inCold = true;
          ay -= 410;
        }
      }
    }

    // Wind gusts (headwind/tailwind)
    let windPush = 0;
    let windDir = 0;
    for (const wg of this.windGusts) {
      if (wg.contains(env.x, env.y)) {
        const resist = wg.dir < 0 ? stats.weatherResist : 1;
        windPush += wg.dir * 135 * resist;
        windDir = wg.dir;
      }
    }

    if (inHail) this._setStatus('❄️ Hagel! Trycker ner hårt & sliter på tyget');
    else if (inRain) this._setStatus('🌧️ Regn! Tungt regn trycker ner ballongen');
    else if (inCold) this._setStatus('🌬️ Kyla! Ballongen stiger snabbt');
    else if (windDir < 0) this._setStatus('💨 Motvind! Trycker ballongen bakåt');
    else if (windDir > 0) this._setStatus('🍃 Medvind! Extra skjuts framåt');
    else if (b.fuel <= 0) this._setStatus('⛽ Slut på bränsle!');

    // Integrate velocity & position
    b.vy += ay * dt;
    b.vy *= Math.pow(0.86, dt * 6); // air drag
    b.vy = Math.max(-320, Math.min(360, b.vy));

    b.x += (b.vx + windPush) * dt;
    b.y += b.vy * dt;

    // Gentle ceiling clamp
    if (b.y < 64) {
      b.y = 64;
      if (b.vy < 0) b.vy *= 0.25;
    }

    // Tilt feedback
    const targetTilt = Math.max(-0.2, Math.min(0.2, (b.steerVx || 0) * 0.0007 + b.vy * 0.0004));
    b.tilt += (targetTilt - b.tilt) * Math.min(1, dt * 6);

    if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);

    // Steady camera scroll + keep balloon within left..right screen bounds
    this.cameraX += scrollSpeed * dt;
    const minScreenX = this.cameraX + 56;
    const maxScreenX = this.cameraX + this.width - 72;
    if (b.x < minScreenX) {
      b.x = minScreenX;
      if (b.steerVx < 0) b.steerVx = 0;
    } else if (b.x > maxScreenX) {
      b.x = maxScreenX;
      if (b.steerVx > 0) b.steerVx = 0;
    }
    this.distanceMeters = Math.max(0, this.cameraX / PIXELS_PER_METER);

    // Ground or Landing Pad collision check
    if (this.phase === 'landing' && this.landingPad) {
      const pad = this.landingPad;
      this._setStatus('⚓ Landa ballongen på bryggan vid ubåten!');
      if (b.y + 52 >= pad.y - 6 && Math.abs(b.x - pad.x) < pad.width * 0.55) {
        // Full downward speed slams & bursts the balloon immediately!
        if (b.vy > 225) {
          b.hp = 0;
          sfx.playHit();
          this._spawnParticles(b.x, pad.y, '#d95d47', 22, 160);
          this._endRun('KRASCHADE PÅ BRYGGAN');
          return;
        }
        // Require a reasonably soft landing (not full speed)
        const tooFastDown = b.vy > 125;
        const tooFastSide = Math.abs(b.steerVx || 0) > 135;
        if (tooFastDown || tooFastSide) {
          b.y = pad.y - 58;
          b.vy = -170;
          b.hp = Math.max(0, b.hp - Math.round(14 * stats.damageMult));
          sfx.playHit();
          this._setStatus('⚠️ För hårt! Landa mjukare på bryggan!');
          this.floatingTexts.push(new FloatingText(b.x, b.y - 45, '💥 För hårt!', '#ff9d80'));
          this._spawnParticles(b.x, pad.y, '#e8dcc4', 10, 95);
        } else {
          // Soft landing on dock -> hop into submarine!
          this.phase = 'underwater';
          const startSubX = this.cameraX + 170;
          const startCave = getCaveBounds(startSubX, this.height, this.bossCount);
          this.sub = new Submarine(startSubX, (startCave.ceilingY + startCave.floorY) / 2);
          this.subDistance = 0;
          this.subTarget = 200 + this.bossCount * 35;
          this.subCoinsSpawned = 0;
          this.subCoinsCollected = 0;
          this.sharks = [];
          this.depthCharges = [];
          this.rocks = [];
          this.coins = [];
          this.fuels = [];
          this.nextSubHazardX = this.cameraX + this.width + 60;
          this.nextSubCoinX = this.cameraX + this.width + 140;
          sfx.playUpgrade();
          this._setStatus('🚤 Under ytan! Ta minst hälften av knapparna!');
          return;
        }
      } else if (b.y + 52 >= this.height - 50) {
        b.y = this.height - 102;
        b.vy = -125;
      }
    } else {
      const groundY = this._getGroundY(b.x);
      if (b.y + 52 >= groundY) {
        if (b.fuel <= 0) {
          this._endRun('BRÄNSLET TOG SLUT');
          return;
        }
        if (b.vy > 210) {
          b.hp = 0;
          sfx.playHit();
          this._spawnParticles(b.x, groundY - 6, '#d95d47', 22, 160);
          this._endRun('KRASCHADE I FULL FART');
          return;
        }
        b.y = groundY - 52;
        if (b.vy > 40) {
          b.hp = Math.max(0, b.hp - 18 * stats.damageMult);
          b.vy = -120;
          sfx.playHit();
          this._spawnParticles(b.x, groundY - 6, '#82a86e', 10, 90);
        } else {
          b.vy = -45;
        }
      }
    }

    // Update & collide birds
    for (const bird of this.birds) {
      bird.update(dt, this.time);
      if (!bird.hit && b.invulnTimer <= 0) {
        const dx = bird.x - env.x;
        const dy = bird.y - env.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bird.radius + b.envelopeRadius - 4) {
          bird.hit = true;
          const dmg = Math.round(20 * stats.damageMult);
          b.hp = Math.max(0, b.hp - dmg);
          b.invulnTimer = 0.85;
          b.vy += 45;
          sfx.playHit();
          this._setStatus('🐦 Fågelnäbb tog hål i tyget!');
          this._spawnParticles(bird.x, bird.y, '#f2e8d5', 12, 120);
        } else if (!bird.closeCalled && dist < bird.radius + b.envelopeRadius + 24 && bird.x < env.x) {
          bird.closeCalled = true;
          const bonus = this.masterMode ? 6 : 3;
          this.runCoins += bonus;
          sfx.playCloseCall();
          this.floatingTexts.push(new FloatingText(env.x, env.y - 36, `✨ Nära ögat! +${bonus} 🧶`, '#a8f0c6'));
        }
      }
    }

    // Update & collide thistles
    for (const th of this.thistles) {
      th.update(dt, this.time);
      if (!th.hit && b.invulnTimer <= 0) {
        const dist = Math.hypot(th.x - env.x, th.y - env.y);
        if (dist < th.radius + b.envelopeRadius - 4) {
          th.hit = true;
          const dmg = Math.round(28 * stats.damageMult);
          b.hp = Math.max(0, b.hp - dmg);
          b.invulnTimer = 0.85;
          b.vy += 35;
          sfx.playHit();
          this._setStatus('🌵 Taggig tistel rev i tyget!');
          this._spawnParticles(th.x, th.y, '#d95d47', 12, 110);
        } else if (!th.closeCalled && dist < th.radius + b.envelopeRadius + 22 && th.x < env.x) {
          th.closeCalled = true;
          const bonus = this.masterMode ? 6 : 3;
          this.runCoins += bonus;
          sfx.playCloseCall();
          this.floatingTexts.push(new FloatingText(env.x, env.y - 36, `✨ Nära ögat! +${bonus} 🧶`, '#a8f0c6'));
        }
      }
    }

    // Update & collide lightning clouds
    for (const lc of this.lightnings) {
      lc.update(dt);
      if (!lc.hasHitThisStrike && b.invulnTimer <= 0 && lc.hitsPoint(env.x, env.y)) {
        lc.hasHitThisStrike = true;
        const dmg = Math.round(30 * stats.damageMult);
        b.hp = Math.max(0, b.hp - dmg);
        b.invulnTimer = 0.9;
        b.vy += 65;
        sfx.playHit();
        this._setStatus('⚡ Blixtnedslag i ballongen!');
        this._spawnParticles(env.x, env.y, '#ffe97d', 16, 150);
      }
    }

    // Update & collide diving hawks
    for (const hawk of this.hawks) {
      hawk.update(dt, env.y, env.x);
      if (!hawk.hit && b.invulnTimer <= 0) {
        const dist = Math.hypot(hawk.x - env.x, hawk.y - env.y);
        if (dist < hawk.radius + b.envelopeRadius - 4) {
          hawk.hit = true;
          const dmg = Math.round(28 * stats.damageMult);
          b.hp = Math.max(0, b.hp - dmg);
          b.invulnTimer = 0.85;
          b.vy += 55;
          sfx.playHit();
          this._setStatus('🦅 Dykande hök rev tyget!');
          this._spawnParticles(hawk.x, hawk.y, '#c97b5d', 14, 130);
        } else if (!hawk.closeCalled && dist < hawk.radius + b.envelopeRadius + 24 && hawk.x < env.x) {
          hawk.closeCalled = true;
          const bonus = this.masterMode ? 6 : 3;
          this.runCoins += bonus;
          sfx.playCloseCall();
          this.floatingTexts.push(new FloatingText(env.x, env.y - 36, `✨ Nära ögat! +${bonus} 🧶`, '#a8f0c6'));
        }
      }
    }

    // Update & collide rising embers
    for (const em of this.embers) {
      em.update(dt, this.time);
      if (!em.hit && b.invulnTimer <= 0) {
        const dist = Math.hypot(em.x - env.x, em.y - env.y);
        if (dist < em.radius + b.envelopeRadius - 4) {
          em.hit = true;
          const dmg = Math.round(20 * stats.damageMult);
          b.hp = Math.max(0, b.hp - dmg);
          b.invulnTimer = 0.75;
          b.vy -= 90;
          sfx.playHit();
          this._setStatus('🔥 Het gnista brände hål!');
          this._spawnParticles(em.x, em.y, '#ff9d47', 12, 110);
        }
      }
    }

    // Update & collide dropping icicles
    for (const ic of this.icicles) {
      ic.update(dt, env.x);
      if (!ic.hit && b.invulnTimer <= 0) {
        const dist = Math.hypot(ic.x - env.x, ic.y - env.y);
        if (dist < ic.radius + b.envelopeRadius - 4) {
          ic.hit = true;
          const dmg = Math.round(26 * stats.damageMult);
          b.hp = Math.max(0, b.hp - dmg);
          b.invulnTimer = 0.85;
          b.vy += 120;
          sfx.playHit();
          this._setStatus('🧊 Istapp träffade ballongen!');
          this._spawnParticles(ic.x, ic.y, '#dff5ff', 14, 120);
        }
      }
    }

    // Collide sticky yarn webs
    for (const web of this.webs) {
      if (!web.hit) {
        const dist = Math.hypot(web.x - env.x, web.y - env.y);
        if (dist < web.radius + b.envelopeRadius - 6) {
          web.hit = true;
          this.slowTimer = 1.8;
          b.vy *= 0.35;
          sfx.playHit();
          this._setStatus('🕸️ Klibbigt garnnät bromsar dig!');
          this._spawnParticles(web.x, web.y, '#f8f4ec', 10, 70);
        }
      }
    }

    // Update & collect fuel (with magnet pull)
    for (const fuel of this.fuels) {
      fuel.update(this.time);
      if (!fuel.collected) {
        const dx = b.x - fuel.x;
        const dy = (b.y + 8) - fuel.y;
        const dist = Math.hypot(dx, dy);
        if (stats.magnetRange > 0 && dist < fuel.radius + 36 + stats.magnetRange) {
          fuel.x += (dx / Math.max(1, dist)) * 220 * dt;
          fuel.baseY += (dy / Math.max(1, dist)) * 220 * dt;
          fuel.y = fuel.baseY;
        }
        if (dist < fuel.radius + 36) {
          fuel.collected = true;
          this.runFuels += 1;
          const refillFrac = fuel.isBossDrop ? 0.25 : 0.70;
          b.fuel = Math.min(stats.maxFuel, b.fuel + stats.maxFuel * refillFrac);
          sfx.playFuel();
          this._setStatus('⛽ Bränsle påfyllt!');
          this.floatingTexts.push(
            new FloatingText(fuel.x, fuel.y - 14, `+${Math.round(refillFrac * 100)}% ⛽`, '#ffd980')
          );
          this._spawnParticles(fuel.x, fuel.y, '#dfa23b', 12, 100);
        }
      }
    }

    // Collect Super Coins (+5) & Repair Patches (+18 HP)
    for (const sc of this.superCoins) {
      if (!sc.collected) {
        const dist = Math.hypot(sc.x - b.x, sc.y - (b.y + 6));
        if (dist < sc.radius + 38 + stats.magnetRange * 0.4) {
          sc.collected = true;
          const gained = Math.round(5 * stats.coinBonusMult * (this.masterMode ? 2 : 1));
          this.runCoins += gained;
          sfx.playUpgrade();
          this.floatingTexts.push(new FloatingText(sc.x, sc.y - 12, `⭐ +${gained} 🧶`, '#ffe88a'));
          this._spawnParticles(sc.x, sc.y, '#ffd54f', 12, 95);
        }
      }
    }
    for (const pt of this.patches) {
      if (!pt.collected) {
        const dist = Math.hypot(pt.x - b.x, pt.y - (b.y + 6));
        if (dist < pt.radius + 38) {
          pt.collected = true;
          b.hp = Math.min(stats.maxHp, b.hp + 18);
          sfx.playFuel();
          this.floatingTexts.push(new FloatingText(pt.x, pt.y - 12, '🩹 +18 tyg', '#a8f0c6'));
          this._spawnParticles(pt.x, pt.y, '#7db585', 10, 85);
        }
      }
    }

    // Combo timer decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    // Collect coins with combo multiplier + magnet + luck
    for (const coin of this.coins) {
      if (!coin.collected) {
        const dx = b.x - coin.x;
        const dy = (b.y + 6) - coin.y;
        const dist = Math.hypot(dx, dy);
        if (stats.magnetRange > 0 && dist < coin.radius + 36 + stats.magnetRange) {
          coin.x += (dx / Math.max(1, dist)) * 260 * dt;
          coin.y += (dy / Math.max(1, dist)) * 260 * dt;
        }
        if (dist < coin.radius + 36) {
          coin.collected = true;
          this.comboCount += 1;
          this.comboTimer = 2.4;
          const mult = Math.min(4, 1 + Math.floor((this.comboCount - 1) / 3));
          this.maxCombo = Math.max(this.maxCombo, mult);
          const gained = Math.max(1, Math.round(mult * stats.coinBonusMult));
          this.runCoins += gained;
          const fuelSip = Math.max(2.5, stats.maxFuel * 0.025);
          const hadRoom = b.fuel < stats.maxFuel;
          b.fuel = Math.min(stats.maxFuel, b.fuel + fuelSip);
          sfx.playCoin();
          const fuelTag = hadRoom ? ' +⛽' : '';
          const label = mult > 1 ? `+${gained} 🧶 (x${mult})${fuelTag}` : `+${gained} 🧶${fuelTag}`;
          this.floatingTexts.push(new FloatingText(coin.x, coin.y - 10, label, '#ffe88a'));
          this._spawnParticles(coin.x, coin.y, '#ffe07d', 7, 70);
        }
      }
    }

    // Distance milestones every 250 m
    if (this.distanceMeters >= this.nextMilestone) {
      const mDist = this.nextMilestone;
      this.nextMilestone += 250;
      const mBonus = Math.round(15 * stats.coinBonusMult);
      this.runCoins += mBonus;
      b.hp = Math.min(stats.maxHp, b.hp + 10);
      sfx.playUpgrade();
      this._setStatus(`🏁 Milstolpe ${mDist} m! +${mBonus} 🧶 & +10 tyg`);
      this.floatingTexts.push(new FloatingText(b.x, b.y - 65, `🏁 ${mDist} m! +${mBonus} 🧶`, '#a8f0c6'));
    }

    // Live mission tracking & completion
    const mission = getCurrentMission(this.save);
    let mProgress = 0;
    if (mission.type === 'distance') mProgress = Math.floor(this.distanceMeters);
    else if (mission.type === 'coins') mProgress = this.runCoins;
    else if (mission.type === 'fuels') mProgress = this.runFuels;
    else if (mission.type === 'combo') mProgress = this.maxCombo;

    if (mProgress >= mission.target) {
      this.runCoins += mission.reward;
      this.save.missionIndex = (this.save.missionIndex || 0) + 1;
      sfx.playUpgrade();
      this._setStatus(`🎯 Uppdrag klart! +${mission.reward} 🧶`);
      this.floatingTexts.push(new FloatingText(b.x, b.y - 88, `🎯 Klart! +${mission.reward} 🧶`, '#ffe88a'));
    }

    // Particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Prune offscreen entities
    const pruneLeft = this.cameraX - 260;
    this.birds = this.birds.filter((o) => o.x > pruneLeft && !o.hit);
    this.hawks = this.hawks.filter((o) => o.x > pruneLeft && !o.hit);
    this.embers = this.embers.filter((o) => o.x > pruneLeft && o.y > -40 && !o.hit);
    this.icicles = this.icicles.filter((o) => o.x > pruneLeft && o.y < this.height + 40 && !o.hit);
    this.webs = this.webs.filter((o) => o.x > pruneLeft && !o.hit);
    this.thistles = this.thistles.filter((o) => o.x > pruneLeft && !o.hit);
    this.weatherZones = this.weatherZones.filter((o) => o.x + o.width / 2 > pruneLeft);
    this.lightnings = this.lightnings.filter((o) => o.x + o.width / 2 > pruneLeft);
    this.windGusts = this.windGusts.filter((o) => o.x + o.width / 2 > pruneLeft);
    this.fuels = this.fuels.filter((o) => o.x > pruneLeft && !o.collected);
    this.coins = this.coins.filter((o) => o.x > pruneLeft && !o.collected);
    this.superCoins = this.superCoins.filter((o) => o.x > pruneLeft && !o.collected);
    this.patches = this.patches.filter((o) => o.x > pruneLeft && !o.collected);

    // Update & collide Active Boss (Mario-style stomp + push)
    if (this.activeBoss) {
      const boss = this.activeBoss;
      const arenaLeft = this.cameraX;
      const arenaRight = this.cameraX + this.width;
      const arenaGround = this._getGroundY(boss.x);

      boss.update(dt, this.time, arenaLeft, arenaRight, arenaGround, b.x, b.y, (px, py, vx, vy) => {
        // Boss projectile: fast bird/hailstone
        const proj = new BirdHazard(px, py, Math.abs(vx), 8);
        this.birds.push(proj);
      });

      // StormGolemBoss lightning bolt check
      if (boss.lightningActive && b.invulnTimer <= 0) {
        if (Math.abs(env.x - boss.x) < 38 && env.y > boss.y + 20) {
          b.hp = Math.max(0, b.hp - Math.round(24 * stats.damageMult));
          b.invulnTimer = 0.9;
          sfx.playHit();
          this._setStatus('⚡ Bossens blixt träffade!');
          this._spawnParticles(env.x, env.y, '#ffe97d', 14, 130);
        }
      }

      // PaperDragonBoss tail segment collision
      if (boss.segments && b.invulnTimer <= 0) {
        for (const seg of boss.segments) {
          if (Math.hypot(seg.x - env.x, seg.y - env.y) < 42) {
            b.hp = Math.max(0, b.hp - Math.round(18 * stats.damageMult));
            b.invulnTimer = 0.85;
            b.vy = -120;
            sfx.playHit();
            this._setStatus('🐉 Akta drakens svans! Trampa på huvudet!');
            break;
          }
        }
      }

      // NightOwlBoss expanding sound-wave ring collision
      if (boss.rings && b.invulnTimer <= 0) {
        for (const ring of boss.rings) {
          const dRing = Math.hypot(ring.x - env.x, ring.y - env.y);
          if (!ring.hit && Math.abs(dRing - ring.r) < 16) {
            ring.hit = true;
            b.hp = Math.max(0, b.hp - Math.round(18 * stats.damageMult));
            b.invulnTimer = 0.8;
            sfx.playHit();
            this._setStatus('🦉 Nattugglans ljudvåg träffade!');
            break;
          }
        }
      }

      // Collision between Balloon & Boss
      const dx = b.x - boss.x;
      const dy = (b.y - 6) - boss.y;
      const dist = Math.hypot(dx, dy);
      if (dist < boss.radius + 34) {
        const isStomp = b.y + 28 < boss.y && b.vy > -25;
        const isStrongPush = Math.abs(b.steerVx || 0) > 135;

        if (isStomp && boss.canStomp()) {
          if (boss.takeDamage(1, (b.steerVx || 0) * 0.45, 75)) {
            b.vy = -265;
            b.invulnTimer = 0.45;
            sfx.playUpgrade();
            this.floatingTexts.push(new FloatingText(boss.x, boss.y - 45, '💥 TRAMP!', '#ffe88a'));
            this._spawnParticles(boss.x, boss.y - 25, '#ffe88a', 14, 130);
          }
        } else if (isStrongPush && boss.name.startsWith('Stormjätten') && boss.canStomp()) {
          // Only Stormjätten can be shoved into the arena wall!
          const pushDir = Math.sign(b.steerVx || 1);
          boss.vx += pushDir * 310;
          b.steerVx = -pushDir * 150;
          b.invulnTimer = 0.45;
          sfx.playHit();
          this.floatingTexts.push(new FloatingText(boss.x, boss.y - 45, '💨 KNUFF!', '#a8f0c6'));
          this._spawnParticles(boss.x, boss.y, '#fff5dc', 12, 110);
        } else if (b.invulnTimer <= 0) {
          b.hp = Math.max(0, b.hp - Math.round(24 * stats.damageMult));
          b.invulnTimer = 0.9;
          b.vy = dy < 0 ? -190 : 120;
          b.steerVx = dx < 0 ? -170 : 170;
          sfx.playHit();
          this._setStatus(boss.canStomp() ? '💥 Hoppa PÅ bossen ovanifrån!' : '🛡️ Bossen har skydd — vänta!');
          this._spawnParticles(env.x, env.y, '#d95d47', 12, 120);
        }
      }

      // Update Boss HUD
      const bossPct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      document.getElementById('boss-hp-bar').style.width = `${bossPct}%`;
      document.getElementById('boss-hint').textContent = boss.canStomp()
        ? 'Hoppa på eller knuffa undan!'
        : 'Akta taggarna — vänta!';

      // Boss defeated! -> Final Victory OR unique retro bonus stage!
      if (boss.defeated) {
        const reward = Math.round((45 + this.bossCount * 25) * stats.coinBonusMult);
        this.runCoins += reward;
        b.hp = Math.min(stats.maxHp, b.hp + 25);
        b.fuel = Math.min(stats.maxFuel, b.fuel + stats.maxFuel * 0.20);
        const defeatedIdx = this.bossCount;
        this.bossCount += 1;
        this.nextBossMeter += 500;
        this.activeBoss = null;
        document.getElementById('boss-hud').classList.add('hidden');
        sfx.playUpgrade();

        if (boss.isFinalBoss) {
          this._endRun('🏆 DU KLARADE HELA SPELET!', true);
          return;
        }

        // Clear sky hazards
        this.birds = [];
        this.hawks = [];
        this.weatherZones = [];
        this.thistles = [];
        this.lightnings = [];
        this.windGusts = [];
        this.embers = [];
        this.icicles = [];
        this.webs = [];

        if (defeatedIdx === 0) {
          // After Boss 1 -> Coastal Dock -> Submarine Cave
          this.phase = 'landing';
          this.landingPad = {
            x: this.cameraX + this.width * 0.72,
            y: this.height - 64,
            width: 140,
          };
          this._setStatus(`🏆 Boss besegrad (+${reward} 🧶)! Landa på bryggan!`);
        } else {
          // After Bosses 2..6 -> Tank, Space Invaders, Pac-Man, Defender, Mini Tetris!
          this.phase = 'minigame';
          if (defeatedIdx === 1) {
            this.activeMiniGame = new TankStage(this.width, this.height, b);
            this._setStatus('🛡️ Stridsvagn! Hoppa med ↑ & skjut med Space!');
          } else if (defeatedIdx === 2) {
            this.activeMiniGame = new InvadersStage(this.width, this.height, b);
            this._setStatus('👾 Space Invaders! Skjut ner alla rymdkryp!');
          } else if (defeatedIdx === 3) {
            this.activeMiniGame = new PacManStage(this.width, this.height, b);
            this._setStatus('🟡 Garnlabyrint! Ät garnkulor & akta spökkatterna!');
          } else if (defeatedIdx === 4) {
            this.activeMiniGame = new DefenderStage(this.width, this.height, b);
            this._setStatus('✈️ Defender! Skjut fiender & rädda valpar!');
          } else {
            this.activeMiniGame = new TetrisStage(this.width, this.height, b);
            this._setStatus('🧩 Mini Tetris! Klara 3 rader inför slutbossen!');
          }
        }
        this.floatingTexts.push(new FloatingText(boss.x, boss.y - 30, `🏆 +${reward} 🧶`, '#ffe88a'));
        this._spawnParticles(boss.x, boss.y, '#ffe07d', 28, 180);
      }
    }

    if (!this.activeBoss && this.phase === 'flight') {
      this._updateSpawners();
    }

    // Check fabric failure
    if (b.hp <= 0) {
      this._endRun('BALLONGTYGET SPRACK');
      return;
    }

    // Status & HUD update
    this._syncStatusAndHud(b, stats);
  }

  _syncStatusAndHud(b, stats) {
    const c = this._hudCache;
    const bannerVisible = this.statusTimer > 0;
    if (bannerVisible) {
      this.statusTimer -= 0.016;
      if (c.statusMsg !== this.statusMessage || !c.bannerVisible) {
        const banner = document.getElementById('status-banner');
        banner.textContent = this.statusMessage;
        banner.classList.remove('hidden');
        c.statusMsg = this.statusMessage;
        c.bannerVisible = true;
      }
    } else if (c.bannerVisible !== false) {
      document.getElementById('status-banner').classList.add('hidden');
      c.bannerVisible = false;
    }

    const fuelPct = Math.round(Math.max(0, Math.min(100, (b.fuel / stats.maxFuel) * 100)));
    const hpPct = Math.round(Math.max(0, Math.min(100, (b.hp / stats.maxHp) * 100)));
    const fuelText = `${Math.ceil(b.fuel)} / ${stats.maxFuel}`;
    const hpText = `${Math.ceil(b.hp)} / ${stats.maxHp}`;
    const distText = `${Math.floor(this.distanceMeters)}`;
    const coinsText = `${this.runCoins}`;

    if (c.fuelPct !== fuelPct) {
      document.getElementById('fuel-bar').style.width = `${fuelPct}%`;
      c.fuelPct = fuelPct;
    }
    if (c.fuelText !== fuelText) {
      document.getElementById('fuel-text').textContent = fuelText;
      c.fuelText = fuelText;
    }
    if (c.hpPct !== hpPct) {
      document.getElementById('hp-bar').style.width = `${hpPct}%`;
      c.hpPct = hpPct;
    }
    if (c.hpText !== hpText) {
      document.getElementById('hp-text').textContent = hpText;
      c.hpText = hpText;
    }
    if (c.distText !== distText) {
      document.getElementById('distance-value').textContent = distText;
      c.distText = distText;
    }
    if (c.coinsText !== coinsText) {
      document.getElementById('run-coins').textContent = coinsText;
      c.coinsText = coinsText;
    }

    const comboMult = Math.min(4, 1 + Math.floor(Math.max(0, this.comboCount - 1) / 3));
    const showCombo = this.comboTimer > 0 && comboMult > 1;
    if (c.showCombo !== showCombo || c.comboMult !== comboMult) {
      const comboPill = document.getElementById('combo-pill');
      if (showCombo) {
        comboPill.textContent = `x${comboMult}`;
        comboPill.classList.remove('hidden');
      } else {
        comboPill.classList.add('hidden');
      }
      c.showCombo = showCombo;
      c.comboMult = comboMult;
    }

    const activeM = getCurrentMission(this.save);
    let curP = 0;
    if (activeM.type === 'distance') curP = Math.floor(this.distanceMeters);
    else if (activeM.type === 'coins') curP = this.runCoins;
    else if (activeM.type === 'fuels') curP = this.runFuels;
    else if (activeM.type === 'combo') curP = this.maxCombo;
    const missionText = `🎯 ${activeM.label} (${Math.min(curP, activeM.target)}/${activeM.target})`;
    if (c.missionText !== missionText) {
      document.getElementById('hud-mission').textContent = missionText;
      c.missionText = missionText;
    }
  }

  _updateIntro(dt) {
    const b = this.balloon;
    const stats = b.stats;
    this.introTimer += dt;
    b.burnerActive = this.introTimer > 0.95;

    if (this.introTimer >= 1.35) {
      b.hasPilot = true;
      b.vy = -125;
      this.phase = 'flight';
      sfx.playFuel();
      this.floatingTexts.push(new FloatingText(b.x, b.y - 48, '🐾 Voff! Nu flyger vi!', '#ffe88a'));
    }
    this._syncStatusAndHud(b, stats);
  }

  _updateUnderwater(dt, ctrl) {
    const b = this.balloon;
    const stats = b.stats;
    const sub = this.sub;
    const zone = getUnderwaterZone(this.bossCount);
    const holeLocked = this.exitHoleX !== null && this.exitHoleX <= this.cameraX + this.width * 0.74;
    const subScroll = holeLocked ? 0 : 175 + this.bossCount * 15;

    this.cameraX += subScroll * dt;
    const deltaMeters = (subScroll * dt) / PIXELS_PER_METER;
    this.subDistance += deltaMeters;
    this.distanceMeters += deltaMeters;

    if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);
    if (this.sonarCooldown > 0) this.sonarCooldown = Math.max(0, this.sonarCooldown - dt);

    // Sonar Pulse / Bubble Boost (Space underwater, 4s cooldown)
    if (ctrl.action && this.sonarCooldown <= 0) {
      this.sonarCooldown = 4.0;
      this.sonarRings.push({ x: sub.x, y: sub.y, r: 22 });
      sub.vx = 185;
      sfx.playSonar();
      this._setStatus('📡 Sonarpuls! Skrämmer bort hajar!');
      for (const s of this.sharks) {
        if (Math.hypot(s.x - sub.x, s.y - sub.y) < 260) {
          s.speed = -220; // scared shark flees right!
        }
      }
    }
    for (const sr of this.sonarRings) sr.r += 340 * dt;
    this.sonarRings = this.sonarRings.filter((sr) => sr.r < 280);

    // Move submarine freely in 4 directions (+ subtle vertical sea currents in deeper zones)
    const currentY = zone.hasCurrents ? Math.sin(this.time * 1.9 + sub.x * 0.005) * 65 : 0;
    const moveX = ctrl.x * (215 + (this.save.levels.basket || 0) * 3);
    const moveY = ctrl.y * 235 + currentY;
    sub.vx += (moveX - sub.vx) * Math.min(1, dt * 8);
    sub.vy += (moveY - sub.vy) * Math.min(1, dt * 8);

    sub.x += (subScroll + sub.vx) * dt;
    sub.y += sub.vy * dt;
    sub.tilt = Math.max(-0.22, Math.min(0.22, sub.vy * 0.001));

    const minX = this.cameraX + 60;
    const maxX = this.cameraX + this.width - 70;
    sub.x = Math.max(minX, Math.min(maxX, sub.x));

    // Cave ceiling & floor collision (with open exit hole!)
    const cave = getCaveBounds(sub.x, this.height, this.bossCount, this.exitHoleX);
    const subHalfH = 18;
    const inExitHole = this.exitHoleX !== null && Math.abs(sub.x - this.exitHoleX) < 62;
    if (inExitHole && sub.y < 76) {
      // Exited cleanly up through the hole in the ceiling!
      this.phase = 'launch';
      this.launchTimer = 0;
      this.exitHoleX = null;
      b.x = this.cameraX + this.width * 0.45;
      b.y = this.height * 0.30;
      b.vy = 0;
      b.steerVx = 0;
      sfx.playFuel();
      this._setStatus('🚀 Uppskjutning tillbaka till ballongkorgen!');
      return;
    }

    if (sub.y - subHalfH <= cave.ceilingY && !inExitHole) {
      sub.y = cave.ceilingY + subHalfH + 2;
      sub.vy = Math.max(60, Math.abs(sub.vy) * 0.5);
      if (b.invulnTimer <= 0) {
        b.hp = Math.max(0, b.hp - Math.round(16 * stats.damageMult));
        b.invulnTimer = 0.7;
        sfx.playHit();
        this._setStatus('🪨 Skrapade i grottaket!');
        this._spawnParticles(sub.x, cave.ceilingY + 4, '#9bbec2', 10, 95);
      }
    } else if (sub.y + subHalfH >= cave.floorY) {
      sub.y = cave.floorY - subHalfH - 2;
      sub.vy = -Math.max(60, Math.abs(sub.vy) * 0.5);
      if (b.invulnTimer <= 0) {
        b.hp = Math.max(0, b.hp - Math.round(16 * stats.damageMult));
        b.invulnTimer = 0.7;
        sfx.playHit();
        this._setStatus('🪨 Skrapade i grottgolvet!');
        this._spawnParticles(sub.x, cave.floorY - 4, '#9bbec2', 10, 95);
      }
    }

    if (Math.random() < 0.35) {
      this._spawnParticles(sub.x - 36, sub.y, 'rgba(210, 245, 255, 0.75)', 1, 25);
    }

    // Spawn underwater hazards inside the cave corridor (stop spawning once exit hole is open)
    const spawnX = this.cameraX + this.width + 120;
    const spawnCave = getCaveBounds(spawnX, this.height, this.bossCount, this.exitHoleX);
    const safeMinY = spawnCave.ceilingY + 34;
    const safeMaxY = Math.max(safeMinY + 20, spawnCave.floorY - 34);

    if (this.exitHoleX === null && spawnX >= this.nextSubHazardX) {
      const roll = Math.random();
      if (roll < 0.45) {
        const sy = safeMinY + Math.random() * (safeMaxY - safeMinY);
        this.sharks.push(new SharkHazard(spawnX, sy, 185 + this.bossCount * 24));
      } else if (roll < 0.72) {
        const dx = this.cameraX + this.width * (0.48 + Math.random() * 0.48);
        const dcCave = getCaveBounds(dx, this.height, this.bossCount);
        this.depthCharges.push(new DepthChargeHazard(dx, dcCave.ceilingY + 12, 68 + this.bossCount * 10));
      } else if (zone.hasJellyfish && roll < 0.88) {
        const jy = safeMinY + Math.random() * (safeMaxY - safeMinY);
        this.jellyfish.push(new JellyfishHazard(spawnX, jy));
      } else {
        const fromTop = Math.random() < 0.5;
        const rh = fromTop ? spawnCave.ceilingY + 42 : this.height - spawnCave.floorY + 42;
        this.rocks.push(new RockPillar(spawnX, 55, rh, fromTop, this.height));
      }
      this.nextSubHazardX = spawnX + Math.max(105, 185 - this.bossCount * 15) + Math.random() * 90;
    }

    if (spawnX >= this.nextSubCoinX) {
      const baseRatio = 0.2 + Math.random() * 0.6;
      for (let i = 0; i < 4; i++) {
        const cx = spawnX + i * 36;
        const cCave = getCaveBounds(cx, this.height, this.bossCount);
        const cMin = cCave.ceilingY + 32;
        const cMax = Math.max(cMin + 10, cCave.floorY - 32);
        const cy = cMin + (cMax - cMin) * Math.max(0.05, Math.min(0.95, baseRatio + Math.sin(i) * 0.12));
        this.coins.push(new CoinPickup(cx, cy));
        this.subCoinsSpawned += 1;
      }
      this.nextSubCoinX = spawnX + 230 + Math.random() * 140;
    }

    // Update & collide sharks (+ Close Call!)
    for (const s of this.sharks) {
      s.update(dt, this.time);
      if (!s.hit && b.invulnTimer <= 0) {
        const dist = Math.hypot(s.x - sub.x, s.y - sub.y);
        if (dist < s.radius + sub.radius - 4) {
          s.hit = true;
          b.hp = Math.max(0, b.hp - Math.round(22 * stats.damageMult));
          b.invulnTimer = 0.85;
          sfx.playHit();
          this._setStatus('🦈 Haj bet till ubåten!');
          this._spawnParticles(s.x, s.y, '#eef4f8', 12, 110);
        } else if (!s.closeCalled && dist < s.radius + sub.radius + 22 && s.x < sub.x) {
          s.closeCalled = true;
          this.runCoins += 3;
          sfx.playCloseCall();
          this.floatingTexts.push(new FloatingText(sub.x, sub.y - 28, '✨ Nära ögat! +3 🧶', '#a8f0c6'));
        }
      }
    }

    // Update & collide electric jellyfish
    for (const jf of this.jellyfish) {
      jf.update(dt, this.time);
      if (!jf.hit && jf.isZapping(this.time) && b.invulnTimer <= 0 && Math.hypot(jf.x - sub.x, jf.y - sub.y) < jf.radius + sub.radius - 2) {
        jf.hit = true;
        b.hp = Math.max(0, b.hp - Math.round(22 * stats.damageMult));
        b.invulnTimer = 0.85;
        sfx.playHit();
        this._setStatus('⚡ Elektrisk manet gav en stöt!');
        this._spawnParticles(jf.x, jf.y, '#ffe878', 14, 120);
      }
    }

    // Update & collide depth charges
    for (const dc of this.depthCharges) {
      dc.update(dt);
      if (!dc.hit && b.invulnTimer <= 0 && Math.hypot(dc.x - sub.x, dc.y - sub.y) < dc.radius + sub.radius - 4) {
        dc.hit = true;
        b.hp = Math.max(0, b.hp - Math.round(28 * stats.damageMult));
        b.invulnTimer = 0.9;
        sfx.playHit();
        this._setStatus('💣 Sjunkbomb exploderade!');
        this._spawnParticles(dc.x, dc.y, '#ff8847', 18, 150);
      }
    }

    // Collide underwater rocks
    for (const r of this.rocks) {
      if (b.invulnTimer <= 0 && r.collides(sub.x, sub.y, sub.radius)) {
        b.hp = Math.max(0, b.hp - Math.round(20 * stats.damageMult));
        b.invulnTimer = 0.85;
        sfx.playHit();
        this._setStatus('🪨 Krockade med undervattensklippa!');
        this._spawnParticles(sub.x, sub.y, '#9bbec2', 10, 95);
      }
    }

    // Collect underwater coins
    for (const coin of this.coins) {
      if (!coin.collected) {
        const dist = Math.hypot(coin.x - sub.x, coin.y - sub.y);
        if (dist < coin.radius + sub.radius + 10 + stats.magnetRange) {
          coin.collected = true;
          this.subCoinsCollected += 1;
          const gained = Math.max(1, Math.round(stats.coinBonusMult));
          this.runCoins += gained;
          sfx.playCoin();
          this.floatingTexts.push(new FloatingText(coin.x, coin.y - 10, `+${gained} 🧶`, '#ffe88a'));
        }
      }
    }

    // Particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Prune
    const pruneLeft = this.cameraX - 240;
    this.sharks = this.sharks.filter((o) => o.x > pruneLeft && !o.hit);
    this.jellyfish = this.jellyfish.filter((o) => o.x > pruneLeft && !o.hit);
    this.depthCharges = this.depthCharges.filter((o) => o.x > pruneLeft && o.y < this.height + 40 && !o.hit);
    this.rocks = this.rocks.filter((o) => o.x + o.width / 2 > pruneLeft);
    this.coins = this.coins.filter((o) => o.x > pruneLeft && !o.collected);

    if (b.hp <= 0) {
      this._endRun('UBÅTEN SKADADES');
      return;
    }

    // Finished underwater stretch -> Open an exit hole in the cave ceiling!
    const neededCoins = Math.ceil(this.subCoinsSpawned * 0.5);
    if (this.subDistance >= this.subTarget && this.exitHoleX === null) {
      if (this.subCoinsCollected < neededCoins) {
        this.subTarget += 55;
        this._setStatus(`🧶 Ta minst hälften av knapparna (${this.subCoinsCollected}/${neededCoins}) för att öppna utgången!`);
      } else {
        this.exitHoleX = this.cameraX + this.width + 120;
        this._setStatus('🕳️ Hål i taket framöver! Styr upp genom utgången!');
      }
    }

    const subLabel = `🌊 ${zone.name} (${Math.floor(this.subDistance)}/${this.subTarget} m • 🧶 ${this.subCoinsCollected}/${Math.max(1, neededCoins)})`;
    if (this._hudCache.biomeLabel !== subLabel) {
      document.getElementById('biome-name').textContent = subLabel;
      this._hudCache.biomeLabel = subLabel;
    }
    this._syncStatusAndHud(b, stats);
  }

  _updateMiniGame(dt, ctrl) {
    const b = this.balloon;
    const stats = b.stats;
    if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);

    this.activeMiniGame.update(dt, ctrl, this);

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (b.hp <= 0) {
      this._endRun('SKADAD I BONUSRUNDA');
      return;
    }

    const label = this.activeMiniGame.getHudLabel();
    if (this._hudCache.biomeLabel !== label) {
      document.getElementById('biome-name').textContent = label;
      this._hudCache.biomeLabel = label;
    }

    if (this.activeMiniGame.isFailed && this.activeMiniGame.isFailed()) {
      this.activeMiniGame = null;
      if (this.demoMode) {
        this._endRun('SLUT PÅ LIV I LABYRINTEN');
      } else {
        b.hp = Math.max(1, b.hp - Math.round(30 * stats.damageMult));
        this.phase = 'flight';
        this.nextHazardX = this.cameraX + this.width + 180;
        this._setStatus('💀 Bonusbanan misslyckades! -30 tyg');
      }
      return;
    }

    if (this.activeMiniGame.isDone()) {
      const bonus = Math.round(40 * stats.coinBonusMult);
      this.runCoins += bonus;
      b.hp = Math.min(stats.maxHp, b.hp + 25);
      b.fuel = Math.min(stats.maxFuel, b.fuel + stats.maxFuel * 0.25);
      this.activeMiniGame = null;
      this.phase = 'flight';
      this.nextHazardX = this.cameraX + this.width + 180;
      sfx.playUpgrade();
      this._setStatus(`🎈 Bonusrunda klar! +${bonus} 🧶 & tillbaka i ballongen!`);
      this.floatingTexts.push(new FloatingText(b.x, b.y - 45, `🎈 +${bonus} 🧶`, '#ffe88a'));
    }

    this._syncStatusAndHud(b, stats);
  }

  _updateLaunch(dt) {
    const b = this.balloon;
    const stats = b.stats;
    this.launchTimer += dt;

    if (this.launchTimer >= 1.7) {
      const bonus = Math.round(35 * stats.coinBonusMult);
      this.runCoins += bonus;
      b.hp = Math.min(stats.maxHp, b.hp + 20);
      b.fuel = Math.min(stats.maxFuel, b.fuel + stats.maxFuel * 0.20);
      this.phase = 'flight';
      this.landingPad = null;
      this.sub = null;
      this.sharks = [];
      this.jellyfish = [];
      this.sonarRings = [];
      this.depthCharges = [];
      this.rocks = [];
      this.coins = [];
      this.nextHazardX = this.cameraX + this.width + 180;
      sfx.playUpgrade();
      this._setStatus(`🎈 Tillbaka i ballongen! +${bonus} 🧶 & +20% bränsle!`);
      this.floatingTexts.push(new FloatingText(b.x, b.y - 50, `🎈 +${bonus} 🧶`, '#ffe88a'));
    }

    this._syncStatusAndHud(b, stats);
  }

  _drawParallaxHill(ctx, parallax, baseY, amp1, freq1, amp2, freq2, fill, stitchColor) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    const step = 28;
    for (let sx = 0; sx <= this.width + step; sx += step) {
      const wx = sx + this.cameraX * parallax;
      const hy = baseY + Math.sin(wx * freq1) * amp1 + Math.cos(wx * freq2) * amp2;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    // Stitched edge along the hill ridge
    ctx.beginPath();
    for (let sx = 0; sx <= this.width + step; sx += step) {
      const wx = sx + this.cameraX * parallax;
      const hy = baseY + Math.sin(wx * freq1) * amp1 + Math.cos(wx * freq2) * amp2 + 5;
      if (sx === 0) ctx.moveTo(sx, hy);
      else ctx.lineTo(sx, hy);
    }
    drawStitchedStroke(ctx, stitchColor, 2, [7, 6]);
    ctx.restore();
  }

  _drawUnderwaterScene(ctx) {
    const zone = getUnderwaterZone(this.bossCount);
    const seaGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    seaGrad.addColorStop(0, zone.waterTop);
    seaGrad.addColorStop(0.55, zone.waterMid);
    seaGrad.addColorStop(1, zone.waterBot);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Chalky sunbeams from water surface (skipped in dark abyss)
    if (!zone.dark) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const bx = this.width * (0.15 + i * 0.24) + Math.sin(this.time * 0.6 + i) * 20;
        ctx.fillStyle = 'rgba(205, 248, 255, 0.08)';
        ctx.beginPath();
        ctx.moveTo(bx - 30, 0);
        ctx.lineTo(bx + 30, 0);
        ctx.lineTo(bx + 90, this.height);
        ctx.lineTo(bx - 50, this.height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Rocky cave ceiling & rocky cave floor (with exit hole at the end!)
    const step = 24;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let sx = 0; sx <= this.width + step; sx += step) {
      ctx.lineTo(sx, getCaveBounds(sx + this.cameraX, this.height, this.bossCount, this.exitHoleX).ceilingY);
    }
    ctx.lineTo(this.width, 0);
    ctx.closePath();
    ctx.fillStyle = zone.rockTop;
    ctx.fill();
    ctx.beginPath();
    for (let sx = 0; sx <= this.width + step; sx += step) {
      const cy = getCaveBounds(sx + this.cameraX, this.height, this.bossCount, this.exitHoleX).ceilingY;
      if (sx === 0) ctx.moveTo(sx, cy);
      else ctx.lineTo(sx, cy);
    }
    drawStitchedStroke(ctx, 'rgba(170, 225, 215, 0.45)', 2.2, [7, 5]);

    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let sx = 0; sx <= this.width + step; sx += step) {
      ctx.lineTo(sx, getCaveBounds(sx + this.cameraX, this.height, this.bossCount, this.exitHoleX).floorY);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fillStyle = zone.rockBot;
    ctx.fill();
    ctx.beginPath();
    for (let sx = 0; sx <= this.width + step; sx += step) {
      const fy = getCaveBounds(sx + this.cameraX, this.height, this.bossCount, this.exitHoleX).floorY;
      if (sx === 0) ctx.moveTo(sx, fy);
      else ctx.lineTo(sx, fy);
    }
    drawStitchedStroke(ctx, 'rgba(170, 225, 215, 0.45)', 2.2, [7, 5]);
    ctx.restore();

    ctx.save();
    ctx.translate(-this.cameraX, 0);

    // Glowing exit hole beacon & upward arrow when exit hole is open!
    if (this.exitHoleX !== null) {
      ctx.save();
      const bob = Math.sin(this.time * 6) * 8;
      ctx.fillStyle = 'rgba(195, 248, 255, 0.22)';
      ctx.fillRect(this.exitHoleX - 52, 0, 104, this.height * 0.48);

      ctx.fillStyle = '#ffe57f';
      ctx.strokeStyle = '#4a3314';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(this.exitHoleX, 66 + bob);
      ctx.lineTo(this.exitHoleX - 18, 92 + bob);
      ctx.lineTo(this.exitHoleX + 18, 92 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Submarine forward headlight beam in dark abyss zone!
    if (zone.dark && this.sub) {
      ctx.save();
      const grad = ctx.createRadialGradient(this.sub.x + 30, this.sub.y, 10, this.sub.x + 190, this.sub.y, 260);
      grad.addColorStop(0, 'rgba(255, 245, 190, 0.36)');
      grad.addColorStop(1, 'rgba(255, 245, 190, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(this.sub.x + 26, this.sub.y - 8);
      ctx.lineTo(this.sub.x + 340, this.sub.y - 125);
      ctx.lineTo(this.sub.x + 340, this.sub.y + 125);
      ctx.lineTo(this.sub.x + 26, this.sub.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Sonar rings
    for (const sr of this.sonarRings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - sr.r / 280);
      ctx.strokeStyle = '#9be8ff';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sr.x, sr.y, sr.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const r of this.rocks) r.draw(ctx, null);
    for (const coin of this.coins) coin.draw(ctx, this.time);
    for (const dc of this.depthCharges) dc.draw(ctx, this.time);
    for (const jf of this.jellyfish) jf.draw(ctx, this.time);
    for (const s of this.sharks) s.draw(ctx, this.time);
    if (this.sub) this.sub.draw(ctx, this.time);
    for (const ft of this.floatingTexts) ft.draw(ctx);

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawScene() {
    const ctx = this.ctx;

    if (this.state === 'playing' && this.phase === 'underwater') {
      this._drawUnderwaterScene(ctx);
      return;
    }
    if (this.state === 'playing' && this.phase === 'minigame' && this.activeMiniGame) {
      this.activeMiniGame.draw(ctx, this.width, this.height, this.time);
      ctx.save();
      ctx.translate(-this.cameraX, 0);
      for (const ft of this.floatingTexts) ft.draw(ctx);
      ctx.restore();
      return;
    }

    const biome = getBiomeState(this.distanceMeters);

    if (this.state === 'playing') {
      const targetBiome = this.phase === 'landing' ? '⚓ Hamnviken' : biome.name;
      if (this._hudCache.biomeLabel !== targetBiome) {
        document.getElementById('biome-name').textContent = targetBiome;
        this._hudCache.biomeLabel = targetBiome;
      }
    }

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    skyGrad.addColorStop(0, biome.skyTop);
    skyGrad.addColorStop(1, biome.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Stars (at night biome)
    if (biome.starsAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = biome.starsAlpha * 0.85;
      ctx.fillStyle = '#fff9e6';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197 + 41) % this.width);
        const sy = ((i * 89 + 23) % (this.height * 0.55));
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3 === 0 ? 2 : 1.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Aurora (at night biome)
    if (biome.auroraAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = biome.auroraAlpha * 0.28;
      const aurGrad = ctx.createLinearGradient(0, 40, this.width, 190);
      aurGrad.addColorStop(0, '#6ee7b7');
      aurGrad.addColorStop(0.5, '#60a5fa');
      aurGrad.addColorStop(1, '#c084fc');
      ctx.fillStyle = aurGrad;
      ctx.beginPath();
      ctx.moveTo(0, 120);
      for (let x = 0; x <= this.width; x += 40) {
        const y = 95 + Math.sin(x * 0.008 + this.time * 0.8) * 32;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(this.width, 210);
      ctx.lineTo(0, 210);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Chalky sun / moon
    ctx.save();
    const sunX = this.width * 0.78;
    const sunY = this.height * 0.2;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fillStyle = biome.sunColor;
    ctx.fill();
    drawStitchedStroke(ctx, 'rgba(255, 250, 230, 0.65)', 2.4, [6, 5]);
    ctx.restore();

    // Soft stitched background clouds
    for (const c of this.bgClouds) {
      const cx = ((c.x - this.cameraX * 0.14 - this.time * c.speed) % (this.width + 260) + (this.width + 260)) % (this.width + 260) - 130;
      ctx.save();
      ctx.translate(cx, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.fillStyle = 'rgba(255, 250, 240, 0.62)';
      ctx.beginPath();
      ctx.arc(-22, 6, 18, 0, Math.PI * 2);
      ctx.arc(0, -4, 24, 0, Math.PI * 2);
      ctx.arc(24, 6, 17, 0, Math.PI * 2);
      ctx.fill();
      drawStitchedStroke(ctx, 'rgba(130, 115, 100, 0.22)', 1.5, [4, 4]);
      ctx.restore();
    }

    // Parallax felt hills
    this._drawParallaxHill(ctx, 0.2, this.height - 145, 34, 0.0022, 14, 0.005, biome.farHill, biome.stitchColor);
    this._drawParallaxHill(ctx, 0.45, this.height - 98, 26, 0.0028, 11, 0.0065, biome.midHill, biome.stitchColor);

    // Foreground ground
    this._drawParallaxHill(ctx, 1.0, this.height - 54, 18, 0.0032, 9, 0.0075, biome.nearGround, biome.stitchColor);

    // World space entities
    ctx.save();
    ctx.translate(-this.cameraX, 0);

    // Landing cove water, dock & waiting yellow submarine
    if (this.phase === 'landing' && this.landingPad) {
      const pad = this.landingPad;
      ctx.save();
      // Felt water strip around dock
      ctx.fillStyle = '#4d9aa6';
      ctx.fillRect(this.cameraX, this.height - 56, this.width, 56);
      // Wooden stitched landing dock
      ctx.fillStyle = '#b98552';
      ctx.strokeStyle = '#4a3321';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(pad.x - pad.width / 2, pad.y, pad.width, 18, 5);
      ctx.fill();
      ctx.stroke();
      drawStitchedStroke(ctx, '#fff3d6', 2, [6, 4]);

      // Pulsing landing target arrow above dock
      const bob = Math.sin(this.time * 5) * 7;
      ctx.fillStyle = '#ffe57f';
      ctx.strokeStyle = '#5c4114';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad.x - 14, pad.y - 36 + bob);
      ctx.lineTo(pad.x + 14, pad.y - 36 + bob);
      ctx.lineTo(pad.x, pad.y - 16 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Waiting submarine bobbing next to dock
      const mooredSub = new Submarine(pad.x + 95, this.height - 44 + Math.sin(this.time * 2.5) * 4);
      mooredSub.draw(ctx, this.time);
      ctx.restore();
    }

    // Intro scene: Bella trots across the meadow and hops into the balloon basket!
    if (this.phase === 'intro' && this.balloon) {
      const b = this.balloon;
      const groundY = this._getGroundY(b.x);
      const t = Math.min(1, this.introTimer / 1.35);
      let bx, by, tilt = 0;
      if (t < 0.48) {
        const walkT = t / 0.48;
        bx = 42 + (b.x - 42 - 38) * walkT;
        by = groundY - 14 - Math.abs(Math.sin(walkT * Math.PI * 3)) * 8;
        tilt = Math.sin(walkT * Math.PI * 3) * 0.08;
      } else {
        const jumpT = (t - 0.48) / 0.52;
        const startX = b.x - 38;
        const startY = groundY - 14;
        bx = startX + (b.x - startX) * jumpT;
        by = startY + (b.y + 34 - startY) * jumpT - Math.sin(jumpT * Math.PI) * 52;
        tilt = -0.25 + jumpT * 0.35;
      }
      drawYorkie(ctx, bx, by, this.time, { scale: 1.2, scarf: true, tilt });
    }

    // Launch sequence: surfaced sub + Bella (cartoon Yorkie) arcing up into balloon basket!
    if (this.phase === 'launch' && this.balloon) {
      const t = Math.min(1, this.launchTimer / 1.7);
      const subX = this.balloon.x - 75;
      const subY = this.height - 54;
      ctx.save();
      ctx.fillStyle = '#4d9aa6';
      ctx.fillRect(this.cameraX, this.height - 56, this.width, 56);
      const surfSub = new Submarine(subX, subY);
      surfSub.draw(ctx, this.time);

      // Bella arcing from sub hatch into balloon basket
      const px = subX + (this.balloon.x - subX) * t;
      const py = subY + (this.balloon.y + 38 - subY) * t - Math.sin(t * Math.PI) * 105;
      drawYorkie(ctx, px, py, this.time, {
        scale: 1.25,
        scarf: true,
        tilt: (1 - t) * -0.25,
        hat: this.balloon.hat,
      });
      ctx.restore();
    }

    // Warm basket lantern cone during Norrsken & Natt biome
    if (this.balloon && biome.starsAlpha > 0.35) {
      ctx.save();
      ctx.globalAlpha = biome.starsAlpha * 0.25;
      ctx.fillStyle = '#ffe89c';
      ctx.beginPath();
      ctx.moveTo(this.balloon.x + 14, this.balloon.y + 38);
      ctx.lineTo(this.balloon.x + 260, this.balloon.y - 50);
      ctx.lineTo(this.balloon.x + 260, this.balloon.y + 130);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const wz of this.weatherZones) wz.draw(ctx, this.time);
    for (const wg of this.windGusts) wg.draw(ctx, this.time);
    for (const web of this.webs) web.draw(ctx);
    for (const lc of this.lightnings) lc.draw(ctx, this.time);
    for (const ic of this.icicles) ic.draw(ctx, this.time);
    for (const em of this.embers) em.draw(ctx, this.time);
    for (const coin of this.coins) coin.draw(ctx, this.time);
    for (const sc of this.superCoins) sc.draw(ctx, this.time);
    for (const pt of this.patches) pt.draw(ctx, this.time);
    for (const fuel of this.fuels) fuel.draw(ctx);
    for (const th of this.thistles) th.draw(ctx, this.time);
    for (const bird of this.birds) bird.draw(ctx, this.time);
    for (const hawk of this.hawks) hawk.draw(ctx, this.time);
    if (this.activeBoss) this.activeBoss.draw(ctx, this.time);

    if (this.balloon) {
      this.balloon.draw(ctx, this.knitPattern, this.time);
    } else if (this.state === 'start') {
      // Idle showcase balloon on start screen
      const demo = new Balloon(this.width * 0.22, this.height * 0.46 + Math.sin(this.time * 1.6) * 14, computeStats(this.save));
      demo.burnerActive = Math.sin(this.time * 2.5) > 0.2;
      demo.hat = this.save.bestDistance >= 750 ? 'santa' : this.save.bestDistance >= 300 ? 'goggles' : 'bow';
      demo.draw(ctx, this.knitPattern, this.time);
    }

    for (const ft of this.floatingTexts) ft.draw(ctx);

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _loop(nowMs) {
    const dt = Math.min(0.05, (nowMs - this.lastFrame) / 1000);
    this.lastFrame = nowMs;
    this.time += dt;

    if (this.state === 'playing') {
      this._updatePlaying(dt, nowMs);
    }

    this._drawScene();
    requestAnimationFrame((ts) => this._loop(ts));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
