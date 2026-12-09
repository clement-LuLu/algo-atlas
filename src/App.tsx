import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import type { AtlasModuleNode, SyncStatus } from './types';
import { loadAtlas, saveAtlas } from './services/atlasApi';
import {
  CyberGravityCanvas,
  type CyberGravityCanvasHandle,
} from './components/canvas/CyberGravityCanvas';
import { MagneticClusterStage } from './components/canvas/MagneticClusterStage';
import { FloatingCanvasDock } from './components/canvas/FloatingCanvasDock';
import { NodeInspectorDrawer } from './components/NodeInspectorDrawer';
import { CanvasCommandPalette } from './components/CanvasCommandPalette';

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `m_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable;
}

function collectDescendantIds(modules: AtlasModuleNode[], rootId: string): Set<string> {
  const result = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const mod of modules) {
      if (mod.parentId === curr && !result.has(mod.id)) {
        result.add(mod.id);
        queue.push(mod.id);
      }
    }
  }
  return result;
}

export function App() {
  const [modules, setModules] = useState<AtlasModuleNode[]>([]);
  const [currentParentId, setCurrentParentId] = useState<string | null>(null);
  const [portalDir, setPortalDir] = useState<'in' | 'out'>('in');
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [autoEditNodeId, setAutoEditNodeId] = useState<string | null>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [writable, setWritable] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<AtlasModuleNode[][]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const modulesRef = useRef(modules);
  const gravityRef = useRef<CyberGravityCanvasHandle>(null);
  modulesRef.current = modules;

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 1900);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Load persisted v3 nested fractal modules from local data/atlas.json
  useEffect(() => {
    let alive = true;
    loadAtlas()
      .then(({ document, writable: isWritable }) => {
        if (!alive) return;
        setModules(document.modules);
        setWritable(isWritable);
        setSyncStatus(isWritable ? 'synced' : 'offline-readonly');
      })
      .catch(() => {
        if (!alive) return;
        setSyncStatus('error');
      });
    return () => {
      alive = false;
    };
  }, []);

  const persistToDisk = useCallback(
    async (nextModules: AtlasModuleNode[]) => {
      if (!writable) return;
      setSyncStatus('saving');
      try {
        await saveAtlas(nextModules);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
        showToast('写入 data/atlas.json 失败');
      }
    },
    [writable, showToast]
  );

  const commitModules = useCallback(
    (nextModules: AtlasModuleNode[], recordUndo = true) => {
      if (recordUndo) {
        setUndoStack((prev) => [...prev.slice(-29), modulesRef.current]);
      }
      setModules(nextModules);
      void persistToDisk(nextModules);
    },
    [persistToDisk]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || !writable) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setModules(prev);
    if (currentParentId && !prev.some((m) => m.id === currentParentId)) {
      setCurrentParentId(null);
    }
    if (activeNodeId && !prev.some((m) => m.id === activeNodeId)) {
      setActiveNodeId(null);
    }
    void persistToDisk(prev);
    showToast('已撤销');
  }, [undoStack, writable, currentParentId, activeNodeId, persistToDisk, showToast]);

  // Compute depth of current canvas (0 = root, 1 = level 2, ...)
  const currentDepth = useMemo(() => {
    if (!currentParentId) return 0;
    const map = new Map(modules.map((m) => [m.id, m]));
    let depth = 0;
    let curr: string | null = currentParentId;
    const seen = new Set<string>();
    while (curr && !seen.has(curr)) {
      seen.add(curr);
      depth++;
      curr = map.get(curr)?.parentId ?? null;
    }
    return depth;
  }, [modules, currentParentId]);

  const currentModules = useMemo(
    () => modules.filter((m) => m.parentId === currentParentId),
    [modules, currentParentId]
  );

  const descendantCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const mod of modules) {
      counts.set(mod.id, collectDescendantIds(modules, mod.id).size);
    }
    return counts;
  }, [modules]);

  const activeNode = useMemo(
    () => modules.find((m) => m.id === activeNodeId) ?? null,
    [modules, activeNodeId]
  );

  const activeDescendantCount = useMemo(
    () => (activeNodeId ? collectDescendantIds(modules, activeNodeId).size : 0),
    [modules, activeNodeId]
  );

  const handleEnterNode = useCallback(
    (id: string, originClient?: { x: number; y: number }) => {
      gravityRef.current?.triggerRipple(
        originClient?.x ?? window.innerWidth * 0.5,
        originClient?.y ?? window.innerHeight * 0.5,
        1.15
      );
      setPortalDir('in');
      setActiveNodeId(null);
      setCurrentParentId(id);
    },
    []
  );

  const handleGoBack = useCallback(() => {
    if (!currentParentId) return;
    const parentMod = modulesRef.current.find((m) => m.id === currentParentId);
    gravityRef.current?.triggerRipple(
      window.innerWidth * 0.5,
      window.innerHeight * 0.5,
      0.9
    );
    setPortalDir('out');
    setActiveNodeId(null);
    setCurrentParentId(parentMod?.parentId ?? null);
  }, [currentParentId]);

  const spawnModule = useCallback(
    (offset?: { x: number; y: number }, rippleAt?: { x: number; y: number }) => {
      if (!writable) return;
      const now = new Date().toISOString();
      const siblings = modulesRef.current.filter((m) => m.parentId === currentParentId);
      const angle = (siblings.length * 2.39996) % (Math.PI * 2);
      const radius = siblings.length === 0 ? 0 : 72 + Math.min(siblings.length * 14, 120);

      const pos = offset ?? {
        x: Math.round(Math.cos(angle) * radius),
        y: Math.round(Math.sin(angle) * radius * 0.75),
      };

      const newMod: AtlasModuleNode = {
        id: makeId(),
        parentId: currentParentId,
        title: '新模块',
        mantra: '',
        code: '',
        position: pos,
        createdAt: now,
        updatedAt: now,
      };

      gravityRef.current?.triggerRipple(
        rippleAt?.x ?? window.innerWidth * 0.5,
        rippleAt?.y ?? window.innerHeight * 0.48,
        0.85
      );
      commitModules([...modulesRef.current, newMod]);
      setAutoEditNodeId(newMod.id);
      setActiveNodeId(newMod.id);
    },
    [writable, currentParentId, commitModules]
  );

  const handleRenameNode = useCallback(
    (id: string, nextTitle: string) => {
      const now = new Date().toISOString();
      const next = modulesRef.current.map((m) =>
        m.id === id ? { ...m, title: nextTitle, updatedAt: now } : m
      );
      commitModules(next);
    },
    [commitModules]
  );

  const handleSaveNodeDetails = useCallback(
    (
      id: string,
      patch: { title: string; mantra: string; code: string },
      options?: { silent?: boolean }
    ) => {
      const now = new Date().toISOString();
      const next = modulesRef.current.map((m) =>
        m.id === id ? { ...m, ...patch, updatedAt: now } : m
      );
      commitModules(next, !options?.silent);
      if (!options?.silent) {
        showToast('已保存');
      }
    },
    [commitModules, showToast]
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      const toRemove = collectDescendantIds(modulesRef.current, id);
      toRemove.add(id);
      const next = modulesRef.current.filter((m) => !toRemove.has(m.id));
      commitModules(next);
      if (activeNodeId && toRemove.has(activeNodeId)) {
        setActiveNodeId(null);
      }
      if (currentParentId && toRemove.has(currentParentId)) {
        setCurrentParentId(null);
      }
    },
    [commitModules, activeNodeId, currentParentId]
  );

  const handlePersistPositions = useCallback(
    (updates: Map<string, { x: number; y: number }>) => {
      let changed = false;
      const next = modulesRef.current.map((m) => {
        const pos = updates.get(m.id);
        if (pos && (pos.x !== m.position.x || pos.y !== m.position.y)) {
          changed = true;
          return { ...m, position: pos };
        }
        return m;
      });
      if (changed) {
        commitModules(next, false);
      }
    },
    [commitModules]
  );

  const handleAutoEditConsumed = useCallback((id: string) => {
    setAutoEditNodeId((curr) => (curr === id ? null : curr));
  }, []);

  const handleJumpToModule = useCallback((id: string) => {
    const target = modulesRef.current.find((m) => m.id === id);
    if (!target) return;
    gravityRef.current?.triggerRipple(
      window.innerWidth * 0.42,
      window.innerHeight * 0.48,
      1.0
    );
    setPortalDir('in');
    setCurrentParentId(target.parentId);
    setActiveNodeId(target.id);
  }, []);

  // Global keyboard shortcuts: Cmd+K search, Cmd+Z undo, Esc back
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }

      if (isTypingTarget(e.target)) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key === 'Escape' && !searchOpen && !activeNodeId && currentParentId) {
        e.preventDefault();
        handleGoBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleGoBack,
    activeNodeId,
    currentParentId,
    searchOpen,
  ]);

  const handleBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-module-id], button, aside, [role="dialog"]')) {
      return;
    }
    gravityRef.current?.triggerRipple(e.clientX, e.clientY, 0.72);
    if (activeNodeId) {
      setActiveNodeId(null);
    }
  };

  const isEmptyLayer = syncStatus !== 'loading' && currentModules.length === 0;

  return (
    <div
      onClick={handleBackgroundClick}
      className="relative h-screen w-screen overflow-hidden bg-[#050507]"
    >
      {/* 60fps Interactive Cyber Gravity Dot-Ripple Canvas */}
      <CyberGravityCanvas ref={gravityRef} depth={currentDepth} />

      {/* Isolated Circular Back Button (visible ONLY inside Level 2+ sub-canvases) */}
      <AnimatePresence>
        {currentParentId !== null && (
          <motion.button
            key="portal-back-btn"
            type="button"
            aria-label="返回上一层画布"
            title="返回上一层 (ESC)"
            initial={{ opacity: 0, scale: 0.85, x: -10 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.85, x: -10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => {
              e.stopPropagation();
              handleGoBack();
            }}
            className="fixed top-6 left-6 z-[60] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/[0.15] bg-[#0B0B10]/82 text-[#F5F4F0] backdrop-blur-2xl shadow-[0_14px_40px_rgba(0,0,0,0.65)] transition-colors hover:border-[#FF4D00] hover:bg-[#FF4D00] hover:text-[#050507]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2.1} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Fractal Zoom-Through Magnetic Cluster Layer */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentParentId ?? 'root-canvas'}
          initial={{
            opacity: 0,
            scale: portalDir === 'in' ? 0.92 : 1.08,
          }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{
            opacity: 0,
            scale: portalDir === 'in' ? 1.09 : 0.92,
          }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none fixed inset-0 z-10"
        >
          <MagneticClusterStage
            modules={currentModules}
            descendantCountMap={descendantCountMap}
            depth={currentDepth}
            isRootLevel={currentParentId === null}
            activeNodeId={activeNodeId}
            autoEditNodeId={autoEditNodeId}
            drawerOpen={Boolean(activeNode)}
            writable={writable}
            onSelectNode={setActiveNodeId}
            onEnterNode={handleEnterNode}
            onRenameNode={handleRenameNode}
            onAutoEditConsumed={handleAutoEditConsumed}
            onPersistPositions={handlePersistPositions}
          />
        </motion.div>
      </AnimatePresence>

      {/* Whisper-quiet empty-layer cue (vanishes once 1 module exists in this layer) */}
      <AnimatePresence>
        {isEmptyLayer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
          >
            <div className="rounded-full border border-white/[0.14] bg-[#0B0B10]/78 px-5 py-2.5 text-xs tracking-[0.06em] text-[#B0B0BE] backdrop-blur-md">
              {currentParentId === null
                ? '点击底部「新建模块」开始构建知识星图'
                : '当前子画布为空 · 点击底部「新建模块」添加子模块'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Bottom Floating Dock */}
      <FloatingCanvasDock
        syncStatus={syncStatus}
        canUndo={undoStack.length > 0}
        writable={writable}
        onCreateModule={() => spawnModule()}
        onOpenSearch={() => setSearchOpen(true)}
        onUndo={handleUndo}
      />

      {/* Right Slide-Over Darkroom Inspector Drawer (Read-First) */}
      <NodeInspectorDrawer
        node={activeNode}
        descendantCount={activeDescendantCount}
        writable={writable}
        onClose={() => setActiveNodeId(null)}
        onSave={handleSaveNodeDetails}
        onDelete={handleDeleteNode}
        onEnterSubCanvas={(id) => handleEnterNode(id)}
      />

      {/* Cross-Level Cmd+K Search Spotlight */}
      <CanvasCommandPalette
        open={searchOpen}
        modules={modules}
        writable={writable}
        onClose={() => setSearchOpen(false)}
        onJumpToModule={handleJumpToModule}
        onCreateInCurrent={() => spawnModule()}
      />

      {/* Whisper Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none fixed top-5 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/[0.14] bg-[#0B0B10]/92 px-4 py-2 text-xs text-[#F5F4F0] backdrop-blur-xl shadow-lg"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D00]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
