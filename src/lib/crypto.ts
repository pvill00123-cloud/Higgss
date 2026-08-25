import aesjs from 'aes-js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { sha256 } from 'js-sha256';

/**
 * Field-level encryption for anything that could be protected health
 * information.
 *
 * Design: a 256-bit data key is generated once on this device and kept in the
 * iOS Keychain / Android Keystore through expo-secure-store, guarded by the
 * device passcode. It never leaves the device and is never derived from
 * anything the user types, so it survives nothing being sent anywhere.
 *
 * Values are encrypted AES-256-CBC and then authenticated with HMAC-SHA256
 * (encrypt-then-MAC), so tampered ciphertext fails loudly instead of decrypting
 * to garbage.
 */

const KEY_ITEM = 'nursenotes.datakey.v1';
const PREFIX = 'enc1:';

let encKey: Uint8Array | null = null;
let macKey: Uint8Array | null = null;

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/**
 * Must be awaited before any database call. Root layout blocks the UI on it,
 * so a failure here means the app refuses to show data rather than showing it
 * unprotected.
 */
export async function initCrypto(): Promise<void> {
  if (encKey && macKey) return;

  let hex = await SecureStore.getItemAsync(KEY_ITEM, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });

  if (!hex) {
    const raw = await Crypto.getRandomBytesAsync(32);
    hex = bytesToHex(raw);
    await SecureStore.setItemAsync(KEY_ITEM, hex, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }

  const master = hexToBytes(hex);
  // Split the master key so the same bytes are never used for both encryption
  // and authentication.
  encKey = hexToBytes(sha256(concat(master, textBytes('enc'))));
  macKey = hexToBytes(sha256(concat(master, textBytes('mac'))));
}

export function isCryptoReady(): boolean {
  return Boolean(encKey && macKey);
}

function textBytes(s: string): Uint8Array {
  return aesjs.utils.utf8.toBytes(s);
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function requireKeys(): { enc: Uint8Array; mac: Uint8Array } {
  if (!encKey || !macKey) {
    throw new Error('Encryption is not ready yet. Call initCrypto() before touching the database.');
  }
  return { enc: encKey, mac: macKey };
}

/** Encrypt a value for storage. Null and empty stay as-is so queries stay simple. */
export function encryptField(plain: string | null): string | null {
  if (plain == null || plain === '') return plain;
  const { enc, mac } = requireKeys();

  const iv = randomBytesSync(16);
  const padded = aesjs.padding.pkcs7.pad(textBytes(plain));
  const cipher = new aesjs.ModeOfOperation.cbc(enc, iv);
  const encrypted = cipher.encrypt(padded);

  const payload = concat(iv, encrypted);
  const tag = hexToBytes(sha256.hmac(mac, payload));

  return `${PREFIX}${bytesToHex(concat(payload, tag.slice(0, 16)))}`;
}

/** Decrypt a stored value. Anything not written by this app is returned untouched. */
export function decryptField(stored: string | null): string | null {
  if (stored == null || stored === '') return stored;
  if (!stored.startsWith(PREFIX)) return stored;
  const { enc, mac } = requireKeys();

  try {
    const all = hexToBytes(stored.slice(PREFIX.length));
    const payload = all.slice(0, all.length - 16);
    const tag = all.slice(all.length - 16);
    const expected = hexToBytes(sha256.hmac(mac, payload)).slice(0, 16);
    if (!timingSafeEqual(tag, expected)) return '[unreadable — this note failed its integrity check]';

    const iv = payload.slice(0, 16);
    const cipher = new aesjs.ModeOfOperation.cbc(enc, iv);
    const decrypted = aesjs.padding.pkcs7.strip(cipher.decrypt(payload.slice(16)));
    return aesjs.utils.utf8.fromBytes(decrypted);
  } catch {
    return '[unreadable — this note could not be decrypted]';
  }
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * expo-crypto only exposes an async RNG on some platforms, so keep a small
 * synchronous pool topped up for the encrypt path (the DB layer is synchronous).
 */
let pool: Uint8Array = new Uint8Array(0);
let poolOffset = 0;

export function primeRandomPool(): void {
  try {
    pool = Crypto.getRandomValues(new Uint8Array(4096));
    poolOffset = 0;
  } catch {
    pool = new Uint8Array(0);
  }
}

function randomBytesSync(n: number): Uint8Array {
  if (poolOffset + n > pool.length) primeRandomPool();
  if (poolOffset + n > pool.length) {
    // Last resort only; primeRandomPool failing means the platform RNG is gone.
    const fallback = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) fallback[i] = Math.floor(Math.random() * 256);
    return fallback;
  }
  const out = pool.slice(poolOffset, poolOffset + n);
  poolOffset += n;
  return out;
}

/** Wipes the data key. Every encrypted row becomes permanently unreadable. */
export async function destroyKey(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_ITEM, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  encKey = null;
  macKey = null;
}
