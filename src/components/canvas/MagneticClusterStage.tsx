import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { AtlasModuleNode } from '../../types';
import { GlassFilter, LiquidGlassOrb } from '../ui/liquid-glass-button';

interface MagneticClusterStageProps {
  modules: AtlasModuleNode[];
  descendantCountMap: Map<string, number>;
  depth: number;
  isRootLevel: boolean;
  activeNodeId: string | null;
  autoEditNodeId: string | null;
  drawerOpen: boolean;
  writable: boolean;
  onSelectNode: (id: string) => void;
  onEnterNode: (id: string, originClient?: { x: number; y: number }) => void;
  onRenameNode: (id: string, nextTitle: string) => void;
  onAutoEditConsumed: (id: string) => void;
  onPersistPositions: (updates: Map<string, { x: number; y: number }>) => void;
}

interface OrbBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  orbRadius: number;
  labelHalfW: number;
  phase: number;
  hoverAmount: number;
  renderX: number;
  renderY: number;
}

const FILAMENT_MAX_DIST = 370;
const HOVER_PUSH_AURA = 28;

function getOrbDiameter(descendantCount: number, depth: number): number {
  const isDeepLayer = depth >= 2;
  if (descendantCount <= 0) {
    return isDeepLayer ? 64 : 58;
  }
  if (isDeepLayer) {
    const scaled = 64 + Math.round(Math.log2(descendantCount + 1) * 8.2);
    return Math.max(70, Math.min(104, scaled));
  }
  const scaled = 56 + Math.round(Math.log2(descendantCount + 1) * 8.6);
  return Math.max(64, Math.min(106, scaled));
}

/**
 * Obsidian Knowledge Constellation with authentic Apple Liquid Glass SVG-Refracted Orbs.
 * - Crystal-clear SVG `#container-glass` optical refraction + multi-layer specular bezel shadow
 * - Dynamically sized by total nested sub-module count
 * - Clean `cursor-pointer` at rest; switches to `cursor-grabbing` ONLY during active drag and
 *   always releases immediately on mouseup / pointerup / pointercancel / blur / buttons===0
 */
export const MagneticClusterStage: React.FC<MagneticClusterStageProps> = ({
  modules,
  descendantCountMap,
  depth,
  isRootLevel,
  activeNodeId,
  autoEditNodeId,
  drawerOpen,
  writable,
  onSelectNode,
  onEnterNode,
  onRenameNode,
  onAutoEditConsumed,
  onPersistPositions,
}) => {
  const bodiesRef = useRef<Map<string, OrbBody>>(new Map());
  const domRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const labelRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const filamentCanvasRef = useRef<HTMLCanvasElement>(null);

  const hoveredIdRef = useRef<string | null>(null);
  const activeIdRef = useRef<string | null>(activeNodeId);
  activeIdRef.current = activeNodeId;

  const draggingRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  const anchorRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 720,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.47 : 420,
  });

  const drawerOpenRef = useRef(drawerOpen);
  const writableRef = useRef(writable);
  const settleTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<{ id: string; timer: number } | null>(null);
  const onPersistRef = useRef(onPersistPositions);
  const onSelectRef = useRef(onSelectNode);
  const onEnterRef = useRef(onEnterNode);

  drawerOpenRef.current = drawerOpen;
  writableRef.current = writable;
  onPersistRef.current = onPersistPositions;
  onSelectRef.current = onSelectNode;
  onEnterRef.current = onEnterNode;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoveredStateId, setHoveredStateId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync incoming modules list with orb physics map
  useEffect(() => {
    const bodies = bodiesRef.current;
    const activeIds = new Set(modules.map((m) => m.id));

    for (const id of Array.from(bodies.keys())) {
      if (!activeIds.has(id)) {
        bodies.delete(id);
      }
    }

    modules.forEach((mod, index) => {
      const count = descendantCountMap.get(mod.id) ?? 0;
      const orbRadius = getOrbDiameter(count, depth) * 0.5;
      const existing = bodies.get(mod.id);
      if (!existing) {
        const angle = (index * 2.39996) % (Math.PI * 2);
        const startX = Number.isFinite(mod.position.x) ? mod.position.x : Math.cos(angle) * 124;
        const startY = Number.isFinite(mod.position.y) ? mod.position.y : Math.sin(angle) * 88;
        bodies.set(mod.id, {
          id: mod.id,
          x: startX,
          y: startY,
          vx: 0,
          vy: 0,
          orbRadius,
          labelHalfW: Math.max(60, Math.min(130, mod.title.length * 8.5 + 16)),
          phase: (index * 1.63) % (Math.PI * 2),
          hoverAmount: 0,
          renderX: anchorRef.current.x + startX,
          renderY: anchorRef.current.y + startY,
        });
      } else {
        existing.orbRadius = orbRadius;
      }
    });
  }, [modules, descendantCountMap, depth]);

  // Measure actual label widths so underneath labels never collide
  useLayoutEffect(() => {
    const bodies = bodiesRef.current;
    for (const mod of modules) {
      const labelEl = labelRefs.current.get(mod.id);
      const body = bodies.get(mod.id);
      if (labelEl && body) {
        const rect = labelEl.getBoundingClientRect();
        if (rect.width > 10) {
          body.labelHalfW = Math.min(130, rect.width * 0.5 + 10);
        }
      }
    }
  }, [modules, editingId, draftTitle]);

  useEffect(() => {
    if (!autoEditNodeId) return;
    const mod = modules.find((m) => m.id === autoEditNodeId);
    if (!mod) return;
    setEditingId(mod.id);
    setDraftTitle(mod.title);
    onAutoEditConsumed(mod.id);
  }, [autoEditNodeId, modules, onAutoEditConsumed]);

  useEffect(() => {
    if (editingId) {
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 24);
      return () => window.clearTimeout(t);
    }
  }, [editingId]);

  const schedulePositionSave = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      const updates = new Map<string, { x: number; y: number }>();
      for (const [id, b] of bodiesRef.current.entries()) {
        updates.set(id, { x: Math.round(b.x), y: Math.round(b.y) });
      }
      if (updates.size > 0) {
        onPersistRef.current(updates);
      }
    }, 680);
  }, []);

  // Bulletproof drag release: resets cursor + dragging state immediately on ANY mouseup/pointerup/cancel/buttons===0
  useEffect(() => {
    const clearGlobalDragCursor = () => {
      document.body.style.cursor = '';
    };

    const finishDrag = (clientX?: number, clientY?: number, treatAsClick = false) => {
      const drag = draggingRef.current;
      if (!drag) {
        clearGlobalDragCursor();
        return;
      }

      const { id, moved } = drag;
      draggingRef.current = null;
      setDraggingId(null);
      clearGlobalDragCursor();

      const droppedBody = bodiesRef.current.get(id);
      if (droppedBody && moved) {
        droppedBody.vx = 0;
        droppedBody.vy = 0;
      }

      if (moved) {
        if (clickTimerRef.current) {
          window.clearTimeout(clickTimerRef.current.timer);
          clickTimerRef.current = null;
        }
        if (writableRef.current) schedulePositionSave();
      } else if (treatAsClick) {
        if (clickTimerRef.current && clickTimerRef.current.id === id) {
          window.clearTimeout(clickTimerRef.current.timer);
          clickTimerRef.current = null;
          onEnterRef.current(
            id,
            clientX !== undefined && clientY !== undefined
              ? { x: clientX, y: clientY }
              : undefined
          );
        } else {
          if (clickTimerRef.current) {
            window.clearTimeout(clickTimerRef.current.timer);
          }
          const timer = window.setTimeout(() => {
            clickTimerRef.current = null;
            onSelectRef.current(id);
          }, 215);
          clickTimerRef.current = { id, timer };
        }
      }
    };

    const handleMoveCoords = (clientX: number, clientY: number, buttons: number) => {
      const drag = draggingRef.current;
      if (!drag) return;

      // Immediate release whenever primary mouse button is no longer held down
      if ((buttons & 1) === 0) {
        finishDrag(clientX, clientY, false);
        return;
      }

      const dist = Math.hypot(clientX - drag.startClientX, clientY - drag.startClientY);
      if (!drag.moved && dist > 4) {
        drag.moved = true;
        setDraggingId(drag.id);
        document.body.style.cursor = 'grabbing';
      }

      if (drag.moved) {
        const body = bodiesRef.current.get(drag.id);
        if (body) {
          body.x = clientX - anchorRef.current.x - drag.offsetX;
          body.y = clientY - anchorRef.current.y - drag.offsetY;
          body.vx = 0;
          body.vy = 0;
        }
      }
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      handleMoveCoords(e.clientX, e.clientY, e.buttons);
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      handleMoveCoords(e.clientX, e.clientY, e.buttons);
    };

    const onWindowRelease = (e: MouseEvent | PointerEvent) => {
      if (!draggingRef.current) return;
      finishDrag(e.clientX, e.clientY, true);
    };

    const onWindowCancel = () => {
      if (draggingRef.current) {
        finishDrag(undefined, undefined, false);
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('mousemove', onWindowMouseMove, { passive: true });
    window.addEventListener('pointerup', onWindowRelease, true);
    window.addEventListener('mouseup', onWindowRelease, true);
    window.addEventListener('pointercancel', onWindowCancel, true);
    window.addEventListener('contextmenu', onWindowCancel, true);
    window.addEventListener('blur', onWindowCancel);
    document.addEventListener('mouseleave', onWindowCancel);

    return () => {
      clearGlobalDragCursor();
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('pointerup', onWindowRelease, true);
      window.removeEventListener('mouseup', onWindowRelease, true);
      window.removeEventListener('pointercancel', onWindowCancel, true);
      window.removeEventListener('contextmenu', onWindowCancel, true);
      window.removeEventListener('blur', onWindowCancel);
      document.removeEventListener('mouseleave', onWindowCancel);
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current.timer);
      }
    };
  }, [schedulePositionSave]);

  // 60fps Silky Radial Spring-Damper Physics + Synchronized Obsidian Filaments
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const canvas = filamentCanvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;

    const resizeCanvas = () => {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const tick = (now: number) => {
      const dt = Math.min(1.6, Math.max(0.4, (now - lastTime) / 16.6667));
      lastTime = now;
      const time = reducedMotion ? 0 : now * 0.001;

      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const targetAnchorX = drawerOpenRef.current && vw >= 1024 ? vw * 0.34 : vw * 0.5;
      const targetAnchorY = vh * 0.46;
      anchorRef.current.x += (targetAnchorX - anchorRef.current.x) * 0.08 * dt;
      anchorRef.current.y += (targetAnchorY - anchorRef.current.y) * 0.08 * dt;

      const list = Array.from(bodiesRef.current.values());
      const n = list.length;
      const drag = draggingRef.current;
      const hoveredId = drag?.moved ? null : hoveredIdRef.current;

      const fx = new Float64Array(n);
      const fy = new Float64Array(n);

      for (let i = 0; i < n; i++) {
        const a = list[i];
        const isDraggedA = drag?.moved && drag.id === a.id;
        const isHoveredA = hoveredId === a.id;

        if (!isDraggedA) {
          // Always apply center gravity (even while hovered!) so released orbs immediately flow back smoothly
          const massBias = 1 + (a.orbRadius - 22) * 0.015;
          fx[i] += -a.x * 0.0038 * massBias;
          fy[i] += -a.y * 0.0052 * massBias;
        }

        for (let j = i + 1; j < n; j++) {
          const b = list[j];
          const isDraggedB = drag?.moved && drag.id === b.id;
          const isHoveredB = hoveredId === b.id;

          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          if (dist < 0.01) {
            dx = (i - j + 0.5) * 2.2;
            dy = ((i + j) % 2 === 0 ? 1 : -1) * 1.7;
            dist = Math.hypot(dx, dy);
          }

          const hoverBoost =
            (isHoveredA ? a.hoverAmount : 0) + (isHoveredB ? b.hoverAmount : 0);
          const extraAura = hoverBoost * HOVER_PUSH_AURA;

          const minDistX =
            Math.max(a.orbRadius, a.labelHalfW * 0.72) +
            Math.max(b.orbRadius, b.labelHalfW * 0.72) +
            58 +
            extraAura;
          const minDistY = a.orbRadius + b.orbRadius + 82 + extraAura;

          const nx = dx / minDistX;
          const ny = dy / minDistY;
          const normDist = Math.hypot(nx, ny);

          if (normDist < 1.0 && normDist > 0.0001) {
            const overlap = 1.0 - normDist;
            const spring = (overlap * 0.16 + overlap * overlap * 0.28) * dt;
            const dirX = dx / dist;
            const dirY = dy / dist;
            const pushMag = (minDistX + minDistY) * 0.5 * spring;
            const pushX = dirX * pushMag;
            const pushY = dirY * pushMag;

            if (isDraggedA) {
              fx[j] += pushX * 1.55;
              fy[j] += pushY * 1.55;
            } else if (isDraggedB) {
              fx[i] -= pushX * 1.55;
              fy[i] -= pushY * 1.55;
            } else {
              const invMassA = 1 / (0.7 + a.orbRadius * 0.02);
              const invMassB = 1 / (0.7 + b.orbRadius * 0.02);
              const totalInv = invMassA + invMassB;
              fx[i] -= pushX * (invMassA / totalInv) * 2;
              fy[i] -= pushY * (invMassA / totalInv) * 2;
              fx[j] += pushX * (invMassB / totalInv) * 2;
              fy[j] += pushY * (invMassB / totalInv) * 2;
            }
          }
        }
      }

      const halfBoundX = Math.max(
        260,
        drawerOpenRef.current && vw >= 1024 ? vw * 0.315 : vw * 0.44
      );
      const halfBoundY = Math.max(190, vh * 0.38);
      const damping = Math.pow(0.885, dt);

      for (let i = 0; i < n; i++) {
        const body = list[i];
        const isDragged = drag?.moved && drag.id === body.id;

        if (!isDragged) {
          const maxX = Math.max(100, halfBoundX - body.orbRadius - 40);
          const maxY = Math.max(90, halfBoundY - body.orbRadius - 40);
          if (body.x > maxX) fx[i] -= (body.x - maxX) * 0.06;
          if (body.x < -maxX) fx[i] -= (body.x + maxX) * 0.06;
          if (body.y > maxY) fy[i] -= (body.y - maxY) * 0.06;
          if (body.y < -maxY) fy[i] -= (body.y + maxY) * 0.06;

          body.vx = (body.vx + fx[i] * dt) * damping;
          body.vy = (body.vy + fy[i] * dt) * damping;

          const speed = Math.hypot(body.vx, body.vy);
          if (speed > 20) {
            body.vx = (body.vx / speed) * 20;
            body.vy = (body.vy / speed) * 20;
          }
          if (speed < 0.015) {
            body.vx = 0;
            body.vy = 0;
          }

          body.x += body.vx * dt;
          body.y += body.vy * dt;
        }

        const isStillTarget = hoveredIdRef.current === body.id || isDragged;
        const targetHover = isStillTarget ? 1 : 0;
        body.hoverAmount += (targetHover - body.hoverAmount) * 0.1 * dt;

        const breathScale = reducedMotion ? 0 : 1 - body.hoverAmount;
        const breathX = Math.cos(time * 0.65 + body.phase) * 3.0 * breathScale;
        const breathY = Math.sin(time * 0.88 + body.phase * 1.3) * 3.4 * breathScale;

        body.renderX = anchorRef.current.x + body.x + breathX;
        body.renderY = anchorRef.current.y + body.y + breathY;

        const el = domRefs.current.get(body.id);
        if (el) {
          el.style.transform = `translate3d(${body.renderX.toFixed(2)}px, ${body.renderY.toFixed(2)}px, 0)`;
        }
      }

      // Draw synchronized Obsidian gravitational filaments stopping cleanly at glass orb rims
      if (ctx && canvas) {
        ctx.clearRect(0, 0, vw, vh);
        const focusId = hoveredId ?? activeIdRef.current;

        for (let i = 0; i < n; i++) {
          const a = list[i];
          for (let j = i + 1; j < n; j++) {
            const b = list[j];
            const dx = b.renderX - a.renderX;
            const dy = b.renderY - a.renderY;
            const dist = Math.hypot(dx, dy);
            const rA = a.orbRadius * (1 + a.hoverAmount * 0.1) + 2;
            const rB = b.orbRadius * (1 + b.hoverAmount * 0.1) + 2;
            if (dist > FILAMENT_MAX_DIST || dist <= rA + rB + 4) continue;

            const ux = dx / dist;
            const uy = dy / dist;
            const startX = a.renderX + ux * rA;
            const startY = a.renderY + uy * rA;
            const endX = b.renderX - ux * rB;
            const endY = b.renderY - uy * rB;

            const t = 1 - dist / FILAMENT_MAX_DIST;
            const smoothFade = t * t * (3 - 2 * t);
            const touchesFocus = focusId !== null && (a.id === focusId || b.id === focusId);

            if (touchesFocus) {
              const alpha = Math.min(0.68, 0.2 + smoothFade * 0.48);
              ctx.strokeStyle = `rgba(255, 77, 0, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 1.25;
            } else if (focusId !== null) {
              const alpha = smoothFade * 0.08;
              ctx.strokeStyle = `rgba(245, 244, 240, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 0.75;
            } else {
              const alpha = smoothFade * 0.22;
              ctx.strokeStyle = `rgba(245, 244, 240, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 0.85;
            }

            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  const commitInlineRename = (mod: AtlasModuleNode) => {
    setEditingId(null);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== mod.title) {
      onRenameNode(mod.id, trimmed);
    }
  };

  const handleOrbPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    mod: AtlasModuleNode
  ) => {
    if (e.button !== 0 || editingId === mod.id) return;
    if ((e.target as HTMLElement).closest('button, input')) return;

    e.preventDefault();
    e.stopPropagation();

    const body = bodiesRef.current.get(mod.id);
    if (!body) return;

    draggingRef.current = {
      id: mod.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: e.clientX - (anchorRef.current.x + body.x),
      offsetY: e.clientY - (anchorRef.current.y + body.y),
      moved: false,
    };
  };

  const focusedId = hoveredStateId;
  const neighborSet = new Set<string>();
  if (focusedId) {
    neighborSet.add(focusedId);
    const focusBody = bodiesRef.current.get(focusedId);
    if (focusBody) {
      for (const [otherId, otherBody] of bodiesRef.current.entries()) {
        if (
          otherId !== focusedId &&
          Math.hypot(otherBody.renderX - focusBody.renderX, otherBody.renderY - focusBody.renderY) <=
            FILAMENT_MAX_DIST
        ) {
          neighborSet.add(otherId);
        }
      }
    }
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Single Shared SVG Refraction Filter (#container-glass) */}
      <GlassFilter />

      {/* Synchronized Obsidian Gravitational Filament Canvas */}
      <canvas
        ref={filamentCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />

      {modules.map((mod) => {
        const descendantCount = descendantCountMap.get(mod.id) ?? 0;
        const diameter = getOrbDiameter(descendantCount, depth);
        const isActive = activeNodeId === mod.id;
        const isEditing = editingId === mod.id;
        const isDragging = draggingId === mod.id;
        const isDimmed = focusedId !== null && !neighborSet.has(mod.id);

        return (
          <div
            key={mod.id}
            ref={(el) => {
              if (el) domRefs.current.set(mod.id, el);
              else domRefs.current.delete(mod.id);
            }}
            data-module-id={mod.id}
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
            onPointerEnter={() => {
              hoveredIdRef.current = mod.id;
              setHoveredStateId(mod.id);
            }}
            onPointerLeave={() => {
              if (hoveredIdRef.current === mod.id) hoveredIdRef.current = null;
              setHoveredStateId((curr) => (curr === mod.id ? null : curr));
            }}
            onPointerDown={(e) => handleOrbPointerDown(e, mod)}
            onDoubleClick={(e) => {
              e.stopPropagation();
            }}
            style={{
              willChange: 'transform',
              zIndex: isDragging ? 50 : isActive ? 35 : undefined,
            }}
            className={`group pointer-events-auto absolute top-0 left-0 z-20 select-none hover:z-40 ${
              isDragging ? 'cursor-grabbing' : 'cursor-pointer'
            }`}
          >
            {/* Zero-point anchored at exact orb center */}
            <div
              className={`relative flex flex-col items-center transition-opacity duration-300 ${
                isDimmed ? 'opacity-35' : 'opacity-100'
              }`}
              style={{
                transform: `translate(-50%, -${diameter / 2}px)`,
              }}
            >
              {/* Authentic LiquidButton SVG-Refracted Crystal Glass Orb (no outer orange ring) */}
              <LiquidGlassOrb diameter={diameter} isActive={isActive} />

              {/* Mathematically Dead-Centered Label Beneath the Orb (arrow positioned absolutely so it adds zero offset) */}
              <div
                ref={(el) => {
                  if (el) labelRefs.current.set(mod.id, el);
                  else labelRefs.current.delete(mod.id);
                }}
                className="relative mt-3.5 flex items-center justify-center"
              >
                {isEditing ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onBlur={() => commitInlineRename(mod)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        commitInlineRename(mod);
                      } else if (e.key === 'Escape') {
                        setEditingId(null);
                      }
                    }}
                    className="font-display w-[180px] rounded-lg border border-[#FF4D00]/70 bg-[#0B0B10]/90 px-3 py-1 text-center text-[15.5px] font-medium text-[#F5F4F0] outline-none"
                  />
                ) : (
                  <>
                    <span
                      className={`font-display whitespace-nowrap text-center tracking-[-0.015em] transition-all duration-200 drop-shadow-[0_2px_10px_rgba(5,5,7,0.95)] ${
                        isRootLevel || diameter >= 76
                          ? 'text-[16.5px] font-semibold'
                          : 'text-[15.5px] font-medium'
                      } ${
                        isActive
                          ? 'text-[#FFFFFF]'
                          : 'text-[#DCDCE4] group-hover:-translate-y-0.5 group-hover:text-[#FFFFFF]'
                      }`}
                    >
                      {mod.title}
                    </span>

                    <button
                      type="button"
                      title="进入子画布"
                      aria-label={`进入「${mod.title}」子画布`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEnterNode(mod.id, { x: e.clientX, y: e.clientY });
                      }}
                      className="absolute left-full ml-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#FF4D00] opacity-0 transition-all duration-200 group-hover:opacity-100 hover:bg-[#FF4D00] hover:text-[#050507]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
