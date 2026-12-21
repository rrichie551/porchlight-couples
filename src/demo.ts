import type { Demo } from './state/AppContext';
// Native builds never use preview data.
export async function loadDemo(): Promise<Demo | null> { return null; }
