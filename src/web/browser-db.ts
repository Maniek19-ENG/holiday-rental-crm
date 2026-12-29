import initSqlJs from 'sql.js/dist/sql-asm.js';
import { handle, type Reply } from '../core/api';
import { officeDay } from '../core/dates';
import type { Db, Val } from '../core/db';
import { seed } from '../core/seed';

const STORE = 'crm-demo-1'; // raise the number when the tables change

/** The public demo: the same API over SQLite in the visitor's own browser. Nothing is sent anywhere. */
export async function openBrowserDb(): Promise<(method: string, path: string, body?: unknown) => Reply> {
  const SQL = await initSqlJs();
  const today = officeDay(new Date());
  let saved: Uint8Array | null = null;
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    if (s?.day === today) saved = Uint8Array.from(atob(s.data), (c) => c.charCodeAt(0)); // a new day gets fresh arrivals
  } catch { /* storage is off or damaged: start again */ }

  const d = new SQL.Database(saved);
  let depth = 0;
  const db: Db = {
    all: <T,>(q: string, ...p: Val[]) => {
      const s = d.prepare(q);
      try {
        s.bind(p);
        const rows: T[] = [];
        while (s.step()) rows.push(s.getAsObject() as T);
        return rows;
      } finally { s.free(); }
    },
    run: (q, ...p) => { d.run(q, p); },
    script: (q) => { d.exec(q); },
    tx: (fn) => {
      if (depth) return fn();
      depth++; d.run('BEGIN');
      try { const r = fn(); d.run('COMMIT'); return r; } catch (e) { d.run('ROLLBACK'); throw e; } finally { depth--; }
    },
  };
  const save = () => {
    try {
      let data = '';
      for (const b of d.export()) data += String.fromCharCode(b);
      localStorage.setItem(STORE, JSON.stringify({ day: today, data: btoa(data) }));
    } catch { /* storage is off or full: the demo still works until the page is closed */ }
  };
  if (!saved) { seed(db, new Date()); save(); }
  return (method, path, body) => {
    const r = handle(db, method, path, body, { demo: true });
    if (method !== 'GET' && r.status === 200) save();
    return r;
  };
}
