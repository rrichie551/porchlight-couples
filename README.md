# Porchlight

One question a day for couples. You and your partner each answer on your own; both answers are revealed once you've both replied. Modeled on Flame (Starter Story video 050), with its own name, look and question library.

- **App:** Expo SDK 58 / React Native (iOS, Android, plus a web preview used for tests and screenshots).
- **Sync server:** a Cloudflare Worker with a D1 (SQLite) database, in `server/`.
- **Shared rules:** `shared/` holds the logic both use: partner linking with 6-letter codes, the daily question, hidden-until-both-answered reveal, streaks, nudges, hearts, packs and history limits. The question library (400 daily + 10 packs × 30) is `shared/content/questions.json`.
- **Payments:** RevenueCat (`react-native-purchases`), entitlement `plus`. One purchase covers both partners: the server asks RevenueCat directly, it never trusts the app.

## Free vs Plus

| Free forever | Porchlight Plus |
|---|---|
| The daily question, reveal, streaks, nudges, hearts | All 300 pack questions in 10 packs |
| 1 sample question per pack | Full history (free shows the last 7 days) |
| Last 7 days of history | Covers both partners |

Plans: Yearly $39.99 with a 7-day free trial (selected by default), Weekly $4.99, Lifetime $79.99. Prices come from the stores at runtime.

Where the paywall shows: a locked pack question, the locked part of history, the "Get Plus" chip on Explore, a card under the first reveal, and Settings. It never interrupts answering.

## Run it

```bash
npm install
npm run web            # web preview; add ?demo=today-revealed (see src/demo.web.ts for all screens)
npm start              # Expo dev server for a development build
```

Without `EXPO_PUBLIC_API_URL`, development builds run the rules on the device with a stand-in partner "Sam" who joins with your code and answers a few seconds after you. Store builds must set the API URL (see `eas.json`).

## Tests

```bash
npm run check          # TypeScript + jest: shared rules, the Worker over real SQLite, the stand-in partner
EXPO_PUBLIC_E2E=1 npm run e2e   # web build, 16-step journey in a real browser, 198 layout checks on 11 phone/tablet sizes
```

GitHub Actions (`.github/workflows/test.yml`) runs all of the above, builds a release APK, runs the journey (`.maestro/journey.yaml`) on three Android emulators, and builds for the iOS simulator and runs it on iPhone SE, iPhone 16 Pro Max and iPad Pro. Screenshots land on the `ci-results` branch.

## Store assets

- Icon, adaptive icon, splash, notification icon: `node e2e/render-brand.mjs $(pwd)` from `brand/logo.svg`.
- Store screenshots (App Store 6.9" + 13" iPad, Google Play phone + tablet) and the feature graphic: `node e2e/store-shots.mjs dist-web $(pwd)` after `npm run export:web`.
- Listing copy: `docs/STORE_LISTING.md`. Growth plan: `docs/GROWTH_PLAN.md`, `marketing/`.
- Website with privacy and terms drafts: `site/`.

Launch steps: `docs/LAUNCH_CHECKLIST.md`.
