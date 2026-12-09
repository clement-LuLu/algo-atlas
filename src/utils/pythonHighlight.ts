export type PyTokenType =
  | 'keyword'
  | 'builtin'
  | 'func'
  | 'decorator'
  | 'string'
  | 'number'
  | 'comment'
  | 'operator'
  | 'plain';

export interface PyToken {
  type: PyTokenType;
  value: string;
}

const KEYWORDS = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
  'match',
  'case',
]);

const BUILTINS = new Set([
  'abs',
  'all',
  'any',
  'bin',
  'bool',
  'chr',
  'dict',
  'divmod',
  'enumerate',
  'filter',
  'float',
  'inf',
  'int',
  'isinstance',
  'len',
  'list',
  'map',
  'max',
  'min',
  'ord',
  'pow',
  'print',
  'range',
  'reversed',
  'round',
  'set',
  'sorted',
  'str',
  'sum',
  'tuple',
  'zip',
  'deque',
  'defaultdict',
  'Counter',
  'heappush',
  'heappop',
  'heapify',
  'bisect_left',
  'bisect_right',
  'cache',
  'lru_cache',
  'math',
  'self',
]);

const TOKEN_REGEX =
  /(#[^\n]*)|([fFrRbBuU]?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(@[A-Za-z_][A-Za-z0-9_.]*)|(\b(?:0[xXbBoO][0-9a-fA-F_]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|([+\-*/%=<>!&|^~:@]+)/g;

export function tokenizePythonLine(line: string): PyToken[] {
  const tokens: PyToken[] = [];
  let lastIndex = 0;
  let prevKeyword = '';

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', value: line.slice(lastIndex, match.index) });
    }

    const [full, comment, str, decorator, num, ident, op] = match;

    if (comment) {
      tokens.push({ type: 'comment', value: full });
      prevKeyword = '';
    } else if (str) {
      tokens.push({ type: 'string', value: full });
      prevKeyword = '';
    } else if (decorator) {
      tokens.push({ type: 'decorator', value: full });
      prevKeyword = '';
    } else if (num) {
      tokens.push({ type: 'number', value: full });
      prevKeyword = '';
    } else if (ident) {
      if (prevKeyword === 'def' || prevKeyword === 'class') {
        tokens.push({ type: 'func', value: full });
        prevKeyword = '';
      } else if (KEYWORDS.has(full)) {
        tokens.push({ type: 'keyword', value: full });
        prevKeyword = full;
      } else if (BUILTINS.has(full)) {
        tokens.push({ type: 'builtin', value: full });
        prevKeyword = '';
      } else {
        tokens.push({ type: 'plain', value: full });
        prevKeyword = '';
      }
    } else if (op) {
      tokens.push({ type: 'operator', value: full });
      prevKeyword = '';
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'plain', value: line.slice(lastIndex) });
  }

  return tokens;
}

export const PY_TOKEN_CLASS: Record<PyTokenType, string> = {
  keyword: 'text-[#FF4D00] font-medium',
  builtin: 'text-[#FFD0B5]',
  func: 'text-white font-semibold',
  decorator: 'text-[#FF8A4C]',
  string: 'text-[#DEC2A3]',
  number: 'text-[#FF9566]',
  comment: 'text-[#6A6A78] italic',
  operator: 'text-[#9B9BA8]',
  plain: 'text-[#ECEBE6]',
};
