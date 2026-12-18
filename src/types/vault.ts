export interface VaultField {
  id: string;
  label: string;
  value: string;
  isSecret: boolean;
}

export interface VaultItem {
  id: string;
  title: string;
  category?: string;
  fields: VaultField[];
  notes?: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  // Optional legacy fields for backward compatibility on stored items
  type?: string;
  provider?: string;
  secretValue?: string;
  secondarySecret?: string;
  username?: string;
  endpointOrUrl?: string;
}

export interface VaultSettings {
  autoLockMinutes: 0 | 1 | 2 | 5 | 15;
  clipboardClearSeconds: 0 | 15 | 30 | 60;
  lockOnBlur: boolean;
  requireEqualsToUnlock: boolean;
  theme: 'dark' | 'light';
  settingsVersion?: number;
}

export interface EncryptedSlot {
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: number;
}

export interface VaultStorageSchema {
  version: 1;
  primary: EncryptedSlot | null;
  decoy: EncryptedSlot | null;
  settings: VaultSettings;
}

export interface CalcHistoryEntry {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
}

export type VaultMode = 'primary' | 'decoy';
