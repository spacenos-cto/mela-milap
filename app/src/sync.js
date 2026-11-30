// Cross-desk sync through Cloud Firestore, only when there is signal.
// Firestore's local cache queues writes made offline and sends them when the network returns.
// What leaves the desk: the report text and its fields. Never photos.
import { app } from "./ai.js";
import { initializeFirestore, persistentLocalCache, collection, doc, setDoc, getDocs, query, where, limit }
  from "../vendor/firebase-firestore.js";

const COLL = "melaMilapReports";
let db = null;
function getDb() {
  if (db || !app) return db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache() }); } catch (e) { console.warn("Firestore off:", e); }
  return db;
}

export async function pushReports(reports, deskName) {
  const d = getDb(); if (!d) throw new Error("FIRESTORE_NOT_READY");
  let n = 0;
  for (const r of reports) {
    await setDoc(doc(d, COLL, r.id), { id: r.id, kind: r.kind, text: r.text, fields: r.fields, desk: r.desk || deskName,
      where: r.where, at: r.at, reunited: !!r.reunited, demo: true });
    n++;
  }
  return n;
}

export async function pullReports() {
  const d = getDb(); if (!d) throw new Error("FIRESTORE_NOT_READY");
  const snap = await getDocs(query(collection(d, COLL), where("reunited", "==", false), limit(2000)));
  return snap.docs.map((x) => ({ ...x.data(), synced: true }));
}
