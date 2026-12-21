// Web Crypto for the shared core (Node has it; some jest environments hide it).
const { webcrypto } = require('node:crypto');
if (!globalThis.crypto || !globalThis.crypto.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
