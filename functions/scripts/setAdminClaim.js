/**
 * Bootstrap or revoke an Admin custom claim for an existing Firebase Auth user.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json node scripts/setAdminClaim.js admin@aethrix.in true
 */
const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

async function run() {
  const email = process.argv[2];
  const makeAdmin = process.argv[3] !== 'false';

  if (!email) {
    console.error('Usage: node scripts/setAdminClaim.js <email> [true|false]');
    process.exit(1);
  }

  const user = await admin.auth().getUserByEmail(email);
  const role = makeAdmin ? 'admin' : 'customer';

  await admin.auth().setCustomUserClaims(user.uid, {
    role,
    admin: makeAdmin,
  });

  await admin.firestore().collection('users').doc(user.uid).set(
    {
      email: user.email,
      name: user.displayName || 'Admin User',
      role,
      isActive: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Updated ${email} (${user.uid}) -> role=${role}, admin=${makeAdmin}`);
  process.exit(0);
}

run().catch((err) => {
  console.error('Failed to set admin claim:', err.message);
  process.exit(1);
});
