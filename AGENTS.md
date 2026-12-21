# Notes for coding agents
- Rules live in `shared/core.ts` and must stay identical for server and app. Add tests in `__tests__/core.test.ts` for any rule change.
- Never grant Plus from the app in store builds: purchases simulate only when `__DEV__` or `EXPO_PUBLIC_E2E=1`; the server checks RevenueCat.
- Every interactive element has a `testID`; Maestro (`.maestro/journey.yaml`) and the browser tests (`e2e/`) rely on them.
- Design: colors/fonts in `src/ui/theme.ts`, shared components in `src/ui/kit.tsx`. Keep one main action per screen.
- Run `npm run check` and `EXPO_PUBLIC_E2E=1 npm run e2e` before pushing.
