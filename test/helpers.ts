import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../src/core/db';

export function nodeDb(): Db {
  const d = new DatabaseSync(':memory:');
  let depth = 0;
  return {
    all: (q, ...p) => d.prepare(q).all(...p) as never,
    run: (q, ...p) => { d.prepare(q).run(...p); },
    script: (q) => d.exec(q),
    tx: (fn) => {
      if (depth) return fn();
      depth++; d.exec('BEGIN');
      try { const r = fn(); d.exec('COMMIT'); return r; } catch (e) { d.exec('ROLLBACK'); throw e; } finally { depth--; }
    },
  };
}
