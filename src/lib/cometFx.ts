interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'nitrogen' | 'ember' | 'white';
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * Lightweight Canvas 2D particle engine for atmospheric nitrogen-boost & spark effects.
 * Driven from the exact same requestAnimationFrame clock as the MapLibre globe camera,
 * anchored to real geographic coordinates via map.project(headPt).
 */
export class CometFxEngine {
  private sparks: Spark[] = [];
  private rings: ShockRing[] = [];
  private carry = 0;

  reset() {
    this.sparks = [];
    this.rings = [];
    this.carry = 0;
  }

  hasActiveParticles(): boolean {
    return this.sparks.length > 0 || this.rings.length > 0;
  }

  /**
   * Emits high-velocity sparks backward along the comet's heading vector.
   */
  emit(
    x: number,
    y: number,
    headingRad: number,
    speedNorm: number,
    dt: number
  ) {
    const rate = 55 + speedNorm * 145; // sparks per second
    this.carry += rate * dt;
    const count = Math.min(18, Math.floor(this.carry));
    this.carry -= count;

    const backAngle = headingRad + Math.PI;

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * (0.48 + speedNorm * 0.45);
      const angle = backAngle + spread;
      const spd = (90 + Math.random() * 240) * (0.65 + speedNorm * 0.85);
      const roll = Math.random();
      const kind: Spark['kind'] =
        roll < 0.3 ? 'white' : roll < 0.68 ? 'nitrogen' : 'ember';

      this.sparks.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.34,
        size: 1.2 + Math.random() * 2.1,
        kind,
      });
    }

    if (this.sparks.length > 260) {
      this.sparks.splice(0, this.sparks.length - 260);
    }
  }

  /**
   * Touchdown shockwave + radial spark splash at exact landing coordinate.
   */
  burst(x: number, y: number, accentColor: string) {
    this.rings.push({
      x,
      y,
      radius: 6,
      maxRadius: 118,
      life: 0,
      maxLife: 0.58,
      color: accentColor,
    });

    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const spd = 80 + Math.random() * 220;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.36,
        size: 1.4 + Math.random() * 2.2,
        kind: i % 3 === 0 ? 'white' : i % 2 === 0 ? 'nitrogen' : 'ember',
      });
    }
  }

  /**
   * Updates particles and renders bow shock, nitrogen plasma plume, sparks, and landing rings.
   */
  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    head: { x: number; y: number; headingRad: number; speedNorm: number } | null,
    accentColor: string
  ) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Update & draw sparks with velocity-stretched ember tails
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }

      const progress = p.life / p.maxLife;
      const alpha = Math.pow(1 - progress, 1.5);

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;

      const tailScale = 0.032;
      const tx = p.x - p.vx * tailScale;
      const ty = p.y - p.vy * tailScale;

      if (p.kind === 'white') {
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      } else if (p.kind === 'nitrogen') {
        ctx.strokeStyle = accentColor;
        ctx.globalAlpha = alpha * 0.9;
      } else {
        ctx.strokeStyle = `rgba(255, 190, 92, ${alpha * 0.92})`;
      }

      ctx.lineWidth = p.size * (1 - progress * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 2. Render nitrogen-boost thruster plume & atmospheric bow shock around comet head
    if (head) {
      const { x, y, headingRad, speedNorm } = head;
      const intensity = Math.max(0.28, Math.min(1, speedNorm));

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(headingRad);

      // Outer plasma flame cone (pointing backward along -X)
      const plumeLen = 46 + intensity * 124;
      const plumeHalfW = 10 + intensity * 18;
      const outerGrad = ctx.createLinearGradient(0, 0, -plumeLen, 0);
      outerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      outerGrad.addColorStop(0.2, accentColor);
      outerGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.35)');
      outerGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(-plumeLen * 0.25, -plumeHalfW, -plumeLen, 0);
      ctx.quadraticCurveTo(-plumeLen * 0.25, plumeHalfW, 10, 0);
      ctx.fill();

      // Tight white-hot inner nitrogen jet
      const innerLen = plumeLen * 0.56;
      const innerW = plumeHalfW * 0.42;
      const innerGrad = ctx.createLinearGradient(6, 0, -innerLen, 0);
      innerGrad.addColorStop(0, 'rgba(255,255,255,1)');
      innerGrad.addColorStop(0.45, 'rgba(224,242,254,0.85)');
      innerGrad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.quadraticCurveTo(-innerLen * 0.2, -innerW, -innerLen, 0);
      ctx.quadraticCurveTo(-innerLen * 0.2, innerW, 8, 0);
      ctx.fill();

      // Atmospheric bow-shock crescent ahead of the comet nose
      if (intensity > 0.25) {
        const shockRadius = 15 + intensity * 16;
        ctx.strokeStyle = `rgba(224, 242, 254, ${intensity * 0.65})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, shockRadius, -Math.PI * 0.46, Math.PI * 0.46);
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.globalAlpha = intensity * 0.45;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(-2, 0, shockRadius + 3, -Math.PI * 0.38, Math.PI * 0.38);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // White-hot glowing core
      const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 22 + intensity * 14);
      coreGrad.addColorStop(0, 'rgba(255,255,255,1)');
      coreGrad.addColorStop(0.28, accentColor);
      coreGrad.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + intensity * 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 3. Touchdown shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - p, 3);
      const rad = r.radius + (r.maxRadius - r.radius) * eased;
      const alpha = (1 - p) * 0.85;

      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.5 * (1 - p * 0.7);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}
