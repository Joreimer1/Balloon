// Persistent upgrades, missions & player progression (1000 total upgrade levels)

const STORAGE_KEY = 'garn_och_skyar_save_v1';

export const UPGRADE_DEFS = [
  {
    id: 'tank',
    name: 'Större bränsletank',
    icon: '⛽',
    maxLevel: 150,
    baseCost: 45,
    desc: (lvl) => `Rymmer ${100 + lvl * 12} enheter bränsle (+12 per nivå).`,
  },
  {
    id: 'burner',
    name: 'Effektiv brännare',
    icon: '🔥',
    maxLevel: 150,
    baseCost: 55,
    desc: (lvl) => `Lyftkraft ${Math.round(100 + lvl * 2.5)}% och snålare förbrukning.`,
  },
  {
    id: 'fabric',
    name: 'Tätt ballongtyg',
    icon: '🧶',
    maxLevel: 150,
    baseCost: 50,
    desc: (lvl) => `${100 + lvl * 10} hållbarhet och bättre skydd mot näbbar & taggar.`,
  },
  {
    id: 'basket',
    name: 'Snabbare korg',
    icon: '🧺',
    maxLevel: 150,
    baseCost: 60,
    desc: (lvl) => `Marschfart ${162 + lvl * 3} px/s och snabbare sidoförflyttning.`,
  },
  {
    id: 'magnet',
    name: 'Garnmagnet',
    icon: '🧲',
    maxLevel: 100,
    baseCost: 70,
    desc: (lvl) => `Drar till sig garnmynt & dunkar på ${Math.round(lvl * 3.5)} px avstånd.`,
  },
  {
    id: 'weatherShield',
    name: 'Väderavvisare',
    icon: '☂️',
    maxLevel: 100,
    baseCost: 65,
    desc: (lvl) => `Dämpar regn, hagel och motvind med ${Math.round((1 - Math.pow(0.985, lvl)) * 100)}%.`,
  },
  {
    id: 'autoPatch',
    name: 'Självläkande söm',
    icon: '🪡',
    maxLevel: 100,
    baseCost: 80,
    desc: (lvl) => `Lagar ${(lvl * 0.14).toFixed(1)} tyg/sek automatiskt under färd.`,
  },
  {
    id: 'luck',
    name: 'Lyckoknapp',
    icon: '✨',
    maxLevel: 100,
    baseCost: 75,
    desc: (lvl) => `+${lvl * 4}% bonus på insamlade garnmynt och milstolpar.`,
  },
];

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        coins: Number(parsed.coins) || 0,
        bestDistance: Number(parsed.bestDistance) || 0,
        missionIndex: Number(parsed.missionIndex) || 0,
        levels: {
          tank: Number(parsed.levels?.tank) || 0,
          burner: Number(parsed.levels?.burner) || 0,
          fabric: Number(parsed.levels?.fabric) || 0,
          basket: Number(parsed.levels?.basket) || 0,
          magnet: Number(parsed.levels?.magnet) || 0,
          weatherShield: Number(parsed.levels?.weatherShield) || 0,
          autoPatch: Number(parsed.levels?.autoPatch) || 0,
          luck: Number(parsed.levels?.luck) || 0,
        },
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    coins: 0,
    bestDistance: 0,
    missionIndex: 0,
    levels: {
      tank: 0,
      burner: 0,
      fabric: 0,
      basket: 0,
      magnet: 0,
      weatherShield: 0,
      autoPatch: 0,
      luck: 0,
    },
  };
}

export const MISSION_DEFS = [
  { id: 'dist_250', type: 'distance', target: 250, label: 'Flyg 250 m i en färd', reward: 25 },
  { id: 'coins_10', type: 'coins', target: 10, label: 'Samla 10 garnmynt i en färd', reward: 25 },
  { id: 'fuel_2', type: 'fuels', target: 2, label: 'Tanka 2 gånger på en färd', reward: 30 },
  { id: 'dist_500', type: 'distance', target: 500, label: 'Nå Tallskogen (500 m)', reward: 40 },
  { id: 'combo_3', type: 'combo', target: 3, label: 'Nå en 3x mynt-combo', reward: 40 },
  { id: 'dist_950', type: 'distance', target: 950, label: 'Nå Snötopparna (950 m)', reward: 60 },
  { id: 'coins_25', type: 'coins', target: 25, label: 'Samla 25 garnmynt i en färd', reward: 60 },
  { id: 'fuel_4', type: 'fuels', target: 4, label: 'Tanka 4 gånger på en färd', reward: 70 },
  { id: 'dist_1500', type: 'distance', target: 1500, label: 'Nå Kvällskusten (1500 m)', reward: 95 },
  { id: 'dist_2100', type: 'distance', target: 2100, label: 'Nå Norrskenet (2100 m)', reward: 140 },
];

export function getCurrentMission(save) {
  const idx = (save.missionIndex || 0) % MISSION_DEFS.length;
  const loopBonus = Math.floor((save.missionIndex || 0) / MISSION_DEFS.length);
  const base = MISSION_DEFS[idx];
  return {
    ...base,
    reward: base.reward + loopBonus * 35,
    target: base.target + (base.type === 'distance' ? loopBonus * 450 : loopBonus * 3),
  };
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage errors
  }
}

export function getUpgradeCost(def, currentLevel) {
  if (currentLevel >= def.maxLevel) return Infinity;
  // Polynomial scaling across 100-150 levels: meaningful early & deep late-game
  return Math.round(def.baseCost * (1 + currentLevel * 0.48 + Math.pow(currentLevel, 1.55) * 0.16));
}

export function computeStats(save) {
  const lv = save.levels;
  const tank = lv.tank || 0;
  const burner = lv.burner || 0;
  const fabric = lv.fabric || 0;
  const basket = lv.basket || 0;
  const magnet = lv.magnet || 0;
  const weatherShield = lv.weatherShield || 0;
  const autoPatch = lv.autoPatch || 0;
  const luck = lv.luck || 0;

  return {
    maxFuel: 100 + tank * 12,
    burnerPower: 430 + burner * 11,
    fuelBurnRate: 13.5 * Math.pow(0.985, burner),
    maxHp: 100 + fabric * 10,
    damageMult: Math.pow(0.985, fabric),
    baseSpeed: 162 + basket * 3,
    steerSpeed: 230 + basket * 4,
    magnetRange: magnet * 3.5,
    weatherResist: Math.pow(0.985, weatherShield),
    regenPerSec: autoPatch * 0.14,
    coinBonusMult: 1 + luck * 0.04,
  };
}
