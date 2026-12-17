# Security Specification — SPSE Kabupaten Gresik

## 1. Data Invariants
1. **Public Open Data Isolation**: `procurements` documents contain strictly public government procurement metadata (`visibility == 'public'`) and zero PII. Every `create` and `update` must enforce `importedBy == request.auth.uid`, strict key allowlists (`hasAll` + `hasOnly`), and `request.time` server timestamps.
2. **Terminal State Locking**: Once a procurement package reaches `status == 'selesai'`, non-admin updaters cannot modify it.
3. **Owner-Isolated Private Collections**: `scrapeLogs` (`ownerId == request.auth.uid`) and `bookmarks` (`userId == request.auth.uid`) are readable and writable strictly by their authenticated, email-verified owner (with admin read override on `scrapeLogs`).
4. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`. Admin checks require `email_verified == true` or existence in `/admins/{uid}`.

## 2. The "Dirty Dozen" Payloads
1. Unauthenticated write to `/procurements/pkg_1` -> `PERMISSION_DENIED`
2. Write with unverified email (`email_verified: false`) pretending to be admin `sufaah297@gmail.com` -> `PERMISSION_DENIED`
3. Shadow update adding ghost field `isVerified: true` on `/procurements/pkg_1` -> `PERMISSION_DENIED`
4. Identity spoofing setting `importedBy: "other_uid"` on `/procurements/pkg_1` -> `PERMISSION_DENIED`
5. Resource poisoning with 200-char document ID `/procurements/<200 chars>` -> `PERMISSION_DENIED`
6. Value poisoning setting `pagu: -500` or `namaPaket` > 300 chars -> `PERMISSION_DENIED`
7. Client timestamp forgery setting `createdAt` != `request.time` -> `PERMISSION_DENIED`
8. Updating a `status == 'selesai'` package as non-admin -> `PERMISSION_DENIED`
9. Reading another user's `/scrapeLogs/{logId}` as non-admin -> `PERMISSION_DENIED`
10. Listing `/bookmarks` without owner match (`userId != request.auth.uid`) -> `PERMISSION_DENIED`
11. Creating a `/bookmarks/{id}` referencing a non-existent `packageId` -> `PERMISSION_DENIED`
12. Client write to `/admins/{uid}` to escalate privileges -> `PERMISSION_DENIED`
