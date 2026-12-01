// Poz kütüphanesi. Açılar radyan, eklem dönüş sırası YXZ.
// Karakter yerel +Z yönüne bakar; +X karakterin solu. Ortodoks duruş: sol ayak/sol el önde.
// Kol/uyluk X(-) = ileri salınım, dirsek X(-) = bükme, diz X(+) = bükme, gövde X(+) = öne eğilme.

export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'uArmL', 'fArmL', 'handL', 'uArmR', 'fArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

const STANCE = {
  hips: [0.04, -0.5, 0], spine: [0.06, 0.12, 0], chest: [0.08, 0.16, 0], neck: [0.04, 0.1, 0], head: [-0.08, 0.12, 0],
  uArmL: [-0.9, -0.15, 0.22], fArmL: [-1.85, 0, 0], handL: [0.15, 0, 0],
  uArmR: [-0.62, 0.38, -0.3], fArmR: [-2.15, 0, 0], handR: [0.15, 0, 0],
  thighL: [-0.42, 0.45, 0.06], shinL: [0.5, 0, 0], footL: [-0.08, 0, -0.04],
  thighR: [0.24, 0.3, -0.08], shinR: [0.42, 0, 0], footR: [-0.5, 0, 0.04],
};

function P(base, over) {
  const out = {};
  for (const j of JOINTS) out[j] = (over[j] || base[j] || [0, 0, 0]).slice();
  out.lift = over.lift !== undefined ? over.lift : (base.lift || 0);
  out.fwd = over.fwd !== undefined ? over.fwd : (base.fwd || 0);
  return out;
}

const CROUCH_LEGS = {
  thighL: [-1.45, 0.45, 0.1], shinL: [2.0, 0, 0], footL: [-0.5, 0, 0],
  thighR: [-0.55, 0.3, -0.12], shinR: [2.15, 0, 0], footR: [-1.15, 0, 0],
};
const GUARD_ARMS = {
  uArmL: [-1.15, -0.32, 0.15], fArmL: [-2.35, 0, 0], uArmR: [-1.05, 0.5, -0.15], fArmR: [-2.45, 0, 0],
};
const STAND_LEGS = {
  thighL: [-0.05, 0.25, 0.08], shinL: [0.08, 0, 0], footL: [-0.03, 0, 0],
  thighR: [0.05, 0.25, -0.08], shinR: [0.08, 0, 0], footR: [-0.13, 0, 0],
};

export const POSES = {};
const S = POSES;
S.stance = P(STANCE, {});
S.relaxed = P(STANCE, {
  hips: [0, -0.25, 0], spine: [0, 0.1, 0], chest: [0, 0.1, 0], head: [0, 0.05, 0],
  uArmL: [-0.1, 0, 0.15], fArmL: [-0.35, 0, 0], uArmR: [-0.1, 0, -0.15], fArmR: [-0.35, 0, 0], ...STAND_LEGS,
});
S.walkA = P(STANCE, { thighL: [-0.68, 0.45, 0.06], shinL: [0.85, 0, 0], footL: [-0.15, 0, 0], fwd: 0.02 });
S.walkB = P(STANCE, { thighR: [-0.12, 0.3, -0.08], shinR: [0.75, 0, 0], footR: [-0.4, 0, 0], fwd: -0.01 });
S.crouch = P(STANCE, { ...CROUCH_LEGS, hips: [0.1, -0.5, 0], spine: [0.25, 0.12, 0], chest: [0.2, 0.16, 0], head: [-0.35, 0.12, 0] });
S.block = P(STANCE, { ...GUARD_ARMS, spine: [0.12, 0.1, 0], chest: [0.18, 0.2, 0], head: [0.15, 0.12, 0] });
S.crouchBlock = P(S.crouch, { ...GUARD_ARMS, chest: [0.3, 0.2, 0], head: [0.1, 0.1, 0] });

// ---- Yumruklar ----
S.jabChamber = P(STANCE, { uArmL: [-1.1, -0.1, 0.1], fArmL: [-1.7, 0, 0], chest: [0.1, 0.22, 0] });
S.jab = P(STANCE, {
  chest: [0.12, -0.05, 0], spine: [0.1, 0.05, 0], neck: [0.0, 0.15, 0], head: [-0.05, 0.15, 0],
  uArmL: [-1.68, 0.12, 0.0], fArmL: [-0.06, 0, 0], handL: [0, 0, 0], fwd: 0.06,
});
S.cross = P(STANCE, {
  hips: [0.06, 0.05, 0], spine: [0.16, 0.12, 0], chest: [0.16, 0.18, 0], neck: [0, -0.15, 0], head: [-0.05, -0.1, 0],
  uArmR: [-1.68, -0.08, 0.02], fArmR: [-0.05, 0, 0], handR: [0, 0, 0],
  uArmL: [-0.85, -0.4, 0.25], fArmL: [-2.3, 0, 0],
  thighR: [0.32, 0.0, -0.08], shinR: [0.35, 0, 0], footR: [-0.25, 0, 0], fwd: 0.18,
});
S.crossChamber = P(STANCE, { hips: [0.04, -0.65, 0], chest: [0.08, 0.3, 0], uArmR: [-0.6, 0.5, -0.35], fArmR: [-2.2, 0, 0] });
S.hookChamber = P(STANCE, { hips: [0.04, -0.75, 0], chest: [0.1, 0.05, 0], uArmL: [-1.0, -0.6, 1.0], fArmL: [-1.6, 0, 0] });
S.hook = P(STANCE, {
  hips: [0.05, 0.05, 0], spine: [0.12, 0.25, 0], chest: [0.12, 0.25, 0], neck: [0, -0.3, 0], head: [0, -0.2, 0],
  uArmL: [-1.55, 0.55, 1.15], fArmL: [-1.45, 0, 0], fwd: 0.1,
});
S.uppercutChamber = P(S.crouch, { uArmR: [-0.3, 0.3, -0.25], fArmR: [-2.0, 0, 0], chest: [0.35, 0.3, 0] });
S.uppercut = P(STANCE, {
  hips: [-0.05, 0.0, 0], spine: [-0.05, 0.15, 0], chest: [-0.15, 0.15, 0], head: [-0.2, -0.05, 0],
  uArmR: [-2.55, 0.2, -0.1], fArmR: [-1.4, 0, 0], ...STAND_LEGS, footR: [-0.6, 0, 0], fwd: 0.12,
});
S.lowJab = P(S.crouch, { uArmL: [-1.4, 0.05, 0.05], fArmL: [-0.05, 0, 0], chest: [0.3, -0.05, 0], fwd: 0.05 });
S.gutPunch = P(STANCE, {
  hips: [0.1, 0.05, 0], spine: [0.3, 0.12, 0], chest: [0.2, 0.2, 0],
  uArmR: [-1.35, -0.05, 0.0], fArmR: [-0.2, 0, 0], thighR: [0.35, 0, 0], shinR: [0.4, 0, 0], fwd: 0.25,
});

// ---- Tekmeler ----
S.frontKickChamber = P(STANCE, { thighL: [-1.65, 0.3, 0.05], shinL: [2.0, 0, 0], footL: [0.3, 0, 0], chest: [-0.05, 0.16, 0], spine: [-0.05, 0.1, 0] });
S.frontKick = P(STANCE, {
  thighL: [-1.5, 0.3, 0.05], shinL: [0.1, 0, 0], footL: [-0.5, 0, 0],
  chest: [-0.2, 0.16, 0], spine: [-0.12, 0.1, 0], thighR: [0.05, 0.3, -0.08], shinR: [0.15, 0, 0], footR: [-0.15, 0, 0], fwd: 0.12,
});
S.roundChamber = P(STANCE, {
  hips: [0, -0.1, -0.15], thighR: [-1.3, -0.3, -0.7], shinR: [2.0, 0, 0], footR: [0.5, 0, 0],
  thighL: [-0.05, 0.25, 0.08], shinL: [0.12, 0, 0], footL: [0, 0, 0], chest: [-0.1, 0.1, 0],
});
S.roundKick = P(STANCE, {
  hips: [-0.2, 0.25, -0.35], spine: [-0.15, 0.0, 0.1], chest: [-0.2, 0.05, 0.15], neck: [0.2, 0, 0], head: [0.15, -0.2, 0],
  thighR: [-1.85, -0.25, -0.25], shinR: [0.12, 0, 0], footR: [0.4, 0, 0],
  thighL: [0.0, 0.3, 0.1], shinL: [0.1, 0, 0], footL: [0.05, 0, 0],
  uArmR: [0.5, 0.2, -0.5], fArmR: [-0.8, 0, 0], uArmL: [-1.1, -0.3, 0.3], fArmL: [-2.2, 0, 0], fwd: 0.1,
});
S.lowKick = P(S.crouch, { thighL: [-1.4, 0.4, 0.1], shinL: [0.25, 0, 0], footL: [0.1, 0, 0], chest: [0.15, 0.1, 0], fwd: 0.08 });
S.sweep = P(S.crouch, {
  hips: [0.15, 0.6, 0], thighR: [-1.45, 0.1, -0.4], shinR: [0.1, 0, 0], footR: [0.2, 0, 0],
  thighL: [-1.6, 0.4, 0.25], shinL: [2.25, 0, 0], footL: [-0.6, 0, 0], chest: [0.35, -0.4, 0], fwd: 0.05,
});
S.kneeStrike = P(STANCE, {
  hips: [0.1, -0.1, 0], thighR: [-1.75, 0.1, -0.05], shinR: [2.2, 0, 0], footR: [0.4, 0, 0],
  thighL: [0.05, 0.3, 0.08], shinL: [0.15, 0, 0], footL: [-0.1, 0, 0],
  chest: [0.2, 0.1, 0], uArmL: [-1.5, -0.3, 0.2], fArmL: [-1.0, 0, 0], uArmR: [-1.5, 0.3, -0.2], fArmR: [-1.0, 0, 0], fwd: 0.2,
});
S.axeKick = P(STANCE, {
  thighL: [-2.3, 0.2, 0.05], shinL: [0.05, 0, 0], footL: [0.4, 0, 0],
  thighR: [0.1, 0.3, -0.08], shinR: [0.15, 0, 0], chest: [-0.25, 0.1, 0], spine: [-0.15, 0, 0],
});
S.axeDown = P(STANCE, {
  thighL: [-1.0, 0.2, 0.05], shinL: [0.05, 0, 0], footL: [0.2, 0, 0],
  thighR: [0.15, 0.3, -0.08], shinR: [0.4, 0, 0], chest: [0.3, 0.1, 0], spine: [0.2, 0, 0], fwd: 0.15,
});
S.spinKick = P(STANCE, {
  hips: [-0.1, 0, -0.5], thighR: [-1.6, 0, -0.5], shinR: [0.05, 0, 0], footR: [0.3, 0, 0],
  thighL: [-0.3, 0.2, 0.1], shinL: [0.6, 0, 0], footL: [-0.2, 0, 0],
  chest: [-0.15, 0, 0.3], uArmL: [-0.5, 0, 1.2], fArmL: [-0.5, 0, 0], uArmR: [-0.5, 0, -1.2], fArmR: [-0.5, 0, 0],
});

// ---- Hava ----
S.jumpTuck = P(STANCE, {
  thighL: [-1.35, 0.4, 0.1], shinL: [1.9, 0, 0], footL: [0.2, 0, 0],
  thighR: [-0.7, 0.3, -0.1], shinR: [1.8, 0, 0], footR: [0.3, 0, 0], ...GUARD_ARMS,
});
S.jumpKick = P(S.jumpTuck, { thighL: [-1.05, 0.35, 0.05], shinL: [0.1, 0, 0], footL: [0.3, 0, 0], chest: [-0.2, 0.16, 0] });
S.jumpPunch = P(S.jumpTuck, { uArmR: [-1.25, -0.05, 0], fArmR: [-0.1, 0, 0], chest: [0.35, 0.2, 0] });
S.crouchPrep = P(S.crouch, {});

// ---- Hareket ----
S.dash = P(STANCE, { spine: [0.3, 0.1, 0], chest: [0.15, 0.16, 0], thighL: [-0.9, 0.45, 0.06], shinL: [0.9, 0, 0], thighR: [0.5, 0.3, -0.08], shinR: [0.6, 0, 0], ...GUARD_ARMS });
S.backdash = P(STANCE, { spine: [-0.15, 0.1, 0], chest: [-0.1, 0.16, 0], thighL: [-0.1, 0.45, 0.06], shinL: [0.8, 0, 0], thighR: [0.4, 0.3, -0.08], shinR: [0.2, 0, 0], ...GUARD_ARMS });
S.sidestep = P(S.crouch, { spine: [0.2, 0.1, 0.3], chest: [0.15, 0.16, 0.2], ...GUARD_ARMS });

// ---- Tepkiler ----
S.hitHigh = P(STANCE, {
  hips: [-0.12, -0.5, 0], spine: [-0.2, 0.1, 0], chest: [-0.3, -0.2, 0.1], neck: [-0.25, 0.1, 0], head: [-0.5, 0.35, 0.25],
  uArmL: [-0.55, -0.2, 0.55], fArmL: [-1.3, 0, 0], uArmR: [-0.3, 0.4, -0.6], fArmR: [-1.1, 0, 0],
});
S.hitBody = P(STANCE, {
  hips: [0.15, -0.5, 0], spine: [0.5, -0.1, 0], chest: [0.35, 0.1, 0], neck: [0.1, 0, 0], head: [0.25, 0, 0],
  uArmL: [-0.55, -0.45, 0.05], fArmL: [-1.9, 0, 0], uArmR: [-0.55, 0.55, -0.05], fArmR: [-1.9, 0, 0],
  thighL: [-0.3, 0.45, 0.06], shinL: [0.65, 0, 0],
});
S.hitLow = P(STANCE, { thighL: [-0.1, 0.45, 0.06], shinL: [0.9, 0, 0], footL: [-0.3, 0, 0], spine: [0.25, 0.1, 0.15], head: [0.1, 0, 0.2] });
S.fall = P(STANCE, {
  hips: [-0.9, -0.4, 0], spine: [-0.3, 0, 0], chest: [-0.2, 0, 0], neck: [0.2, 0, 0], head: [0.35, 0, 0],
  uArmL: [0.4, 0, 1.2], fArmL: [-0.6, 0, 0], uArmR: [0.4, 0, -1.2], fArmR: [-0.6, 0, 0],
  thighL: [-0.9, 0.3, 0.1], shinL: [1.0, 0, 0], thighR: [-0.5, 0.2, -0.1], shinR: [0.5, 0, 0],
});
S.lying = P(STANCE, {
  hips: [-1.55, -0.25, 0], spine: [0.02, 0.05, 0], chest: [-0.03, 0.05, 0], neck: [0.15, 0.15, 0], head: [0.2, 0.3, 0],
  uArmL: [0.25, 0, 0.7], fArmL: [-0.4, 0, 0], handL: [0, 0, 0], uArmR: [0.15, 0, -0.9], fArmR: [-0.6, 0, 0], handR: [0, 0, 0],
  thighL: [-0.15, 0.25, 0.12], shinL: [0.35, 0, 0], footL: [0.5, 0, 0], thighR: [-0.45, 0.2, -0.1], shinR: [0.9, 0, 0], footR: [0.4, 0, 0],
});
S.getupSit = P(S.lying, {
  hips: [-0.9, -0.4, 0], spine: [0.45, 0.1, 0], chest: [0.35, 0.1, 0], head: [0.0, 0.2, 0],
  uArmL: [0.6, 0, 0.3], fArmL: [-0.2, 0, 0], uArmR: [0.6, 0, -0.3], fArmR: [-0.2, 0, 0],
  thighL: [-1.4, 0.4, 0.1], shinL: [2.2, 0, 0], thighR: [-0.9, 0.2, -0.1], shinR: [1.2, 0, 0],
});
S.dizzy = P(STANCE, {
  hips: [0, -0.4, 0], spine: [0.1, 0.1, 0.05], chest: [0.05, 0.1, 0.1], neck: [0.1, 0, 0.1], head: [0.25, 0.1, 0.25],
  uArmL: [-0.25, -0.1, 0.25], fArmL: [-0.9, 0, 0], uArmR: [-0.2, 0.2, -0.25], fArmR: [-0.8, 0, 0], ...STAND_LEGS,
  thighL: [-0.15, 0.3, 0.12], shinL: [0.3, 0, 0],
});
S.tired = P(STANCE, {
  hips: [0.3, -0.3, 0], spine: [0.45, 0.1, 0], chest: [0.3, 0.1, 0], head: [-0.4, 0.1, 0],
  uArmL: [-0.75, 0, 0.2], fArmL: [-0.25, 0, 0], uArmR: [-0.75, 0, -0.2], fArmR: [-0.25, 0, 0],
  thighL: [-0.35, 0.3, 0.1], shinL: [0.55, 0, 0], footL: [-0.2, 0, 0], thighR: [-0.25, 0.3, -0.1], shinR: [0.5, 0, 0], footR: [-0.25, 0, 0],
});
S.kneel = P(STANCE, {
  hips: [0.1, -0.3, 0], spine: [0.35, 0, 0], chest: [0.25, 0, 0], head: [0.4, 0, 0],
  uArmL: [-0.5, 0, 0.1], fArmL: [-0.3, 0, 0], uArmR: [-0.3, 0, -0.1], fArmR: [-0.2, 0, 0],
  thighL: [-1.5, 0.3, 0.1], shinL: [1.55, 0, 0], footL: [0, 0, 0], thighR: [0.05, 0.2, -0.1], shinR: [1.6, 0, 0], footR: [0.4, 0, 0],
});

// ---- Zafer / giriş ----
S.victoryArms = P(STANCE, {
  hips: [0, -0.2, 0], spine: [-0.08, 0.1, 0], chest: [-0.15, 0.1, 0], neck: [-0.1, 0, 0], head: [-0.3, 0, 0],
  uArmL: [-2.95, 0, 0.35], fArmL: [-0.35, 0, 0], uArmR: [-2.95, 0, -0.35], fArmR: [-0.35, 0, 0], ...STAND_LEGS,
});
S.flex = P(STANCE, {
  hips: [0, -0.3, 0], spine: [0, 0.15, 0], chest: [-0.05, 0.15, 0], head: [-0.1, 0.0, 0],
  uArmL: [-0.15, 0, 1.45], fArmL: [-2.1, 0, 0], uArmR: [-0.15, 0, -1.45], fArmR: [-2.1, 0, 0], ...STAND_LEGS,
});
S.fistPump = P(STANCE, {
  hips: [0, -0.4, 0], chest: [-0.1, 0.2, 0], head: [-0.25, 0.1, 0],
  uArmR: [-2.7, 0.1, -0.2], fArmR: [-1.9, 0, 0], uArmL: [-0.3, 0, 0.2], fArmL: [-1.6, 0, 0], ...STAND_LEGS,
});
S.taunt = P(STANCE, {
  uArmL: [-1.5, -0.1, 0.1], fArmL: [-0.3, 0, 0], handL: [-0.6, 0, 0], head: [-0.2, 0.1, 0.1],
});
S.charge = P(STANCE, {
  ...CROUCH_LEGS, hips: [0.05, -0.5, 0], spine: [0.1, 0.12, 0], chest: [-0.1, 0.16, 0], head: [-0.2, 0.1, 0],
  uArmL: [-0.4, 0, 0.6], fArmL: [-1.9, 0, 0], uArmR: [-0.4, 0, -0.6], fArmR: [-1.9, 0, 0],
});

// Aynalama: P2 kameraya aynı tarafı göstersin diye sol/sağ eklemler takas edilir, Y ve Z açıları ters çevrilir.
const MIRROR_NAME = n => n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n;
export function mirrorPose(p) {
  const out = { lift: p.lift, fwd: p.fwd };
  for (const j of JOINTS) {
    const src = p[MIRROR_NAME(j)];
    out[j] = [src[0], -src[1], -src[2]];
  }
  return out;
}
export const MIRRORED = {};
for (const k in POSES) MIRRORED[k] = mirrorPose(POSES[k]);

export function getPose(name, mirror) {
  return (mirror ? MIRRORED : POSES)[name] || (mirror ? MIRRORED : POSES).stance;
}

export function blankPose() {
  const o = { lift: 0, fwd: 0 };
  for (const j of JOINTS) o[j] = [0, 0, 0];
  return o;
}
export function copyPose(src, dst) {
  for (const j of JOINTS) { dst[j][0] = src[j][0]; dst[j][1] = src[j][1]; dst[j][2] = src[j][2]; }
  dst.lift = src.lift; dst.fwd = src.fwd;
  return dst;
}
export function lerpPose(a, b, t, out) {
  for (const j of JOINTS) {
    const A = a[j], B = b[j], O = out[j];
    O[0] = A[0] + (B[0] - A[0]) * t; O[1] = A[1] + (B[1] - A[1]) * t; O[2] = A[2] + (B[2] - A[2]) * t;
  }
  out.lift = (a.lift || 0) + ((b.lift || 0) - (a.lift || 0)) * t;
  out.fwd = (a.fwd || 0) + ((b.fwd || 0) - (a.fwd || 0)) * t;
  return out;
}
