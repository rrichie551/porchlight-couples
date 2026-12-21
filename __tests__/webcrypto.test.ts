// The phone build has no Web Crypto: check the expo-crypto stand-in is enough for the shared rules.
import mockNodeCrypto from 'node:crypto';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomValues: (a: Uint8Array) => { mockNodeCrypto.randomFillSync(a); return a; },
  digest: async (_alg: string, data: Uint8Array) => { const b = mockNodeCrypto.createHash('sha256').update(data).digest(); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); },
}));

describe('on-device crypto stand-in', () => {
  const saved = globalThis.crypto;
  afterAll(() => Object.defineProperty(globalThis, 'crypto', { value: saved, configurable: true }));

  it('lets sign-up and invites work without Web Crypto', async () => {
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    require('../src/platform/webcrypto');
    expect(typeof globalThis.crypto.getRandomValues).toBe('function');
    const { Porchlight, sha256 } = require('../shared/core');
    const { MemoryStore } = require('../shared/store');
    expect(await sha256('abc')).toBe(mockNodeCrypto.createHash('sha256').update('abc').digest('base64url'));
    const core = new Porchlight({ store: new MemoryStore() });
    const s = await core.signup({ name: 'Ana', tz: 'UTC' });
    expect(await core.createInvite(await core.auth(s.token))).toMatch(/^[A-Z]{6}$/);
  });
});
