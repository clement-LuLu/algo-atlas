import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import type { AtlasModuleNode } from '../types';

interface CanvasCommandPaletteProps {
  open: boolean;
  modules: AtlasModuleNode[];
  writable: boolean;
  onClose: () => void;
  onJumpToModule: (id: string) => void;
  onCreateInCurrent: () => void;
}

interface HitItem {
  node: AtlasModuleNode;
  trail: string;
  snippet: string;
  matchType: '名称' | '描述' | '代码' | '全部';
}

function buildTrail(map: Map<string, AtlasModuleNode>, node: AtlasModuleNode): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  let curr: AtlasModuleNode | undefined = node.parentId ? map.get(node.parentId) : undefined;
  while (curr && !seen.has(curr.id)) {
    seen.add(curr.id);
    parts.unshift(curr.title);
    curr = curr.parentId ? map.get(curr.parentId) : undefined;
  }
  return parts.length > 0 ? parts.join(' / ') : '一级画布';
}

export const CanvasCommandPalette: React.FC<CanvasCommandPaletteProps> = ({
  open,
  modules,
  writable,
  onClose,
  onJumpToModule,
  onCreateInCurrent,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const hits = useMemo<HitItem[]>(() => {
    const map = new Map(modules.map((m) => [m.id, m]));
    const q = query.trim().toLowerCase();
    const list: HitItem[] = [];

    for (const node of modules) {
      const trail = buildTrail(map, node);
      if (!q) {
        list.push({
          node,
          trail,
          snippet: node.mantra.trim() || '点击穿越至对应画布',
          matchType: '全部',
        });
        continue;
      }

      if (node.title.toLowerCase().includes(q)) {
        list.push({
          node,
          trail,
          snippet: node.mantra.trim() || '定位到该模块',
          matchType: '名称',
        });
      } else if (node.mantra.toLowerCase().includes(q)) {
        list.push({
          node,
          trail,
          snippet: node.mantra.trim(),
          matchType: '描述',
        });
      } else if (node.code.toLowerCase().includes(q)) {
        const matchedLine =
          node.code
            .split('\n')
            .find((line) => line.toLowerCase().includes(q))
            ?.trim() ?? '命中代码思路';
        list.push({
          node,
          trail,
          snippet: matchedLine,
          matchType: '代码',
        });
      }
    }

    return list;
  }, [modules, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (hits.length > 0 ? (prev + 1) % hits.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          hits.length > 0 ? (prev - 1 + hits.length) % hits.length : 0
        );
      } else if (e.key === 'Enter' && hits[selectedIndex]) {
        e.preventDefault();
        onJumpToModule(hits[selectedIndex].node.id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, hits, selectedIndex, onClose, onJumpToModule]);

  return (
    <AnimatePresence>
      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[13vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/72 backdrop-blur-md"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="全局搜索"
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[68vh] w-full max-w-[580px] flex-col overflow-hidden rounded-[22px] border border-white/[0.14] bg-[#0B0B10]/96 backdrop-blur-2xl shadow-[0_28px_100px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center gap-3 border-b border-white/[0.09] px-5 py-4">
              <Search className="h-4 w-4 shrink-0 text-[#FF4D00]" strokeWidth={2} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="跨全部层级秒搜模块名、描述或代码思路…"
                className="w-full bg-transparent text-sm text-[#F5F4F0] placeholder:text-[#7A7A8A] focus:outline-none"
              />
              <kbd className="font-mono-tech shrink-0 rounded border border-white/[0.14] px-1.5 py-0.5 text-[10px] text-[#9898A6]">
                ESC
              </kbd>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5">
              {hits.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-[#9898A6]">
                  {modules.length === 0
                    ? '知识星图为空，点击下方「新建模块」开始构建'
                    : `未找到与「${query}」匹配的模块`}
                </div>
              ) : (
                <div className="space-y-1">
                  {hits.map((hit, i) => {
                    const active = i === selectedIndex;
                    return (
                      <button
                        key={hit.node.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(i)}
                        onClick={() => {
                          onJumpToModule(hit.node.id);
                          onClose();
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                          active
                            ? 'border-[#FF4D00]/60 bg-[#FF4D00]/[0.14] text-[#F5F4F0]'
                            : 'border-transparent text-[#F5F4F0] hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-[#F5F4F0]">
                              {hit.node.title}
                            </span>
                            {hit.matchType !== '全部' && (
                              <span
                                className={`font-mono-tech rounded px-1.5 py-0.5 text-[10px] ${
                                  active
                                    ? 'bg-[#FF4D00]/25 text-[#FFB48C]'
                                    : 'bg-white/[0.09] text-[#B8B8C4]'
                                }`}
                              >
                                {hit.matchType}
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1 truncate text-xs ${
                              active ? 'text-[#D8D8E2]' : 'text-[#A2A2B0]'
                            }`}
                          >
                            {hit.trail} · {hit.snippet}
                          </p>
                        </div>

                        <ArrowUpRight
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[#FF4D00]' : 'text-[#8A8A98]'
                          }`}
                          strokeWidth={1.9}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {writable && (
              <div className="flex items-center justify-between border-t border-white/[0.08] bg-white/[0.02] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreateInCurrent();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.14] px-3 py-1 text-xs text-[#D6D6DF] transition-colors hover:border-[#FF4D00] hover:text-[#FF4D00]"
                >
                  <Plus className="h-3 w-3" strokeWidth={2.2} />
                  在当前画布新建模块
                </button>
                <span className="font-mono-tech text-[10px] text-[#8E8E9E]">
                  ↑↓ 选择 · ENTER 穿越直达
                </span>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
