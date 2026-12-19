# AETHRIX MongoDB Atlas → Firebase Migration & Rollback Plan

## Principles
- **Zero destructive changes to MongoDB Atlas**: `migrateMongoToFirestore.js` only reads from MongoDB and never modifies or deletes source documents.
- **Dry-run first**: Default mode only inspects and validates MongoDB records; pass `--apply` to write to Firebase.
- **No silent overwrites**: Existing Firestore documents are skipped by default unless `--overwrite` is explicitly passed.
- **Restartable & idempotent**: Re-running with `--apply` safely fills only missing documents (or merges cleanly if `--overwrite` is passed) and outputs reconciliation counts.

## Step-by-Step Migration
1. **Provision Firebase project & Blaze plan** (required for Cloud Functions v2 external network calls to Razorpay, Rainforest, SMTP, and Supabase Storage).
   - **Firebase Authentication and Cloud Firestore remain unchanged** as the identity provider and primary application database.
2. **Product Image Storage (Supabase Storage)**:
   - Configure the public `product-images` bucket in Supabase (`https://vltmyhcqiklzhhdtseei.supabase.co`, 5 MB max size, JPEG/PNG/WebP allowed, restrictive write RLS so only server `service_role` can upload/delete).
   - **Firebase Storage is no longer used for new uploads** (legacy Firebase Storage `storagePath` deletion compatibility remains supported in Cloud Functions for existing product records).
   - Set Cloud Functions runtime config (`functions/.env`):
     - `SUPABASE_URL=https://vltmyhcqiklzhhdtseei.supabase.co`
     - `SUPABASE_STORAGE_BUCKET=product-images`
3. **Deploy Firestore rules & indexes** (plus `storage.rules` only if keeping a legacy Firebase Storage bucket locked down):
   ```bash
   npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
   ```
4. **Set Cloud Function Secrets**:
   ```bash
   npx -y firebase-tools@latest functions:secrets:set RAZORPAY_KEY_ID
   npx -y firebase-tools@latest functions:secrets:set RAZORPAY_KEY_SECRET
   npx -y firebase-tools@latest functions:secrets:set RAZORPAY_WEBHOOK_SECRET
   npx -y firebase-tools@latest functions:secrets:set RAINFOREST_API_KEY
   npx -y firebase-tools@latest functions:secrets:set SMTP_PASS
   npx -y firebase-tools@latest functions:secrets:set SUPABASE_SERVICE_ROLE_KEY
   ```
5. **Deploy Cloud Functions**:
   ```bash
   npx -y firebase-tools@latest deploy --only functions
   ```
6. **Run Dry-Run Migration & Inspect Warnings**:
   ```bash
   MONGO_URI="<atlas-uri>" node migration/migrateMongoToFirestore.js
   ```
   Verify malformed/skipped warnings and total source counts before writing.
7. **Execute Migration**:
   ```bash
   MONGO_URI="<atlas-uri>" GOOGLE_APPLICATION_CREDENTIALS="<service-account.json>" \
     node migration/migrateMongoToFirestore.js --apply
   ```
   Verify the printed `Migration write summary` and `Firestore reconciliation totals`.
8. **Bootstrap Admin Claim**:
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS="<service-account.json>" \
     node functions/scripts/setAdminClaim.js admin@aethrix.in true
   ```
9. **Notify Migrated Users About Password Reset**:
   - Migrated Auth users are created without bcrypt hashes and should click **Forgot password?** on the storefront to set a Firebase Auth password on first login.

## Rollback Plan & Limitations
- **If issues appear after cutover**:
  1. Revert frontend/admin GitHub Pages deploy to the previous Render-backed commit (Render + MongoDB Atlas remain untouched).
  2. Clean up migrated Firestore records (including subcollections `wishlist`, `cart`, `reviews`) via `db.recursiveDelete`:
     ```bash
     GOOGLE_APPLICATION_CREDENTIALS="<service-account.json>" \
       node migration/rollbackFirestore.js --apply
     ```
- **Rollback limitations**:
  - `rollbackFirestore.js` removes Firestore documents tagged `migratedFrom: 'mongodb'` and their subcollections, **not** Firebase Auth user records created during migration (delete or retain those intentionally in Firebase Authentication).
  - Any *new* orders placed directly on Firebase after cutover (without `migratedFrom: 'mongodb'`) are preserved and are not automatically backfilled into MongoDB.
