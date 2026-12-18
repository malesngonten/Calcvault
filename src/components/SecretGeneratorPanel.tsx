import React, { useCallback, useState } from 'react';
import { Check, Copy, Plus, RefreshCw } from 'lucide-react';
import {
  evaluatePasswordStrength,
  generateSecureSecret,
  type GeneratorMode,
} from '../lib/crypto';

interface SecretGeneratorPanelProps {
  onSaveToVault: (value: string) => void;
  onCopySecret: (value: string, label?: string) => void;
}

export const SecretGeneratorPanel: React.FC<SecretGeneratorPanelProps> = ({
  onSaveToVault,
  onCopySecret,
}) => {
  const [mode, setMode] = useState<GeneratorMode>('password');
  const [length, setLength] = useState(20);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [prefix, setPrefix] = useState('');
  const [copied, setCopied] = useState(false);

  const [generated, setGenerated] = useState(() =>
    generateSecureSecret({
      mode: 'password',
      length: 20,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
    })
  );

  const regenerate = useCallback(
    (override?: Partial<{ mode: GeneratorMode; length: number; prefix: string }>) => {
      const nextMode = override?.mode ?? mode;
      const nextLength = override?.length ?? length;
      const nextPrefix = override?.prefix ?? prefix;
      const next = generateSecureSecret({
        mode: nextMode,
        length: nextLength,
        uppercase,
        lowercase,
        digits,
        symbols,
        prefix: nextPrefix,
      });
      setGenerated(next);
      setCopied(false);
    },
    [mode, length, prefix, uppercase, lowercase, digits, symbols]
  );

  const strength = evaluatePasswordStrength(generated);

  const handleCopy = () => {
    onCopySecret(generated, mode === 'password' ? 'Password acak' : 'Kode acak');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-[#111318] dark:text-[#F4F5F7]">
            Generator Kata Sandi & Kode Acak
          </h2>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-1">
            Dibuat secara lokal di perangkat Anda
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0D0F12]">
          <button
            type="button"
            onClick={() => {
              setMode('password');
              setLength(20);
              regenerate({ mode: 'password', length: 20 });
            }}
            className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
              mode === 'password'
                ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                : 'text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('api_token');
              setLength(32);
              regenerate({ mode: 'api_token', length: 32, prefix: '' });
            }}
            className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
              mode === 'api_token'
                ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                : 'text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
            }`}
          >
            Token Acak
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('hex');
              setLength(64);
              regenerate({ mode: 'hex', length: 64, prefix: '' });
            }}
            className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
              mode === 'hex'
                ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                : 'text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
            }`}
          >
            Kode Hex
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0D0F12]">
          <div className="text-base sm:text-lg font-medium text-[#111318] dark:text-[#F4F5F7] break-all leading-relaxed select-all">
            {generated}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              <span>Kekuatan:</span>
              <span className="font-semibold text-[#111318] dark:text-[#F4F5F7] whitespace-nowrap">
                {strength.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap">{generated.length} karakter</span>
            </div>

            <div className="flex items-center gap-2 ml-auto shrink-0">
              <button
                type="button"
                onClick={() => regenerate()}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F4F5F7] dark:bg-[#171A20] hover:bg-[#E7E9EE] dark:hover:bg-[#22262F] flex items-center justify-center text-[#111318] dark:text-[#F4F5F7] transition-colors"
                aria-label="Buat Ulang"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] px-4 rounded-xl bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318] text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Disalin' : 'Salin'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-sm font-medium text-[#555B66] dark:text-[#9CA3AF] mb-2">
              <span>Panjang Karakter</span>
              <span className="tabular-nums text-base text-[#111318] dark:text-[#F4F5F7] font-semibold">
                {length}
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={64}
              value={length}
              onChange={(e) => {
                const nextLen = Number(e.target.value);
                setLength(nextLen);
                regenerate({ length: nextLen });
              }}
              className="w-full accent-[#111318] dark:accent-[#F4F5F7] cursor-pointer"
            />
          </div>

          {mode === 'password' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'Huruf Besar', state: uppercase, setter: setUppercase },
                { label: 'Huruf Kecil', state: lowercase, setter: setLowercase },
                { label: 'Angka 0-9', state: digits, setter: setDigits },
                { label: 'Simbol !@#', state: symbols, setter: setSymbols },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#0D0F12] flex items-center gap-2 cursor-pointer text-sm font-medium text-[#111318] dark:text-[#F4F5F7]"
                >
                  <input
                    type="checkbox"
                    checked={opt.state}
                    onChange={(e) => {
                      opt.setter(e.target.checked);
                      window.setTimeout(() => regenerate(), 0);
                    }}
                    className="accent-[#111318] dark:accent-[#F4F5F7]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          )}

          {mode === 'api_token' && (
            <div>
              <label className="block text-sm font-medium text-[#555B66] dark:text-[#9CA3AF] mb-1.5">
                Awalan Teks (Opsional)
              </label>
              <input
                type="text"
                value={prefix}
                onChange={(e) => {
                  const val = e.target.value;
                  setPrefix(val);
                  regenerate({ prefix: val });
                }}
                placeholder="Contoh: key_ atau tok_"
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#0D0F12] text-base text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSaveToVault(generated)}
          className="w-full min-h-[50px] rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-base font-medium inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Simpan ke Brankas</span>
        </button>
      </div>
    </div>
  );
};
