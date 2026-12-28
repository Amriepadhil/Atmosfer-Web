# Security Spec — Atmosfer

## Data Invariants
1. Admin access is strictly limited to verified email `amrielukman72@gmail.com` or verified emails present in `admins/{lowercaseEmail}`.
2. `users/{uid}` contains PII (`email`); only the owner (`request.auth.uid == uid`) or an admin can read it. Listing `users` is admin-only.
3. Users can never elevate privileges, unblock themselves (`isBlocked`), or forge `uid`/`email`/`createdAt` on `users/{uid}`.
4. `members`, `board`, `gallery`, `events`, and `elections` are publicly readable (no private contact info stored), and writable strictly by admins.
5. `stories` submitted by non-admin users must start with `status: "draft"` and `authorUid == request.auth.uid`; only admins may publish.
6. `rsvps/{eventId}_{uid}` requires an existing event, verified non-blocked user, and matching `{eventId}_{uid}` document ID.
7. `votes/{electionId}_{uid}` guarantees 1 account = 1 vote per session, active election window (`startAt <= request.time <= endAt`), verified non-blocked user, and exact `announceAt` copied from the parent election. Vote choices (`votes`) are hidden from everyone except the voter until `request.time >= announceAt`.
8. `voteReceipts/{electionId}_{uid}` contains participation metadata only (no `optionId`) so admins can monitor turnout in "Pengguna & Pemilih" without seeing individual candidate choices.
9. `adminLogs` is append-only by admins; updates and deletes are forbidden.
10. `settings/contacts` supports `get` (for constructing the `wa.me` link without displaying the phone number openly) and denies `list` to non-admins.

## Dirty Dozen Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated `setDoc` to `members/fake`
2. Unverified admin email spoof writing to `settings/site`
3. Normal user creating `users/{uid}` with `isBlocked: true` or another user's `uid`
4. Normal user updating `users/{uid}` with shadow field `role: "admin"`
5. Normal user reading another user's `users/{otherUid}` or listing `users`
6. Normal user creating a story with `status: "published"` directly
7. Blocked user (`isBlocked: true`) attempting to submit a vote or RSVP
8. User creating `votes/elec1_otherUid` (wrong document ID suffix)
9. User creating `votes/elec1_myUid` with tampered past `announceAt` to leak ballots early
10. User reading another user's `votes` doc before `announceAt`
11. User updating an existing `votes/{electionId}_{uid}` to change candidate choice
12. Admin attempting to delete or mutate an immutable `adminLogs/{logId}` entry
