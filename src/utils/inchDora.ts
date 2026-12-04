import {
  Language,
  MeasurementSettings,
  PointPrecision,
} from '../types/window';

export const DORA_SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷'] as const;

export const SUPERSCRIPT_TO_DIGIT: Record<string, number> = {
  '⁰': 0,
  '¹': 1,
  '²': 2,
  '³': 3,
  '⁴': 4,
  '⁵': 5,
  '⁶': 6,
  '⁷': 7,
};

/**
 * Converts 1/16-inch integer units to exact Inch-Dora notation.
 * 1 inch = 16 units; 1 Dora = 2 units (1/8"); Half Dora = 1 unit (1/16").
 * Examples: 41, 45⁴, 25⁰", 32³, 5³"
 */
export function formatInchDora(units: number): string {
  if (!Number.isFinite(units)) return '0';
  const rounded = Math.round(units);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);

  const inches = Math.floor(abs / 16);
  const rem = abs % 16;
  const dora = Math.floor(rem / 2);
  const half = rem % 2;

  if (dora === 0 && half === 0) {
    return `${sign}${inches}`;
  }
  if (half === 0) {
    return `${sign}${inches}${DORA_SUPERSCRIPTS[dora]}`;
  }
  return `${sign}${inches}${DORA_SUPERSCRIPTS[dora]}"`;
}

/**
 * Parses a single Inch-Dora token string (e.g. "41", "45⁴", "25⁰\"", "5³\"")
 * into 1/16-inch integer units.
 */
export function parseInchDoraToken(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;

  let sign = 1;
  let idx = 0;
  if (s[0] === '-') {
    sign = -1;
    idx = 1;
  } else if (s[0] === '+') {
    idx = 1;
  }

  let inchDigits = '';
  while (idx < s.length && s[idx] >= '0' && s[idx] <= '9') {
    inchDigits += s[idx];
    idx++;
  }

  if (!inchDigits) return null;
  const inches = parseInt(inchDigits, 10);

  let dora = 0;
  if (idx < s.length && s[idx] in SUPERSCRIPT_TO_DIGIT) {
    dora = SUPERSCRIPT_TO_DIGIT[s[idx]];
    idx++;
  }

  let half = 0;
  if (idx < s.length && s[idx] === '"') {
    half = 1;
    idx++;
  }

  if (idx !== s.length) return null;
  return sign * (inches * 16 + dora * 2 + half);
}

export function unitsToFloatInches(units: number): number {
  return units / 16;
}

export function floatInchesToUnits(inches: number): number {
  return Math.round(inches * 16);
}

export function floatInchesToExactUnits(inches: number): number {
  return inches * 16;
}

export function formatPointInches(
  inches: number,
  precision: PointPrecision = 'auto'
): string {
  if (!Number.isFinite(inches)) return '0';
  const clean = Math.round(inches * 10000) / 10000;
  const normalized = Object.is(clean, -0) ? 0 : clean;
  if (precision === 'fixed2') return normalized.toFixed(2);
  if (precision === 'fixed3') return normalized.toFixed(3);
  return String(Number(normalized.toFixed(4)));
}

export function formatMeasurement(
  units: number,
  settings?: MeasurementSettings
): string {
  if (settings?.mode === 'point') {
    return formatPointInches(units / 16, settings.pointPrecision);
  }
  return formatInchDora(units);
}

export function formatUnitsBreakdown(units: number, lang: Language): string {
  const abs = Math.abs(Math.round(units));
  const inches = Math.floor(abs / 16);
  const rem = abs % 16;
  const dora = Math.floor(rem / 2);
  const half = rem % 2;
  const prefix = units < 0 ? '-' : '';

  if (lang === 'gu') {
    const parts = [`${prefix}${inches} ઇંચ`];
    if (dora > 0 || half > 0) parts.push(`${dora} દોરા`);
    if (half > 0) parts.push('અડધો દોરો');
    return parts.join(' · ');
  }

  const parts = [`${prefix}${inches} in`];
  if (dora > 0 || half > 0) parts.push(`${dora} dora`);
  if (half > 0) parts.push('½ dora');
  return parts.join(' · ');
}

export function formatMeasurementBreakdown(
  units: number,
  settings: MeasurementSettings,
  lang: Language
): string {
  if (settings.mode === 'point') {
    const formatted = formatPointInches(units / 16, settings.pointPrecision);
    const doraHint = formatInchDora(Math.round(units));
    return lang === 'gu'
      ? `${formatted} ઇંચ (ઇંચ-દોરા: ${doraHint})`
      : `${formatted} in (Inch-Dora: ${doraHint})`;
  }
  return formatUnitsBreakdown(units, lang);
}

// ============================================================================
// Custom Inch-Dora Calculator Keyboard State Machine
// ============================================================================

export type CalcOperator = '+' | '-' | '×' | '÷';

export type InputPhase = 'empty' | 'inches' | 'awaiting_dora' | 'dora' | 'half_dora';

export interface OperandInput {
  inchesStr: string;
  doraDigit: number | null;
  hasHalf: boolean;
  phase: InputPhase;
  isNegative: boolean;
}

export interface CalcToken {
  type: 'operand' | 'operator';
  units?: number;
  display?: string;
  op?: CalcOperator;
}

export function createEmptyOperand(): OperandInput {
  return {
    inchesStr: '',
    doraDigit: null,
    hasHalf: false,
    phase: 'empty',
    isNegative: false,
  };
}

export function operandFromUnits(units: number): OperandInput {
  const rounded = Math.round(units);
  if (rounded === 0) {
    return createEmptyOperand();
  }
  const isNegative = rounded < 0;
  const abs = Math.abs(rounded);
  const inches = Math.floor(abs / 16);
  const rem = abs % 16;
  const dora = Math.floor(rem / 2);
  const half = rem % 2 === 1;

  if (half) {
    return {
      inchesStr: String(inches),
      doraDigit: dora,
      hasHalf: true,
      phase: 'half_dora',
      isNegative,
    };
  }
  if (dora > 0) {
    return {
      inchesStr: String(inches),
      doraDigit: dora,
      hasHalf: false,
      phase: 'dora',
      isNegative,
    };
  }
  return {
    inchesStr: String(inches),
    doraDigit: null,
    hasHalf: false,
    phase: 'inches',
    isNegative,
  };
}

export function operandToUnits(op: OperandInput): number {
  const inches = parseInt(op.inchesStr || '0', 10) || 0;
  const dora = op.doraDigit ?? 0;
  const half = op.hasHalf ? 1 : 0;
  const absUnits = inches * 16 + dora * 2 + half;
  return op.isNegative ? -absUnits : absUnits;
}

export function formatOperandDisplay(op: OperandInput): string {
  const sign = op.isNegative ? '-' : '';
  switch (op.phase) {
    case 'empty':
      return '0';
    case 'inches':
      return `${sign}${op.inchesStr}`;
    case 'awaiting_dora':
      return `${sign}${op.inchesStr || '0'}`;
    case 'dora':
      return `${sign}${op.inchesStr || '0'}${DORA_SUPERSCRIPTS[op.doraDigit ?? 0]}`;
    case 'half_dora':
      return `${sign}${op.inchesStr || '0'}${DORA_SUPERSCRIPTS[op.doraDigit ?? 0]}"`;
  }
}

export function pressDigitOnOperand(op: OperandInput, digitChar: string): OperandInput {
  const d = parseInt(digitChar, 10);
  if (Number.isNaN(d) || d < 0 || d > 9) return op;

  if (op.phase === 'awaiting_dora') {
    if (d > 7) return op; // Dora only accepts 0..7
    return {
      ...op,
      doraDigit: d,
      phase: 'dora',
    };
  }

  if (op.phase === 'dora' || op.phase === 'half_dora') {
    // Pressing a number after completing a Dora entry starts a new inch entry
    return {
      inchesStr: digitChar,
      doraDigit: null,
      hasHalf: false,
      phase: 'inches',
      isNegative: false,
    };
  }

  // empty or inches
  const nextInches =
    op.inchesStr === '0'
      ? digitChar
      : op.inchesStr.length < 5
        ? op.inchesStr + digitChar
        : op.inchesStr;

  return {
    ...op,
    inchesStr: nextInches,
    phase: 'inches',
  };
}

export function pressSpaceOnOperand(op: OperandInput): OperandInput {
  if (op.phase === 'empty') {
    return {
      ...op,
      inchesStr: '0',
      phase: 'awaiting_dora',
    };
  }
  if (op.phase === 'inches') {
    return {
      ...op,
      phase: 'awaiting_dora',
    };
  }
  return op;
}

export function pressHalfDoraOnOperand(op: OperandInput): OperandInput {
  if (op.phase === 'awaiting_dora') {
    return {
      ...op,
      doraDigit: 0,
      hasHalf: true,
      phase: 'half_dora',
    };
  }
  if (op.phase === 'dora') {
    return {
      ...op,
      hasHalf: true,
      phase: 'half_dora',
    };
  }
  return op;
}

export function pressBackspaceOnOperand(op: OperandInput): {
  next: OperandInput;
  wasEmpty: boolean;
} {
  if (op.phase === 'half_dora') {
    return {
      next: {
        ...op,
        hasHalf: false,
        phase: 'dora',
      },
      wasEmpty: false,
    };
  }
  if (op.phase === 'dora') {
    return {
      next: {
        ...op,
        doraDigit: null,
        phase: 'awaiting_dora',
      },
      wasEmpty: false,
    };
  }
  if (op.phase === 'awaiting_dora') {
    return {
      next: {
        ...op,
        phase: op.inchesStr.length > 0 ? 'inches' : 'empty',
      },
      wasEmpty: false,
    };
  }
  if (op.phase === 'inches') {
    const trimmed = op.inchesStr.slice(0, -1);
    return {
      next: {
        ...op,
        inchesStr: trimmed,
        phase: trimmed.length > 0 ? 'inches' : 'empty',
        isNegative: trimmed.length > 0 ? op.isNegative : false,
      },
      wasEmpty: false,
    };
  }
  return { next: op, wasEmpty: true };
}

/**
 * Evaluates a sequence of Inch-Dora tokens with standard precedence (*, / before +, -).
 * + and - operate directly on 1/16-inch integer units.
 * × and ÷ treat the multiplier/divisor as inch-based scalar (units / 16) so e.g. 45⁴ ÷ 2 = 22⁶.
 * Rounds final result to nearest 1/16-inch integer unit.
 */
export function evaluateCalculatorTokens(
  tokens: CalcToken[]
): { ok: true; units: number } | { ok: false; error: 'div_zero' | 'invalid' } {
  if (tokens.length === 0) return { ok: true, units: 0 };

  // Strip trailing operator if user hits '=' before entering right operand
  const clean = [...tokens];
  if (clean[clean.length - 1].type === 'operator') {
    clean.pop();
  }
  if (clean.length === 0) return { ok: true, units: 0 };

  // Convert to values in 1/16-inch units (floating intermediate only for ×/÷ precision, rounded at end)
  const values: number[] = [];
  const ops: CalcOperator[] = [];

  for (let i = 0; i < clean.length; i++) {
    const t = clean[i];
    if (i % 2 === 0) {
      if (t.type !== 'operand' || t.units === undefined) {
        return { ok: false, error: 'invalid' };
      }
      values.push(t.units);
    } else {
      if (t.type !== 'operator' || !t.op) {
        return { ok: false, error: 'invalid' };
      }
      ops.push(t.op);
    }
  }

  // First pass: × and ÷
  const reducedValues: number[] = [values[0]];
  const reducedOps: CalcOperator[] = [];

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const rhs = values[i + 1];
    if (op === '×') {
      const prev = reducedValues.pop()!;
      reducedValues.push(prev * (rhs / 16));
    } else if (op === '÷') {
      if (rhs === 0) {
        return { ok: false, error: 'div_zero' };
      }
      const prev = reducedValues.pop()!;
      reducedValues.push(prev / (rhs / 16));
    } else {
      reducedOps.push(op);
      reducedValues.push(rhs);
    }
  }

  // Second pass: + and -
  let total = reducedValues[0];
  for (let i = 0; i < reducedOps.length; i++) {
    const op = reducedOps[i];
    const rhs = reducedValues[i + 1];
    if (op === '+') total += rhs;
    else if (op === '-') total -= rhs;
  }

  if (!Number.isFinite(total)) {
    return { ok: false, error: 'invalid' };
  }

  return { ok: true, units: Math.round(total) };
}

export interface PointCalcToken {
  type: 'operand' | 'operator';
  value?: number;
  display?: string;
  op?: CalcOperator;
}

export function evaluatePointTokens(
  tokens: PointCalcToken[]
): { ok: true; value: number; units: number } | { ok: false; error: 'div_zero' | 'invalid' } {
  if (tokens.length === 0) return { ok: true, value: 0, units: 0 };

  const clean = [...tokens];
  if (clean[clean.length - 1].type === 'operator') {
    clean.pop();
  }
  if (clean.length === 0) return { ok: true, value: 0, units: 0 };

  const values: number[] = [];
  const ops: CalcOperator[] = [];

  for (let i = 0; i < clean.length; i++) {
    const t = clean[i];
    if (i % 2 === 0) {
      if (t.type !== 'operand' || t.value === undefined || !Number.isFinite(t.value)) {
        return { ok: false, error: 'invalid' };
      }
      values.push(t.value);
    } else {
      if (t.type !== 'operator' || !t.op) {
        return { ok: false, error: 'invalid' };
      }
      ops.push(t.op);
    }
  }

  const reducedValues: number[] = [values[0]];
  const reducedOps: CalcOperator[] = [];

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const rhs = values[i + 1];
    if (op === '×') {
      const prev = reducedValues.pop()!;
      reducedValues.push(prev * rhs);
    } else if (op === '÷') {
      if (Math.abs(rhs) < 1e-12) {
        return { ok: false, error: 'div_zero' };
      }
      const prev = reducedValues.pop()!;
      reducedValues.push(prev / rhs);
    } else {
      reducedOps.push(op);
      reducedValues.push(rhs);
    }
  }

  let total = reducedValues[0];
  for (let i = 0; i < reducedOps.length; i++) {
    const op = reducedOps[i];
    const rhs = reducedValues[i + 1];
    if (op === '+') total += rhs;
    else if (op === '-') total -= rhs;
  }

  if (!Number.isFinite(total)) {
    return { ok: false, error: 'invalid' };
  }

  const cleanTotal = Math.round(total * 1000000) / 1000000;
  return {
    ok: true,
    value: cleanTotal,
    units: cleanTotal * 16,
  };
}
