const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = admin.auth();
const storage = admin.storage();
const { FieldValue, Timestamp } = admin.firestore;

module.exports = {
  admin,
  db,
  auth,
  storage,
  FieldValue,
  Timestamp,
};
