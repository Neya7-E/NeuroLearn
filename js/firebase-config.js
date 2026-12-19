/* NeuroLearn — Firebase project settings (used only when NeuroLearn is opened outside claude.ai).
   These values are public by design: access is protected by the Firestore security rules
   (firestore.rules) and by App Check, not by keeping this file secret. */
window.NL_FIREBASE = {
  config: {
    apiKey: "AIzaSyBeBRT6CEguTeGcsfsBtkh8ra9_44JrhRk",
    authDomain: "neurolearn-3b826.firebaseapp.com",
    projectId: "neurolearn-3b826",
    storageBucket: "neurolearn-3b826.firebasestorage.app",
    messagingSenderId: "681154882269",
    appId: "1:681154882269:web:213618a8628f0253e18934",
  },
  sdk: "13.5.1",
  /* App Check (required by Firebase for Gemini). Paste the reCAPTCHA v3 site key once the site has its
     address; leave empty to run without Gemini (the tutor then uses Claude with a key, or offline mode). */
  appCheckSiteKey: "6LfK6kkuAAAAAL337l1sAj_1YaE7Ynv1nY0IJhiw",
  /* "v3" for a reCAPTCHA v3 key (google.com/recaptcha/admin), "enterprise" for a reCAPTCHA Enterprise key (Google Cloud) */
  appCheckProvider: "enterprise",
  /* free Gemini model for the Gemini Developer API (no billing needed) */
  geminiModels: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-4-hydrogen", "gemini-3.8-flash"],
};
