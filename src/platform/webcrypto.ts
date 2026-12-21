// Hermes has no Web Crypto. The shared rules need getRandomValues and SHA-256 when they run on the
// device (development and CI test builds), so fill them in from expo-crypto. Store builds call the server.
import * as ExpoCrypto from 'expo-crypto';

const g = globalThis as { crypto?: Partial<Crypto> };
if (!g.crypto || !g.crypto.getRandomValues || !g.crypto.subtle) {
  const existing = g.crypto ?? {};
  g.crypto = {
    ...existing,
    getRandomValues: (<T extends ArrayBufferView | null>(arr: T) => ExpoCrypto.getRandomValues(arr as never) as T) as Crypto['getRandomValues'],
    subtle: {
      digest: async (algorithm: AlgorithmIdentifier, data: BufferSource) => {
        const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
        if (name.toUpperCase() !== 'SHA-256') throw new Error(`Unsupported digest ${name}`);
        return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data as never);
      },
    } as unknown as SubtleCrypto,
  };
}
