const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path")

// const serviceAccount = JSON.parse(
//   fs.readFileSync(path.join(__dirname, "./firebaseKey.json"), "utf8") 
// );

const firebaseServiceAccount = {
  type: process.env.FIREBASE_SA_TYPE,
  project_id: process.env.FIREBASE_SA_PROJECT_ID,
  private_key_id: process.env.FIREBASE_SA_PRIVATE_KEY_ID,
  private_key: process.env.FIREBASE_SA_PRIVATE_KEY,
  client_email: process.env.FIREBASE_SA_CLIENT_EMAIL,
  client_id: process.env.FIREBASE_SA_CLIENT_ID,
  auth_uri: process.env.FIREBASE_SA_AUTH_URI,
  token_uri: process.env.FIREBASE_SA_TOKEN_URI,
  auth_provider_x509_cert_url: process.env.FIREBASE_SA_AUTH_PROVIDER_X509_CERT_URL,
  client_x509_cert_url: process.env.FIREBASE_SA_CLIENT_X509_CERT_URL,
  universe_domain: process.env.FIREBASE_SA_UNIVERSE_DOMAIN
};


admin.initializeApp({
  credential: admin.credential.cert(firebaseServiceAccount),
  databaseURL: process.env.FIREBASE_DB_URL
});

const db = admin.database();

(async () => {
  try {
    await db.ref("connection-test").set({
      status: "ok",
      timestamp: Date.now(),
    });
    console.log("🚀 Firebase connection test succeeded");
  } catch (err) {
    console.error("❌ Firebase connection test failed:", err);
  }
})();

module.exports = { db, admin };
