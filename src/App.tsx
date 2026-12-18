/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CalculatorView } from './components/CalculatorView';
import { VaultView } from './components/VaultView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  checkForAppUpdate,
  getDismissedUpdateVersion,
  setDismissedUpdateVersion,
  type AppUpdateInfo,
  type UpdateCheckResult,
} from './lib/appUpdater';
import {
  createEncryptedSlot,
  encryptVaultItems,
  unlockEncryptedSlot,
} from './lib/crypto';
import {
  buildDefaultDecoyItems,
  clearAllVaultStorage,
  loadCalcHistory,
  loadVaultStorage,
  normalizeVaultItem,
  saveCalcHistory,
  saveVaultStorage,
  serializeBackupBundle,
  type BackupBundle,
} from './lib/vaultStorage';
import type {
  CalcHistoryEntry,
  VaultItem,
  VaultMode,
  VaultSettings,
  VaultStorageSchema,
} from './types/vault';

interface ActiveSession {
  mode: VaultMode;
  key: CryptoKey;
  salt: string;
  items: VaultItem[];
}

const DEFAULT_VAULT_PIN = '0000';

export default function App() {
  const [storage, setStorage] = useState<VaultStorageSchema>(() => loadVaultStorage());
  const [calcHistory, setCalcHistory] = useState<CalcHistoryEntry[]>(() => loadCalcHistory());
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [isEditingModal, setIsEditingModal] = useState<boolean>(false);

  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [updateCheckResult, setUpdateCheckResult] = useState<UpdateCheckResult | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(() =>
    getDismissedUpdateVersion()
  );

  const [clipboardCountdown, setClipboardCountdown] = useState<number | null>(null);
  const [clipboardLabel, setClipboardLabel] = useState<string>('Data');
  const clipboardTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const defaultInitPromiseRef = useRef<Promise<VaultStorageSchema> | null>(null);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    const root = document.documentElement;
    if (storage.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        storage.settings.theme === 'dark' ? '#0D0F12' : '#FFFFFF'
      );
    }
  }, [storage.settings.theme]);

  const lockVault = useCallback(() => {
    setIsEditingModal(false);
    setSession(null);
  }, []);

  useEffect(() => {
    if (!session || !storage.settings.lockOnBlur || isEditingModal) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        lockVault();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [session, storage.settings.lockOnBlur, isEditingModal, lockVault]);

  useEffect(() => {
    if (!session || storage.settings.autoLockMinutes === 0 || isEditingModal) return;

    const timeoutMs = storage.settings.autoLockMinutes * 60 * 1000;
    const resetTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        lockVault();
      }, timeoutMs);
    };

    resetTimer();
    const events = ['pointerdown', 'keydown', 'scroll', 'input'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [session, storage.settings.autoLockMinutes, isEditingModal, lockVault]);

  useEffect(() => {
    return () => {
      if (clipboardTimerRef.current) window.clearInterval(clipboardTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!navigator.onLine) return;
    const timer = window.setTimeout(() => {
      void checkForAppUpdate().then((res) => {
        setUpdateCheckResult(res);
        if (res.status === 'update-available' && res.info) {
          setUpdateInfo(res.info);
        }
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const handleCheckForUpdate = useCallback(async () => {
    setIsCheckingUpdate(true);
    const res = await checkForAppUpdate();
    setUpdateCheckResult(res);
    if (res.info) {
      setUpdateInfo(res.info);
      if (res.info.hasUpdate) {
        setDismissedVersion(null);
      }
    }
    setIsCheckingUpdate(false);
  }, []);

  const handleDismissUpdate = useCallback(() => {
    if (!updateInfo) return;
    setDismissedUpdateVersion(updateInfo.latestVersion);
    setDismissedVersion(updateInfo.latestVersion);
  }, [updateInfo]);

  const visibleUpdateBanner =
    updateInfo && updateInfo.hasUpdate && dismissedVersion !== updateInfo.latestVersion
      ? updateInfo
      : null;

  const persistStorage = useCallback((next: VaultStorageSchema) => {
    setStorage(next);
    saveVaultStorage(next);
  }, []);

  const ensureDefaultVaultInitialized = useCallback(
    async (baseStorage: VaultStorageSchema): Promise<VaultStorageSchema> => {
      if (baseStorage.primary) return baseStorage;
      if (!defaultInitPromiseRef.current) {
        defaultInitPromiseRef.current = createEncryptedSlot(DEFAULT_VAULT_PIN, []).then(
          ({ slot }) => {
            const initialized: VaultStorageSchema = {
              ...baseStorage,
              primary: slot,
            };
            persistStorage(initialized);
            defaultInitPromiseRef.current = null;
            return initialized;
          }
        );
      }
      return defaultInitPromiseRef.current;
    },
    [persistStorage]
  );

  useEffect(() => {
    if (!storage.primary) {
      void ensureDefaultVaultInitialized(storage);
    }
  }, [storage, ensureDefaultVaultInitialized]);

  const handleAttemptUnlock = useCallback(
    async (pinCandidate: string): Promise<boolean> => {
      const currentStorage = storage.primary
        ? storage
        : await ensureDefaultVaultInitialized(storage);

      if (currentStorage.primary) {
        const res = await unlockEncryptedSlot(pinCandidate, currentStorage.primary);
        if (res) {
          setSession({
            mode: 'primary',
            key: res.key,
            salt: currentStorage.primary.salt,
            items: res.items.map(normalizeVaultItem),
          });
          return true;
        }
      }
      if (currentStorage.decoy) {
        const res = await unlockEncryptedSlot(pinCandidate, currentStorage.decoy);
        if (res) {
          setSession({
            mode: 'decoy',
            key: res.key,
            salt: currentStorage.decoy.salt,
            items: res.items.map(normalizeVaultItem),
          });
          return true;
        }
      }
      return false;
    },
    [storage, ensureDefaultVaultInitialized]
  );

  const persistSessionItems = async (nextItems: VaultItem[]) => {
    if (!session) return;
    const encryptedSlot = await encryptVaultItems(session.key, session.salt, nextItems);
    const nextStorage: VaultStorageSchema = {
      ...storage,
      primary: session.mode === 'primary' ? encryptedSlot : storage.primary,
      decoy: session.mode === 'decoy' ? encryptedSlot : storage.decoy,
    };
    persistStorage(nextStorage);
    setSession({ ...session, items: nextItems });
  };

  const handleSaveItem = async (item: VaultItem) => {
    if (!session) return;
    const exists = session.items.some((i) => i.id === item.id);
    const nextItems = exists
      ? session.items.map((i) => (i.id === item.id ? item : i))
      : [item, ...session.items];
    await persistSessionItems(nextItems);
  };

  const handleDeleteItem = async (id: string) => {
    if (!session) return;
    const nextItems = session.items.filter((i) => i.id !== id);
    await persistSessionItems(nextItems);
  };

  const handleToggleFavorite = async (id: string) => {
    if (!session) return;
    const nextItems = session.items.map((i) =>
      i.id === id ? { ...i, favorite: !i.favorite, updatedAt: Date.now() } : i
    );
    await persistSessionItems(nextItems);
  };

  const handleClearClipboardNow = useCallback(() => {
    if (clipboardTimerRef.current) {
      window.clearInterval(clipboardTimerRef.current);
      clipboardTimerRef.current = null;
    }
    setClipboardCountdown(null);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard.writeText(' ').catch(() => undefined);
    }
  }, []);

  const handleCopySecret = useCallback(
    (value: string, label = 'Data') => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        void navigator.clipboard.writeText(value);
      }
      const seconds = storage.settings.clipboardClearSeconds;
      if (clipboardTimerRef.current) {
        window.clearInterval(clipboardTimerRef.current);
        clipboardTimerRef.current = null;
      }
      if (seconds <= 0) {
        setClipboardCountdown(null);
        return;
      }

      setClipboardLabel(label);
      setClipboardCountdown(seconds);
      clipboardTimerRef.current = window.setInterval(() => {
        setClipboardCountdown((prev) => {
          if (prev === null || prev <= 1) {
            handleClearClipboardNow();
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [storage.settings.clipboardClearSeconds, handleClearClipboardNow]
  );

  const handleUpdateSettings = (patch: Partial<VaultSettings>) => {
    const nextStorage: VaultStorageSchema = {
      ...storage,
      settings: {
        ...storage.settings,
        ...patch,
      },
    };
    persistStorage(nextStorage);
  };

  const handleChangeMasterPin = async (newPin: string) => {
    if (!session) return;
    const { slot, key } = await createEncryptedSlot(newPin, session.items);
    const nextStorage: VaultStorageSchema = {
      ...storage,
      primary: session.mode === 'primary' ? slot : storage.primary,
      decoy: session.mode === 'decoy' ? slot : storage.decoy,
    };
    persistStorage(nextStorage);
    setSession({
      ...session,
      key,
      salt: slot.salt,
    });
  };

  const handleConfigureDecoyPin = async (decoyPin: string) => {
    const { slot } = await createEncryptedSlot(decoyPin, buildDefaultDecoyItems());
    const nextStorage: VaultStorageSchema = {
      ...storage,
      decoy: slot,
    };
    persistStorage(nextStorage);
  };

  const handleRemoveDecoy = () => {
    persistStorage({ ...storage, decoy: null });
  };

  const handleExportBackup = () => {
    const json = serializeBackupBundle(storage);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalkulator-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (bundle: BackupBundle) => {
    const nextStorage: VaultStorageSchema = {
      ...storage,
      primary: bundle.primary ?? storage.primary,
      decoy: bundle.decoy ?? storage.decoy,
    };
    persistStorage(nextStorage);
    lockVault();
  };

  const handleWipeAll = () => {
    clearAllVaultStorage();
    try {
      sessionStorage.removeItem('calc_modal_draft_v1');
    } catch {
      // ignore
    }
    defaultInitPromiseRef.current = null;
    const resetState: VaultStorageSchema = {
      version: 1,
      primary: null,
      decoy: null,
      settings: storage.settings,
    };
    setStorage(resetState);
    setIsEditingModal(false);
    setSession(null);
    void ensureDefaultVaultInitialized(resetState);
  };

  const handleAddCalcHistory = (entry: CalcHistoryEntry) => {
    const next = [entry, ...calcHistory].slice(0, 50);
    setCalcHistory(next);
    saveCalcHistory(next);
  };

  const handleClearCalcHistory = () => {
    setCalcHistory([]);
    saveCalcHistory([]);
  };

  return (
    <>
      {session ? (
        <VaultView
          vaultMode={session.mode}
          items={session.items}
          hasDecoyConfigured={!!storage.decoy}
          settings={storage.settings}
          clipboardCountdown={clipboardCountdown}
          clipboardLabel={clipboardLabel}
          availableUpdate={visibleUpdateBanner}
          updateCheckResult={updateCheckResult}
          isCheckingUpdate={isCheckingUpdate}
          onCheckForUpdate={() => void handleCheckForUpdate()}
          onDismissUpdate={handleDismissUpdate}
          onLock={lockVault}
          onSaveItem={handleSaveItem}
          onDeleteItem={handleDeleteItem}
          onToggleFavorite={handleToggleFavorite}
          onCopySecret={handleCopySecret}
          onClearClipboardNow={handleClearClipboardNow}
          onUpdateSettings={handleUpdateSettings}
          onChangeMasterPin={handleChangeMasterPin}
          onConfigureDecoyPin={handleConfigureDecoyPin}
          onRemoveDecoy={handleRemoveDecoy}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onWipeAll={handleWipeAll}
          onEditingChange={setIsEditingModal}
          onToggleTheme={() =>
            handleUpdateSettings({
              theme: storage.settings.theme === 'dark' ? 'light' : 'dark',
            })
          }
        />
      ) : (
        <CalculatorView
          requireEqualsToUnlock={storage.settings.requireEqualsToUnlock}
          theme={storage.settings.theme}
          onToggleTheme={() =>
            handleUpdateSettings({
              theme: storage.settings.theme === 'dark' ? 'light' : 'dark',
            })
          }
          history={calcHistory}
          onAddHistory={handleAddCalcHistory}
          onClearHistory={handleClearCalcHistory}
          onAttemptUnlock={handleAttemptUnlock}
          availableUpdate={visibleUpdateBanner}
          onDismissUpdate={handleDismissUpdate}
        />
      )}

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-2xl bg-[#111318] dark:bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-white dark:text-[#111318] shadow-lg">
          Mode Offline · Aplikasi tetap berjalan lokal
        </div>
      )}
    </>
  );
}
