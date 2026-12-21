# Launch checklist

Everything in the repo is ready up to the steps that need your accounts. Nothing has been submitted, bought or published.

## 1. Name and domain (you)
- [ ] Check "Porchlight" for trademarks in your markets and that the store name "Porchlight: Couples Questions" is free in App Store Connect and Play Console.
- [ ] Buy a domain (for example porchlight.app, or porchlightcouples.com if taken). Then replace `https://porchlight.app` in `src/config/links.ts` and `site/`, and `hello@porchlight.app` with a real inbox.

## 2. Sync server (Cloudflare, free plan)
```bash
cd server && npm install
npx wrangler login
npx wrangler d1 create porchlight        # paste the id into wrangler.toml
npx wrangler d1 execute porchlight --remote --file=schema.sql
npx wrangler secret put REVENUECAT_SECRET_KEY   # RevenueCat secret API key (v1), from step 4
npx wrangler deploy                      # prints https://porchlight-api.<you>.workers.dev
```
- [ ] Put that URL in `eas.json` as `EXPO_PUBLIC_API_URL` (preview and production).
- [ ] Optional: add a Cloudflare rate-limiting rule on `/v1/signup` and `/v1/join`.

## 3. Expo / EAS
- [ ] `npx eas login`, then `npx eas init` (writes the projectId into app.json; push notifications need it).
- [ ] iOS push: `npx eas credentials` → create an APNs key. Android push: add a Firebase project, download `google-services.json`, set `"googleServicesFile": "./google-services.json"` under `android` in app.json, and upload the FCM V1 key in EAS credentials.

## 4. Store products and RevenueCat
App Store Connect and Play Console:
- [ ] Create the app with bundle/package id `app.porchlight.couples`.
- [ ] Subscription group "Porchlight Plus": `porchlight_plus_yearly` ($39.99/year, introductory offer: 7-day free trial), `porchlight_plus_weekly` ($4.99/week). Non-consumable / one-time product `porchlight_plus_lifetime` ($79.99).
- [ ] Family Sharing: leave off (the plan already covers the partner through Porchlight itself).

RevenueCat:
- [ ] Project "Porchlight", add the iOS and Android apps, import the three products.
- [ ] Entitlement **`plus`** with all three products attached.
- [ ] Offering `default` (current) with packages `$rc_annual`, `$rc_weekly`, `$rc_lifetime`.
- [ ] Copy the public SDK keys into `eas.json` (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`) and the secret v1 key into the Worker (step 2).

## 5. Build and test on your phones
- [ ] `npx eas build --profile preview --platform all`, install on two phones, link with a code, answer, reveal, nudge (needs push set up), buy Plus with a sandbox/test account and check it unlocks on BOTH phones.
- [ ] Restore purchases on a fresh install. Delete my data. Unlink.

## 6. Listings
- [ ] Copy from `docs/STORE_LISTING.md`. Screenshots in `store/app-store/` and `store/google-play/`, feature graphic and 512 icon in `store/google-play/`.
- [ ] Host `site/` (Cloudflare Pages, free) and fill the privacy policy and support URLs. Fill the [DATE] and [COMPANY] placeholders in `site/privacy.html` and `site/terms.html` and have them reviewed.
- [ ] App privacy answers and age rating: see `docs/STORE_LISTING.md`.
- [ ] Review note for Apple: "Answers are only visible to the one partner the user links with by code. Users can unlink or delete all data in Settings." (Apple may still ask for report/block tools for user content; a "Report a problem" email link is in Settings → Contact us.)

## 7. Submit
- [ ] `npx eas build --profile production --platform all` then `npx eas submit`.

## 8. Grow (free)
- [ ] Follow `docs/GROWTH_PLAN.md` and `marketing/slideshows.md`. Start with 2-3 genuine TikTok/Instagram accounts, 2-3 slideshows a day, and track hooks in the sheet described there.
