import React, { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import {
  EditorView,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
} from '@codemirror/view';
import {
  HighlightStyle,
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { python } from '@codemirror/lang-python';
import { tags as t } from '@lezer/highlight';

interface PythonCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  expanded?: boolean;
}

/**
 * Unified orange_web Obsidian × Signal Orange (#FF4D00) × Bone-White HighlightStyle.
 */
const orangeWebHighlight = HighlightStyle.define([
  {
    tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword],
    color: '#FF4D00',
    fontWeight: '500',
  },
  { tag: [t.bool, t.null, t.self], color: '#FF4D00', fontWeight: '500' },
  {
    tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.className],
    color: '#FFFFFF',
    fontWeight: '600',
  },
  { tag: [t.standard(t.variableName), t.typeName, t.special(t.variableName)], color: '#FFD0B5' },
  { tag: [t.meta, t.annotation], color: '#FF8A4C' },
  { tag: [t.string, t.special(t.string)], color: '#DEC2A3' },
  { tag: [t.number, t.integer, t.float], color: '#FF9566' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#6A6A78', fontStyle: 'italic' },
  {
    tag: [t.operator, t.punctuation, t.bracket, t.paren, t.squareBracket, t.brace],
    color: '#9E9EAB',
  },
  { tag: [t.variableName, t.propertyName], color: '#ECEBE6' },
]);

const orangeWebEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#07070B',
      color: '#ECEBE6',
      fontSize: '15px',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      fontVariantNumeric: 'tabular-nums',
      height: '100%',
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '1.75',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    '.cm-content': {
      padding: '14px 0',
      caretColor: '#FF4D00',
    },
    '.cm-line': {
      padding: '0 14px 0 10px',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#FF4D00',
      borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(255, 77, 0, 0.25) !important',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(255, 77, 0, 0.16)',
      borderRadius: '3px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.032)',
    },
    '.cm-gutters': {
      backgroundColor: '#07070B',
      color: 'rgba(245, 244, 240, 0.26)',
      borderRight: '1px solid rgba(255, 255, 255, 0.07)',
      paddingRight: '4px',
      userSelect: 'none',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 8px 0 12px',
      minWidth: '40px',
      fontSize: '12.5px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(255, 255, 255, 0.032)',
      color: '#FF4D00',
      fontWeight: '600',
    },
    '.cm-foldGutter .cm-gutterElement': {
      padding: '0 4px',
      color: 'rgba(245, 244, 240, 0.32)',
      cursor: 'pointer',
      transition: 'color 150ms ease',
    },
    '.cm-foldGutter .cm-gutterElement:hover': {
      color: '#FF4D00',
    },
    '.cm-foldPlaceholder': {
      backgroundColor: 'rgba(255, 77, 0, 0.14)',
      border: '1px solid rgba(255, 77, 0, 0.35)',
      color: '#FFB48C',
      borderRadius: '4px',
      padding: '0 5px',
      margin: '0 4px',
    },
    '&.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgba(255, 77, 0, 0.24)',
      outline: '1px solid rgba(255, 77, 0, 0.6)',
      borderRadius: '2px',
    },
    '.cm-panels': {
      backgroundColor: '#0B0B11',
      color: '#F5F4F0',
      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    },
    '.cm-textfield': {
      backgroundColor: '#050508',
      border: '1px solid rgba(255, 255, 255, 0.16)',
      borderRadius: '6px',
      color: '#F5F4F0',
    },
    '.cm-button': {
      backgroundImage: 'none',
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      borderRadius: '6px',
      color: '#F5F4F0',
    },
  },
  { dark: true }
);

export const PythonCodeEditor: React.FC<PythonCodeEditorProps> = ({
  value,
  onChange,
  onSubmit,
  expanded = false,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmit);

  onChangeRef.current = onChange;
  onSubmitRef.current = onSubmit;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        foldGutter({
          openText: '▾',
          closedText: '▸',
        }),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        bracketMatching(),
        closeBrackets(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        python(),
        syntaxHighlighting(orangeWebHighlight),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        orangeWebEditorTheme,
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              onSubmitRef.current?.();
              return true;
            },
          },
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.13] bg-[#07070B] transition-colors focus-within:border-[#FF4D00]/75">
      <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-white/[0.02] px-4 py-2.5">
        <span className="h-2 w-2 rounded-full bg-[#FF4D00]" />
        <span className="font-mono-tech text-[11px] font-medium tracking-[0.12em] text-[#C8C8D4]">
          Python3
        </span>
      </div>

      <div
        ref={hostRef}
        className={`w-full transition-[height] duration-300 ${
          expanded ? 'h-[480px]' : 'h-[340px]'
        }`}
      />
    </div>
  );
};
