# ione flow Security Specification (Phase 0)

## Data Invariants
1. Only the verified email `hiddenvirus3002@gmail.com` (`request.auth.token.email_verified == true`) holds Super Admin authority.
2. Every institution-scoped document under `/institutions/{institutionId}/...` belongs strictly to one tenant and is inaccessible to members of other institutions.
3. Users cannot self-assign `super_admin` or escalate their own role in `/users/{userId}`.
4. Manual UPI subscription payment requests (`/payment_requests/{requestId}`) must always be created with `status == 'pending_verification'`; only Super Admin can transition status to `approved` or `rejected`.
5. Global `/platform_settings/{settingId}` (including extra-student pricing and maintenance mode) can only be mutated by Super Admin.
6. Audit logs are append-only and readable only by Super Admin.

## Dirty Dozen Adversarial Payloads
1. **Unverified Super Admin Spoof**: `email: "hiddenvirus3002@gmail.com"`, `email_verified: false` reading `/audit_logs` -> DENIED.
2. **Self-Role Escalation**: Normal user creating `/users/{uid}` with `role: "super_admin"` -> DENIED.
3. **Cross-Tenant Student Read**: Admin of `inst-a` querying `/institutions/inst-b/students` -> DENIED.
4. **Payment Auto-Approval**: School admin creating `/payment_requests/{id}` with `status: "approved"` -> DENIED.
5. **Payment Tampering**: School admin updating existing `/payment_requests/{id}` to `status: "approved"` -> DENIED.
6. **Shadow Ghost Field**: Student creation containing unallowed `isVerified: true` field -> DENIED.
7. **ID Poisoning**: Creating document with 500-char ID or invalid characters -> DENIED.
8. **Extra-Student Price Override**: School admin updating `/platform_settings/global` -> DENIED.
9. **Orphan Institution Write**: Creating student inside non-existent `institutionId` -> DENIED.
10. **Audit Log Deletion**: Any non-Super Admin calling `delete` on `/audit_logs/{id}` -> DENIED.
11. **Tenant Field Mismatch**: Writing student under `/institutions/inst-a/students/s1` with body `institutionId: "inst-b"` -> DENIED.
12. **Client Timestamp Forgery**: Creating record with hardcoded past `createdAt` instead of `request.time` -> DENIED.
