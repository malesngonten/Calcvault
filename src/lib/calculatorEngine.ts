/**
 * Safe recursive-descent mathematical expression evaluator.
 * Supports +, -, ×, ÷, %, ^, parentheses, unary signs, and scientific functions.
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'op'; value: string }
  | { type: 'func'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, `(${Math.PI})`)
    .replace(/√/g, 'sqrt');

  while (i < s.length) {
    const ch = s[i];

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
        if (s[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Format angka tidak valid');
        numStr += s[i];
        i++;
      }
      const num = parseFloat(numStr);
      if (Number.isNaN(num)) throw new Error('Angka tidak valid');
      tokens.push({ type: 'number', value: num });
      continue;
    }

    if (ch >= 'a' && ch <= 'z') {
      let ident = '';
      while (i < s.length && s[i] >= 'a' && s[i] <= 'z') {
        ident += s[i];
        i++;
      }
      if (ident === 'e') {
        tokens.push({ type: 'number', value: Math.E });
      } else if (['sin', 'cos', 'tan', 'log', 'ln', 'sqrt'].includes(ident)) {
        tokens.push({ type: 'func', value: ident });
      } else {
        throw new Error(`Fungsi tidak dikenal: ${ident}`);
      }
      continue;
    }

    if (ch === '(') {
      // Implicit multiplication e.g. 2(3) or )(
      const prev = tokens[tokens.length - 1];
      if (prev && (prev.type === 'number' || prev.type === 'rparen')) {
        tokens.push({ type: 'op', value: '*' });
      }
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if (['+', '-', '*', '/', '%', '^'].includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Karakter tidak valid: ${ch}`);
  }

  return tokens;
}

export function evaluateExpression(expr: string): number | null {
  if (!expr.trim()) return null;
  const tokens = tokenize(expr);
  if (tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '+' || (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '-')) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (
      peek()?.type === 'op' &&
      ['*', '/', '%'].includes((peek() as { type: 'op'; value: string }).value)
    ) {
      const op = (consume() as { type: 'op'; value: string }).value;
      if (op === '%') {
        // Postfix percentage if no right operand or followed by operator/rparen
        const next = peek();
        if (!next || next.type === 'rparen' || next.type === 'op') {
          left = left / 100;
          continue;
        }
      }
      const right = parsePower();
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) throw new Error('Tidak dapat membagi dengan nol');
        left = left / right;
      } else if (op === '%') {
        if (right === 0) throw new Error('Modulo nol');
        left = left % right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Ekspresi tidak lengkap');

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'func') {
      consume();
      const arg = parsePrimary();
      switch (tok.value) {
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'sqrt':
          if (arg < 0) throw new Error('Akar bilangan negatif');
          return Math.sqrt(arg);
        case 'log':
          if (arg <= 0) throw new Error('Logaritma tidak terdefinisi');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Logaritma natural tidak terdefinisi');
          return Math.log(arg);
        default:
          throw new Error('Fungsi tidak valid');
      }
    }

    if (tok.type === 'lparen') {
      consume();
      const val = parseExpression();
      if (peek()?.type !== 'rparen') {
        throw new Error('Kurung tutup hilang');
      }
      consume();
      return val;
    }

    throw new Error('Sintaks tidak valid');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Ekspresi tidak valid');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Hasil tak terhingga');
  }
  return result;
}

export function formatCalcNumber(num: number): string {
  if (Object.is(num, -0)) return '0';
  // Fix classic IEEE 754 floating point inaccuracies (0.1 + 0.2)
  const cleaned = Number(num.toPrecision(12));
  if (Math.abs(cleaned) >= 1e12 || (Math.abs(cleaned) > 0 && Math.abs(cleaned) < 1e-9)) {
    return cleaned.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return cleaned.toString();
}
