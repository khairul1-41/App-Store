# Security Specification — PotoBox

## 1. Data Invariants
1. Regular visitors never need to sign in to read public catalog collections (`files`, `categories`, `reviews`, `notifications`, `ads`, `settings/global`, `siteStats/global`).
2. Only verified administrators (`email_verified == true && email == 'lofimusic492@gmail.com'` OR document existence in `/admins/{request.auth.uid}`) can create, edit, or delete files, categories, notifications, ads, and site settings.
3. Unauthenticated users can only update `files/{fileId}` counters (`downloads`, `views`, `likes`, `ratingSum`, `ratingCount`) with strictly bounded increments (`+1` for downloads/views/likes, `+1..5` for `ratingSum` with `+1` for `ratingCount`). They can never alter titles, download URLs, versions, or shadow fields.
4. Unauthenticated users can submit a `review` only if `fileId` exists in `/files/{fileId}`, `rating` is between 1 and 5, strings respect maximum length caps, no PII fields (`email`, `phone`, `address`) are accepted, and `createdAt == request.time`.
5. `activityLogs` are write-only (create with strict schema and allowlisted `action`) for public guests and read/list/delete strictly restricted to admins.
6. All document IDs are hardened with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: Auth token with `email: 'lofimusic492@gmail.com'` and `email_verified: false` attempting `create /files/evil`. -> **PERMISSION_DENIED**.
2. **Shadow Field Injection on File**: Guest attempting `update /files/demo` adding `{ isVerified: true }`. -> **PERMISSION_DENIED**.
3. **Download URL Hijack by Guest**: Guest attempting `update /files/demo` changing `downloadUrl`. -> **PERMISSION_DENIED**.
4. **Counter Poisoning on File**: Guest attempting `update /files/demo` setting `downloads: downloads + 99999`. -> **PERMISSION_DENIED**.
5. **Orphan Review Creation**: Guest attempting `create /reviews/r1` with `fileId: 'nonexistent'`. -> **PERMISSION_DENIED**.
6. **Out-of-Range Rating**: Guest attempting `create /reviews/r2` with `rating: 99`. -> **PERMISSION_DENIED**.
7. **PII Leak in Review**: Guest attempting `create /reviews/r3` with `{ email: 'x@y.com' }`. -> **PERMISSION_DENIED**.
8. **Activity Log Scraping**: Guest attempting `list /activityLogs`. -> **PERMISSION_DENIED**.
9. **Unauthorized Admin Self-Promotion**: Signed-in non-admin attempting `create /admins/attackerUid`. -> **PERMISSION_DENIED**.
10. **ID Poisoning**: Attempt to `create /reviews/${'a'.repeat(500)}`. -> **PERMISSION_DENIED**.
11. **Oversized Description / DoW**: Attempt to `create /reviews/r4` with `comment` length `10000`. -> **PERMISSION_DENIED**.
12. **Client-Forged Timestamp**: Guest attempting `create /activityLogs/l1` with backdated `createdAt`. -> **PERMISSION_DENIED**.

## 3. Red Team Audit Notes
- All `allow update` rules evaluate `isValid[Entity]` before action branches where full schema applies, and strictly restrict public counter updates with `affectedKeys().hasOnly(...)` and delta bounds.
- `allow list` on `activityLogs` and `admins` is strictly gated to `isAdmin()`.
- Public `allow list` only applies to explicitly public non-PII catalog data (`files`, `categories`, `reviews`, `notifications`, `ads`).
- No `incoming()` / `request.resource` referenced inside `allow read` or `allow delete`.
