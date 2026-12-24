# Security Specification — Penjara Pulau Pinang Remitan System

## 1. Data Invariants
1. Every document in `/remitanRecords/{recordId}` MUST have `ownerId == request.auth.uid`, and `request.auth.token.email_verified == true`.
2. `ownerId` and `createdAt` are immutable once created (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
3. Temporal integrity: `createdAt == request.time` on `create`; `updatedAt == request.time` on `create` and `update`.
4. Document ID `{recordId}` must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
5. `form` must be a native Firestore map with exact allowed keys and bounded `additionalWarrants` (`<= 20` items).
6. List queries (`allow list`) must strictly enforce `resource.data.ownerId == request.auth.uid` (no blanket `isSignedIn()` reads).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read/write to `/remitanRecords/{id}`.
2. Unverified email user (`email_verified == false`) attempting `create` or `update`.
3. Identity spoofing: `ownerId` set to another user's UID on `create`.
4. Cross-user `get` or `update` or `delete` where `existing().ownerId != request.auth.uid`.
5. Unscoped `list` query without `where('ownerId', '==', uid)`.
6. Shadow/ghost field injection (`isAdmin: true` or `extraField: "hack"`) on `create` or `update`.
7. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
8. Mutating `ownerId` or `createdAt` during an `update`.
9. Oversized string poisoning (`nama` > 200 chars or `recordId` > 128 chars or invalid characters in `recordId`).
10. Invalid `statusKind` enum value (e.g., `"INVALID"`).
11. Unbounded/malformed `additionalWarrants` (> 20 entries or non-map first element).
12. Invalid `form` field types (e.g., `form.hukumanY` passed as string instead of int, or missing required keys).

## 3. Verification Matrix
- `test('rejects unauthenticated access')` -> PERMISSION_DENIED
- `test('rejects unverified email users')` -> PERMISSION_DENIED
- `test('rejects ownerId spoofing on create')` -> PERMISSION_DENIED
- `test('rejects reading or mutating another user record')` -> PERMISSION_DENIED
- `test('rejects unscoped list queries')` -> PERMISSION_DENIED
- `test('rejects shadow keys via keys().hasOnly')` -> PERMISSION_DENIED
- `test('rejects forged timestamps not matching request.time')` -> PERMISSION_DENIED
- `test('rejects immutable ownerId/createdAt changes on update')` -> PERMISSION_DENIED
- `test('rejects oversized strings and invalid recordId')` -> PERMISSION_DENIED
- `test('rejects invalid statusKind enum')` -> PERMISSION_DENIED
- `test('rejects oversized additionalWarrants array')` -> PERMISSION_DENIED
- `test('rejects invalid form types or missing keys')` -> PERMISSION_DENIED
