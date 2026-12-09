import React, { useEffect, useImperativeHandle, useRef } from 'react';

export interface CyberGravityCanvasHandle {
  triggerRipple: (clientX: number, clientY: number, strength?: number) => void;
}

interface RippleWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  strength: number;
}

interface CyberGravityCanvasProps {
  depth: number;
}

/**
 * 60fps Interactive Cyber Gravity Dot-Ripple Lattice.
 * High-density precision dots over deep obsidian (#050507) with smooth pointer
 * gravity displacement, Signal Orange (#FF4D00) focal luminance, subtle nearest-dot
 * instrument hairlines, and concentric energy ripples on click / portal dives.
 */
export const CyberGravityCanvas = React.memo(
  React.forwardRef<CyberGravityCanvasHandle, CyberGravityCanvasProps>(({ depth }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const ripplesRef = useRef<RippleWave[]>([]);
    const depthRef = useRef(depth);
    depthRef.current = depth;

    useImperativeHandle(ref, () => ({
      triggerRipple(clientX: number, clientY: number, strength = 1) {
        const maxR = Math.hypot(window.innerWidth, window.innerHeight) * 0.72;
        ripplesRef.current.push({
          x: clientX,
          y: clientY,
          radius: 8,
          maxRadius: maxR,
          strength,
        });
        if (ripplesRef.current.length > 6) {
          ripplesRef.current.shift();
        }
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let width = 0;
      let height = 0;
      let rafId = 0;

      const pointer = {
        x: -9999,
        y: -9999,
        smoothX: -9999,
        smoothY: -9999,
        active: false,
        energy: 0,
      };

      const SPACING = 30;
      let cols = 0;
      let rows = 0;
      let offsetX = 0;
      let offsetY = 0;

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        cols = Math.ceil(width / SPACING) + 1;
        rows = Math.ceil(height / SPACING) + 1;
        offsetX = (width - (cols - 1) * SPACING) * 0.5;
        offsetY = (height - (rows - 1) * SPACING) * 0.5;
      };

      resize();
      window.addEventListener('resize', resize);

      const onPointerMove = (e: PointerEvent) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        if (!pointer.active) {
          pointer.smoothX = e.clientX;
          pointer.smoothY = e.clientY;
          pointer.active = true;
        }
      };

      const onPointerLeave = () => {
        pointer.active = false;
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave);

      // Opening pulse
      ripplesRef.current.push({
        x: width * 0.5,
        y: height * 0.5,
        radius: 10,
        maxRadius: Math.hypot(width, height) * 0.65,
        strength: 0.7,
      });

      const INFLUENCE_RADIUS = 200;
      const INFLUENCE_SQ = INFLUENCE_RADIUS * INFLUENCE_RADIUS;
      const RIPPLE_BAND = 78;

      const draw = (now: number) => {
        const time = reducedMotion ? 0 : now * 0.001;

        if (pointer.active) {
          pointer.smoothX += (pointer.x - pointer.smoothX) * 0.14;
          pointer.smoothY += (pointer.y - pointer.smoothY) * 0.14;
          pointer.energy += (1 - pointer.energy) * 0.1;
        } else {
          pointer.energy += (0 - pointer.energy) * 0.06;
        }

        // Advance ripples
        const ripples = ripplesRef.current;
        for (let i = ripples.length - 1; i >= 0; i--) {
          ripples[i].radius += 11.5;
          if (ripples[i].radius > ripples[i].maxRadius + RIPPLE_BAND) {
            ripples.splice(i, 1);
          }
        }

        // Deep obsidian canvas clear
        ctx.fillStyle = '#050507';
        ctx.fillRect(0, 0, width, height);

        // Ambient breathing cyber core aura (shifts slightly warmer/focused per depth)
        const auraRadius = Math.max(width, height) * (0.52 + Math.sin(time * 0.55) * 0.04);
        const cx = width * 0.5;
        const cy = height * 0.48;
        const baseGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, auraRadius);
        const depthBoost = Math.min(depthRef.current * 0.018, 0.06);
        baseGlow.addColorStop(0, `rgba(255, 77, 0, ${0.085 + depthBoost})`);
        baseGlow.addColorStop(0.38, 'rgba(255, 77, 0, 0.02)');
        baseGlow.addColorStop(1, 'rgba(5, 5, 7, 0)');
        ctx.fillStyle = baseGlow;
        ctx.fillRect(0, 0, width, height);

        // Cursor soft focal lantern
        if (pointer.energy > 0.02) {
          const lantern = ctx.createRadialGradient(
            pointer.smoothX,
            pointer.smoothY,
            4,
            pointer.smoothX,
            pointer.smoothY,
            INFLUENCE_RADIUS * 1.15
          );
          lantern.addColorStop(0, `rgba(255, 77, 0, ${0.14 * pointer.energy})`);
          lantern.addColorStop(0.45, `rgba(255, 77, 0, ${0.035 * pointer.energy})`);
          lantern.addColorStop(1, 'rgba(5, 5, 7, 0)');
          ctx.fillStyle = lantern;
          ctx.fillRect(
            pointer.smoothX - INFLUENCE_RADIUS * 1.2,
            pointer.smoothY - INFLUENCE_RADIUS * 1.2,
            INFLUENCE_RADIUS * 2.4,
            INFLUENCE_RADIUS * 2.4
          );
        }

        // Collect a few intensely excited dots near cursor for subtle cyber lattice hairlines
        const hotDots: Array<{ x: number; y: number; heat: number }> = [];

        for (let r = 0; r < rows; r++) {
          const gy = offsetY + r * SPACING;
          for (let c = 0; c < cols; c++) {
            const gx = offsetX + c * SPACING;

            let dxTotal = 0;
            let dyTotal = 0;
            let orangeHeat = 0;
            let whiteHeat = 0;

            // Subtle ambient wave across lattice
            const wavePhase = Math.sin(gx * 0.0085 + gy * 0.0065 - time * 1.15) * 0.5 + 0.5;

            // Pointer gravity well & ripple lens
            if (pointer.energy > 0.01) {
              const pdx = gx - pointer.smoothX;
              const pdy = gy - pointer.smoothY;
              const distSq = pdx * pdx + pdy * pdy;
              if (distSq < INFLUENCE_SQ && distSq > 0.001) {
                const dist = Math.sqrt(distSq);
                const norm = 1 - dist / INFLUENCE_RADIUS;
                const falloff = norm * norm;
                // Smooth outward-ring lens warp (fluid gravitational membrane feel)
                const push = Math.sin(norm * Math.PI) * 12 * pointer.energy;
                dxTotal += (pdx / dist) * push;
                dyTotal += (pdy / dist) * push;
                orangeHeat = Math.max(orangeHeat, falloff * pointer.energy);
                whiteHeat = Math.max(whiteHeat, Math.pow(norm, 3) * pointer.energy);
              }
            }

            // Concentric shockwave ripples
            for (let k = 0; k < ripples.length; k++) {
              const rp = ripples[k];
              const rdx = gx - rp.x;
              const rdy = gy - rp.y;
              const rDist = Math.hypot(rdx, rdy);
              const bandDelta = Math.abs(rDist - rp.radius);
              if (bandDelta < RIPPLE_BAND && rDist > 0.001) {
                const lifeFade = Math.max(0, 1 - rp.radius / rp.maxRadius);
                const ring = Math.cos((bandDelta / RIPPLE_BAND) * (Math.PI * 0.5));
                const impulse = ring * ring * lifeFade * rp.strength;
                dxTotal += (rdx / rDist) * impulse * 11;
                dyTotal += (rdy / rDist) * impulse * 11;
                orangeHeat = Math.max(orangeHeat, impulse * 0.95);
                whiteHeat = Math.max(whiteHeat, impulse * 0.55);
              }
            }

            const fx = gx + dxTotal;
            const fy = gy + dyTotal;

            if (orangeHeat > 0.42 && hotDots.length < 28) {
              hotDots.push({ x: fx, y: fy, heat: orangeHeat });
            }

            // Base dot size & color interpolation (bone-white -> Signal Orange)
            const radius = 0.95 + wavePhase * 0.28 + orangeHeat * 1.45;
            if (orangeHeat > 0.06) {
              const alpha = Math.min(0.95, 0.22 + orangeHeat * 0.78);
              const rCol = Math.round(245 + (255 - 245) * (1 - whiteHeat));
              const gCol = Math.round(77 + (244 - 77) * whiteHeat * 0.65);
              const bCol = Math.round(0 + (240 - 0) * whiteHeat * 0.55);
              ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha})`;
            } else {
              const baseAlpha = 0.13 + wavePhase * 0.075;
              ctx.fillStyle = `rgba(245, 244, 240, ${baseAlpha})`;
            }

            ctx.beginPath();
            ctx.arc(fx, fy, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Ultra-subtle cyber reticle lines connecting excited dots under cursor
        if (hotDots.length > 1) {
          ctx.lineWidth = 0.7;
          for (let i = 0; i < hotDots.length; i++) {
            for (let j = i + 1; j < hotDots.length; j++) {
              const d = Math.hypot(hotDots[i].x - hotDots[j].x, hotDots[i].y - hotDots[j].y);
              if (d < SPACING * 1.65) {
                const lineAlpha = Math.min(hotDots[i].heat, hotDots[j].heat) * 0.28;
                ctx.strokeStyle = `rgba(255, 77, 0, ${lineAlpha})`;
                ctx.beginPath();
                ctx.moveTo(hotDots[i].x, hotDots[i].y);
                ctx.lineTo(hotDots[j].x, hotDots[j].y);
                ctx.stroke();
              }
            }
          }
        }

        if (!reducedMotion) {
          rafId = window.requestAnimationFrame(draw);
        }
      };

      rafId = window.requestAnimationFrame(draw);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
    );
  })
);

CyberGravityCanvas.displayName = 'CyberGravityCanvas';
