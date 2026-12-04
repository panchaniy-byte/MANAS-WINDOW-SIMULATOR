import React, { useEffect, useMemo, useState } from 'react';
import { Check, Delete, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { Language, MeasurementSettings } from '../types/window';
import {
  CalcOperator,
  CalcToken,
  createEmptyOperand,
  evaluateCalculatorTokens,
  evaluatePointTokens,
  formatInchDora,
  formatMeasurement,
  formatMeasurementBreakdown,
  formatOperandDisplay,
  formatPointInches,
  OperandInput,
  operandFromUnits,
  operandToUnits,
  PointCalcToken,
  pressBackspaceOnOperand,
  pressDigitOnOperand,
  pressHalfDoraOnOperand,
  pressSpaceOnOperand,
} from '../utils/inchDora';

interface InchDoraKeyboardProps {
  isOpen: boolean;
  fieldLabel: string;
  initialUnits: number;
  lang: Language;
  measurementSettings: MeasurementSettings;
  onConfirm: (units: number) => void;
  onClose: () => void;
}

export const InchDoraKeyboard: React.FC<InchDoraKeyboardProps> = ({
  isOpen,
  fieldLabel,
  initialUnits,
  lang,
  measurementSettings,
  onConfirm,
  onClose,
}) => {
  const t = TRANSLATIONS[lang];
  const isPointMode = measurementSettings.mode === 'point';

  // Inch-Dora state
  const [tokens, setTokens] = useState<CalcToken[]>([]);
  const [currentOp, setCurrentOp] = useState<OperandInput>(createEmptyOperand());

  // Point / Decimal state
  const [pointTokens, setPointTokens] = useState<PointCalcToken[]>([]);
  const [pointStr, setPointStr] = useState<string>('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTokens([]);
      setCurrentOp(
        initialUnits > 0 ? operandFromUnits(initialUnits) : createEmptyOperand()
      );
      setPointTokens([]);
      setPointStr(
        initialUnits > 0
          ? formatPointInches(
              initialUnits / 16,
              measurementSettings.pointPrecision
            )
          : ''
      );
      setErrorMsg(null);
      setJustEvaluated(false);
    }
  }, [isOpen, initialUnits, isPointMode, measurementSettings.pointPrecision]);

  // ---------------------------------------------------------------------------
  // Point Mode Handlers
  // ---------------------------------------------------------------------------
  const parsePointStr = (s: string): number => {
    if (!s || s === '.' || s === '-') return 0;
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  };

  const handlePointDigit = (digit: string) => {
    setErrorMsg(null);
    if (justEvaluated && pointTokens.length === 0) {
      setJustEvaluated(false);
      setPointStr(digit === '00' ? '0' : digit);
      return;
    }
    setJustEvaluated(false);
    setPointStr((prev) => {
      if (digit === '00') {
        if (!prev || prev === '0') return '0';
        return prev.length < 10 ? prev + '00' : prev;
      }
      if (prev === '0') return digit;
      return prev.length < 10 ? prev + digit : prev;
    });
  };

  const handlePointDot = () => {
    setErrorMsg(null);
    if (justEvaluated && pointTokens.length === 0) {
      setJustEvaluated(false);
      setPointStr('0.');
      return;
    }
    setJustEvaluated(false);
    setPointStr((prev) => {
      if (prev.includes('.')) return prev;
      return prev ? prev + '.' : '0.';
    });
  };

  const handlePointOperator = (op: CalcOperator) => {
    setErrorMsg(null);
    setJustEvaluated(false);

    if (!pointStr) {
      if (
        pointTokens.length > 0 &&
        pointTokens[pointTokens.length - 1].type === 'operator'
      ) {
        setPointTokens((prev) => [...prev.slice(0, -1), { type: 'operator', op }]);
        return;
      }
      if (pointTokens.length === 0) {
        setPointTokens([
          { type: 'operand', value: 0, display: '0' },
          { type: 'operator', op },
        ]);
        return;
      }
    }

    const val = parsePointStr(pointStr);
    const disp = formatPointInches(val, 'auto');
    setPointTokens((prev) => [
      ...prev,
      { type: 'operand', value: val, display: disp },
      { type: 'operator', op },
    ]);
    setPointStr('');
  };

  const handlePointBackspace = () => {
    setErrorMsg(null);
    setJustEvaluated(false);
    if (pointStr.length > 0) {
      setPointStr((prev) => prev.slice(0, -1));
      return;
    }
    if (pointTokens.length > 0) {
      const next = [...pointTokens];
      const last = next.pop();
      if (last?.type === 'operator') {
        const prevOp = next.pop();
        setPointTokens(next);
        setPointStr(prevOp?.display || '');
      } else {
        setPointTokens(next);
        setPointStr(last?.display || '');
      }
    }
  };

  const evaluateFullPoint = (): { value: number; units: number } | null => {
    if (pointTokens.length === 0) {
      const val = parsePointStr(pointStr);
      return { value: val, units: val * 16 };
    }
    const full: PointCalcToken[] = [...pointTokens];
    if (pointStr) {
      const val = parsePointStr(pointStr);
      full.push({ type: 'operand', value: val, display: pointStr });
    }
    const res = evaluatePointTokens(full);
    if (!res.ok) {
      setErrorMsg(res.error === 'div_zero' ? t.kbDivZero : 'Invalid');
      return null;
    }
    return { value: res.value, units: res.units };
  };

  // ---------------------------------------------------------------------------
  // Inch-Dora Mode Handlers
  // ---------------------------------------------------------------------------
  const handleDigit = (digit: string) => {
    if (isPointMode) {
      handlePointDigit(digit);
      return;
    }
    setErrorMsg(null);
    if (justEvaluated && tokens.length === 0) {
      if (currentOp.phase !== 'awaiting_dora') {
        setJustEvaluated(false);
        setCurrentOp(pressDigitOnOperand(createEmptyOperand(), digit));
        return;
      }
    }
    setJustEvaluated(false);
    setCurrentOp((prev) => pressDigitOnOperand(prev, digit));
  };

  const handleSpace = () => {
    setErrorMsg(null);
    setJustEvaluated(false);
    setCurrentOp((prev) => pressSpaceOnOperand(prev));
  };

  const handleHalfDora = () => {
    setErrorMsg(null);
    setJustEvaluated(false);
    setCurrentOp((prev) => pressHalfDoraOnOperand(prev));
  };

  const handleOperator = (op: CalcOperator) => {
    if (isPointMode) {
      handlePointOperator(op);
      return;
    }
    setErrorMsg(null);
    setJustEvaluated(false);

    if (currentOp.phase === 'empty') {
      if (tokens.length > 0 && tokens[tokens.length - 1].type === 'operator') {
        setTokens((prev) => [...prev.slice(0, -1), { type: 'operator', op }]);
        return;
      }
      if (tokens.length === 0) {
        setTokens([
          { type: 'operand', units: 0, display: '0' },
          { type: 'operator', op },
        ]);
        return;
      }
    }

    const units = operandToUnits(currentOp);
    const display = formatInchDora(units);
    setTokens((prev) => [
      ...prev,
      { type: 'operand', units, display },
      { type: 'operator', op },
    ]);
    setCurrentOp(createEmptyOperand());
  };

  const handleBackspace = () => {
    if (isPointMode) {
      handlePointBackspace();
      return;
    }
    setErrorMsg(null);
    setJustEvaluated(false);

    const res = pressBackspaceOnOperand(currentOp);
    if (!res.wasEmpty) {
      setCurrentOp(res.next);
      return;
    }

    if (tokens.length > 0) {
      const nextTokens = [...tokens];
      const last = nextTokens.pop();
      if (last?.type === 'operator') {
        const prevOperand = nextTokens.pop();
        setTokens(nextTokens);
        if (prevOperand && prevOperand.units !== undefined) {
          setCurrentOp(operandFromUnits(prevOperand.units));
        }
      } else if (last?.type === 'operand' && last.units !== undefined) {
        setTokens(nextTokens);
        setCurrentOp(operandFromUnits(last.units));
      }
    }
  };

  const handleClearAll = () => {
    setTokens([]);
    setCurrentOp(createEmptyOperand());
    setPointTokens([]);
    setPointStr('');
    setErrorMsg(null);
    setJustEvaluated(false);
  };

  const evaluateFullExpression = (): number | null => {
    if (isPointMode) {
      const res = evaluateFullPoint();
      return res ? res.units : null;
    }
    if (tokens.length === 0) {
      return operandToUnits(currentOp);
    }

    const fullTokens: CalcToken[] = [...tokens];
    if (currentOp.phase !== 'empty') {
      const units = operandToUnits(currentOp);
      fullTokens.push({
        type: 'operand',
        units,
        display: formatInchDora(units),
      });
    }

    const result = evaluateCalculatorTokens(fullTokens);
    if (!result.ok) {
      setErrorMsg(result.error === 'div_zero' ? t.kbDivZero : 'Invalid');
      return null;
    }
    return result.units;
  };

  const handleEquals = () => {
    setErrorMsg(null);
    if (isPointMode) {
      const res = evaluateFullPoint();
      if (!res) return;
      setPointTokens([]);
      setPointStr(
        res.value === 0
          ? ''
          : formatPointInches(res.value, measurementSettings.pointPrecision)
      );
      setJustEvaluated(true);
      return;
    }
    const resultUnits = evaluateFullExpression();
    if (resultUnits === null) return;
    setTokens([]);
    setCurrentOp(
      resultUnits === 0 ? createEmptyOperand() : operandFromUnits(resultUnits)
    );
    setJustEvaluated(true);
  };

  const handleConfirm = () => {
    setErrorMsg(null);
    const resultUnits = evaluateFullExpression();
    if (resultUnits === null) return;
    onConfirm(resultUnits);
  };

  // Physical keyboard support
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (isPointMode && e.key === '.') {
        e.preventDefault();
        handlePointDot();
      } else if (!isPointMode && e.key === ' ') {
        e.preventDefault();
        handleSpace();
      } else if (!isPointMode && (e.key === '"' || e.key === "'")) {
        e.preventDefault();
        handleHalfDora();
      } else if (e.key === '+') {
        e.preventDefault();
        handleOperator('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleOperator('-');
      } else if (e.key === '*') {
        e.preventDefault();
        handleOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const expressionString = useMemo(() => {
    if (isPointMode) {
      if (pointTokens.length === 0) return '';
      return pointTokens
        .map((tk) => (tk.type === 'operator' ? ` ${tk.op} ` : tk.display))
        .join('');
    }
    if (tokens.length === 0) return '';
    return tokens
      .map((tk) => (tk.type === 'operator' ? ` ${tk.op} ` : tk.display))
      .join('');
  }, [isPointMode, pointTokens, tokens]);

  const livePreviewUnits = useMemo(() => {
    if (isPointMode) {
      if (pointTokens.length === 0) return parsePointStr(pointStr) * 16;
      const full: PointCalcToken[] = [...pointTokens];
      if (pointStr) {
        const val = parsePointStr(pointStr);
        full.push({ type: 'operand', value: val, display: pointStr });
      }
      const res = evaluatePointTokens(full);
      return res.ok ? res.units : null;
    }
    if (tokens.length === 0) return operandToUnits(currentOp);
    const fullTokens = [...tokens];
    if (currentOp.phase !== 'empty') {
      const units = operandToUnits(currentOp);
      fullTokens.push({
        type: 'operand',
        units,
        display: formatInchDora(units),
      });
    }
    const res = evaluateCalculatorTokens(fullTokens);
    return res.ok ? res.units : null;
  }, [isPointMode, pointTokens, pointStr, tokens, currentOp]);

  if (!isOpen) return null;

  const isAwaitingDora = !isPointMode && currentOp.phase === 'awaiting_dora';
  const canPressHalfDora =
    !isPointMode &&
    (currentOp.phase === 'awaiting_dora' || currentOp.phase === 'dora');
  const isDoraComplete =
    !isPointMode &&
    (currentOp.phase === 'dora' || currentOp.phase === 'half_dora');

  const hintText = isPointMode
    ? t.kbHintPoint
    : isAwaitingDora
      ? t.kbHintDora
      : isDoraComplete
        ? t.kbHintHalf
        : t.kbHintInches;

  const activeOperandUnits = isPointMode
    ? parsePointStr(pointStr) * 16
    : operandToUnits(currentOp);

  const mainDisplayText = isPointMode
    ? pointStr || '0'
    : formatOperandDisplay(currentOp);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isPointMode ? t.kbPointTitle : t.kbTitle}
    >
      <div className="w-full max-w-md bg-[#F8FAFC] border-t sm:border border-[#E2E8F0] rounded-t-2xl sm:rounded-2xl shadow-2xl p-4 pb-safe select-none">
        {/* Header Row */}
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B] truncate">
              {isPointMode ? t.kbPointTitle : t.kbTitle} ·{' '}
              <span className="text-[#0F172A] font-semibold">{fieldLabel}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            aria-label={t.kbCancel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Large White Rectangular Display Box with Crisp Black Border */}
        <div className="w-full bg-white border-2 border-[#0F172A] rounded-xl px-4 py-3 mb-3 min-h-[96px] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 min-h-[20px]">
            <span className="text-sm font-mono text-[#64748B] tabular-nums truncate">
              {expressionString || hintText}
            </span>
            {(isPointMode ? pointTokens.length > 0 : tokens.length > 0) &&
              livePreviewUnits !== null && (
                <span className="text-xs font-mono font-semibold text-[#0F766E] tabular-nums shrink-0">
                  = {formatMeasurement(livePreviewUnits, measurementSettings)}
                </span>
              )}
          </div>

          <div className="flex items-baseline justify-between gap-3 mt-1">
            <div className="text-xs text-[#64748B] font-medium truncate">
              {errorMsg ? (
                <span className="text-red-600 font-semibold">{errorMsg}</span>
              ) : (
                formatMeasurementBreakdown(
                  activeOperandUnits,
                  measurementSettings,
                  lang
                )
              )}
            </div>
            <div
              className="text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight tabular-nums text-right leading-none"
              data-testid="inch-dora-display"
            >
              {mainDisplayText}
              {isAwaitingDora && (
                <span className="inline-block align-super text-lg font-bold text-[#0F766E] ml-0.5 animate-pulse">
                  _
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Calculator Keypad Grid */}
        <div className="grid grid-cols-4 gap-2">
          {/* Row 1 */}
          {(['1', '2', '3'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-14 rounded-xl bg-white border border-[#E2E8F0] text-xl font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] transition-all tabular-nums shadow-[0_1px_0_#E2E8F0]"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('+')}
            className="h-14 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] text-2xl font-semibold text-[#0F172A] hover:bg-[#E2E8F0] active:scale-[0.97] transition-all"
            aria-label="Add"
          >
            +
          </button>

          {/* Row 2 */}
          {(['4', '5', '6'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-14 rounded-xl bg-white border border-[#E2E8F0] text-xl font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] transition-all tabular-nums shadow-[0_1px_0_#E2E8F0]"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('-')}
            className="h-14 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] text-2xl font-semibold text-[#0F172A] hover:bg-[#E2E8F0] active:scale-[0.97] transition-all"
            aria-label="Subtract"
          >
            −
          </button>

          {/* Row 3 */}
          {(['7', '8', '9'] as const).map((d) => {
            const disabled = isAwaitingDora && (d === '8' || d === '9');
            return (
              <button
                key={d}
                type="button"
                disabled={disabled}
                onClick={() => handleDigit(d)}
                className={`h-14 rounded-xl border text-xl font-semibold transition-all tabular-nums ${
                  disabled
                    ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#CBD5E1] cursor-not-allowed'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] shadow-[0_1px_0_#E2E8F0]'
                }`}
              >
                {d}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleOperator('×')}
            className="h-14 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] text-2xl font-semibold text-[#0F172A] hover:bg-[#E2E8F0] active:scale-[0.97] transition-all"
            aria-label="Multiply"
          >
            ×
          </button>

          {/* Row 4 */}
          {isPointMode ? (
            <>
              <button
                type="button"
                onClick={handlePointDot}
                className="h-14 rounded-xl bg-white border border-[#0F766E] text-2xl font-bold text-[#0F766E] hover:bg-[#F0FDFA] active:scale-[0.97] transition-all shadow-[0_1px_0_#99F6E4]"
                aria-label="Decimal Point"
              >
                .
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-14 rounded-xl bg-white border border-[#E2E8F0] text-xl font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] transition-all tabular-nums shadow-[0_1px_0_#E2E8F0]"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => handleDigit('00')}
                className="h-14 rounded-xl bg-white border border-[#E2E8F0] text-lg font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] transition-all tabular-nums shadow-[0_1px_0_#E2E8F0]"
              >
                00
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!canPressHalfDora}
                onClick={handleHalfDora}
                title={canPressHalfDora ? 'Half Dora (1/16")' : t.kbHalfDoraDisabled}
                className={`h-14 rounded-xl border text-xl font-bold transition-all ${
                  canPressHalfDora
                    ? 'bg-white border-[#0F766E] text-[#0F766E] hover:bg-[#F0FDFA] active:scale-[0.97] shadow-[0_1px_0_#99F6E4]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#CBD5E1] cursor-not-allowed'
                }`}
                aria-label="Half Dora"
              >
                "
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-14 rounded-xl bg-white border border-[#E2E8F0] text-xl font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] transition-all tabular-nums shadow-[0_1px_0_#E2E8F0]"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleSpace}
                className={`h-14 rounded-xl border text-sm font-bold tracking-wide transition-all ${
                  isAwaitingDora
                    ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-sm'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] shadow-[0_1px_0_#E2E8F0]'
                }`}
                aria-label="Space to enter Dora"
              >
                SPC
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => handleOperator('÷')}
            className="h-14 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] text-2xl font-semibold text-[#0F172A] hover:bg-[#E2E8F0] active:scale-[0.97] transition-all"
            aria-label="Divide"
          >
            ÷
          </button>

          {/* Row 5 & Row 6 */}
          <button
            type="button"
            onClick={handleClearAll}
            className="h-13 rounded-xl bg-white border border-[#E2E8F0] text-sm font-bold text-red-600 hover:bg-red-50 active:scale-[0.97] transition-all"
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="col-span-2 h-13 rounded-xl bg-white border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-[0.97] transition-all flex items-center justify-center gap-1.5"
            aria-label="Backspace"
          >
            <Delete className="w-5 h-5" />
            <span>⌫</span>
          </button>

          <button
            type="button"
            onClick={handleEquals}
            className="row-span-2 rounded-xl bg-[#0F172A] text-white text-2xl font-bold hover:bg-[#1E293B] active:scale-[0.98] transition-all flex items-center justify-center"
            aria-label="Equals"
          >
            =
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="col-span-3 h-13 rounded-xl bg-[#0F766E] text-white text-base font-semibold hover:bg-[#115E59] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <Check className="w-5 h-5" />
            <span>{t.kbConfirm}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
