import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, Delete, History, Moon, Sigma, Sun, Trash2, X } from 'lucide-react';
import type { AppUpdateInfo } from '../lib/appUpdater';
import { evaluateExpression, formatCalcNumber } from '../lib/calculatorEngine';
import type { CalcHistoryEntry } from '../types/vault';
import { PWAInstallButton } from './PWAInstallButton';

interface CalculatorViewProps {
  requireEqualsToUnlock: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  history: CalcHistoryEntry[];
  onAddHistory: (entry: CalcHistoryEntry) => void;
  onClearHistory: () => void;
  onAttemptUnlock: (pinCandidate: string) => Promise<boolean>;
  availableUpdate?: AppUpdateInfo | null;
  onDismissUpdate?: () => void;
}

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  requireEqualsToUnlock,
  theme,
  onToggleTheme,
  history,
  onAddHistory,
  onClearHistory,
  onAttemptUnlock,
  availableUpdate,
  onDismissUpdate,
}) => {
  const [expression, setExpression] = useState<string>('');
  const [displayResult, setDisplayResult] = useState<string>('0');
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [scientificMode, setScientificMode] = useState<boolean>(false);
  const [showMobileHistory, setShowMobileHistory] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string>('');
  const unlockCheckTimer = useRef<number | null>(null);

  const livePreview = useMemo(() => {
    if (!expression || justEvaluated) return '';
    if (/^-?\d+(\.\d+)?$/.test(expression)) return '';
    try {
      const val = evaluateExpression(expression);
      if (val === null) return '';
      return formatCalcNumber(val);
    } catch {
      return '';
    }
  }, [expression, justEvaluated]);

  useEffect(() => {
    if (requireEqualsToUnlock) return;
    if (!/^\d{4,12}$/.test(expression)) return;

    if (unlockCheckTimer.current) {
      window.clearTimeout(unlockCheckTimer.current);
    }
    unlockCheckTimer.current = window.setTimeout(() => {
      void onAttemptUnlock(expression).then((unlocked) => {
        if (unlocked) {
          setExpression('');
          setDisplayResult('0');
          setJustEvaluated(false);
        }
      });
    }, 180);

    return () => {
      if (unlockCheckTimer.current) {
        window.clearTimeout(unlockCheckTimer.current);
      }
    };
  }, [expression, requireEqualsToUnlock, onAttemptUnlock]);

  const appendValue = useCallback(
    (val: string) => {
      setErrorText('');
      const isOperator = ['+', '−', '×', '÷', '%', '^'].includes(val);

      if (justEvaluated) {
        if (isOperator) {
          setExpression((displayResult === 'Error' ? '0' : displayResult) + val);
        } else {
          setExpression(val);
        }
        setJustEvaluated(false);
        return;
      }

      setExpression((prev) => {
        if (isOperator && prev.length > 0 && ['+', '−', '×', '÷', '^'].includes(prev.slice(-1))) {
          return prev.slice(0, -1) + val;
        }
        if (prev === '' && ['+', '×', '÷', '%', '^'].includes(val)) {
          return '0' + val;
        }
        return prev + val;
      });
    },
    [displayResult, justEvaluated]
  );

  const handleClear = useCallback(() => {
    setExpression('');
    setDisplayResult('0');
    setJustEvaluated(false);
    setErrorText('');
  }, []);

  const handleBackspace = useCallback(() => {
    setErrorText('');
    if (justEvaluated) {
      setExpression('');
      setDisplayResult('0');
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => {
      if (!prev) return '';
      const funcs = ['sin(', 'cos(', 'tan(', 'log(', 'ln(', '√('];
      for (const fn of funcs) {
        if (prev.endsWith(fn)) {
          return prev.slice(0, -fn.length);
        }
      }
      return prev.slice(0, -1);
    });
  }, [justEvaluated]);

  const handleParenthesis = useCallback(() => {
    setErrorText('');
    setExpression((prev) => {
      const openCount = (prev.match(/\(/g) || []).length;
      const closeCount = (prev.match(/\)/g) || []).length;
      const last = prev.slice(-1);
      if (
        openCount > closeCount &&
        prev.length > 0 &&
        !['+', '−', '×', '÷', '(', '^'].includes(last)
      ) {
        return prev + ')';
      }
      return prev + '(';
    });
    setJustEvaluated(false);
  }, []);

  const handleToggleSign = useCallback(() => {
    setErrorText('');
    if (justEvaluated && displayResult && displayResult !== 'Error') {
      const toggled = displayResult.startsWith('-')
        ? displayResult.slice(1)
        : `-${displayResult}`;
      setExpression(toggled);
      setDisplayResult(toggled);
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => {
      if (!prev) return '-';
      if (prev.startsWith('-')) return prev.slice(1);
      return '-' + prev;
    });
  }, [displayResult, justEvaluated]);

  const handleEquals = useCallback(async () => {
    const trimmed = expression.trim();
    if (!trimmed) return;

    if (/^\d{4,12}$/.test(trimmed)) {
      const unlocked = await onAttemptUnlock(trimmed);
      if (unlocked) {
        setExpression('');
        setDisplayResult('0');
        setJustEvaluated(false);
        setErrorText('');
        return;
      }
    }

    try {
      const val = evaluateExpression(trimmed);
      if (val === null) return;
      const formatted = formatCalcNumber(val);
      setDisplayResult(formatted);
      setJustEvaluated(true);
      setErrorText('');
      onAddHistory({
        id: crypto.randomUUID(),
        expression: trimmed,
        result: formatted,
        timestamp: Date.now(),
      });
    } catch {
      setErrorText('Format salah');
      setDisplayResult('Error');
      setJustEvaluated(true);
    }
  }, [expression, onAttemptUnlock, onAddHistory]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendValue(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        appendValue('.');
      } else if (e.key === '+') {
        e.preventDefault();
        appendValue('+');
      } else if (e.key === '-') {
        e.preventDefault();
        appendValue('−');
      } else if (e.key === '*') {
        e.preventDefault();
        appendValue('×');
      } else if (e.key === '/') {
        e.preventDefault();
        appendValue('÷');
      } else if (e.key === '%') {
        e.preventDefault();
        appendValue('%');
      } else if (e.key === '(' || e.key === ')') {
        e.preventDefault();
        appendValue(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        void handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendValue, handleBackspace, handleClear, handleEquals]);

  const activeMainText = justEvaluated ? displayResult : expression || '0';
  const mainTextSize =
    activeMainText.length > 14
      ? 'text-2xl sm:text-3xl'
      : activeMainText.length > 9
      ? 'text-3xl sm:text-4xl'
      : 'text-4xl sm:text-5xl';

  const digitBtnClass =
    'min-h-[58px] sm:min-h-[64px] rounded-2xl bg-white dark:bg-[#0D0F12] hover:bg-[#ECEEF2] dark:hover:bg-[#1E222A] active:scale-[0.97] text-[#111318] dark:text-[#F4F5F7] text-xl sm:text-2xl font-medium font-mono tabular-nums transition-all duration-100 select-none flex items-center justify-center focus-visible:outline-none';
  const utilBtnClass =
    'min-h-[58px] sm:min-h-[64px] rounded-2xl bg-[#EAECEF] dark:bg-[#22262F] hover:bg-[#DFE3E8] dark:hover:bg-[#2B303B] active:scale-[0.97] text-[#111318] dark:text-[#F4F5F7] text-lg sm:text-xl font-medium transition-all duration-100 select-none flex items-center justify-center focus-visible:outline-none';
  const opBtnClass =
    'min-h-[58px] sm:min-h-[64px] rounded-2xl bg-[#EAECEF] dark:bg-[#22262F] hover:bg-[#DFE3E8] dark:hover:bg-[#2B303B] active:scale-[0.97] text-[#111318] dark:text-[#F4F5F7] text-2xl font-medium transition-all duration-100 select-none flex items-center justify-center focus-visible:outline-none';
  const sciBtnClass =
    'min-h-[42px] rounded-xl bg-white dark:bg-[#0D0F12] hover:bg-[#EAECEF] dark:hover:bg-[#22262F] active:scale-[0.97] text-[#555B66] dark:text-[#A1A7B3] text-xs sm:text-sm font-mono font-medium transition-all duration-100 select-none flex items-center justify-center';

  return (
    <div className="min-h-[100dvh] bg-white dark:bg-[#0D0F12] text-[#111318] dark:text-[#F4F5F7] flex flex-col">
      {/* Minimalist Borderless Header */}
      <header className="pt-safe sticky top-0 z-30 bg-white/90 dark:bg-[#0D0F12]/90 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-12 h-14 flex items-center justify-between gap-4">
          <span className="text-base sm:text-lg font-semibold tracking-tight text-[#111318] dark:text-[#F4F5F7] whitespace-nowrap">
            Kalkulator
          </span>

          <div className="flex items-center gap-1">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => setScientificMode((v) => !v)}
              title={scientificMode ? 'Mode Standar' : 'Mode Ilmiah'}
              aria-label="Mode Ilmiah"
              className={`min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center transition-colors ${
                scientificMode
                  ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                  : 'text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
              }`}
            >
              <Sigma className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setShowMobileHistory(true)}
              title="Riwayat Perhitungan"
              aria-label="Riwayat Perhitungan"
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
            >
              <History className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Ubah Tema"
              className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {availableUpdate && (
        <div className="max-w-[1400px] w-full mx-auto px-3 sm:px-8 lg:px-12 pt-3">
          <div className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ArrowDownToLine className="w-4 h-4 shrink-0 text-[#111318] dark:text-[#F4F5F7]" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111318] dark:text-[#F4F5F7] truncate">
                  Pembaruan Kalkulator v{availableUpdate.latestVersion} tersedia
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={availableUpdate.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3.5 rounded-xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
              >
                Perbarui
              </a>
              {onDismissUpdate && (
                <button
                  type="button"
                  onClick={onDismissUpdate}
                  aria-label="Tutup pemberitahuan pembaruan"
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-white dark:hover:bg-[#0D0F12] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Spacious Borderless Workspace */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-3 sm:px-8 lg:px-12 py-3 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        {/* Calculator Instrument */}
        <section className="lg:col-span-7 flex flex-col justify-between bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-4 sm:p-8">
          <div className="flex-1 min-h-[140px] sm:min-h-[180px] flex flex-col justify-end items-end text-right px-2 pb-5 sm:pb-8 overflow-hidden">
            {justEvaluated && expression && (
              <div className="w-full truncate text-sm sm:text-base font-mono text-[#6B7280] dark:text-[#9CA3AF] mb-2 tabular-nums">
                {expression}
              </div>
            )}

            <div
              className={`w-full font-mono font-semibold tracking-tight tabular-nums break-all leading-tight ${mainTextSize} ${
                errorText ? 'text-red-500' : 'text-[#111318] dark:text-[#F4F5F7]'
              }`}
            >
              {activeMainText}
            </div>

            <div className="h-6 mt-2 flex items-center justify-end">
              {errorText ? (
                <span className="text-xs font-medium text-red-500">{errorText}</span>
              ) : livePreview ? (
                <span className="text-base sm:text-lg font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  = {livePreview}
                </span>
              ) : null}
            </div>
          </div>

          {scientificMode && (
            <div className="grid grid-cols-5 gap-2 mb-3">
              <button type="button" onClick={() => appendValue('sin(')} className={sciBtnClass}>
                sin
              </button>
              <button type="button" onClick={() => appendValue('cos(')} className={sciBtnClass}>
                cos
              </button>
              <button type="button" onClick={() => appendValue('tan(')} className={sciBtnClass}>
                tan
              </button>
              <button type="button" onClick={() => appendValue('√(')} className={sciBtnClass}>
                √
              </button>
              <button type="button" onClick={() => appendValue('^2')} className={sciBtnClass}>
                x²
              </button>
              <button type="button" onClick={() => appendValue('log(')} className={sciBtnClass}>
                log
              </button>
              <button type="button" onClick={() => appendValue('ln(')} className={sciBtnClass}>
                ln
              </button>
              <button type="button" onClick={() => appendValue('^')} className={sciBtnClass}>
                xʸ
              </button>
              <button type="button" onClick={() => appendValue('π')} className={sciBtnClass}>
                π
              </button>
              <button type="button" onClick={() => appendValue('e')} className={sciBtnClass}>
                e
              </button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-2.5 sm:gap-3 pb-safe">
            <button type="button" onClick={handleClear} className={utilBtnClass}>
              AC
            </button>
            <button type="button" onClick={handleParenthesis} className={utilBtnClass}>
              ( )
            </button>
            <button type="button" onClick={() => appendValue('%')} className={utilBtnClass}>
              %
            </button>
            <button type="button" onClick={() => appendValue('÷')} className={opBtnClass}>
              ÷
            </button>

            <button type="button" onClick={() => appendValue('7')} className={digitBtnClass}>
              7
            </button>
            <button type="button" onClick={() => appendValue('8')} className={digitBtnClass}>
              8
            </button>
            <button type="button" onClick={() => appendValue('9')} className={digitBtnClass}>
              9
            </button>
            <button type="button" onClick={() => appendValue('×')} className={opBtnClass}>
              ×
            </button>

            <button type="button" onClick={() => appendValue('4')} className={digitBtnClass}>
              4
            </button>
            <button type="button" onClick={() => appendValue('5')} className={digitBtnClass}>
              5
            </button>
            <button type="button" onClick={() => appendValue('6')} className={digitBtnClass}>
              6
            </button>
            <button type="button" onClick={() => appendValue('−')} className={opBtnClass}>
              −
            </button>

            <button type="button" onClick={() => appendValue('1')} className={digitBtnClass}>
              1
            </button>
            <button type="button" onClick={() => appendValue('2')} className={digitBtnClass}>
              2
            </button>
            <button type="button" onClick={() => appendValue('3')} className={digitBtnClass}>
              3
            </button>
            <button type="button" onClick={() => appendValue('+')} className={opBtnClass}>
              +
            </button>

            <button type="button" onClick={handleToggleSign} className={digitBtnClass}>
              +/-
            </button>
            <button type="button" onClick={() => appendValue('0')} className={digitBtnClass}>
              0
            </button>
            <button type="button" onClick={() => appendValue('.')} className={digitBtnClass}>
              .
            </button>
            <button
              type="button"
              onClick={() => void handleEquals()}
              className="min-h-[58px] sm:min-h-[64px] rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white active:scale-[0.97] text-white dark:text-[#111318] text-2xl font-medium transition-all duration-100 select-none flex items-center justify-center focus-visible:outline-none"
              aria-label="Sama dengan"
            >
              =
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              className="col-span-4 min-h-[44px] rounded-2xl bg-white dark:bg-[#0D0F12] hover:bg-[#EAECEF] dark:hover:bg-[#1E222A] text-[#555B66] dark:text-[#9CA3AF] text-xs font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Delete className="w-4 h-4" />
              <span>Hapus Satu Digit</span>
            </button>
          </div>
        </section>

        {/* Desktop Calculation History */}
        <aside className="hidden lg:flex lg:col-span-5 flex-col bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-7">
          <div className="flex items-center justify-between pb-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF]" />
              <h2 className="text-sm font-semibold text-[#111318] dark:text-[#F4F5F7]">
                Riwayat Perhitungan
              </h2>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7] hover:bg-white dark:hover:bg-[#0D0F12] inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto py-2 space-y-2 max-h-[480px]">
            {history.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-medium text-[#555B66] dark:text-[#9CA3AF]">
                  Belum ada riwayat hitungan
                </p>
                <p className="text-xs text-[#8A919E] mt-1">
                  Ketuk hasil riwayat untuk menggunakannya kembali.
                </p>
              </div>
            ) : (
              history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setExpression(item.result);
                    setJustEvaluated(false);
                  }}
                  className="w-full text-right p-4 rounded-2xl bg-white dark:bg-[#0D0F12] hover:bg-[#EAECEF] dark:hover:bg-[#1E222A] transition-colors"
                >
                  <div className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] truncate tabular-nums">
                    {item.expression}
                  </div>
                  <div className="text-lg font-mono font-semibold text-[#111318] dark:text-[#F4F5F7] mt-0.5 tabular-nums">
                    = {item.result}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="pt-4 flex items-center justify-between text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Mendukung keyboard fisik</span>
            <PWAInstallButton />
          </div>
        </aside>
      </main>

      {/* Mobile History Sheet */}
      {showMobileHistory && (
        <div className="fixed inset-0 z-50 lg:hidden flex items-end bg-black/35 backdrop-blur-xs">
          <div className="w-full rounded-t-3xl bg-white dark:bg-[#171A20] p-5 max-h-[75dvh] flex flex-col shadow-2xl">
            <div className="w-10 h-1 bg-[#E2E5EA] dark:bg-[#2B303B] rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-base font-semibold text-[#111318] dark:text-[#F4F5F7]">
                Riwayat Perhitungan
              </h3>
              <div className="flex items-center gap-1">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#22262F]"
                  >
                    Hapus Semua
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMobileHistory(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#555B66] dark:text-[#9CA3AF]"
                  aria-label="Tutup Riwayat"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-2 space-y-2">
              {history.length === 0 ? (
                <p className="text-center py-10 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                  Belum ada riwayat perhitungan.
                </p>
              ) : (
                history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setExpression(item.result);
                      setJustEvaluated(false);
                      setShowMobileHistory(false);
                    }}
                    className="w-full text-right p-3.5 rounded-2xl bg-[#F4F5F7] dark:bg-[#0D0F12] active:scale-[0.99] transition-transform"
                  >
                    <div className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                      {item.expression}
                    </div>
                    <div className="text-lg font-mono font-semibold text-[#111318] dark:text-[#F4F5F7] tabular-nums">
                      = {item.result}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
