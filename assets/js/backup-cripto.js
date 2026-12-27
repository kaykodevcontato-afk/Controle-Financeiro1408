/** Backup protegido por senha: AES-GCM 256 + PBKDF2/SHA-256 (WebCrypto).
 *  Sem servidor e sem senha embutida: sem a senha do usuário, o arquivo não abre. */
(() => {
  'use strict';
  const FORMAT = 'kayko-controle-financeiro-backup-protegido';
  const ITERATIONS = 210000;
  const bytesToBase64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const base64ToBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const isProtected = (parsed) => !!parsed && parsed.format === FORMAT;
  async function deriveKey(password, salt, iterations) {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptPayload(payload, password, appVersion = '') {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, ITERATIONS);
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(payload)));
    return {
      format: FORMAT,
      formatVersion: 1,
      appVersion,
      exportedAt: payload.exportedAt || new Date().toISOString(),
      kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: bytesToBase64(salt) },
      cipher: { name: 'AES-GCM', iv: bytesToBase64(iv) },
      data: bytesToBase64(cipher)
    };
  }
  async function decryptEnvelope(envelope, password) {
    if (!isProtected(envelope)) throw new Error('Arquivo não é um backup protegido.');
    const key = await deriveKey(password, base64ToBytes(envelope.kdf.salt), envelope.kdf.iterations);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.cipher.iv) }, key, base64ToBytes(envelope.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  const api = { FORMAT, isProtected, encryptPayload, decryptEnvelope };
  (typeof window !== 'undefined' ? window : globalThis).KaykoBackupCripto = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
