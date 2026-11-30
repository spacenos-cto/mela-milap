// Firebase web config (public by design; App Check protects the AI calls).
export const firebaseConfig = {
  apiKey: "AIzaSyBUcBuZGQVmuCpXeEyLygFYq32g2UkwWNU",
  authDomain: "haggle-now.firebaseapp.com",
  projectId: "haggle-now",
  storageBucket: "haggle-now.firebasestorage.app",
  messagingSenderId: "904897349256",
  appId: "1:904897349256:web:321f37301f38a05052013d",
};
// reCAPTCHA v3 SITE key for App Check (public). The SECRET key goes only into Firebase console > App Check.
export const recaptchaSiteKey = "6LcRpzguAAAAAJxDxgcGH5-tPZ_iBk_U9TWRClh4";
// App Check debug token (registered in Firebase console > App Check > Manage debug tokens).
// reCAPTCHA Classic is deprecated in the console, so for the hackathon the live site also uses this token (the rules accept debug tokens).
export const debugTokenOnLiveSite = false;
// Debug token removed: this app is published, and a public debug token would let anyone bypass App Check.
// For local testing, set it in the browser console: localStorage.setItem("melaMilap.appCheckDebug", "<token>")
export const appCheckDebugToken = (typeof localStorage !== "undefined" && localStorage.getItem("melaMilap.appCheckDebug")) || null;
// Cloud Gemini: used only when there is signal (gap-filling for phones without Nano, and a "second look" at uncertain matches).
export const CLOUD_MODEL = "gemini-3.5-flash-lite";
