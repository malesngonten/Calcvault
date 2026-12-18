import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  APP_VERSION,
  GITHUB_REPO_OWNER,
  GITHUB_REPO_NAME,
  type AppUpdateInfo,
  type UpdateCheckResult,
} from '../lib/appUpdater';
import { parseBackupBundle, type BackupBundle } from '../lib/vaultStorage';
import type { VaultMode, VaultSettings } from '../types/vault';
import { PWAInstallButton } from './PWAInstallButton';

interface VaultSettingsPanelProps {
  vaultMode: VaultMode;
  hasDecoyConfigured: boolean;
  settings: VaultSettings;
  updateInfo?: AppUpdateInfo | null;
  updateCheckResult?: UpdateCheckResult | null;
  isCheckingUpdate?: boolean;
  onCheckForUpdate?: () => void;
  onUpdateSettings: (patch: Partial<VaultSettings>) => void;
  onChangeMasterPin: (newPin: string) => Promise<void>;
  onConfigureDecoyPin: (decoyPin: string) => Promise<void>;
  onRemoveDecoy: () => void;
  onExportBackup: () => void;
  onImportBackup: (bundle: BackupBundle) => void;
  onWipeAll: () => void;
}

export const VaultSettingsPanel: React.FC<VaultSettingsPanelProps> = ({
  vaultMode,
  hasDecoyConfigured,
  settings,
  updateInfo,
  updateCheckResult,
  isCheckingUpdate = false,
  onCheckForUpdate,
  onUpdateSettings,
  onChangeMasterPin,
  onConfigureDecoyPin,
  onRemoveDecoy,
  onExportBackup,
  onImportBackup,
  onWipeAll,
}) => {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [decoyPin, setDecoyPin] = useState('');
  const [decoyMsg, setDecoyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [confirmWipe, setConfirmWipe] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const sanitizeDigits = (v: string) => v.replace(/\D/g, '').slice(0, 12);

  const handlePinSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (newPin.length < 4) {
      setPinMsg({ ok: false, text: 'PIN minimal 4 digit angka.' });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg({ ok: false, text: 'Konfirmasi PIN tidak cocok.' });
      return;
    }
    await onChangeMasterPin(newPin);
    setNewPin('');
    setConfirmPin('');
    setPinMsg({ ok: true, text: 'PIN berhasil diperbarui & data dienkripsi ulang.' });
  };

  const handleDecoySave = async (e: React.FormEvent) => {
    e.preventDefault();
    setDecoyMsg(null);
    if (decoyPin.length < 4) {
      setDecoyMsg({ ok: false, text: 'PIN umpan minimal 4 digit angka.' });
      return;
    }
    await onConfigureDecoyPin(decoyPin);
    setDecoyPin('');
    setDecoyMsg({ ok: true, text: 'PIN umpan berhasil disimpan.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupBundle(text);
      if (!parsed) {
        setBackupMsg('Format file cadangan tidak valid.');
        return;
      }
      onImportBackup(parsed);
      setBackupMsg('Cadangan dipulihkan. Mengunci brankas untuk verifikasi PIN...');
    } catch {
      setBackupMsg('Gagal membaca file cadangan.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-8">
      <section className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#111318] dark:text-[#F4F5F7]">
              Keamanan & Tampilan
            </h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Atur tema, kunci otomatis, dan perilaku penyamaran
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="space-y-2.5">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D0F12] flex items-center justify-between gap-4">
            <div>
              <p className="text-base font-medium text-[#111318] dark:text-[#F4F5F7]">
                Tema Aplikasi
              </p>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Pilih tampilan terang atau gelap untuk kalkulator & brankas
              </p>
            </div>
            <select
              value={settings.theme}
              onChange={(e) =>
                onUpdateSettings({ theme: e.target.value as 'light' | 'dark' })
              }
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F4F5F7] dark:bg-[#171A20] text-sm font-medium text-[#111318] dark:text-[#F4F5F7] focus:outline-none"
            >
              <option value="light">Mode Terang</option>
              <option value="dark">Mode Gelap</option>
            </select>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D0F12] flex items-center justify-between gap-4">
            <div>
              <p className="text-base font-medium text-[#111318] dark:text-[#F4F5F7]">
                Kunci otomatis saat tidak aktif
              </p>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Kembali ke kalkulator jika tidak ada aktivitas
              </p>
            </div>
            <select
              value={settings.autoLockMinutes}
              onChange={(e) =>
                onUpdateSettings({
                  autoLockMinutes: Number(e.target.value) as VaultSettings['autoLockMinutes'],
                })
              }
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F4F5F7] dark:bg-[#171A20] text-sm font-medium text-[#111318] dark:text-[#F4F5F7] focus:outline-none"
            >
              <option value={1}>1 Menit</option>
              <option value={2}>2 Menit</option>
              <option value={5}>5 Menit</option>
              <option value={15}>15 Menit</option>
              <option value={0}>Nonaktif</option>
            </select>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D0F12] flex items-center justify-between gap-4">
            <div>
              <p className="text-base font-medium text-[#111318] dark:text-[#F4F5F7]">
                Bersihkan clipboard otomatis
              </p>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Hapus isi clipboard setelah parameter disalin
              </p>
            </div>
            <select
              value={settings.clipboardClearSeconds}
              onChange={(e) =>
                onUpdateSettings({
                  clipboardClearSeconds: Number(
                    e.target.value
                  ) as VaultSettings['clipboardClearSeconds'],
                })
              }
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F4F5F7] dark:bg-[#171A20] text-sm font-medium text-[#111318] dark:text-[#F4F5F7] focus:outline-none"
            >
              <option value={15}>15 Detik</option>
              <option value={30}>30 Detik</option>
              <option value={60}>60 Detik</option>
              <option value={0}>Nonaktif</option>
            </select>
          </div>

          <label className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D0F12] flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-base font-medium text-[#111318] dark:text-[#F4F5F7]">
                Kunci saat keluar aplikasi / pindah tab
              </p>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Menyamarkan layar seketika saat aplikasi diminimalkan
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.lockOnBlur}
              onChange={(e) => onUpdateSettings({ lockOnBlur: e.target.checked })}
              className="w-5 h-5 accent-[#111318] dark:accent-[#F4F5F7] rounded"
            />
          </label>

          <label className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D0F12] flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-base font-medium text-[#111318] dark:text-[#F4F5F7]">
                Wajib tekan tombol "=" untuk membuka
              </p>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Mencegah brankas terbuka tidak sengaja saat menghitung angka
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.requireEqualsToUnlock}
              onChange={(e) => onUpdateSettings({ requireEqualsToUnlock: e.target.checked })}
              className="w-5 h-5 accent-[#111318] dark:accent-[#F4F5F7] rounded"
            />
          </label>
        </div>
      </section>

      <section className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-7">
        <div className="flex items-center gap-2.5 mb-4">
          <KeyRound className="w-5 h-5 text-[#111318] dark:text-[#F4F5F7]" />
          <h3 className="text-lg font-semibold text-[#111318] dark:text-[#F4F5F7]">
            {vaultMode === 'decoy' ? 'Ubah PIN Brankas Ini' : 'Ubah PIN Utama'}
          </h3>
        </div>

        <form onSubmit={handlePinSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            value={newPin}
            onChange={(e) => setNewPin(sanitizeDigits(e.target.value))}
            placeholder="PIN Baru (4–12 digit)"
            className="min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#0D0F12] text-base tracking-widest text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none"
          />
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            value={confirmPin}
            onChange={(e) => setConfirmPin(sanitizeDigits(e.target.value))}
            placeholder="Ulangi PIN Baru"
            className="min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#0D0F12] text-base tracking-widest text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none"
          />
          <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
            {pinMsg ? (
              <span
                className={`text-sm font-medium ${
                  pinMsg.ok ? 'text-[#111318] dark:text-[#F4F5F7]' : 'text-red-500'
                }`}
              >
                {pinMsg.text}
              </span>
            ) : (
              <span className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                PIN bawaan awal adalah 0000
              </span>
            )}
            <button
              type="submit"
              className="min-h-[46px] px-5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-sm font-medium shrink-0 transition-colors"
            >
              Perbarui PIN
            </button>
          </div>
        </form>
      </section>

      {vaultMode === 'primary' && (
        <section className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-[#111318] dark:text-[#F4F5F7]" />
              <h3 className="text-lg font-semibold text-[#111318] dark:text-[#F4F5F7]">
                PIN Umpan (Opsional)
              </h3>
            </div>
            {hasDecoyConfigured && (
              <button
                type="button"
                onClick={onRemoveDecoy}
                className="text-sm font-medium text-red-500 hover:underline"
              >
                Nonaktifkan
              </button>
            )}
          </div>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mb-4">
            {hasDecoyConfigured
              ? 'PIN umpan aktif dan membuka brankas palsu terpisah.'
              : 'Membuka brankas palsu berisi catatan biasa saat darurat.'}
          </p>

          <form onSubmit={handleDecoySave} className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              value={decoyPin}
              onChange={(e) => setDecoyPin(sanitizeDigits(e.target.value))}
              placeholder={hasDecoyConfigured ? 'Ganti PIN Umpan' : 'Atur PIN Umpan (4–12 digit)'}
              className="flex-1 min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#0D0F12] text-base tracking-widest text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-sm font-medium shrink-0 transition-colors"
            >
              {hasDecoyConfigured ? 'Perbarui Umpan' : 'Aktifkan Umpan'}
            </button>
          </form>
          {decoyMsg && (
            <p
              className={`mt-2.5 text-sm font-medium ${
                decoyMsg.ok ? 'text-[#111318] dark:text-[#F4F5F7]' : 'text-red-500'
              }`}
            >
              {decoyMsg.text}
            </p>
          )}
        </section>
      )}

      {vaultMode === 'primary' && (
        <section className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-7">
          <div className="flex items-center gap-2.5 mb-2">
            <Lock className="w-5 h-5 text-[#111318] dark:text-[#F4F5F7]" />
            <h3 className="text-lg font-semibold text-[#111318] dark:text-[#F4F5F7]">
              Cadangan Terenkripsi
            </h3>
          </div>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mb-4 leading-relaxed">
            File cadangan tetap terenkripsi AES-256-GCM dan hanya dapat dibuka dengan PIN Anda.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="min-h-[46px] px-5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318] text-sm font-medium inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Cadangan (.json)</span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[46px] px-5 rounded-2xl bg-white dark:bg-[#0D0F12] hover:bg-[#EAECEF] dark:hover:bg-[#1E222A] text-[#111318] dark:text-[#F4F5F7] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Pulihkan Cadangan</span>
            </button>
          </div>
          {backupMsg && (
            <p className="mt-3 text-sm font-medium text-[#111318] dark:text-[#F4F5F7]">
              {backupMsg}
            </p>
          )}
        </section>
      )}

      <section className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-[#111318] dark:text-[#F4F5F7]">
              Pembaruan Aplikasi
            </h3>
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Versi terpasang: v{APP_VERSION} · {GITHUB_REPO_OWNER}/{GITHUB_REPO_NAME}
            </p>
          </div>

          {onCheckForUpdate && (
            <button
              type="button"
              onClick={onCheckForUpdate}
              disabled={isCheckingUpdate}
              className="min-h-[46px] px-5 rounded-2xl bg-white dark:bg-[#0D0F12] hover:bg-[#EAECEF] dark:hover:bg-[#1E222A] disabled:opacity-60 text-[#111318] dark:text-[#F4F5F7] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
              <span>{isCheckingUpdate ? 'Memeriksa...' : 'Cek Pembaruan'}</span>
            </button>
          )}
        </div>

        {updateInfo?.hasUpdate ? (
          <div className="rounded-2xl bg-white dark:bg-[#0D0F12] p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-[#111318] dark:text-[#F4F5F7]">
                  Versi terbaru v{updateInfo.latestVersion} tersedia
                </p>
                {updateInfo.notes && (
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-1 whitespace-pre-wrap leading-relaxed">
                    {updateInfo.notes}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={updateInfo.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Unduh & Perbarui APK</span>
              </a>
              <a
                href={updateInfo.releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#171A20] text-[#111318] dark:text-[#F4F5F7] text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Halaman Rilis</span>
              </a>
            </div>
          </div>
        ) : updateCheckResult?.status === 'up-to-date' ? (
          <p className="text-sm font-medium text-[#111318] dark:text-[#F4F5F7]">
            Aplikasi sudah menggunakan versi terbaru (v{APP_VERSION}).
          </p>
        ) : updateCheckResult?.status === 'not-found' ? (
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Belum ada rilis pembaruan atau file version.json yang dipublikasikan di repositori GitHub.
          </p>
        ) : updateCheckResult?.status === 'error' ? (
          <p className="text-sm text-red-500">
            {updateCheckResult.errorMessage || 'Gagal memeriksa pembaruan.'}
          </p>
        ) : null}
      </section>

      <section className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-6 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-semibold text-[#111318] dark:text-[#F4F5F7]">
                Reset & Hapus Semua Data
              </h3>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                Menghapus seluruh data tersimpan dan mereset PIN kembali ke 0000.
              </p>
            </div>
          </div>

          {confirmWipe ? (
            <button
              type="button"
              onClick={onWipeAll}
              className="min-h-[46px] px-4 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium shrink-0"
            >
              Ya, Hapus Semua
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="min-h-[46px] px-4 rounded-2xl bg-white dark:bg-[#0D0F12] text-red-500 hover:bg-[#EAECEF] dark:hover:bg-[#1E222A] text-sm font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
