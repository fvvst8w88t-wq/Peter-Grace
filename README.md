# Love Notes · Peter & Grace

A calm, installable little space for two people who are far apart — days together, 24-hour notes, a shared daily journal, a love meter, and a Love Corner with quotes, questions, dares, and sealed letters.

Built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **Framer Motion**, **Lucide React**, **Firebase** (Auth + Firestore), and **vite-plugin-pwa**.

## Quick start

```bash
npm install
cp .env.example .env.local   # then fill in your Firebase web app keys
npm run dev
```

Open the printed local URL. Without Firebase keys the sign-in screen still renders, with a reminder explaining which variables are missing.

### Environment variables

Copy `.env.example` to `.env.local` and fill in the values from **Firebase console → Project settings → Your apps → Web app → SDK setup and configuration**:

| Variable | Required | Default |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | yes | — |
| `VITE_FIREBASE_APP_ID` | yes | — |
| `VITE_FIREBASE_AUTH_DOMAIN` | no | `peterandgrace.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | no | `peterandgrace` |
| `VITE_FIREBASE_STORAGE_BUCKET` | no | `peterandgrace.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | no | — |

The app targets the existing **`peterandgrace`** Firebase project. Add the same variables in **Vercel → Project → Settings → Environment Variables** for deployments.

## Firebase setup

1. **Authentication → Sign-in method**: enable **Email/Password** and **Google**.
2. **Firestore Database**: create the database (production mode is fine) and add rules that let the two of you read/write the shared collections. A starting point:

   ```js
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid} {
         allow read: if request.auth != null;
         allow write: if request.auth != null && request.auth.uid == uid;
       }
       match /couple/{docId} {
         allow read, write: if request.auth != null;
       }
       match /journals/{date} {
         allow read, write: if request.auth != null;
       }
       match /secrets/{id} {
         allow read, write: if request.auth != null;
       }
       match /qa/{id} {
         allow read, write: if request.auth != null;
       }
       match /dares/{id} {
         allow read, write: if request.auth != null;
       }
     }
   }
   ```

   Tighten these further if you want to restrict access to the two member UIDs.

3. Sign in once with each of your accounts. The first sign-in creates `couple/main` if it does not exist and records each UID in `couple/main.members` so the app can find your partner's profile and photo.

### Data model

> **Note on legacy data:** the original `legacy.html` file was not present in this repository, so the exact field names used by the previous single-file version could not be verified. The schema below is what this app reads and writes. The normalisers in `src/firebase.ts` accept several common aliases (for example `text`/`content`/`entry` for journal text, `anniversary`/`togetherSince` for `startDate`, `locked` for `sealed`, `question` for `prompt`, `dare` for `text`), and all collections are read without `orderBy` and sorted client-side so older documents without timestamps still show up. If your legacy documents use different keys, adjust the normalisers in `src/firebase.ts`.

| Path | Shape |
| --- | --- |
| `users/{uid}` | `{ uid, name, email, photoURL, createdAt }` |
| `couple/main` | `{ startDate: 'YYYY-MM-DD', peterName, graceName, peterZodiac, graceZodiac, loveMeter: 0–100, notes: Note[], members: uid[], updatedAt }` |
| `journals/{YYYY-MM-DD}` | `{ date, content, photo: dataURL \| null, authorId, authorName, createdAt, updatedAt }` |
| `secrets/{autoId}` | `{ title, content, authorId, authorName, sealed, unlocked, appeal: { fromId, fromName, message, status: 'pending' \| 'accepted' \| 'declined', createdAt, respondedAt } \| null, createdAt, updatedAt }` |
| `qa/{autoId}` | `{ prompt, answers: { [uid]: { name, text, answeredAt } }, askedById, askedByName, createdAt, updatedAt }` |
| `dares/{autoId}` | `{ text, fromId, fromName, toId, status: 'pending' \| 'accepted' \| 'done', createdAt, updatedAt }` |

`Note` is `{ id, text, mood, authorId, authorName, createdAt }` stored inside `couple/main.notes`. Notes older than 24 hours are hidden immediately and pruned on the next note write.

Journal photos are compressed in the browser to a JPEG data URL small enough to fit inside a Firestore document, so no Cloud Storage bucket is required.

## Features

- **Home** — greeting, glowing hero with a count-up of days together, next-milestone progress bar, avatar row, 24-hour notes with mood chips and a pulsing live indicator, and the shared love meter.
- **Journal** — one shared page per day, 14-day strip that auto-scrolls to the selected date, swipe (or arrow keys) between days, on-device draft autosave, compressed photos, full-screen photo lightbox, and gentle confetti on save.
- **Love Corner** — quotes with a flip shuffle and copy confirmation, Ask Each Other (answers reveal only once both have replied), soft dares, and sealed letters with a rattling lock, appeal flow, and envelope-opening reveal.
- **Settings** — display name, couple names, start date, zodiac signs, Light / Dark / Auto theme, and sign out.
- **PWA** — installable with an app manifest, generated icons, and offline caching of the app shell and Google Fonts.

## Scripts

```bash
npm run dev       # start the Vite dev server
npm run build     # type-check (tsc -b) and build for production
npm run preview   # preview the production build
npm run lint      # run oxlint
```

## Deploying to Vercel

The repo includes `vercel.json` with an SPA rewrite to `/index.html`, so client-side routes and the `#view` hash navigation work on refresh. Import the project into Vercel, add the `VITE_FIREBASE_*` environment variables, and deploy — the build command is `npm run build` and the output directory is `dist`.

## Project structure

```
src/
  App.tsx              auth gate, Firestore subscriptions, view shell
  firebase.ts          Firebase config + all Firestore/auth helpers and normalisers
  types.ts             shared TypeScript types
  constants.ts         quotes, prompts, dares, zodiac signs, moods, milestones
  hooks/               useTheme, useCountUp, useToast
  components/          AmbientBg, BrandLogo, BottomNav, GlassCard, LoveMeter, PhotoModal, Toast
  views/               Login, Home, Journal, LoveCorner, Settings
  views/love/          QuotesPanel, AskPanel, QACard, DaresPanel, SecretsPanel, SecretCard, Envelope
  utils/               date, text, image, confetti
public/                logo.png, PWA icons, favicon.svg
```
