import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CornerDownLeft,
  Maximize2,
  Minimize2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { AtlasModuleNode } from '../types';
import { PythonCodeBlock } from './PythonCodeBlock';
import { PythonCodeEditor } from './PythonCodeEditor';
import { MagneticButton } from './ui/MagneticButton';

interface NodeInspectorDrawerProps {
  node: AtlasModuleNode | null;
  descendantCount: number;
  writable: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    patch: { title: string; mantra: string; code: string },
    options?: { silent?: boolean }
  ) => void;
  onDelete: (id: string) => void;
  onEnterSubCanvas: (id: string) => void;
}

export const NodeInspectorDrawer: React.FC<NodeInspectorDrawerProps> = ({
  node,
  descendantCount,
  writable,
  onClose,
  onSave,
  onDelete,
  onEnterSubCanvas,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [mantra, setMantra] = useState('');
  const [code, setCode] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [autoSavedTime, setAutoSavedTime] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  const draftRef = useRef({ title: '', mantra: '', code: '' });
  const lastSavedRef = useRef({ title: '', mantra: '', code: '' });
  const nodeRef = useRef(node);
  const onSaveRef = useRef(onSave);

  draftRef.current = { title, mantra, code };
  nodeRef.current = node;
  onSaveRef.current = onSave;

  useEffect(() => {
    setIsEditing(false);
    setConfirmDelete(false);
    setAutoSavedTime(null);
    if (node) {
      setTitle(node.title);
      setMantra(node.mantra);
      setCode(node.code);
      lastSavedRef.current = { title: node.title, mantra: node.mantra, code: node.code };
    }
  }, [node?.id]);

  useEffect(() => {
    if (node && !isEditing) {
      setTitle(node.title);
      setMantra(node.mantra);
      setCode(node.code);
      lastSavedRef.current = { title: node.title, mantra: node.mantra, code: node.code };
    }
  }, [node, isEditing]);

  // Every 10 seconds while editing, silently persist unsaved changes to data/atlas.json
  useEffect(() => {
    if (!isEditing || !writable || !node?.id) return;
    const nodeId = node.id;

    const timer = window.setInterval(() => {
      const currentNode = nodeRef.current;
      if (!currentNode || currentNode.id !== nodeId) return;

      const d = draftRef.current;
      const cleanedTitle = d.title.trim() || currentNode.title;
      const cleanedMantra = d.mantra.trim();
      const cleanedCode = d.code.replace(/\r\n/g, '\n');

      const prev = lastSavedRef.current;
      if (
        cleanedTitle === prev.title &&
        cleanedMantra === prev.mantra &&
        cleanedCode === prev.code
      ) {
        return;
      }

      onSaveRef.current(
        nodeId,
        { title: cleanedTitle, mantra: cleanedMantra, code: cleanedCode },
        { silent: true }
      );
      lastSavedRef.current = {
        title: cleanedTitle,
        mantra: cleanedMantra,
        code: cleanedCode,
      };
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      setAutoSavedTime(`${hh}:${mm}:${ss}`);
    }, 10_000);

    return () => window.clearInterval(timer);
  }, [isEditing, writable, node?.id]);

  useEffect(() => {
    if (isEditing) {
      const t = window.setTimeout(() => titleRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
  }, [isEditing]);

  const handleCommit = () => {
    if (!node) return;
    const cleanedTitle = title.trim() || node.title;
    const cleanedMantra = mantra.trim();
    const cleanedCode = code.replace(/\r\n/g, '\n');
    onSave(node.id, {
      title: cleanedTitle,
      mantra: cleanedMantra,
      code: cleanedCode,
    });
    lastSavedRef.current = {
      title: cleanedTitle,
      mantra: cleanedMantra,
      code: cleanedCode,
    };
    setIsEditing(false);
  };

  useEffect(() => {
    if (!node) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Don't hijack Escape if CodeMirror autocomplete popup is open
        if (document.querySelector('.cm-tooltip-autocomplete')) return;
        e.stopPropagation();
        if (isEditing) {
          setTitle(node.title);
          setMantra(node.mantra);
          setCode(node.code);
          setIsEditing(false);
        } else {
          onClose();
        }
      } else if (isEditing && (e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleCommit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <AnimatePresence>
      {node && (
        <motion.aside
          key="inspector-drawer"
          initial={{ x: '108%', opacity: 0.4 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '108%', opacity: 0 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className={`fixed top-4 right-4 bottom-4 z-[70] flex w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[24px] border border-white/[0.13] bg-[#0A0A0F]/95 backdrop-blur-2xl shadow-[0_28px_100px_rgba(0,0,0,0.82)] transition-[max-width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isExpanded ? 'max-w-[860px]' : 'max-w-[520px]'
          }`}
        >
          {/* Minimal Drawer Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-4">
            <h2 className="font-display min-w-0 truncate text-xl font-bold text-[#F5F4F0]">
              {node.title}
            </h2>

            <div className="flex shrink-0 items-center gap-1.5">
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => onEnterSubCanvas(node.id)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#FF4D00]/45 bg-[#FF4D00]/[0.12] px-3 text-xs font-medium text-[#FF8C5A] transition-colors hover:border-[#FF4D00] hover:bg-[#FF4D00] hover:text-[#050507]"
                >
                  子画布
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}

              {writable && !isEditing && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.15] bg-white/[0.05] px-3.5 text-xs font-medium text-[#F5F4F0] transition-colors hover:border-[#FF4D00] hover:bg-[#FF4D00] hover:text-[#050507]"
                  >
                    <Pencil className="h-3 w-3" strokeWidth={1.9} />
                    编辑
                  </button>
                  <button
                    type="button"
                    title="删除模块"
                    aria-label="删除模块"
                    onClick={() => setConfirmDelete((prev) => !prev)}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                      confirmDelete
                        ? 'border-[#FF4D00] bg-[#FF4D00] text-[#050507]'
                        : 'border-white/[0.12] text-[#9898A6] hover:border-[#FF4D00] hover:text-[#FF4D00]'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                title={isExpanded ? '恢复默认宽度' : '宽屏展开写代码'}
                aria-label={isExpanded ? '恢复默认宽度' : '宽屏展开写代码'}
                className={`hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors sm:flex ${
                  isExpanded
                    ? 'border-[#FF4D00]/60 bg-[#FF4D00]/15 text-[#FF4D00]'
                    : 'border-white/[0.12] text-[#9898A6] hover:border-white/[0.3] hover:text-[#F5F4F0]'
                }`}
              >
                {isExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="关闭抽屉"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] text-[#9898A6] transition-colors hover:border-white/[0.3] hover:text-[#F5F4F0]"
              >
                <X className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {/* Inline Delete Confirmation Strip */}
          <AnimatePresence>
            {confirmDelete && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-b border-[#FF4D00]/30 bg-[#FF4D00]/[0.1]"
              >
                <div className="flex items-center justify-between gap-3 px-6 py-3">
                  <span className="text-xs text-[#F5F4F0]">
                    {descendantCount > 0
                      ? `删除「${node.title}」及其子画布内 ${descendantCount} 个嵌套模块？`
                      : `确认删除「${node.title}」？`}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="cursor-pointer rounded-full px-3 py-1 text-xs text-[#C8C8D4] hover:text-[#F5F4F0]"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDelete(node.id);
                      }}
                      className="cursor-pointer rounded-full bg-[#FF4D00] px-3.5 py-1 text-xs font-semibold text-[#050507]"
                    >
                      删除
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Drawer Body: Read-First vs LeetCode-Grade CodeMirror Edit Mode */}
          <div className="flex-1 overflow-y-auto px-6 py-6">
            {isEditing ? (
              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-[13px] font-medium text-[#C8C8D4]">
                    模块名称
                  </label>
                  <input
                    ref={titleRef}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="模块名称"
                    className="w-full rounded-xl border border-white/[0.14] bg-[#050508] px-4 py-2.5 text-[15px] text-[#F5F4F0] placeholder:text-[#666674] focus:border-[#FF4D00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-[13px] font-medium text-[#C8C8D4]">
                    描述
                  </label>
                  <textarea
                    rows={3}
                    value={mantra}
                    onChange={(e) => setMantra(e.target.value)}
                    placeholder="写下这一类题的核心思路、状态定义或注意事项…"
                    className="w-full resize-y rounded-xl border border-white/[0.14] bg-[#050508] px-4 py-3 text-[15px] leading-relaxed text-[#F5F4F0] placeholder:text-[#666674] focus:border-[#FF4D00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-[13px] font-medium text-[#C8C8D4]">
                    代码思路
                  </label>
                  <PythonCodeEditor
                    value={code}
                    onChange={setCode}
                    onSubmit={handleCommit}
                    expanded={isExpanded}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-7">
                <div
                  onDoubleClick={() => {
                    if (writable) setIsEditing(true);
                  }}
                  className={writable ? 'cursor-text' : ''}
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="h-px w-5 bg-[#FF4D00]" />
                    <span className="font-mono-tech text-[11px] tracking-[0.16em] text-[#9898A6]">
                      描述
                    </span>
                  </div>

                  {node.mantra.trim() ? (
                    <p className="whitespace-pre-wrap text-[16.5px] leading-[1.8] text-[#ECEBE6]">
                      {node.mantra}
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={!writable}
                      onClick={() => setIsEditing(true)}
                      className="w-full cursor-pointer rounded-2xl border border-dashed border-white/[0.13] bg-white/[0.02] px-4 py-5 text-left text-sm text-[#8E8E9E] transition-colors hover:border-[#FF4D00]/60 hover:text-[#F5F4F0]"
                    >
                      点击添加描述…
                    </button>
                  )}
                </div>

                <div
                  onDoubleClick={() => {
                    if (writable) setIsEditing(true);
                  }}
                >
                  <PythonCodeBlock
                    code={node.code}
                    readonly={!writable}
                    onEdit={() => setIsEditing(true)}
                  />
                </div>
              </div>
            )}
          </div>

          {isEditing && (
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] bg-white/[0.02] px-6 py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono-tech inline-flex items-center gap-1 text-[10px] text-[#8E8E9E]">
                  <CornerDownLeft className="h-3 w-3" />
                  ⌘ + ENTER 保存
                </span>
                <span className="font-mono-tech text-[10px] text-[#7A7A88]">
                  {autoSavedTime ? `已自动保存 ${autoSavedTime}` : '每 10s 自动保存'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTitle(node.title);
                    setMantra(node.mantra);
                    setCode(node.code);
                    setIsEditing(false);
                  }}
                  className="cursor-pointer rounded-full border border-white/[0.14] px-4 py-2 text-xs text-[#C8C8D4] transition-colors hover:text-[#F5F4F0]"
                >
                  取消
                </button>
                <MagneticButton
                  variant="orange"
                  size="sm"
                  onClick={handleCommit}
                  icon={<Check className="h-3.5 w-3.5" strokeWidth={2.3} />}
                  className="h-9 px-5"
                >
                  保存
                </MagneticButton>
              </div>
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
