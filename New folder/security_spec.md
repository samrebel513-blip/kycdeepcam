# Security Specification: KYC DEEP CAM

## 1. Data Invariants
1. A User Profile `/users/{userId}` can only be read by the owner or verified admin; owners may only create/update their own profile fields (including optional `phoneNumber` up to 30 chars, without elevating `role` or `active`), while verified admins may update `active` and `role`.
2. Every `verificationLog` document in `/verificationLogs/{logId}` must have `userId == request.auth.uid`.
3. Every `announcement` in `/announcements/{announcementId}` can be read by authenticated users and only created, updated, or deleted by a verified admin (`isAdmin()`).
4. Every `supportMessage` in `/supportMessages/{messageId}` must belong to `userId == request.auth.uid` when `sender == 'user'`, and only a verified admin can send `sender == 'admin'` messages or read across threads.
5. System configuration `/systemConfig/{configId}` (controls, `sessionTimeoutMins`, and `maxConcurrentStreams`) can be read by authenticated users and only modified by a verified admin (`isAdmin()`).
6. Real-time user presence `/userPresence/{presenceId}` contains no PII, can only be written/updated by the owning `userId == request.auth.uid`, and can only be listed across users by a verified admin (`isAdmin()`).
7. Software license keys `/licenseKeys/{keyId}` can only be listed, created, or deleted by verified admins (`isAdmin()`), and signed-in users can look up and claim an unassigned active key by exact key ID.
8. Verified Face ID profiles `/faceProfiles/{faceId}` belong to `userId == request.auth.uid`, cannot exceed blueprint payload limits (`descriptor <= 1024`, `thumbnailDataUrl <= 8000`), and can only be listed across operators, revoked, or deleted by the owning user or a verified admin (`isAdmin()`).
9. Daily website visitor records `/dailyVisits/{visitId}` can only be created/updated by the owning `userId == request.auth.uid`, and can only be listed across users or deleted by a verified admin (`isAdmin()`).
10. Subscription crypto wallet configurations `/cryptoWallets/{configId}` (addresses and optional per-wallet QR scanner images capped at 40000 chars) can be read by signed-in users and only created or updated by a verified admin (`isAdmin()`).
11. Crypto purchase orders `/cryptoOrders/{orderId}` can only be created by the owning `userId == request.auth.uid` with `status` in `['submitted', 'verifying']` and without `licenseKey` or `approvedAt`; only a verified admin (`isAdmin()`) may update `status` (including `'approved'` and `'completed'`), `approvedAt` (<= 64 chars), and `licenseKey`.
12. No unauthenticated read or write access is allowed anywhere in the database, and all document IDs must conform to `isValidId()`.
13. Global SMS configuration `/smsConfig/{configId}` (master lock, buy lock, rent lock, recharge toggle, locked service list) can be read by signed-in users and only created or updated by a verified admin (`isAdmin()`).
14. Per-user SMS wallets `/smsWallets/{walletId}` can only be recharged (increasing `balance`/`deposited`) or locked/unlocked (`isLocked`) by a verified admin (`isAdmin()`); owners may only deduct from their own balance (`request.resource.data.balance <= resource.data.balance`).
15. SMS recharge requests `/smsRechargeRequests/{requestId}` can only be created by the owning `userId == request.auth.uid` in `'pending'` status, and only a verified admin (`isAdmin()`) may approve or decline them.

## 2. The Dirty Dozen Payloads (Targeting Vulnerabilities)
1. **Unauthenticated Read `/users/victim_123`**: Anonymous user tries to read victim's profile -> REJECT.
2. **Unauthenticated Write `/announcements/a1`**: Anonymous user tries to post an announcement -> REJECT.
3. **Non-Admin Announcement Write**: Non-admin user tries to create `/announcements/a2` -> REJECT.
4. **Non-Admin System Config Write**: Non-admin user tries to flip `/systemConfig/global` -> REJECT.
5. **Spoofed Support Admin Message**: Regular user tries to create `/supportMessages/m1` with `sender: "admin"` -> REJECT.
6. **Cross-User Support Read**: User A tries to read User B's support messages -> REJECT.
7. **Malformed Document ID**: Attacker targets `/announcements/$$$bad$$$` or ID > 128 chars -> REJECT.
8. **Oversized String Injection**: Attacker injects 5KB string into `announcement.title` or `supportMessage.text` -> REJECT.
9. **Ghost Field Poisoning**: Attacker sends undeclared fields (e.g., `isAdmin: true`) in payload -> REJECT.
10. **Immutable Field Tampering**: Attacker mutates `userId` on `verificationLogs` or `authorId` on `announcements` -> REJECT.
11. **Unverified Admin Email Spoof**: User with unverified email tries admin operation -> REJECT.
12. **Direct Catch-All Document Probe**: Attacker queries arbitrary internal path `/__sys__/secrets` -> REJECT.
