/* Login gate. The Gemini API key is stored ENCRYPTED (AES-GCM, key from PBKDF2) in js/vault.js.
   Without the username and password the key cannot be read from the repo. */
const Auth = (() => {
  const b64 = {
    enc: u8 => btoa(String.fromCharCode(...u8)),
    dec: s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  };
  const subtle = () => (globalThis.crypto || require('crypto').webcrypto).subtle;
  async function deriveKey(user, pass, salt, iter) {
    const base = await subtle().importKey('raw', new TextEncoder().encode(user.trim().toLowerCase() + ':' + pass), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encrypt(user, pass, plaintext, iter = 600000) {
    const salt = (globalThis.crypto || require('crypto').webcrypto).getRandomValues(new Uint8Array(16));
    const iv = (globalThis.crypto || require('crypto').webcrypto).getRandomValues(new Uint8Array(12));
    const key = await deriveKey(user, pass, salt, iter);
    const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext)));
    return { v: 1, iter, salt: b64.enc(salt), iv: b64.enc(iv), ct: b64.enc(ct) };
  }
  async function decrypt(user, pass, vault) {
    const key = await deriveKey(user, pass, b64.dec(vault.salt), vault.iter);
    const pt = await subtle().decrypt({ name: 'AES-GCM', iv: b64.dec(vault.iv) }, key, b64.dec(vault.ct)); // throws if wrong
    return new TextDecoder().decode(pt);
  }
  return { encrypt, decrypt };
})();
if (typeof module !== 'undefined') module.exports = Auth;
