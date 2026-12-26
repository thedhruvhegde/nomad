# App Store listing

The text, keywords, age rating and screenshots live in `store.config.json` and are sent to Apple with `eas metadata:push`. Apple indexes the name, subtitle and keywords together, so no word repeats between them. Do not mention app blocking until Apple approves it.

Screenshots: `LIVE=1 SCALE=3 node scripts/e2e.cjs <folder>`, then `node scripts/store-screens.cjs <folder>`. They use sample friends.

## App Privacy answers (typed by hand in App Store Connect)
Collects data: yes. Everything below is linked to the user, used for App Functionality only, and never for tracking.

- Contact Info: Email Address
- Location: Coarse Location (the starting city saved to the account; GPS is never sent)
- User Content: Other User Content (username, bio, subject tags)
- Identifiers: User ID
- Usage Data: Product Interaction (study sessions and drives)

## Age rating (answer by hand in App Information)
The upload tool does not support Apple's newer social media question yet, so this form is manual. Everything is None or No, except user-generated content: Yes (usernames and bios). Read Apple's definition for social media. Nomad has friends, profiles and a leaderboard, but no feed, posts, comments or messages.

## Review notes to paste
No account is needed: pick a city and start a drive. Accounts add friends and sync. Profiles can be reported and blocked from the profile screen, and accounts are deleted under Settings.
