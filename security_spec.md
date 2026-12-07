# Security Specification — TOGIC TECHNOLOGIES Firestore Rules

## 1. Data Invariants
1. **Orders (`/orders/{orderId}`)**:
   - Customers may only `create` new orders in `pending` status with `paymentStatus == 'unpaid'`, `archived == false`, `readByAdmin == false`, `transactionRef == ''`, `adminNote == ''`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
   - Customers may NEVER `get`, `list`, `update`, or `delete` any order document (strict PII isolation).
   - Only verified administrators (`isAdmin()`) may `get`, `list`, `update`, or `delete` orders.
   - `orderId` and `createdAt` remain immutable after creation.
2. **Order History (`/orders/{orderId}/history/{eventId}`)**:
   - Every history event must reference an existing (or atomically created via `existsAfter`) parent order matching `event.orderId == orderId`.
   - Non-admin callers may only create an initial `created` event atomically with the parent order (`fromStatus == 'none'`, `toStatus == 'pending'`, `actorEmail == 'customer'`).
   - History events cannot be updated (`allow update: if false`). Only administrators can read or delete history during order deletion.
3. **Admins (`/admins/{uid}`)**:
   - Only verified administrators may read, list, create, update, or delete admin records. Self-assigned role escalation is strictly blocked.
4. **Push Subscriptions (`/pushSubscriptions/{subscriptionId}`)**:
   - Only verified administrators may create, read, list, update, or delete push device registrations, and `adminUid` must match `request.auth.uid`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Order Read**: Unauthenticated user calls `getDoc('/orders/TG-001')` -> `PERMISSION_DENIED`.
2. **Unauthenticated Order List (PII Scrape)**: Non-admin calls `getDocs('/orders')` -> `PERMISSION_DENIED`.
3. **Non-Admin Authenticated Order Read**: Random Google user with `email_verified: true` calls `getDoc('/orders/TG-001')` -> `PERMISSION_DENIED`.
4. **Unverified Admin Email Spoof**: User claims admin email with `email_verified: false` -> `PERMISSION_DENIED`.
5. **Pre-Paid Order Spoofing**: Customer submits order with `paymentStatus: 'paid'` -> `PERMISSION_DENIED`.
6. **Pre-Accepted Order Spoofing**: Customer submits order with `status: 'accepted'` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Customer submits order with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Caller submits order with 200-char or invalid-character `orderId` (`../etc`) -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Caller submits order with backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Admin update attempts to alter `createdAt` or `orderId` -> `PERMISSION_DENIED`.
11. **Self-Role Escalation**: Non-admin authenticated user attempts to write `/admins/{uid}` -> `PERMISSION_DENIED`.
12. **Orphaned History Event**: Caller writes `/orders/nonexistent/history/ev1` without parent order -> `PERMISSION_DENIED`.
