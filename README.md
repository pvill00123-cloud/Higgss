# NurseNotes

Say what happened in your own words. Get a properly structured nursing note back.

A nurse types or dictates their real shorthand — `pt c/o 8/10 pain rt hip at 1430, gave ordered
oxy 5mg po, repositioned, rechecked 1530 pain 3/10` — and NurseNotes picks the right charting
format, expands the abbreviations, rewrites it in charting voice, pulls out the vitals and times,
and flags what an auditor would ask for. The nurse reviews it, signs it, and pastes it into their
facility's EMR.

Everything runs on the device. There is no server, no account, and no network call carrying
patient information.

---

## What it does

**The note builder.** `src/lib/curate.ts` is the core. It parses free text into clauses, expands
~90 nursing abbreviations, normalises spoken verbs into charting verbs (`gave` → `administered`),
strips first person, extracts times, vitals, pain scores and medication doses, classifies each
clause (subjective / objective / action / response / notification / event / safety / plan), picks
the best of ten note formats, and fills its fields.

It also warns. An intervention with no reassessment, a pain score with no follow-up, a
notification with no time, an event note missing the post-event assessment, an unwitnessed fall
described as a witnessed one, and phrases that get nurses in trouble — speculation, blame,
judgements about the person, references to incident reports — are surfaced before signing, with an
explanation of why each one matters.

**Ten formats.** Narrative, Focus/DAR, SOAP, SBAR, head-to-toe, admission, pain reassessment, PRN
medication, event, and shift handoff.

**Around it:** a patient roster kept in initials, a vitals recorder with out-of-range flags and a
one-tap vitals line for the note, a saved-phrase library, and a handoff report built from the whole
assignment.

**Signed notes are append-only.** Once signed, a note is not edited — corrections go on as
timestamped addenda, which is how nursing documentation is supposed to work. Notes timed more than
30 minutes before they were written are automatically labelled late entries.

## Privacy and security

See [COMPLIANCE.md](./COMPLIANCE.md) for the full mapping to the HIPAA Security Rule. In short:

- Every field that could identify a patient is encrypted AES-256-CBC and authenticated with
  HMAC-SHA256 before it touches storage. The key is generated on-device and held in the iOS
  Keychain behind the device passcode (`src/lib/crypto.ts`).
- The app locks itself after a chosen period of inactivity — open or backgrounded — and covers its
  content whenever it is not frontmost, so the app switcher never holds a screenshot of a chart.
  Locking cannot be disabled; only its timeout is adjustable.
- Every open, edit, sign, copy and delete is written to a local audit log that holds record
  identifiers only, never patient information.
- Notes older than the retention window (30 days by default) are deleted at launch.
- The app collects initials, not names; age, not date of birth. There is no MRN field.

**No app can be "HIPAA approved"** — there is no certifying body, and compliance belongs to the
covered entity, not to software. What this app does is implement the technical safeguards the
Security Rule asks of software, and keep PHI off any server so no Business Associate Agreement is
required.

## Subscription

RevenueCat (`react-native-purchases`) wraps StoreKit. `src/subscription/` holds the entitlement
layer; `src/subscription/gates.ts` holds what is free.

- **Free forever:** 2 patients, narrative and Focus/DAR formats, last 3 sets of vitals.
- **Trial:** 7 days with everything unlocked, tracked on-device from first launch.
- **Pro:** unlimited patients, all ten formats, full vitals log, saved phrases, handoff reports,
  copy/share.

The purchase flow never sees patient data. In Expo Go, where the native module is absent, the
paywall degrades to an explanatory state instead of crashing.

## Running it

```bash
npm install
npx expo start          # then press i, or scan with Expo Go
npm run typecheck
```

Expo Go will run everything except purchases and Face ID, which need a native build:

```bash
npx expo run:ios        # requires macOS + Xcode
# or, from any machine:
eas build --profile development --platform ios
```

## Before you submit to the App Store

You need an Apple Developer account ($99/yr). Then:

1. **`app.json`** — change `ios.bundleIdentifier` from `com.nursenotes.app` to a bundle ID you own,
   and set `extra.eas.projectId` (`eas init` fills it in).
2. **RevenueCat** — create a project, add your App Store Connect shared secret, create an
   entitlement called `pro` and an offering with monthly and annual packages, then put the iOS
   public SDK key in `app.json` → `extra.revenueCatIosKey` (or set
   `EXPO_PUBLIC_REVENUECAT_IOS_KEY`).
3. **App Store Connect** — create the app record, create the matching auto-renewable subscription
   products, and fill in the subscription group display name and review notes.
4. **`app/paywall.tsx`** — replace `PRIVACY_URL` with a privacy policy you actually host. Apple
   rejects subscription apps without a reachable one. The Terms link points at Apple's standard
   EULA; swap it if you have your own.
5. **`eas.json`** — fill in `appleId`, `ascAppId`, and `appleTeamId` under `submit.production.ios`.
6. **Export compliance** — this app bundles AES for on-device data protection. Answer Apple's
   export-compliance questions yourself; the config deliberately does not assert an answer on your
   behalf.
7. **App Review** — this is a medical-adjacent app. Expect questions. Say plainly that it is a
   documentation aid for licensed clinicians, that it makes no diagnostic or treatment
   recommendations, and that all data is stored locally. The out-of-range vitals flags are
   labelled in-app as prompts to look again, not clinical judgements — keep that framing in your
   review notes.

Then:

```bash
eas build --platform ios --profile production
eas submit --platform ios --profile production
```

## Layout

```
app/                      expo-router screens
  index.tsx               the shift roster
  compose.tsx             describe → curate → review → sign
  patient/[id].tsx        patient chart
  note/[id].tsx           read, copy, addendum
  vitals.tsx  handoff.tsx  phrases.tsx
  paywall.tsx  onboarding.tsx  settings.tsx  privacy.tsx  audit.tsx
src/
  lib/curate.ts           the note builder
  lib/abbrev.ts           abbreviations, verb map, risky-phrase list
  lib/templates.ts        the ten formats and their fields
  lib/phrases.ts          tap-to-insert phrase decks
  lib/crypto.ts           field-level encryption
  lib/vitals.ts           ranges, flags, the vitals line
  db/                     SQLite schema, queries, audit log
  subscription/           RevenueCat entitlements and gates
  ui/                     design system
```

## What this is not

Not a medical record. Not an EMR integration. Not a substitute for your facility's documentation
policy, and not a clinical decision support tool. It helps a nurse write a better note faster; the
entry in the facility's chart is the record that counts.
