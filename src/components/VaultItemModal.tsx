import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Star,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { normalizeVaultItem } from '../lib/vaultStorage';
import type { VaultField, VaultItem } from '../types/vault';

export const MODAL_DRAFT_STORAGE_KEY = 'calc_modal_draft_v1';

interface ModalDraft {
  itemId: string | null;
  title: string;
  category: string;
  fields: VaultField[];
  notes: string;
  favorite: boolean;
}

interface VaultItemModalProps {
  isOpen: boolean;
  initialItem: VaultItem | null;
  prefilledSecret?: string | null;
  onClose: () => void;
  onSave: (item: VaultItem) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onCopySecret: (value: string, label?: string) => void;
}

const SUGGESTED_LABELS = ['Username', 'Password', 'PIN', 'Token / Key', 'URL / Tautan', 'Nomor ID'];

function clearDraft() {
  try {
    sessionStorage.removeItem(MODAL_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export const VaultItemModal: React.FC<VaultItemModalProps> = ({
  isOpen,
  initialItem,
  prefilledSecret,
  onClose,
  onSave,
  onDelete,
  onCopySecret,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [fields, setFields] = useState<VaultField[]>([]);
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(false);

  const [revealedFields, setRevealedFields] = useState<Record<string, boolean>>({});
  const [copiedFieldId, setCopiedFieldId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setHydrated(false);
      return;
    }
    setConfirmDelete(false);
    setRevealedFields({});
    setCopiedFieldId(null);

    // Restore unsaved draft if matching current target
    try {
      const rawDraft = sessionStorage.getItem(MODAL_DRAFT_STORAGE_KEY);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as ModalDraft;
        const targetId = initialItem?.id ?? null;
        if (draft.itemId === targetId && (draft.title || draft.notes || draft.fields.some((f) => f.value))) {
          setTitle(draft.title);
          setCategory(draft.category);
          setFields(draft.fields);
          setNotes(draft.notes);
          setFavorite(draft.favorite);
          setHydrated(true);
          return;
        }
      }
    } catch {
      // ignore invalid draft
    }

    if (initialItem) {
      const normalized = normalizeVaultItem(initialItem);
      setTitle(normalized.title);
      setCategory(normalized.category ?? '');
      setFields(
        normalized.fields.length > 0
          ? normalized.fields.map((f) => ({ ...f }))
          : [
              {
                id: crypto.randomUUID(),
                label: 'Data Utama',
                value: '',
                isSecret: true,
              },
            ]
      );
      setNotes(normalized.notes ?? '');
      setFavorite(normalized.favorite);
    } else {
      setTitle('');
      setCategory('');
      setFields(
        prefilledSecret
          ? [
              {
                id: crypto.randomUUID(),
                label: 'Nilai Rahasia',
                value: prefilledSecret,
                isSecret: true,
              },
            ]
          : [
              {
                id: crypto.randomUUID(),
                label: 'Username / ID',
                value: '',
                isSecret: false,
              },
              {
                id: crypto.randomUUID(),
                label: 'Password / Kunci',
                value: '',
                isSecret: true,
              },
            ]
      );
      setNotes('');
      setFavorite(false);
    }
    setHydrated(true);
  }, [isOpen, initialItem, prefilledSecret]);

  // Persist draft continuously while open
  useEffect(() => {
    if (!isOpen || !hydrated) return;
    try {
      const draft: ModalDraft = {
        itemId: initialItem?.id ?? null,
        title,
        category,
        fields,
        notes,
        favorite,
      };
      sessionStorage.setItem(MODAL_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota errors
    }
  }, [isOpen, hydrated, initialItem, title, category, fields, notes, favorite]);

  if (!isOpen) return null;

  const handleCloseDiscard = () => {
    clearDraft();
    onClose();
  };

  const handleAddField = (presetLabel = '') => {
    const newId = crypto.randomUUID();
    setFields((prev) => [
      ...prev,
      {
        id: newId,
        label: presetLabel,
        value: '',
        isSecret: presetLabel === 'Password' || presetLabel === 'PIN' || presetLabel === 'Token / Key',
      },
    ]);
    setRevealedFields((prev) => ({ ...prev, [newId]: true }));
  };

  const handleFieldChange = (id: string, patch: Partial<VaultField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleRemoveField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleCopyValue = (id: string, value: string, label: string) => {
    if (!value) return;
    onCopySecret(value, label || 'Parameter');
    setCopiedFieldId(id);
    window.setTimeout(() => {
      setCopiedFieldId((cur) => (cur === id ? null : cur));
    }, 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const cleanedFields = fields
      .map((f, index) => ({
        ...f,
        label: f.label.trim() || `Parameter ${index + 1}`,
        value: f.value,
      }))
      .filter((f) => f.value.trim().length > 0 || f.label.trim().length > 0);

    setSaving(true);
    try {
      const now = Date.now();
      const item: VaultItem = {
        id: initialItem?.id ?? crypto.randomUUID(),
        title: title.trim(),
        category: category.trim() || undefined,
        fields: cleanedFields,
        notes: notes.trim() || undefined,
        favorite,
        createdAt: initialItem?.createdAt ?? now,
        updatedAt: now,
      };
      await onSave(item);
      clearDraft();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#171A20] shadow-2xl max-h-[92dvh] flex flex-col">
        <div className="w-10 h-1 bg-[#E2E5EA] dark:bg-[#2B303B] rounded-full mx-auto mt-3 sm:hidden shrink-0" />

        <div className="px-6 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-xl font-semibold text-[#111318] dark:text-[#F4F5F7]">
            {initialItem ? 'Edit Data Penting' : 'Simpan Data Baru'}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFavorite((f) => !f)}
              title="Tandai Favorit"
              aria-label="Tandai Favorit"
              className={`min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center transition-colors ${
                favorite
                  ? 'bg-[#F4F5F7] dark:bg-[#22262F] text-[#111318] dark:text-[#F4F5F7]'
                  : 'text-[#8A919E] hover:bg-[#F4F5F7] dark:hover:bg-[#22262F]'
              }`}
            >
              <Star
                className={`w-5 h-5 ${
                  favorite ? 'fill-[#111318] dark:fill-[#F4F5F7]' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={handleCloseDiscard}
              aria-label="Tutup"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-2xl flex items-center justify-center text-[#555B66] dark:text-[#9CA3AF] hover:bg-[#F4F5F7] dark:hover:bg-[#22262F]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 sm:px-8 py-4 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#555B66] dark:text-[#9CA3AF] mb-1.5">
                Judul Data
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Rekening Utama, Akun Email, Lisensi, Server"
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#0D0F12] text-base text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none focus:bg-[#ECEEF2] dark:focus:bg-[#12151B]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#555B66] dark:text-[#9CA3AF] mb-1.5">
                Label / Grup
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Keuangan, Kerja"
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#0D0F12] text-base text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none focus:bg-[#ECEEF2] dark:focus:bg-[#12151B]"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#555B66] dark:text-[#9CA3AF]">
                Parameter & Input ({fields.length})
              </span>
              <button
                type="button"
                onClick={() => handleAddField('')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#F4F5F7] dark:bg-[#22262F] hover:bg-[#E7E9EE] dark:hover:bg-[#2B303B] text-sm font-semibold text-[#111318] dark:text-[#F4F5F7] inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Input Baru</span>
              </button>
            </div>

            <div className="space-y-3">
              {fields.map((field, index) => {
                const isRevealed = !field.isSecret || !!revealedFields[field.id];
                return (
                  <div
                    key={field.id}
                    className="rounded-2xl bg-[#F4F5F7] dark:bg-[#0D0F12] p-3.5 sm:p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) =>
                          handleFieldChange(field.id, { label: e.target.value })
                        }
                        placeholder={`Nama Parameter ${index + 1} (misal: PIN, Token, Email)`}
                        className="flex-1 min-w-0 min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#171A20] text-sm font-medium text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none"
                      />

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleFieldChange(field.id, { isSecret: !field.isSecret })
                          }
                          title={
                            field.isSecret
                              ? 'Nilai disembunyikan secara default'
                              : 'Nilai tampil terbuka'
                          }
                          aria-label="Mode Sensor Nilai"
                          className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                            field.isSecret
                              ? 'bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318]'
                              : 'bg-white dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7]'
                          }`}
                        >
                          {field.isSecret ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <Unlock className="w-4 h-4" />
                          )}
                        </button>

                        {fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveField(field.id)}
                            aria-label="Hapus Parameter"
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-white dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-red-500 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="relative flex items-center gap-1.5">
                      <input
                        type={isRevealed ? 'text' : 'password'}
                        value={field.value}
                        onChange={(e) =>
                          handleFieldChange(field.id, { value: e.target.value })
                        }
                        placeholder="Masukkan isi atau nilai parameter..."
                        className="flex-1 min-w-0 min-h-[46px] px-4 rounded-xl bg-white dark:bg-[#171A20] text-base font-medium text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none"
                      />

                      {field.isSecret && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedFields((prev) => ({
                              ...prev,
                              [field.id]: !prev[field.id],
                            }))
                          }
                          aria-label={isRevealed ? 'Sembunyikan' : 'Lihat'}
                          className="min-h-[46px] min-w-[46px] rounded-xl bg-white dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7] flex items-center justify-center transition-colors shrink-0"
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
                        onClick={() =>
                          handleCopyValue(field.id, field.value, field.label)
                        }
                        aria-label="Salin nilai parameter"
                        className="min-h-[46px] min-w-[46px] rounded-xl bg-white dark:bg-[#171A20] text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7] flex items-center justify-center transition-colors shrink-0"
                      >
                        {copiedFieldId === field.id ? (
                          <Check className="w-5 h-5 text-[#111318] dark:text-[#F4F5F7]" />
                        ) : (
                          <Copy className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-[#8A919E] mr-1">Tambah cepat:</span>
              {SUGGESTED_LABELS.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleAddField(label)}
                  className="px-3 py-2 rounded-xl bg-[#F4F5F7] dark:bg-[#0D0F12] hover:bg-[#E7E9EE] dark:hover:bg-[#22262F] text-xs sm:text-sm font-medium text-[#555B66] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-[#F4F5F7] transition-colors"
                >
                  + {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#555B66] dark:text-[#9CA3AF] mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan bebas, instruksi pemulihan, atau detail lainnya..."
              className="w-full p-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#0D0F12] text-base text-[#111318] dark:text-[#F4F5F7] placeholder-[#8A919E] focus:outline-none focus:bg-[#ECEEF2] dark:focus:bg-[#12151B]"
            />
          </div>

          <div className="pt-2 pb-safe flex items-center justify-between gap-3">
            {initialItem && onDelete ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initialItem.id);
                    clearDraft();
                    onClose();
                  }}
                  className="min-h-[46px] px-4 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Konfirmasi Hapus</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[46px] px-3.5 rounded-2xl text-red-500 hover:bg-[#F4F5F7] dark:hover:bg-[#22262F] text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus</span>
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleCloseDiscard}
                className="min-h-[46px] px-5 rounded-2xl bg-[#F4F5F7] dark:bg-[#22262F] hover:bg-[#E7E9EE] dark:hover:bg-[#2B303B] text-base font-medium text-[#111318] dark:text-[#F4F5F7] transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[46px] px-6 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] hover:bg-[#232730] dark:hover:bg-white disabled:opacity-60 text-white dark:text-[#111318] text-base font-medium transition-colors"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
