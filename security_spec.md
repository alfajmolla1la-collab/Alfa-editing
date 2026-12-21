# Security Specification — 8 Ball King Firestore Rules

## 1. Data Invariants
1. Every document in `/players/{userId}` is owned strictly by `request.auth.uid == userId` and `ownerUid == request.auth.uid`.
2. `permanentUid` must match `^8BK-[0-9]{8}$`, and `ownerUid` + `createdAt` are immutable after creation.
3. No email PII is stored on `/players/{userId}`; emails live strictly in `/players/{userId}/private/{docId}`, readable and writable only by the owner.
4. `/playerIdIndex/{permanentUid}` binds one permanent `8BK-XXXXXXXX` ID to a single `ownerUid`; blanket `list` queries are forbidden to prevent ID scraping.
5. All timestamps (`createdAt` on create, `updatedAt` on create/update) must equal `request.time`.
6. All strings and arrays have strict maximum lengths to prevent resource poisoning / oversized writes.
7. Shadow/ghost fields are blocked on `create` via `hasOnly()` and on `update` via `affectedKeys().hasOnly()`.
8. Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`) protects all other paths.

## 2. Adversarial ("Dirty Dozen") Payloads Rejected with `PERMISSION_DENIED`
1. Unauthenticated read/write to `/players/{uid}`.
2. Cross-user read of another player's `/players/{otherUid}`.
3. Cross-user write to `/players/{otherUid}` with spoofed `ownerUid: otherUid`.
4. Creating `/players/{uid}` with `ownerUid` set to a different user's UID.
5. Shadow/ghost field injection (`isAdmin: true`, `role: 'superadmin'`) on create.
6. Shadow/ghost field injection (`bonusHack: 999999`) on update.
7. Value poisoning on `displayName` (10KB string) or `rings` (500-element array).
8. Path variable poisoning (`players/abc$bad!id` or >128 char doc ID).
9. Modifying immutable `ownerUid` or `createdAt` on update.
10. Spoofing client timestamp (`updatedAt: '2099-01-01'` instead of `request.time`).
11. Reading another player's `/players/{otherUid}/private/info` email PII.
12. Running a blanket `list` query on `/players` or `/playerIdIndex` to scrape accounts.
