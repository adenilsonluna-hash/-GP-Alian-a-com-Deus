# Firestore Security Specification — Biblioteca Bíblica & Estudos (GP Aliança com Deus)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`biblePreferences`, `bibleHighlights`, `bibleNotes`, `bibleFavorites`, `hymnalFavorites`, `hymnalNotes`, `songbookFavorites`, `songbookNotes`, `songbookCustomSongs`, `bibleQaPreferences`, `bibleQaFavorites`, `bibleQaHighlights`, `bibleQaNotes`) is strictly private to the authenticated, email-verified user whose `request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid`.
2. **Master Gate Relational Sync**: No subcollection document can be created or updated unless the parent `/users/{userId}` document exists.
3. **Zero PII Exposure**: No email, phone, or address fields are exposed publicly; user documents contain only `ownerId`, `displayName`, and server timestamps, and `read` is strictly restricted to `isOwner(userId)`.
4. **Strict Schema & Volumetric Bounds**: All strings enforce exact `.size()` bounds synchronized verbatim with `firebase-blueprint.json`. Document IDs match `isValidId()`, `verseKey` (`^[a-z0-9]+_[0-9]+_[0-9]+$`), `hymnKey` (`^hino_[1-9][0-9]{0,2}$`), `songId`, or `qaKey` (`^q_[1-9][0-9]{0,3}$`).
5. **Immutable Audit Fields & Server Timestamps**: `ownerId`, canonical keys (`verseKey`, `hymnKey`, `songId`, `qaKey`), item numbers, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Secure List Queries**: Every `allow list` verifies `isOwner(userId) && resource.data.ownerId == request.auth.uid` so no client can bypass owner boundaries.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: Read `/users/uidA/bibleNotes/sl_23_1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-User Read**: User `uidB` attempts `get` on `/users/uidA/bibleNotes/sl_23_1` -> `PERMISSION_DENIED`.
3. **Cross-User List**: User `uidB` attempts `list` on `/users/uidA/bibleHighlights` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User `uidA` creates `/users/uidA/bibleNotes/sl_23_1` with `ownerId: "uidB"` -> `PERMISSION_DENIED`.
5. **Unverified Email Write**: User `uidA` with `email_verified: false` attempts to create a highlight -> `PERMISSION_DENIED`.
6. **Shadow Field Injection (Create)**: User `uidA` creates `/users/uidA/bibleHighlights/sl_23_1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Shadow Update / Ghost Field**: User `uidA` updates `/users/uidA/bibleNotes/sl_23_1` adding `role: "admin"` -> `PERMISSION_DENIED`.
8. **Invalid Enum / Value Poisoning**: User `uidA` writes highlight with `color: "neon-rainbow"` or `fontSize: 999` -> `PERMISSION_DENIED`.
9. **Resource Exhaustion / Oversized String**: User `uidA` writes note with `content.length == 2500` (> 2000 max) -> `PERMISSION_DENIED`.
10. **Path ID Poisoning**: User `uidA` writes highlight with doc ID `"sl_23_1; DROP TABLE"` or mismatched `verseKey` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User `uidA` submits client-supplied past `createdAt` or `updatedAt != request.time` -> `PERMISSION_DENIED`.
12. **Immutable Field Tampering on Update**: User `uidA` tries to change `createdAt` or `ownerId` during a note update -> `PERMISSION_DENIED`.
