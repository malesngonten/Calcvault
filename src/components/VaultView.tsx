import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  Vault,
  X,
} from 'lucide-react';
import type { AppUpdateInfo, UpdateCheckResult } from '../lib/appUpdater';
import type { BackupBundle } from '../lib/vaultStorage';
import type { VaultItem, VaultMode, VaultSettings } from '../types/vault';
import { SecretGeneratorPanel } from './SecretGeneratorPanel';
import { MODAL_DRAFT_STORAGE_KEY, VaultItemModal } from './VaultItemModal';
import { VaultSettingsPanel } from './VaultSettingsPanel';

type ActiveTab = 'vault' | 'generator' | 'settings';

interface VaultViewProps {
  vaultMode: VaultMode;
  items: VaultItem[];
  hasDecoyConfigured: boolean;
  settings: VaultSettings;
  clipboardCountdown: number | null;
  clipboardLabel: string;
  availableUpdate?: AppUpdateInfo | null;
  updateCheckResult?: UpdateCheckResult | null;
  isCheckingUpdate?: boolean;
  onCheckForUpdate?: () => void;
  onDismissUpdate?: () => void;
  onLock: () => void;
  onToggleTheme: () => void;
  onEditingChange?: (editing: boolean) => void;
  onSaveItem: (item: VaultItem) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
  onCopySecret: (value: string, label?: string) => void;
  onClearClipboardNow: () => void;
  onUpdateSettings: (patch: Partial<VaultSettings>) => void;
  onChangeMasterPin: (newPin: string) => Promise<void>;
  onConfigureDecoyPin: (decoyPin: string) => Promise<void>;
  onRemoveDecoy: () => void;
  onExportBackup: () => void;
  onImportBackup: (bundle: BackupBundle) => void;
  onWipeAll: () => void;
}

function maskValue(val: string): string {
  if (!val) return '••••••••';
  if (val.length <= 6) return '••••••';
  return `${val.slice(0, 2)}••••••••${val.slice(-2)}`;
}

export const VaultView: React.FC<VaultViewProps> = ({
  vaultMode,
  items,
  hasDecoyConfigured,
  settings,
  clipboardCountdown,
  clipboardLabel,
  availableUpdate,
  updateCheckResult,
  isCheckingUpdate = false,
  onCheckForUpdate,
  onDismissUpdate,
  onLock,
  onToggleTheme,
  onEditingChange,
  onSaveItem,
  onDeleteItem,
  onToggleFavorite,
  onCopySecret,
  onClearClipboardNow,
  onUpdateSettings,
  onChangeMasterPin,
  onConfigureDecoyPin,
  onRemoveDecoy,
  onExportBackup,
  onImportBackup,
  onWipeAll,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('vault');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [prefilledSecret, setPrefilledSecret] = useState<string | null>(null);

  // Restore draft modal automatically if an unsaved draft exists on mount
  useEffect(() => {
    try {
      const rawDraft = sessionStorage.getItem(MODAL_DRAFT_STORAGE_KEY);
      if (!rawDraft) return;
      const draft = JSON.parse(rawDraft) as {
        itemId?: string | null;
        title?: string;
        notes?: string;
        fields?: Array<{ value?: string }>;
      };
      const hasContent =
        Boolean(draft.title?.trim()) ||
        Boolean(draft.notes?.trim()) ||
        Boolean(draft.fields?.some((f) => f.value?.trim()));
      if (!hasContent) return;

      if (draft.itemId) {
        const match = items.find((i) => i.id === draft.itemId) ?? null;
        setEditingItem(match);
      } else {
        setEditingItem(null);
      }
      setPrefilledSecret(null);
      setModalOpen(true);
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onEditingChange?.(modalOpen);
  }, [modalOpen, onEditingChange]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.category?.trim()) set.add(item.category.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (selectedFilter === 'favorite' && !item.favorite) return false;
        if (
          selectedFilter !== 'all' &&
          selectedFilter !== 'favorite' &&
          item.category?.trim() !== selectedFilter
        ) {
          return false;
        }
        if (!q) return true;
        const inTitle = item.title.toLowerCase().includes(q);
        const inCategory = item.category?.toLowerCase().includes(q) ?? false;
        const inNotes = item.notes?.toLowerCase().includes(q) ?? false;
        const inFields = item.fields.some(
          (f) =>
            f.label.toLowerCase().includes(q) ||
            (!f.isSecret && f.value.toLowerCase().includes(q))
        );
        return inTitle || inCategory || inNotes || inFields;
      })
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [items, selectedFilter, search]);

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = (key: string, value: string, label: string) => {
    if (!value) return;
    onCopySecret(value, label);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 1500);
  };

  const openNewModal = (prefill?: string) => {
    setEditingItem(null);
    setPrefilledSecret(prefill ?? null);
    setModalOpen(true);
  };

  const openEditModal = (item: VaultItem) => {
    setEditingItem(item);
    setPrefilledSecret(null);
    setModalOpen(true);
  };

  return (
    <div className="min-h-[100dvh] bg-white dark:bg-[#0D0F12] text-[#111318] dark:text-[#F4F5F7] flex flex-col">
      {/* Non-overlapping Responsive Header */}
      <header className="pt-safe sticky top-0 z-30 bg-white/95 dark:bg-[#0D0F12]/95 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6 min-w-0 flex-1 overflow-hidden">
            <span className="text-base sm:text-xl font-semibold tracking-tight text-[#111318] dark:text-[#F4F5F7] truncate">
              {vaultMode === 'decoy' ? 'Catatan' : 'Data Penting'}
            </span>

            <nav className="hidden lg:flex items-center gap-1.5 shrink-0">
              {[
                { id: 'vault' as const, label: 'Semua Data' },
                { id: 'generator' as const, label: 'Generator' },
                { id: 'settings' as const, label: 'Pengaturan' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[42px] px-4 rounded-xl text-sm sm:text-base font-medium transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-[#F4F5F7] dark:bg-[#171A20] text-[#111318] dark:text-[#F4F5F7]'
                      : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              title={settings.theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Ubah Tema"
              className="min-h-[42px] min-w-[42px] rounded-2xl flex items-center justify-center text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openNewModal()}
              className="min-h-[42px] px-3.5 sm:px-5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-sm sm:text-base font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Tambah</span>
            </button>

            <button
              type="button"
              onClick={onLock}
              title="Kunci & Kembali ke Kalkulator"
              aria-label="Kunci Brankas"
              className="min-h-[42px] min-w-[42px] sm:px-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#171A20] hover:bg-[#E7E9EE] dark:hover:bg-[#22262F] text-[#111318] dark:text-[#F4F5F7] text-sm sm:text-base font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Kunci</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Spacious Workspace */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-6 pb-24 lg:pb-12">
        {availableUpdate && (
          <div className="mb-6 bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <ArrowDownToLine className="w-5 h-5 shrink-0 mt-0.5 text-[#111318] dark:text-[#F4F5F7]" />
              <div className="min-w-0">
                <p className="text-base font-semibold text-[#111318] dark:text-[#F4F5F7]">
                  Versi terbaru v{availableUpdate.latestVersion} tersedia
                </p>
                {availableUpdate.notes && (
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 line-clamp-2">
                    {availableUpdate.notes}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {onDismissUpdate && (
                <button
                  type="button"
                  onClick={onDismissUpdate}
                  className="min-h-[42px] px-4 rounded-2xl bg-white dark:bg-[#0D0F12] text-[#555B66] dark:text-[#9CA3AF] text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  <span>Nanti</span>
                </button>
              )}
              <a
                href={availableUpdate.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Unduh APK</span>
              </a>
            </div>
          </div>
        )}

        {activeTab === 'vault' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative flex items-center flex-1 max-w-xl">
                <Search className="w-5 h-5 text-[#8A919E] absolute left-4 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari judul, parameter, atau catatan..."
                  className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#171A20] text-base text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none focus:bg-[#ECEEF2] dark:focus:bg-[#1D2129]"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
                <button
                  type="button"
                  onClick={() => setSelectedFilter('all')}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedFilter === 'all'
                      ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                      : 'bg-[#F4F5F7] dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  Semua ({items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFilter('favorite')}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedFilter === 'favorite'
                      ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                      : 'bg-[#F4F5F7] dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  Favorit ({items.filter((i) => i.favorite).length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedFilter(cat)}
                    className={`min-h-[42px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                      selectedFilter === cat
                        ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                        : 'bg-[#F4F5F7] dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-10 sm:p-12 text-center">
                <h3 className="text-lg sm:text-xl font-semibold text-[#111318] dark:text-[#F4F5F7]">
                  {search ? 'Tidak ada data yang cocok' : 'Belum ada data tersimpan'}
                </h3>
                <p className="text-base text-[#6B7280] dark:text-[#9CA3AF] mt-2 max-w-md mx-auto leading-relaxed">
                  {search
                    ? 'Coba kata kunci lain untuk mencari data Anda.'
                    : 'Simpan akun, password, PIN, lisensi, token, atau catatan penting dengan parameter fleksibel yang bisa disalin dalam satu ketukan.'}
                </p>
                {!search && (
                  <button
                    type="button"
                    onClick={() => openNewModal()}
                    className="mt-6 min-h-[48px] px-6 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white text-white dark:text-[#111318] text-base font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Tambah Data Pertama</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredItems.map((item) => {
                  const titleCopyId = `${item.id}-title`;
                  const notesCopyId = `${item.id}-notes`;

                  return (
                    <article
                      key={item.id}
                      className="bg-[#F4F5F7] dark:bg-[#171A20] rounded-3xl p-5 sm:p-6 flex flex-col gap-4"
                    >
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(titleCopyId, item.title, 'Judul')}
                          title="Ketuk untuk menyalin judul"
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-semibold text-[#111318] dark:text-[#F4F5F7] truncate">
                              {item.title}
                            </h3>
                            {copiedKey === titleCopyId && (
                              <span className="text-xs font-medium text-[#555B66] dark:text-[#9CA3AF] shrink-0">
                                Disalin
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                            <span>{item.fields.length} parameter</span>
                            {item.category && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{item.category}</span>
                              </>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0 -mr-1 -mt-1">
                          <button
                            type="button"
                            onClick={() => void onToggleFavorite(item.id)}
                            aria-label="Favorit"
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#555B66] dark:text-[#9CA3AF] hover:bg-white dark:hover:bg-[#0D0F12] transition-colors"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                item.favorite
                                  ? 'fill-[#111318] dark:fill-[#F4F5F7] text-[#111318] dark:text-[#F4F5F7]'
                                  : ''
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label="Edit Data"
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#555B66] dark:text-[#9CA3AF] hover:bg-white dark:hover:bg-[#0D0F12] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
                          >
                            <Edit3 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      {/* Single Unified Surface Containing All Parameters & Notes */}
                      {(item.fields.length > 0 || item.notes) && (
                        <div className="rounded-2xl bg-white dark:bg-[#0D0F12] p-4 space-y-4">
                          {item.fields.map((field) => {
                            const rowKey = `${item.id}-${field.id}`;
                            const isRevealed = !field.isSecret || !!revealedKeys[rowKey];
                            const isCopied = copiedKey === rowKey;

                            return (
                              <div
                                key={field.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleCopy(rowKey, field.value, field.label)}
                                  className="flex-1 min-w-0 text-left py-0.5"
                                  title={`Ketuk untuk menyalin ${field.label}`}
                                >
                                  <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                                    <span className="truncate">{field.label}</span>
                                    {isCopied && (
                                      <span className="text-[#111318] dark:text-[#F4F5F7] font-semibold shrink-0">
                                        · Tersalin
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-base sm:text-lg font-medium text-[#111318] dark:text-[#F4F5F7] truncate mt-0.5">
                                    {isRevealed ? field.value || '—' : maskValue(field.value)}
                                  </div>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  {field.isSecret && (
                                    <button
                                      type="button"
                                      onClick={() => toggleReveal(rowKey)}
                                      aria-label={isRevealed ? 'Sembunyikan' : 'Lihat'}
                                      className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
                                    >
                                      {isRevealed ? (
                                        <EyeOff className="w-5 h-5" />
                                      ) : (
                                        <Eye className="w-5 h-5" />
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(rowKey, field.value, field.label)}
                                    aria-label={`Salin ${field.label}`}
                                    className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#171A20] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
                                  >
                                    {isCopied ? (
                                      <Check className="w-5 h-5 text-[#111318] dark:text-[#F4F5F7]" />
                                    ) : (
                                      <Copy className="w-5 h-5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}

                          {item.notes && (
                            <button
                              type="button"
                              onClick={() => handleCopy(notesCopyId, item.notes || '', 'Catatan')}
                              className="w-full text-left pt-1 flex items-start justify-between gap-2 group"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="text-xs sm:text-sm font-medium text-[#6B7280] dark:text-[#9CA3AF] block">
                                  Catatan {copiedKey === notesCopyId ? '· Tersalin' : ''}
                                </span>
                                <p className="text-sm sm:text-base text-[#374151] dark:text-[#D1D5DB] mt-0.5 whitespace-pre-wrap break-words line-clamp-3">
                                  {item.notes}
                                </p>
                              </div>
                              <Copy className="w-4 h-4 text-[#8A919E] shrink-0 mt-1" />
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'generator' && (
          <SecretGeneratorPanel
            onCopySecret={onCopySecret}
            onSaveToVault={(value) => openNewModal(value)}
          />
        )}

        {activeTab === 'settings' && (
          <VaultSettingsPanel
            vaultMode={vaultMode}
            hasDecoyConfigured={hasDecoyConfigured}
            settings={settings}
            updateInfo={updateCheckResult?.info ?? availableUpdate}
            updateCheckResult={updateCheckResult}
            isCheckingUpdate={isCheckingUpdate}
            onCheckForUpdate={onCheckForUpdate}
            onUpdateSettings={onUpdateSettings}
            onChangeMasterPin={onChangeMasterPin}
            onConfigureDecoyPin={onConfigureDecoyPin}
            onRemoveDecoy={onRemoveDecoy}
            onExportBackup={onExportBackup}
            onImportBackup={onImportBackup}
            onWipeAll={onWipeAll}
          />
        )}
      </main>

      {clipboardCountdown !== null && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-auto z-40 flex items-center justify-between gap-4 px-5 py-3.5 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318] shadow-xl text-sm font-medium">
          <span>
            {clipboardLabel} disalin · Clipboard dibersihkan dalam{' '}
            <strong className="tabular-nums">{clipboardCountdown}s</strong>
          </span>
          <button
            type="button"
            onClick={onClearClipboardNow}
            className="underline font-semibold shrink-0"
          >
            Hapus Sekarang
          </button>
        </div>
      )}

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0D0F12]/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-3 items-center h-16">
          {[
            { id: 'vault' as const, label: 'Data', icon: Vault },
            { id: 'generator' as const, label: 'Generator', icon: Sparkles },
            { id: 'settings' as const, label: 'Pengaturan', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${
                  active
                    ? 'text-[#111318] dark:text-[#F4F5F7]'
                    : 'text-[#8A919E] dark:text-[#6B7280]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs font-medium tracking-tight mt-0.5">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <VaultItemModal
        isOpen={modalOpen}
        initialItem={editingItem}
        prefilledSecret={prefilledSecret}
        onClose={() => setModalOpen(false)}
        onSave={onSaveItem}
        onDelete={onDeleteItem}
        onCopySecret={onCopySecret}
      />
    </div>
  );
};
