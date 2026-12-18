import type { EncryptedSlot, VaultItem } from '../types/vault';

const PBKDF2_ITERATIONS = 250_000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function generateSalt(length = 16): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

export function generateIv(): Uint8Array {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return bytes;
}

export async function deriveAesKey(pin: string, saltBase64: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const saltBytes = fromBase64(saltBase64);

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(saltBytes),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

interface EncryptedEnvelope {
  magic: 'KALK_VAULT_V1';
  items: VaultItem[];
}

export async function encryptVaultItems(
  key: CryptoKey,
  salt: string,
  items: VaultItem[]
): Promise<EncryptedSlot> {
  const iv = generateIv();
  const encoder = new TextEncoder();
  const envelope: EncryptedEnvelope = {
    magic: 'KALK_VAULT_V1',
    items,
  };
  const encoded = encoder.encode(JSON.stringify(envelope));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    encoded
  );

  return {
    salt,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
    updatedAt: Date.now(),
  };
}

export async function createEncryptedSlot(
  pin: string,
  items: VaultItem[]
): Promise<{ slot: EncryptedSlot; key: CryptoKey }> {
  const salt = generateSalt();
  const key = await deriveAesKey(pin, salt);
  const slot = await encryptVaultItems(key, salt, items);
  return { slot, key };
}

export async function unlockEncryptedSlot(
  pin: string,
  slot: EncryptedSlot
): Promise<{ items: VaultItem[]; key: CryptoKey } | null> {
  try {
    const key = await deriveAesKey(pin, slot.salt);
    const ivBytes = fromBase64(slot.iv);
    const cipherBytes = fromBase64(slot.ciphertext);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(ivBytes) },
      key,
      toArrayBuffer(cipherBytes)
    );
    const decoder = new TextDecoder();
    const parsed = JSON.parse(decoder.decode(decrypted)) as EncryptedEnvelope;
    if (parsed.magic !== 'KALK_VAULT_V1' || !Array.isArray(parsed.items)) {
      return null;
    }
    return { items: parsed.items, key };
  } catch {
    return null;
  }
}

export type GeneratorMode = 'password' | 'api_token' | 'hex';

export interface GeneratorOptions {
  mode: GeneratorMode;
  length: number;
  uppercase?: boolean;
  lowercase?: boolean;
  digits?: boolean;
  symbols?: boolean;
  prefix?: string;
}

export function generateSecureSecret(options: GeneratorOptions): string {
  if (options.mode === 'hex') {
    const byteCount = Math.max(8, Math.ceil(options.length / 2));
    const bytes = new Uint8Array(byteCount);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return (options.prefix || '') + hex.slice(0, options.length);
  }

  if (options.mode === 'api_token') {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    const token = sampleFromCharset(chars, options.length);
    return (options.prefix || 'sk_live_') + token;
  }

  let charset = '';
  if (options.uppercase !== false) charset += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  if (options.lowercase !== false) charset += 'abcdefghijkmnopqrstuvwxyz';
  if (options.digits !== false) charset += '23456789';
  if (options.symbols) charset += '!@#$%^&*-_=+?';

  if (!charset) {
    charset = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  }
  return sampleFromCharset(charset, options.length);
}

function sampleFromCharset(charset: string, length: number): string {
  const result: string[] = [];
  const maxValid = 256 - (256 % charset.length);
  const buf = new Uint8Array(length * 2);

  while (result.length < length) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && result.length < length; i++) {
      if (buf[i] < maxValid) {
        result.push(charset[buf[i] % charset.length]);
      }
    }
  }
  return result.join('');
}

export function evaluatePasswordStrength(secret: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  if (!secret) return { score: 0, label: 'Kosong' };
  let points = 0;
  if (secret.length >= 8) points++;
  if (secret.length >= 14) points++;
  if (/[a-z]/.test(secret) && /[A-Z]/.test(secret)) points++;
  if (/\d/.test(secret)) points++;
  if (/[^a-zA-Z0-9]/.test(secret)) points++;

  if (points <= 1) return { score: 1, label: 'Lemah' };
  if (points === 2) return { score: 2, label: 'Cukup' };
  if (points === 3 || points === 4) return { score: 3, label: 'Kuat' };
  return { score: 4, label: 'Sangat Kuat' };
}
