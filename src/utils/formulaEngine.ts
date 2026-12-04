import {
  CalculatedComponentItem,
  CalculatedWindowResult,
  CombinedGlassSummaryRow,
  CombinedLinearSummaryRow,
  CutOrientation,
  Language,
  MeasurementMode,
  ProfileFormula,
  ProjectComponentsSummary,
  ProjectGlassRow,
  ProjectProfileCombinedRow,
  ProjectProfileCutRow,
  WindowEntry,
  WindowSystem,
} from '../types/window';
import {
  floatInchesToExactUnits,
  floatInchesToUnits,
  SUPERSCRIPT_TO_DIGIT,
  unitsToFloatInches,
} from './inchDora';

type TokenType = 'NUMBER' | 'VAR' | 'OP' | 'LPAREN' | 'RPAREN';

interface ExprToken {
  type: TokenType;
  value: string;
  numValue?: number;
  pos: number;
}

function tokenizeFormula(
  expr: string,
  lang: Language
): { tokens?: ExprToken[]; error?: string } {
  const s = expr.trim();
  if (!s) {
    return {
      error:
        lang === 'gu'
          ? 'ફોર્મ્યુલા ખાલી હોઈ શકે નહીં'
          : 'Formula cannot be empty',
    };
  }

  const tokens: ExprToken[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];

    if (ch === ' ' || ch === '\t' || ch === '\n') {
      i++;
      continue;
    }

    // Normalize multiplication/division symbols if pasted
    if (ch === '×') {
      tokens.push({ type: 'OP', value: '*', pos: i });
      i++;
      continue;
    }
    if (ch === '÷') {
      tokens.push({ type: 'OP', value: '/', pos: i });
      i++;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'OP', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(', pos: i });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')', pos: i });
      i++;
      continue;
    }

    // Variables W or H (case-insensitive)
    if (ch === 'W' || ch === 'w' || ch === 'H' || ch === 'h') {
      // Check if followed immediately by alphanumeric char like "WIDTH"
      const next = s[i + 1];
      if (next && /[a-zA-Z]/.test(next)) {
        let word = ch;
        let j = i + 1;
        while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) {
          word += s[j];
          j++;
        }
        return {
          error:
            lang === 'gu'
              ? `અમાન્ય શબ્દ "${word}". માત્ર W અથવા H વાપરો.`
              : `Unknown variable "${word}". Use only W or H.`,
        };
      }
      tokens.push({ type: 'VAR', value: ch.toUpperCase(), pos: i });
      i++;
      continue;
    }

    // Numbers (standard decimal OR Inch-Dora literal like 4⁴ or 25⁰")
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      const start = i;
      let rawNum = '';
      let dotCount = 0;

      while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
        if (s[i] === '.') dotCount++;
        rawNum += s[i];
        i++;
      }

      if (dotCount > 1 || rawNum === '.') {
        return {
          error:
            lang === 'gu'
              ? `અમાન્ય સંખ્યા "${rawNum}"`
              : `Invalid number format "${rawNum}"`,
        };
      }

      // Check for Inch-Dora superscript suffix (e.g. 4⁴ or 25⁰")
      if (i < s.length && s[i] in SUPERSCRIPT_TO_DIGIT) {
        if (dotCount > 0) {
          return {
            error:
              lang === 'gu'
                ? 'દશાંશ સંખ્યા સાથે દોરા સુપરસ્ક્રિપ્ટ વાપરી શકાય નહીં'
                : 'Cannot mix decimal point with Dora superscript',
          };
        }
        const inches = parseInt(rawNum, 10);
        const dora = SUPERSCRIPT_TO_DIGIT[s[i]];
        i++;
        let half = 0;
        if (i < s.length && s[i] === '"') {
          half = 1;
          i++;
        }
        const units = inches * 16 + dora * 2 + half;
        tokens.push({
          type: 'NUMBER',
          value: s.slice(start, i),
          numValue: units / 16,
          pos: start,
        });
        continue;
      }

      if (i < s.length && s[i] === '"') {
        return {
          error:
            lang === 'gu'
              ? 'અડધો દોરો (") પહેલાં દોરા સુપરસ્ક્રિપ્ટ (⁰-⁷) જરૂરી છે'
              : 'Half-dora (") must follow a Dora superscript (⁰-⁷)',
        };
      }

      const parsed = parseFloat(rawNum);
      if (!Number.isFinite(parsed)) {
        return {
          error:
            lang === 'gu'
              ? `અમાન્ય સંખ્યા "${rawNum}"`
              : `Invalid number "${rawNum}"`,
        };
      }
      tokens.push({
        type: 'NUMBER',
        value: rawNum,
        numValue: parsed,
        pos: start,
      });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let word = ch;
      let j = i + 1;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) {
        word += s[j];
        j++;
      }
      return {
        error:
          lang === 'gu'
            ? `અમાન્ય અક્ષર "${word}". માત્ર W અથવા H વાપરો.`
            : `Unknown variable "${word}". Use W or H.`,
      };
    }

    return {
      error:
        lang === 'gu'
          ? `અમાન્ય ચિહ્ન "${ch}"`
          : `Unexpected character "${ch}"`,
    };
  }

  return { tokens };
}

class FormulaParser {
  private pos = 0;
  private tokens: ExprToken[];
  private w: number;
  private h: number;
  private lang: Language;

  constructor(tokens: ExprToken[], w: number, h: number, lang: Language) {
    this.tokens = tokens;
    this.w = w;
    this.h = h;
    this.lang = lang;
  }

  private peek(): ExprToken | undefined {
    return this.tokens[this.pos];
  }

  private consume(): ExprToken {
    return this.tokens[this.pos++];
  }

  parse(): number {
    const val = this.parseExpression();
    if (this.pos < this.tokens.length) {
      const tok = this.peek()!;
      throw new Error(
        this.lang === 'gu'
          ? `અણધાર્યું ચિહ્ન "${tok.value}"`
          : `Unexpected token "${tok.value}"`
      );
    }
    return val;
  }

  private parseExpression(): number {
    let left = this.parseTerm();
    while (this.peek()?.type === 'OP' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value;
      const right = this.parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseTerm(): number {
    let left = this.parseUnary();
    while (this.peek()?.type === 'OP' && (this.peek()!.value === '*' || this.peek()!.value === '/')) {
      const op = this.consume().value;
      const right = this.parseUnary();
      if (op === '/') {
        if (Math.abs(right) < 1e-12) {
          throw new Error(
            this.lang === 'gu'
              ? 'શૂન્ય (0) વડે ભાગાકાર શક્ય નથી'
              : 'Division by zero'
          );
        }
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  private parseUnary(): number {
    const tok = this.peek();
    if (tok?.type === 'OP' && (tok.value === '+' || tok.value === '-')) {
      this.consume();
      const val = this.parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const tok = this.peek();
    if (!tok) {
      throw new Error(
        this.lang === 'gu'
          ? 'ફોર્મ્યુલા અધૂરી છે — અંતે સંખ્યા અથવા W/H ખૂટે છે'
          : 'Incomplete formula — expected a value or W/H'
      );
    }

    if (tok.type === 'NUMBER') {
      this.consume();
      return tok.numValue!;
    }

    if (tok.type === 'VAR') {
      this.consume();
      return tok.value === 'W' ? this.w : this.h;
    }

    if (tok.type === 'LPAREN') {
      this.consume();
      if (this.peek()?.type === 'RPAREN') {
        throw new Error(
          this.lang === 'gu'
            ? 'ખાલી કૌંસ "()" માન્ય નથી'
            : 'Empty parentheses "()" are not allowed'
        );
      }
      const val = this.parseExpression();
      if (this.peek()?.type !== 'RPAREN') {
        throw new Error(
          this.lang === 'gu'
            ? 'બંધ કૌંસ ")" ખૂટે છે'
            : 'Missing closing parenthesis ")"'
        );
      }
      this.consume();
      return val;
    }

    throw new Error(
      this.lang === 'gu'
        ? `"${tok.value}" ની જગ્યાએ સંખ્યા અથવા W/H હોવું જોઈએ`
        : `Expected number or W/H instead of "${tok.value}"`
    );
  }
}

export function validateFormula(
  expr: string,
  lang: Language = 'en'
): { valid: boolean; error?: string } {
  const tokRes = tokenizeFormula(expr, lang);
  if (tokRes.error || !tokRes.tokens) {
    return { valid: false, error: tokRes.error };
  }

  try {
    // Test evaluation with realistic non-zero dimensions (W=48, H=48)
    const parser = new FormulaParser(tokRes.tokens, 48, 48, lang);
    const val = parser.parse();
    if (!Number.isFinite(val)) {
      return {
        valid: false,
        error:
          lang === 'gu'
            ? 'ફોર્મ્યુલાનું પરિણામ અમાન્ય છે'
            : 'Formula evaluates to an invalid number',
      };
    }
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid formula',
    };
  }
}

export function evaluateFormula(
  expr: string,
  wUnits: number,
  hUnits: number,
  lang: Language = 'en',
  measurementMode: MeasurementMode = 'inch_dora'
): { ok: boolean; valueInches?: number; units?: number; error?: string } {
  const tokRes = tokenizeFormula(expr, lang);
  if (tokRes.error || !tokRes.tokens) {
    return { ok: false, error: tokRes.error };
  }

  try {
    const wInches = unitsToFloatInches(wUnits);
    const hInches = unitsToFloatInches(hUnits);
    const parser = new FormulaParser(tokRes.tokens, wInches, hInches, lang);
    const valueInches = parser.parse();
    if (!Number.isFinite(valueInches)) {
      return {
        ok: false,
        error: lang === 'gu' ? 'અમાન્ય ગણતરી' : 'Invalid calculation result',
      };
    }
    return {
      ok: true,
      valueInches,
      units:
        measurementMode === 'point'
          ? floatInchesToExactUnits(valueInches)
          : floatInchesToUnits(valueInches),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Calculation error',
    };
  }
}

export function inferOrientation(comp: ProfileFormula): CutOrientation {
  if (comp.orientation) return comp.orientation;
  if (comp.category === 'glass') return 'both';
  const upper = comp.sizeFormula.toUpperCase();
  const hasH = /\bH\b/.test(upper);
  const hasW = /\bW\b/.test(upper);
  if (hasH && !hasW) return 'height';
  return 'width';
}

export function calculateWindowEntry(
  entry: WindowEntry,
  system: WindowSystem | undefined,
  lang: Language = 'en',
  measurementMode: MeasurementMode = 'inch_dora'
): CalculatedWindowResult {
  if (!system) {
    return {
      entry,
      system: null,
      subCategory: null,
      items: [],
      hasError: true,
    };
  }

  const subCategories = system.subCategories || [];
  const subCategory =
    subCategories.find((sc) => sc.id === entry.subCategoryId) ||
    subCategories[0] ||
    null;
  const activeComponents = subCategory
    ? subCategory.components
    : system.components || [];

  let hasError = false;
  const items: CalculatedComponentItem[] = activeComponents.map((comp) => {
    const sizeRes = evaluateFormula(
      comp.sizeFormula,
      entry.widthUnits,
      entry.heightUnits,
      lang,
      measurementMode
    );
    const qtyRes = evaluateFormula(
      comp.qtyFormula,
      entry.widthUnits,
      entry.heightUnits,
      lang,
      measurementMode
    );

    let heightRes: { ok: boolean; units?: number; error?: string } = { ok: true };
    if (comp.category === 'glass') {
      heightRes = evaluateFormula(
        comp.heightFormula || 'H',
        entry.widthUnits,
        entry.heightUnits,
        lang,
        measurementMode
      );
    }

    const err = sizeRes.error || heightRes.error || qtyRes.error;
    if (err) hasError = true;

    const perWindowQty = qtyRes.ok && qtyRes.valueInches !== undefined
      ? Math.max(0, Math.round(qtyRes.valueInches))
      : 0;

    return {
      formulaId: comp.id,
      category: comp.category,
      name: comp.name,
      orientation: inferOrientation(comp),
      sizeUnits: sizeRes.ok && sizeRes.units !== undefined ? sizeRes.units : 0,
      heightUnits:
        comp.category === 'glass'
          ? heightRes.ok && heightRes.units !== undefined
            ? heightRes.units
            : 0
          : undefined,
      perWindowQty,
      totalQty: perWindowQty * entry.qty,
      error: err,
    };
  });

  return {
    entry,
    system,
    subCategory,
    items,
    hasError,
  };
}

export function calculateProjectSummary(
  entries: WindowEntry[],
  systems: WindowSystem[],
  lang: Language = 'en',
  measurementMode: MeasurementMode = 'inch_dora'
): {
  windows: CalculatedWindowResult[];
  linearSummary: CombinedLinearSummaryRow[];
  glassSummary: CombinedGlassSummaryRow[];
} {
  const systemMap = new Map<string, WindowSystem>();
  systems.forEach((s) => systemMap.set(s.id, s));

  const windows = entries.map((entry) =>
    calculateWindowEntry(entry, systemMap.get(entry.systemId), lang, measurementMode)
  );

  const linearMap = new Map<string, CombinedLinearSummaryRow>();
  const glassMap = new Map<string, CombinedGlassSummaryRow>();

  const sizeKeyVal = (units: number) =>
    measurementMode === 'point'
      ? Math.round((units / 16) * 10000)
      : Math.round(units);

  for (const win of windows) {
    const baseSystemName =
      win.system?.name || (lang === 'gu' ? 'અજ્ઞાત સિસ્ટમ' : 'Unknown System');
    const systemName = win.subCategory
      ? `${baseSystemName} (${win.subCategory.name})`
      : baseSystemName;

    for (const item of win.items) {
      if (item.error || item.totalQty <= 0) continue;

      if (item.category === 'glass') {
        const wU = item.sizeUnits;
        const hU = item.heightUnits ?? 0;
        const key = `${systemName}||${item.name}||${sizeKeyVal(wU)}||${sizeKeyVal(hU)}`;
        const existing = glassMap.get(key);
        const singlePaneSqFt =
          (Math.max(0, unitsToFloatInches(wU)) * Math.max(0, unitsToFloatInches(hU))) / 144;

        if (existing) {
          existing.totalPieces += item.totalQty;
          existing.totalSqFt += singlePaneSqFt * item.totalQty;
          const ref = existing.windowRefs.find((r) => r.name === win.entry.name);
          if (ref) ref.qty += item.totalQty;
          else existing.windowRefs.push({ name: win.entry.name, qty: item.totalQty });
        } else {
          glassMap.set(key, {
            key,
            systemName,
            componentName: item.name,
            widthUnits: wU,
            heightUnits: hU,
            totalPieces: item.totalQty,
            totalSqFt: singlePaneSqFt * item.totalQty,
            windowRefs: [{ name: win.entry.name, qty: item.totalQty }],
          });
        }
      } else {
        const key = `${systemName}||${item.category}||${item.orientation}||${item.name}||${sizeKeyVal(item.sizeUnits)}`;
        const existing = linearMap.get(key);
        if (existing) {
          existing.totalPieces += item.totalQty;
          existing.totalRunningLengthUnits += item.sizeUnits * item.totalQty;
          const ref = existing.windowRefs.find((r) => r.name === win.entry.name);
          if (ref) ref.qty += item.totalQty;
          else existing.windowRefs.push({ name: win.entry.name, qty: item.totalQty });
        } else {
          linearMap.set(key, {
            key,
            systemName,
            category: item.category,
            componentName: item.name,
            orientation: item.orientation,
            sizeUnits: item.sizeUnits,
            totalPieces: item.totalQty,
            totalRunningLengthUnits: item.sizeUnits * item.totalQty,
            windowRefs: [{ name: win.entry.name, qty: item.totalQty }],
          });
        }
      }
    }
  }

  const linearSummary = Array.from(linearMap.values()).sort((a, b) => {
    if (a.systemName !== b.systemName) return a.systemName.localeCompare(b.systemName);
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    if (a.componentName !== b.componentName) return a.componentName.localeCompare(b.componentName);
    return b.sizeUnits - a.sizeUnits;
  });

  const glassSummary = Array.from(glassMap.values()).sort((a, b) => {
    if (a.systemName !== b.systemName) return a.systemName.localeCompare(b.systemName);
    return b.widthUnits * b.heightUnits - a.widthUnits * a.heightUnits;
  });

  return { windows, linearSummary, glassSummary };
}

export const INCH_TO_METERS = 0.0254;
export const SQFT_TO_SQMETERS = 0.09290304;

export function unitsToMeters(units: number): number {
  return Math.max(0, unitsToFloatInches(units)) * INCH_TO_METERS;
}

export function sqFtToSqMeters(sqFt: number): number {
  return Math.max(0, sqFt) * SQFT_TO_SQMETERS;
}

export function getNextWindowNumber(entries: WindowEntry[]): string {
  let maxNum = 0;
  for (const entry of entries) {
    const match = /^\s*W(\d+)\b/i.exec(entry.name || '');
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  const nextNum = Math.max(maxNum + 1, entries.length + 1);
  return `W${nextNum}`;
}

export function isNonAluminiumHardware(category: string, name: string): boolean {
  const catLower = (category || '').trim().toLowerCase();
  const excludedCats = new Set([
    'hardware',
    'lock',
    'locks',
    'roller',
    'rollers',
    'bearing',
    'bearings',
    'rubber',
    'gasket',
    'gaskets',
    'screw',
    'screws',
    'accessory',
    'accessories',
  ]);
  if (excludedCats.has(catLower)) return true;

  const nameLower = (name || '').trim().toLowerCase();
  if (
    /\b(hardware|locks?|rollers?|bearings?|rubber|gaskets?|screws?|accessor(?:y|ies)|woolpile|silicone|latch|hinges?|rivets?|fasteners?|cleats?|cockspur|espag)\b/i.test(
      nameLower
    )
  ) {
    return true;
  }

  // Exclude hardware handles while keeping aluminium extrusion handle sections/pipes
  if (
    /\bhandles?\b/i.test(nameLower) &&
    !/\b(section|pipe|vertical|profile|shutter|frame|domal)\b/i.test(nameLower)
  ) {
    return true;
  }

  return false;
}

export function generateProfileCode(
  systemName: string,
  subCategoryName: string | undefined,
  category: string
): string {
  const sysToken = (systemName || 'ALU')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .toUpperCase()
    .slice(0, 6);
  const subToken = subCategoryName
    ? subCategoryName
        .replace(/[^a-zA-Z0-9]+/g, '')
        .toUpperCase()
        .slice(0, 4)
    : '';
  const catCodeMap: Record<string, string> = {
    frame: 'FRM',
    shutter_pipe: 'SHT',
    mullion: 'MUL',
    top_bottom_garedi: 'GRD',
    handle: 'HND',
    slim_pipe: 'SLM',
    samoshu_slim: 'SMS',
    interlock_pipe: 'INT',
    interlock_patti: 'INP',
    interlock: 'INT',
    custom: 'PRF',
  };
  const catToken =
    catCodeMap[category] ||
    category
      .replace(/[^a-zA-Z0-9]+/g, '')
      .toUpperCase()
      .slice(0, 4) ||
    'PRF';
  return [sysToken || 'ALU', subToken, catToken].filter(Boolean).join('-');
}

export function calculateProjectComponents(
  entries: WindowEntry[],
  systems: WindowSystem[],
  lang: Language = 'en',
  measurementMode: MeasurementMode = 'inch_dora'
): ProjectComponentsSummary {
  const systemMap = new Map<string, WindowSystem>();
  systems.forEach((s) => systemMap.set(s.id, s));

  const windows = entries.map((entry) =>
    calculateWindowEntry(entry, systemMap.get(entry.systemId), lang, measurementMode)
  );

  const combinedMap = new Map<string, ProjectProfileCombinedRow>();
  const cutMap = new Map<string, ProjectProfileCutRow>();
  const glassMap = new Map<string, ProjectGlassRow>();

  const sizeKeyVal = (units: number) =>
    measurementMode === 'point'
      ? Math.round((units / 16) * 10000)
      : Math.round(units);

  let totalProfilePieces = 0;
  let totalProfileLengthUnits = 0;
  let totalGlassPieces = 0;
  let totalGlassSqFt = 0;

  for (const win of windows) {
    const baseSystemName =
      win.system?.name || (lang === 'gu' ? 'અજ્ઞાત સિસ્ટમ' : 'Unknown System');
    const seriesName = win.subCategory
      ? `${baseSystemName} (${win.subCategory.name})`
      : baseSystemName;

    for (const item of win.items) {
      if (item.error || item.totalQty <= 0) continue;

      if (item.category === 'glass') {
        const wU = item.sizeUnits;
        const hU = item.heightUnits ?? 0;
        const key = `${seriesName}||${item.name}||${sizeKeyVal(wU)}||${sizeKeyVal(hU)}`;
        const singlePaneSqFt =
          (Math.max(0, unitsToFloatInches(wU)) * Math.max(0, unitsToFloatInches(hU))) / 144;
        const addedSqFt = singlePaneSqFt * item.totalQty;
        totalGlassPieces += item.totalQty;
        totalGlassSqFt += addedSqFt;

        const existing = glassMap.get(key);
        if (existing) {
          existing.totalPieces += item.totalQty;
          existing.totalSqFt += addedSqFt;
          existing.totalSqMeters = sqFtToSqMeters(existing.totalSqFt);
          const ref = existing.windowRefs.find((r) => r.name === win.entry.name);
          if (ref) ref.qty += item.totalQty;
          else existing.windowRefs.push({ name: win.entry.name, qty: item.totalQty });
        } else {
          glassMap.set(key, {
            key,
            seriesName,
            componentName: item.name,
            widthUnits: wU,
            heightUnits: hU,
            widthMeters: unitsToMeters(wU),
            heightMeters: unitsToMeters(hU),
            totalPieces: item.totalQty,
            totalSqFt: addedSqFt,
            totalSqMeters: sqFtToSqMeters(addedSqFt),
            windowRefs: [{ name: win.entry.name, qty: item.totalQty }],
          });
        }
      } else {
        const profileCode = generateProfileCode(
          baseSystemName,
          win.subCategory?.name,
          item.category
        );
        const runUnits = item.sizeUnits * item.totalQty;
        const runMeters = unitsToMeters(runUnits);
        const reqMeters = unitsToMeters(item.sizeUnits);

        totalProfilePieces += item.totalQty;
        totalProfileLengthUnits += runUnits;

        // 1. Cut-size grouped row
        const cutKey = `${seriesName}||${profileCode}||${item.category}||${item.name}||${item.orientation}||${sizeKeyVal(item.sizeUnits)}`;
        const existingCut = cutMap.get(cutKey);
        if (existingCut) {
          existingCut.totalPieces += item.totalQty;
          existingCut.totalLengthUnits += runUnits;
          existingCut.totalLengthMeters = unitsToMeters(existingCut.totalLengthUnits);
          const ref = existingCut.windowRefs.find((r) => r.name === win.entry.name);
          if (ref) ref.qty += item.totalQty;
          else existingCut.windowRefs.push({ name: win.entry.name, qty: item.totalQty });
        } else {
          cutMap.set(cutKey, {
            key: cutKey,
            profileCode,
            profileName: item.name,
            seriesName,
            category: item.category,
            orientation: item.orientation,
            sizeUnits: item.sizeUnits,
            requiredLengthMeters: reqMeters,
            totalPieces: item.totalQty,
            totalLengthUnits: runUnits,
            totalLengthMeters: runMeters,
            windowRefs: [{ name: win.entry.name, qty: item.totalQty }],
          });
        }

        // 2. Identical profile-type combined row (combines across all cut sizes & windows)
        const combKey = `${seriesName}||${profileCode}||${item.category}||${item.name}`;
        const existingComb = combinedMap.get(combKey);
        if (existingComb) {
          existingComb.totalPieces += item.totalQty;
          existingComb.totalLengthUnits += runUnits;
          existingComb.totalLengthMeters = unitsToMeters(existingComb.totalLengthUnits);
          const ref = existingComb.windowRefs.find((r) => r.name === win.entry.name);
          if (ref) ref.qty += item.totalQty;
          else existingComb.windowRefs.push({ name: win.entry.name, qty: item.totalQty });
        } else {
          combinedMap.set(combKey, {
            key: combKey,
            profileCode,
            profileName: item.name,
            seriesName,
            category: item.category,
            totalPieces: item.totalQty,
            totalLengthUnits: runUnits,
            totalLengthMeters: runMeters,
            windowRefs: [{ name: win.entry.name, qty: item.totalQty }],
          });
        }
      }
    }
  }

  const combinedProfiles = Array.from(combinedMap.values()).sort((a, b) => {
    if (a.seriesName !== b.seriesName) return a.seriesName.localeCompare(b.seriesName);
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.profileName.localeCompare(b.profileName);
  });

  const profileCuts = Array.from(cutMap.values()).sort((a, b) => {
    if (a.seriesName !== b.seriesName) return a.seriesName.localeCompare(b.seriesName);
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    if (a.profileName !== b.profileName) return a.profileName.localeCompare(b.profileName);
    return b.sizeUnits - a.sizeUnits;
  });

  const glassRows = Array.from(glassMap.values()).sort((a, b) => {
    if (a.componentName !== b.componentName) return a.componentName.localeCompare(b.componentName);
    return b.widthUnits * b.heightUnits - a.widthUnits * a.heightUnits;
  });

  return {
    totalWindowUnits: entries.reduce((sum, e) => sum + e.qty, 0),
    totalWindowEntries: entries.length,
    totalProfilePieces,
    totalProfileLengthUnits,
    totalProfileLengthMeters: unitsToMeters(totalProfileLengthUnits),
    totalGlassPieces,
    totalGlassSqFt,
    totalGlassSqMeters: sqFtToSqMeters(totalGlassSqFt),
    combinedProfiles,
    profileCuts,
    glassRows,
    windows,
    hasError: windows.some((w) => w.hasError),
  };
}

