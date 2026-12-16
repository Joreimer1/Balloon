// Varying felt & chalk landscape biomes with smooth color interpolation

export const BIOMES = [
  {
    name: 'Gröna Ängar',
    startDist: 0,
    skyTop: [164, 206, 224],
    skyBottom: [242, 232, 206],
    sunColor: [246, 214, 130],
    farHill: [158, 186, 152],
    midHill: [122, 160, 114],
    nearGround: [94, 136, 86],
    stitchColor: 'rgba(244, 236, 216, 0.55)',
    hasAurora: false,
    hasStars: false,
  },
  {
    name: 'Tallskog & Berg',
    startDist: 450,
    skyTop: [134, 174, 198],
    skyBottom: [232, 218, 194],
    sunColor: [242, 198, 115],
    farHill: [118, 138, 152],
    midHill: [78, 112, 98],
    nearGround: [58, 92, 74],
    stitchColor: 'rgba(235, 228, 210, 0.45)',
    hasAurora: false,
    hasStars: false,
  },
  {
    name: 'Snötoppar',
    startDist: 950,
    skyTop: [148, 188, 216],
    skyBottom: [238, 244, 248],
    sunColor: [255, 246, 214],
    farHill: [182, 198, 214],
    midHill: [142, 164, 186],
    nearGround: [226, 234, 242],
    stitchColor: 'rgba(110, 132, 156, 0.5)',
    hasAurora: false,
    hasStars: false,
  },
  {
    name: 'Kvällskust',
    startDist: 1500,
    skyTop: [128, 108, 156],
    skyBottom: [242, 174, 132],
    sunColor: [248, 138, 92],
    farHill: [148, 108, 126],
    midHill: [116, 78, 96],
    nearGround: [88, 60, 74],
    stitchColor: 'rgba(248, 212, 178, 0.5)',
    hasAurora: false,
    hasStars: false,
  },
  {
    name: 'Norrsken & Natt',
    startDist: 2100,
    skyTop: [36, 46, 78],
    skyBottom: [72, 96, 128],
    sunColor: [242, 236, 206],
    farHill: [54, 72, 96],
    midHill: [44, 62, 78],
    nearGround: [34, 52, 60],
    stitchColor: 'rgba(156, 230, 198, 0.45)',
    hasAurora: true,
    hasStars: true,
  },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
}

export function getBiomeState(distanceMeters) {
  // Cycle after 2700m so endless runs keep evolving
  const cycleLength = 2700;
  const d = distanceMeters % cycleLength;

  let idx = 0;
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    if (d >= BIOMES[i].startDist) {
      idx = i;
      break;
    }
  }

  const current = BIOMES[idx];
  const next = BIOMES[(idx + 1) % BIOMES.length];
  const nextStart = idx === BIOMES.length - 1 ? cycleLength : next.startDist;
  const span = nextStart - current.startDist;
  const progress = Math.max(0, Math.min(1, (d - current.startDist) / span));

  // Smooth blend only in the last 25% of the biome
  const blend = progress > 0.75 ? (progress - 0.75) / 0.25 : 0;

  return {
    name: current.name,
    skyTop: lerpRgb(current.skyTop, next.skyTop, blend),
    skyBottom: lerpRgb(current.skyBottom, next.skyBottom, blend),
    sunColor: lerpRgb(current.sunColor, next.sunColor, blend),
    farHill: lerpRgb(current.farHill, next.farHill, blend),
    midHill: lerpRgb(current.midHill, next.midHill, blend),
    nearGround: lerpRgb(current.nearGround, next.nearGround, blend),
    stitchColor: current.stitchColor,
    auroraAlpha: current.hasAurora ? 1 - blend * 0.5 : next.hasAurora ? blend : 0,
    starsAlpha: current.hasStars ? 1 - blend * 0.5 : next.hasStars ? blend : 0,
  };
}
