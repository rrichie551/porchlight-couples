export async function confirm(title: string, message: string, _action: string) {
  return typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(`${title}\n\n${message}`) : true;
}
