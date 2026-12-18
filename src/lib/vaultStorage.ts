import type {
  CalcHistoryEntry,
  EncryptedSlot,
  VaultField,
  VaultItem,
  VaultSettings,
  VaultStorageSchema,
} from '../types/vault';

const VAULT_STORAGE_KEY = 'calc_engine_state_v1';
const CALC_HISTORY_KEY = 'calc_tape_history_v1';

export const DEFAULT_SETTINGS: VaultSettings = {
  autoLockMinutes: 5,
  clipboardClearSeconds: 30,
  lockOnBlur: false,
  requireEqualsToUnlock: true,
  theme: 'light',
  settingsVersion: 2,
};

export function normalizeVaultItem(item: VaultItem): VaultItem {
  if (Array.isArray(item.fields)) {
    return item;
  }

  const migratedFields: VaultField[] = [];
  if (item.username) {
    migratedFields.push({
      id: crypto.randomUUID(),
      label: 'Username / ID',
      value: item.username,
      isSecret: false,
    });
  }
  if (item.secretValue) {
    migratedFields.push({
      id: crypto.randomUUID(),
      label: item.type === 'note' ? 'Isi Utama' : 'Nilai Rahasia',
      value: item.secretValue,
      isSecret: item.type !== 'note',
    });
  }
  if (item.secondarySecret) {
    migratedFields.push({
      id: crypto.randomUUID(),
      label: 'Kode Tambahan',
      value: item.secondarySecret,
      isSecret: true,
    });
  }
  if (item.endpointOrUrl) {
    migratedFields.push({
      id: crypto.randomUUID(),
      label: 'Tautan / URL',
      value: item.endpointOrUrl,
      isSecret: false,
    });
  }

  return {
    id: item.id,
    title: item.title,
    category: item.provider || undefined,
    fields: migratedFields,
    notes: item.notes,
    favorite: item.favorite,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function loadVaultStorage(): VaultStorageSchema {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) {
      return {
        version: 1,
        primary: null,
        decoy: null,
        settings: DEFAULT_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<VaultStorageSchema>;
    const rawSettings = parsed.settings;
    const isLegacySettings = !rawSettings?.settingsVersion || rawSettings.settingsVersion < 2;
    const mergedSettings: VaultSettings = {
      ...DEFAULT_SETTINGS,
      ...(rawSettings ?? {}),
      ...(isLegacySettings ? { lockOnBlur: false, settingsVersion: 2 } : {}),
    };
    return {
      version: 1,
      primary: parsed.primary ?? null,
      decoy: parsed.decoy ?? null,
      settings: mergedSettings,
    };
  } catch {
    return {
      version: 1,
      primary: null,
      decoy: null,
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function saveVaultStorage(data: VaultStorageSchema): void {
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(data));
}

export function clearAllVaultStorage(): void {
  localStorage.removeItem(VAULT_STORAGE_KEY);
}

export function loadCalcHistory(): CalcHistoryEntry[] {
  try {
    const raw = localStorage.getItem(CALC_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCalcHistory(history: CalcHistoryEntry[]): void {
  localStorage.setItem(CALC_HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
}

export interface BackupBundle {
  format: 'kalkulator-encrypted-backup-v1';
  exportedAt: number;
  primary: EncryptedSlot | null;
  decoy: EncryptedSlot | null;
}

export function serializeBackupBundle(storage: VaultStorageSchema): string {
  const bundle: BackupBundle = {
    format: 'kalkulator-encrypted-backup-v1',
    exportedAt: Date.now(),
    primary: storage.primary,
    decoy: storage.decoy,
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseBackupBundle(raw: string): BackupBundle | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupBundle>;
    if (parsed.format !== 'kalkulator-encrypted-backup-v1') return null;
    if (!parsed.primary && !parsed.decoy) return null;
    return {
      format: 'kalkulator-encrypted-backup-v1',
      exportedAt: parsed.exportedAt || Date.now(),
      primary: parsed.primary ?? null,
      decoy: parsed.decoy ?? null,
    };
  } catch {
    return null;
  }
}

export function buildDefaultDecoyItems(): VaultItem[] {
  const now = Date.now();
  return [
    {
      id: crypto.randomUUID(),
      title: 'Catatan Belanja Bulanan',
      category: 'Pribadi',
      fields: [
        {
          id: crypto.randomUUID(),
          label: 'Daftar Kebutuhan',
          value: 'Beras 5kg, Minyak goreng, Kopi bubuk, Sabun cuci',
          isSecret: false,
        },
        {
          id: crypto.randomUUID(),
          label: 'ID Pelanggan Listrik',
          value: '53829104721',
          isSecret: false,
        },
      ],
      notes: 'Catatan rutin bulanan',
      favorite: false,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 3,
    },
  ];
}
