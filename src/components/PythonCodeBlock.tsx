import React, { useMemo } from 'react';
import { Code2, Pencil } from 'lucide-react';
import { PY_TOKEN_CLASS, tokenizePythonLine } from '../utils/pythonHighlight';

interface PythonCodeBlockProps {
  code: string;
  onEdit?: () => void;
  readonly?: boolean;
}

export const PythonCodeBlock: React.FC<PythonCodeBlockProps> = ({
  code,
  onEdit,
  readonly = false,
}) => {
  const trimmed = code.trimEnd();
  const lines = useMemo(() => (trimmed ? trimmed.split('\n') : []), [trimmed]);

  if (lines.length === 0) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.14] bg-[#0B0B10]/70 px-6 py-10 text-center">
        <Code2 className="mb-3 h-6 w-6 text-[#9898A6]" strokeWidth={1.6} />
        <p className="text-sm text-[#9898A6]">当前模块尚未填写代码思路</p>
        {!readonly && onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.16] px-4 py-1.5 text-xs font-medium text-[#F5F4F0] transition-colors hover:border-[#FF4D00] hover:bg-[#FF4D00] hover:text-[#050507]"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
            填入代码思路
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#09090D] shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
      {/* Minimal darkroom header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.02] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-[#FF4D00]" />
          <span className="font-mono-tech text-[11px] tracking-[0.16em] text-[#9898A6]">
            PYTHON · {String(lines.length).padStart(2, '0')} LINES
          </span>
        </div>

        {!readonly && onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.1] px-3 py-1 text-xs text-[#9898A6] transition-colors hover:border-white/[0.25] hover:text-[#F5F4F0]"
          >
            <Pencil className="h-3 w-3" strokeWidth={1.8} />
            编辑
          </button>
        )}
      </div>

      {/* Highlighted Code Body */}
      <div className="overflow-x-auto px-4 py-5 sm:px-6 sm:py-6">
        <pre className="font-mono-tech text-[14.5px] leading-[1.8] sm:text-[15px]">
          <code>
            {lines.map((line, i) => {
              const tokens = tokenizePythonLine(line);
              return (
                <div key={i} className="flex">
                  <span className="mr-5 w-7 shrink-0 select-none text-right text-[12px] text-white/25">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="whitespace-pre">
                    {tokens.length === 0 ? (
                      ' '
                    ) : (
                      tokens.map((tok, j) => (
                        <span key={j} className={PY_TOKEN_CLASS[tok.type]}>
                          {tok.value}
                        </span>
                      ))
                    )}
                  </span>
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
};
