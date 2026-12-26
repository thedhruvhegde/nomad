# Release guide

Never paste keys into chat or commit them.

## Done
- **Supabase:** schema, sign-in and routing function are live. `npm run deploy:backend` applies later changes; `npm run test:live` checks it.
- **Expo:** project `@thedhruvhegde/nomad`, with its production variables set.
- **Listing:** `store.config.json` holds the name, subtitle, description, keywords, categories, age rating and screenshots.

## 1. App Store Connect (once)
1. [Identifiers](https://developer.apple.com/account/resources/identifiers): register `com.nomadstudy.app` with Sign in with Apple and Push Notifications.
2. [Apps](https://appstoreconnect.apple.com/apps), New App: iOS, name `Nomad: Study Timer Road Trip`, English (U.S.), that bundle ID, SKU `nomad-ios`.
3. App Information shows the numeric Apple ID. It goes in `eas.json` as `submit.production.ios.ascAppId`.

## 2. Signing (once, on your own computer)

    git clone https://github.com/thedhruvhegde/nomad && cd nomad && npm install
    npx eas-cli login
    npx eas-cli credentials --platform ios

Choose `production`, sign in to Apple, then set up both the build credentials and an App Store Connect API key. Expo stores them, so later builds need no Apple login.

## 3. Website (once)
On GitHub: Settings, Pages, Deploy from a branch, `master`, `/docs`. Apple requires the privacy page to be live.

## 4. Ship

    npx eas-cli build --platform ios --profile production --auto-submit --non-interactive
    npx eas-cli metadata:push --non-interactive

Add yourself under TestFlight, Internal Testing. In App Store Connect, fill in App Review contact details and App Privacy (answers in `store/app-store.md`).

## App blocking (start now, it is slow)
Request [Family Controls (Distribution)](https://developer.apple.com/contact/request/family-controls-distribution) for `com.nomadstudy.app` and the same ID ending in `.ActivityMonitorExtension`, `.ShieldAction` and `.ShieldConfiguration`. Blocking stays out of the app until all four are approved. Then set `NOMAD_SCREEN_TIME=1`, rerun `eas credentials` and build.

## Before the public launch
- Sign-in is Apple only. Email accounts stay off until there is an email sender and a password reset.
- The public OSRM server has no uptime promise. Host your own and set `OSRM_URL` on the function if usage grows.
- Read the `reports` table regularly; Apple expects reports to be handled.
