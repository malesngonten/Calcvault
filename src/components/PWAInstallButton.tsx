import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Pasang ke Layar Utama Android"
        className={`inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-2xl transition-colors focus-visible:outline-none ${
          compact
            ? 'min-h-[44px] min-w-[44px] px-2.5 text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
            : 'min-h-[44px] px-4 py-2 text-sm font-medium bg-[#F4F5F7] dark:bg-[#1E222A] text-[#111318] dark:text-[#F4F5F7] hover:bg-[#E9ECEF] dark:hover:bg-[#272C36]'
        } ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        {!compact && <span>Pasang Aplikasi</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Pasang di iPhone / iPad"
          className={`inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-2xl transition-colors focus-visible:outline-none ${
            compact
              ? 'min-h-[44px] min-w-[44px] px-2.5 text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
              : 'min-h-[44px] px-4 py-2 text-sm font-medium bg-[#F4F5F7] dark:bg-[#1E222A] text-[#111318] dark:text-[#F4F5F7] hover:bg-[#E9ECEF] dark:hover:bg-[#272C36]'
          } ${className}`}
        >
          <Download className="w-4 h-4 shrink-0" />
          {!compact && <span>Pasang di iOS</span>}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#171A20] p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#111318] dark:text-[#F4F5F7]">
                  Pasang di Layar Utama
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-2xl text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#22262F]"
                  aria-label="Tutup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm text-[#555B66] dark:text-[#A1A7B3] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#111318] dark:text-[#F4F5F7]">1.</span>
                  <span>
                    Ketuk tombol <strong className="inline-flex items-center gap-1 font-semibold text-[#111318] dark:text-[#F4F5F7]"><Share className="w-3.5 h-3.5" /> Bagikan</strong> di bilah Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#111318] dark:text-[#F4F5F7]">2.</span>
                  <span>
                    Pilih <strong className="font-semibold text-[#111318] dark:text-[#F4F5F7]">Tambah ke Layar Utama</strong> lalu ketuk Tambah.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318] text-sm font-medium"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
