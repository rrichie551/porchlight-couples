export async function notificationsAllowed() { return false; }
export async function askForNotifications() { return true; }
export async function pushToken() { return null; }
export async function setDailyReminder(_h: number | null, _n?: string | null) {}
export function onNotificationOpen(_cb: (d: Record<string, unknown>) => void) { return () => {}; }
