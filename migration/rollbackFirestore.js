/**
 * Rollback script for MongoDB -> Firestore migration.
 * Recursively deletes ONLY Firestore documents tagged with `migratedFrom: 'mongodb'`
 * (including subcollections like `users/{uid}/wishlist`, `users/{uid}/cart`, `products/{id}/reviews`).
 * Leaves MongoDB Atlas untouched.
 *
 * Limitations:
 *   - Newly created Firebase Auth user accounts are NOT deleted by this script
 *     (inspect/prune Auth users intentionally via Firebase Console or Admin SDK if needed).
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node migration/rollbackFirestore.js         # dry-run
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node migration/rollbackFirestore.js --apply
 */
const admin = require('../functions/node_modules/firebase-admin');

const APPLY = process.argv.includes('--apply');
const TOP_LEVEL_COLLECTIONS = ['users', 'products', 'orders', 'coupons', 'contactMessages'];

async function main() {
  if (!admin.apps.length) {
    admin.initializeApp();
  }
  const db = admin.firestore();

  console.log(`Rollback mode: ${APPLY ? 'APPLY (recursively deleting migrated docs)' : 'DRY-RUN'}`);

  for (const colName of TOP_LEVEL_COLLECTIONS) {
    const snap = await db.collection(colName).where('migratedFrom', '==', 'mongodb').get();
    console.log(`${colName}: ${snap.size} migrated document(s) found`);
    if (APPLY && !snap.empty) {
      for (const doc of snap.docs) {
        await db.recursiveDelete(doc.ref);
      }
    }
  }

  console.log('Rollback check complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Rollback failed:', err);
  process.exit(1);
});
