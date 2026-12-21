// Replace with the real site once it's hosted (see docs/LAUNCH_CHECKLIST.md).
export const SITE = 'https://porchlight.app';
export const links = {
  privacy: `${SITE}/privacy`,
  terms: `${SITE}/terms`,
  support: 'mailto:hello@porchlight.app',
  appStore: 'https://apps.apple.com/app/idREPLACE',
  playStore: 'https://play.google.com/store/apps/details?id=app.porchlight.couples',
  invite: (code: string) => `${SITE}/join?code=${code}`,
};
