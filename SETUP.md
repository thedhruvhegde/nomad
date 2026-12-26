# Setup: from this folder to TestFlight

Never paste keys into chat. Use the secure form Claude opens, or enter them on the service's own site.

## 1. Apple Developer Program ($99 a year)
The only required cost: TestFlight and the App Store need it. https://developer.apple.com/programs/enroll

## 2. Supabase (free)
1. https://supabase.com, New project, name it `nomad`, region East US.
2. Copy the project ref: the 20 letters in the project's URL.
3. https://supabase.com/dashboard/account/tokens, make a token named `nomad-deploy`.
4. `SUPABASE_PROJECT_REF=... npm run deploy:backend` applies the schema, turns on sign-in, deploys the routing function and prints two public values for step 3.

Free projects pause after a week with no traffic. Supabase's built-in email is only for testing, so accounts skip email confirmation for now. **Before a public launch, connect an email sender (such as Resend's free tier) and add password reset.** Sign in with Apple needs neither.

## 3. Expo (free)
1. Make an account at https://expo.dev and an access token named `nomad-deploy`.
2. `npx eas-cli init` creates the project. Put its id in `EAS_PROJECT_ID`.
3. In the project's Environment variables (production) add everything in `.env.example`.

## 4. App Store Connect
1. https://developer.apple.com/account/resources/identifiers: register `com.nomadstudy.app` with Sign in with Apple and Push Notifications. If it is taken, choose another and set `NOMAD_BUNDLE_ID`.
2. https://appstoreconnect.apple.com, Apps, New App: name `Nomad: Study Timer Road Trip`, that bundle ID, SKU `nomad-ios`.
3. Copy the numeric Apple ID from App Information into `eas.json` as `submit.production.ios.ascAppId`.
4. **Once, on your own computer** (Mac or Windows): run `npx eas-cli credentials --platform ios` in this folder, choose production, sign in to Apple, and let it create the certificate, profile and App Store Connect API key. Expo stores them. Later builds need no Apple login.

## 5. Ship

    npx eas-cli build --platform ios --profile production --auto-submit --non-interactive

Then add yourself under TestFlight, Internal Testing.

## 6. App blocking (start now, it is slow)
Apple must approve Family Controls (Distribution) for four bundle IDs, one request each: https://developer.apple.com/contact/request/family-controls-distribution

- `com.nomadstudy.app`
- `com.nomadstudy.app.ActivityMonitorExtension`
- `com.nomadstudy.app.ShieldAction`
- `com.nomadstudy.app.ShieldConfiguration`

Developers report anything from a day to months. Until then blocking stays out of the build. After approval, add the capability to each ID, set `NOMAD_SCREEN_TIME=1`, rerun `eas credentials`, and build.

## 7. Before a public launch
- Host `site/` (GitHub Pages works), replace `SUPPORT_EMAIL` in its files, and set `NOMAD_SITE_URL`. Apple requires the privacy page.
- The public OSRM server is a shared demo with no uptime promise. Routes are cached so each pair is fetched once, but at scale host OSRM and set `OSRM_URL` on the function.
- Read the `reports` table regularly; Apple expects user reports to be handled.
- Before going open source, choose a license.
