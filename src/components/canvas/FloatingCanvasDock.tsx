import React from 'react';
import { Command, Plus, Search, Undo2 } from 'lucide-react';
import type { SyncStatus } from '../../types';
import { MagneticButton } from '../ui/MagneticButton';

interface FloatingCanvasDockProps {
  syncStatus: SyncStatus;
  canUndo: boolean;
  writable: boolean;
  onCreateModule: () => void;
  onOpenSearch: () => void;
  onUndo: () => void;
}

const SYNC_TITLE: Record<SyncStatus, string> = {
  loading: '正在读取 data/atlas.json',
  synced: '已实时同步至本地 data/atlas.json',
  saving: '正在写入本地 data/atlas.json...',
  'offline-readonly': '只读预览模式',
  error: '本地文件同步失败',
};

const SYNC_DOT: Record<SyncStatus, string> = {
  loading: 'bg-[#9898A6]',
  synced: 'bg-[#FF4D00]',
  saving: 'bg-[#F5F4F0] animate-pulse',
  'offline-readonly': 'bg-[#7A7A88]',
  error: 'bg-red-500',
};

export const FloatingCanvasDock: React.FC<FloatingCanvasDockProps> = ({
  syncStatus,
  canUndo,
  writable,
  onCreateModule,
  onOpenSearch,
  onUndo,
}) => {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/[0.13] bg-[#0B0B10]/85 p-1.5 backdrop-blur-2xl shadow-[0_18px_60px_rgba(0,0,0,0.72)]">
        {writable && (
          <MagneticButton
            variant="orange"
            size="sm"
            onClick={onCreateModule}
            icon={<Plus className="h-3.5 w-3.5" strokeWidth={2.4} />}
            className="h-9 px-4"
          >
            新建模块
          </MagneticButton>
        )}

        <button
          type="button"
          onClick={onOpenSearch}
          title="全局搜索 (⌘K)"
          aria-label="全局搜索"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs text-[#D4D4DE] transition-colors hover:bg-white/[0.08] hover:text-[#F5F4F0]"
        >
          <Search className="h-3.5 w-3.5 text-[#FF4D00]" strokeWidth={1.9} />
          <span className="font-mono-tech inline-flex items-center gap-0.5 text-[10px] text-[#9898A6]">
            <Command className="h-2.5 w-2.5" strokeWidth={2} />K
          </span>
        </button>

        {writable && (
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="撤销 (⌘Z)"
            aria-label="撤销"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#C8C8D4] transition-colors hover:bg-white/[0.08] hover:text-[#F5F4F0] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
        )}

        <span className="mx-1 h-4 w-px bg-white/[0.1]" />

        <div title={SYNC_TITLE[syncStatus]} className="flex h-9 items-center px-2.5">
          <span className={`h-2 w-2 rounded-full ${SYNC_DOT[syncStatus]}`} />
        </div>
      </div>
    </div>
  );
};
