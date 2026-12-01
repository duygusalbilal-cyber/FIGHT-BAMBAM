// Dinamik kamera: dövüş temposuna göre takip, sarsıntı, sinematik açılar
import * as THREE from 'three';
import { Settings } from './settings.js';

export class CameraDirector {
  constructor(camera) {
    this.cam = camera;
    this.pos = new THREE.Vector3(0, 1.6, 7);
    this.look = new THREE.Vector3(0, 1.1, 0);
    this.shakeAmt = 0;
    this.fovKick = 0;
    this.mode = 'menu';
    this.t = 0;
    this.cine = null;
    this.baseFov = 36;
  }

  shake(a) { if (Settings.get('shake')) this.shakeAmt = Math.min(0.35, this.shakeAmt + a); }
  kick(a) { this.fovKick = Math.max(this.fovKick, a); }

  // Sinematik çekim: { type, target(fighter), other, duration }
  cinematic(c) { this.cine = Object.assign({ t: 0 }, c); }
  clearCinematic() { this.cine = null; }

  update(dt, fighters, arena) {
    this.t += dt;
    const cam = this.cam;
    const aspect = cam.aspect;
    let wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
    let lerp = 1 - Math.pow(0.0008, dt);

    if (this.cine) {
      const c = this.cine;
      c.t += dt;
      const f = c.target;
      const fp = new THREE.Vector3(f.x, 1.1 + f.y * 0.5, 0);
      if (c.type === 'super') {
        // Saldıranın etrafında dönen alçak açı
        const k = Math.min(1, c.t / c.duration);
        const ang = -0.9 + k * 1.6;
        const side = f.facing;
        wantPos.set(fp.x + Math.sin(ang) * 2.7 * side + side * 0.3, 0.85 + k * 0.6, Math.cos(ang) * 2.7);
        const mid = c.other ? (f.x + c.other.x) / 2 : f.x;
        wantLook.set(mid, 1.15 + (c.other ? c.other.y * 0.4 : 0), 0);
        lerp = 1 - Math.pow(0.00005, dt);
      } else if (c.type === 'ko') {
        const k = Math.min(1, c.t / c.duration);
        const lp = new THREE.Vector3(f.x, 0.4 + f.y, 0);
        wantPos.set(lp.x - f.facing * (1.2 + k * 0.8), 1.0 + k * 0.6, 3.0 - k * 0.4);
        wantLook.copy(lp);
        lerp = 1 - Math.pow(0.001, dt);
      } else if (c.type === 'intro') {
        const k = Math.min(1, c.t / c.duration);
        const ang = (f.index === 0 ? -1 : 1) * (0.8 - k * 0.5);
        wantPos.set(f.x + Math.sin(ang) * 2.4, 1.45, Math.cos(ang) * 2.4);
        wantLook.set(f.x, 1.35, 0);
        lerp = c.t < 0.05 ? 1 : 1 - Math.pow(0.01, dt);
      } else if (c.type === 'win') {
        const ang = Math.sin(c.t * 0.4) * 0.5;
        wantPos.set(f.x + Math.sin(ang) * 3.2, 1.5, Math.cos(ang) * 3.2);
        wantLook.set(f.x, 1.25, 0);
        lerp = 1 - Math.pow(0.02, dt);
      }
      if (c.t > c.duration && c.autoEnd) this.cine = null;
    } else if (this.mode === 'menu') {
      const a = Math.sin(this.t * 0.12) * 0.45;
      wantPos.set(Math.sin(a) * 5.2, 1.5 + Math.sin(this.t * 0.2) * 0.15, Math.cos(a) * 5.2);
      wantLook.set(0, 1.15, 0);
      lerp = 1 - Math.pow(0.05, dt);
    } else if (fighters && fighters.length === 2) {
      const [a, b] = fighters;
      const mid = (a.x + b.x) / 2;
      const sep = Math.abs(a.x - b.x);
      const maxY = Math.max(a.y, b.y);
      // Yatay görüş açısına göre gereken mesafe (dikey ekranda otomatik uzaklaşır)
      const vfov = THREE.MathUtils.degToRad(cam.fov);
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
      const narrow = aspect < 1.2;
      const needHalf = sep / 2 + (narrow ? 0.8 : 1.15);
      let dist = needHalf / Math.tan(hfov / 2);
      dist = THREE.MathUtils.clamp(dist, narrow ? 3.0 : 3.4, 12);
      const sway = Math.sin(this.t * 0.35) * 0.2;
      wantPos.set(mid + sway, 1.5 + maxY * 0.35, dist);
      wantLook.set(mid, (narrow ? 1.2 : 1.1) + maxY * 0.45, 0);
      // Sahne kenarında kamerayı sınırla
      if (arena) {
        const lim = arena.half + 1.2;
        wantPos.x = THREE.MathUtils.clamp(wantPos.x, -lim, lim);
      }
    }

    this.pos.lerp(wantPos, lerp);
    this.look.lerp(wantLook, lerp);
    cam.position.copy(this.pos);
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt;
      cam.position.x += (Math.random() - 0.5) * s;
      cam.position.y += (Math.random() - 0.5) * s;
      this.shakeAmt *= Math.pow(0.002, dt);
    }
    cam.lookAt(this.look);
    const wantFov = this.baseFov - this.fovKick * 6;
    this.fovKick *= Math.pow(0.01, dt);
    if (Math.abs(cam.fov - wantFov) > 0.01) { cam.fov = wantFov; cam.updateProjectionMatrix(); }
  }

  snap() { this.cam.position.copy(this.pos); this.cam.lookAt(this.look); }
}
