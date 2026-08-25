# HIPAA posture

## The honest framing first

**There is no such thing as a "HIPAA approved" or "HIPAA certified" app.** No government body
certifies software against HIPAA. Any vendor claiming a certification is selling you a
third-party audit, not a legal status.

HIPAA obligations attach to **covered entities** (your hospital, clinic, or practice) and their
**business associates**. A nurse using an app on their own phone is acting as part of the covered
entity's workforce — so the covered entity's policies govern what may be stored, and this app
cannot grant permission the employer has not given.

What software can do is implement the **technical safeguards** in the Security Rule
(45 CFR §164.312) so that using it does not create a gap. That is what is documented below.

## The architectural decision that matters most

NurseNotes has **no server**. Patient information is never transmitted. There is no account, no
sync, no backup service, no analytics SDK, and no LLM API call.

This is why the note builder is a rule engine (`src/lib/curate.ts`) rather than a call to a
language model. Sending a nurse's description of a patient to a third-party inference API would be
a disclosure of PHI to a business associate, requiring a signed BAA with that provider, and would
put the data outside the device. The rule engine is less clever than a model would be. It is also
the only version of this feature that can honestly claim nothing leaves the phone.

Consequence: **no Business Associate Agreement is required**, because no business associate
receives PHI.

## §164.312 — Technical safeguards

### (a)(1) Access control

| Requirement | Implementation |
|---|---|
| (a)(2)(i) Unique user identification | Single-user device app. The signature (`settings.author`) identifies the author on every note and addendum. |
| (a)(2)(ii) Emergency access | Data is on the device and readable by the authenticated device owner. There is no remote lockout that could deny a nurse access to their own drafts mid-shift. |
| (a)(2)(iii) **Automatic logoff** | `src/ui/LockGate.tsx`. The app locks after a configurable idle period (1/2/5/15 min, default 2) measured both while backgrounded *and* while open with no touches. It cannot be switched off. Unlock requires Face ID / Touch ID / device passcode. Content is also covered whenever the app is not frontmost, so no chart appears in the iOS app switcher. |
| (a)(2)(iv) **Encryption and decryption** | `src/lib/crypto.ts`. See below. |

### (b) Audit controls

`audit_log` in `src/db/index.ts`. Every view, create, update, sign, addendum, delete, export
(clipboard or share sheet), retention purge, wipe and unlock is recorded with a timestamp, action,
entity type and record id.

**The log itself contains no PHI** — identifiers only — so it is safe to display and review
without exposing patient information. Viewable in-app under Settings → Access log. Entries older
than 180 days are cleared automatically.

### (c)(1) Integrity

- **At rest:** every encrypted value carries an HMAC-SHA256 tag (encrypt-then-MAC). Modified
  ciphertext fails its integrity check and is surfaced as unreadable rather than silently
  decrypting to garbage.
- **Of the record:** signing a note locks it. Corrections are appended as timestamped addenda
  (`addenda` table), never as edits to signed text — which mirrors how a nursing entry is supposed
  to be corrected in a legal chart.
- **Late entries:** a note timed more than 30 minutes before it was written is flagged, and the
  rendered text states both the time of care and the time of documentation.

### (d) Person or entity authentication

Device biometrics / passcode via `expo-local-authentication`, enforced by `LockGate` on every
lock. The app warns on first run and in Settings if the device has no passcode or biometric
enrolled, because in that case the Keychain has nothing to protect the encryption key with.

### (e)(1) Transmission security

Not applicable in the usual sense: **PHI is never transmitted**. The only network traffic the app
generates is RevenueCat's purchase and entitlement calls, which carry an anonymous subscriber id
and product identifiers over TLS. No patient data, note text, or user-entered content is included.

## Encryption specifics

- **Algorithm:** AES-256-CBC with PKCS#7 padding, random 16-byte IV per value, authenticated with
  HMAC-SHA256 (128-bit tag), encrypt-then-MAC.
- **Key:** 256 bits from the platform CSPRNG (`expo-crypto`), generated once on first launch.
  Separate encryption and MAC subkeys are derived from it so the same bytes never serve both roles.
- **Key storage:** iOS Keychain via `expo-secure-store` with
  `WHEN_UNLOCKED_THIS_DEVICE_ONLY` — the key does not sync to iCloud, does not migrate to a new
  device via backup, and is unavailable while the device is locked.
- **Scope:** all patient fields (label, room, age, code status, allergies, precautions, summary),
  all note content (field JSON and rendered text), all addenda, all vitals measurements and notes,
  and all saved phrases. Row ids and timestamps are stored in the clear so the database can still
  index and purge.
- **File protection:** `com.apple.developer.default-data-protection` =
  `NSFileProtectionComplete` in `app.json`, so the SQLite file is additionally protected by iOS
  file-level encryption while the device is locked.
- **Erasure:** Settings → Erase everything clears all records. `destroyKey()` additionally
  discards the data key, after which any remaining ciphertext is permanently unrecoverable.

## Minimum necessary (§164.502(b))

The app is designed to hold less:

- Patients are identified by **initials or a nickname**, and the form warns when the entry looks
  like a full legal name.
- **Age**, never date of birth.
- **No MRN field exists.** It was left out on purpose.
- Default retention is **30 days**, enforced at launch. 7 and 90 day options exist; "Keep" is
  available but is not the default.

## What is still the user's responsibility

1. **Employer policy.** Many facilities prohibit PHI on personal devices entirely. This app cannot
   override that, and says so during onboarding, where the user must acknowledge it.
2. **The legal record.** Notes here are drafts. The entry in the facility's EMR is the record.
3. **The clipboard.** Copying a note puts it on the iOS clipboard, which other apps can read and
   which may sync via Universal Clipboard. The app logs every copy and warns on the handoff screen.
   Paste it where it belongs and move on.
4. **Device hygiene.** A passcode must be set. The app checks and warns, but cannot enforce it.
5. **Breach notification.** A lost unlocked phone is still a potential breach and still goes
   through the employer's process. Encryption at rest makes a lost *locked* device a much stronger
   position — that is the point of it.

## What this app deliberately does not do

- No cloud sync, no backup, no multi-device access.
- No EMR/FHIR integration.
- No clinical decision support. Out-of-range vitals are labelled in-app as a prompt to look again,
  not a clinical judgement.
- No sharing between users, and no way to send a note to another person from inside the app beyond
  the OS share sheet the user invokes themselves.

Each of these would be genuinely useful. Each would also move PHI off the device and change the
compliance analysis completely — from "no business associate exists" to "we need BAAs, transport
security review, server-side access controls, and breach notification procedures." That is a real
product decision to make deliberately, not to drift into.
