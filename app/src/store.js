// Local report board (this desk or this phone). localStorage works offline and survives a reload.
const KEY = "melaMilap.reports.v1";
const QKEY = "melaMilap.queue.v1";
const listeners = new Set();

export const all = () => JSON.parse(localStorage.getItem(KEY) || "[]");
const save = (list) => { localStorage.setItem(KEY, JSON.stringify(list)); listeners.forEach((f) => f(list)); };
export const onChange = (f) => listeners.add(f);
export const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();

export function add(report) { const list = all(); list.unshift(report); save(list); return report; }
export function update(id, patch) { save(all().map((r) => (r.id === id ? { ...r, ...patch } : r))); }
export function upsertMany(reports) {
  const list = all(); const ids = new Set(list.map((r) => r.id));
  for (const r of reports) if (!ids.has(r.id)) list.push(r);
  save(list);
}
export function clear() { save([]); }

// Reports written with no model and no signal wait here until a desk or the cloud can read them properly.
export const queue = () => JSON.parse(localStorage.getItem(QKEY) || "[]");
export const setQueue = (q) => { localStorage.setItem(QKEY, JSON.stringify(q)); listeners.forEach((f) => f(all())); };
