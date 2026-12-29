import { DurableObject } from 'cloudflare:workers';
import { handle } from '../core/api';
import type { Db, Val } from '../core/db';
import { SCHEMA } from '../core/schema';
import { samePassword, sessionCookie, validSession } from './session';

interface Env { OFFICE: DurableObjectNamespace<Office>; ASSETS: Fetcher; OFFICE_PASSWORD?: string }

const MAX_BODY = 10_000;
const TRIES = 5;
const WAIT_MS = 60_000;

/** The company's database. Its requests run one at a time, so two of them can never win the same night. */
export class Office extends DurableObject<Env> {
  private db: Db;
  private failed = new Map<string, { n: number; until: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    let depth = 0;
    this.db = {
      all: <T,>(q: string, ...p: Val[]) => sql.exec(q, ...p).toArray() as T[],
      run: (q, ...p) => { sql.exec(q, ...p); },
      script: (q) => { sql.exec(q); },
      tx: (fn) => {
        if (depth) return fn();
        depth++;
        try { return ctx.storage.transactionSync(fn); } finally { depth--; }
      },
    };
    if (!this.db.all("SELECT 1 FROM sqlite_master WHERE name = 'bookings'").length) this.db.tx(() => this.db.script(SCHEMA));
  }

  /** Five wrong passwords from one address mean a minute of waiting. */
  async signIn(address: string, password: string): Promise<'ok' | 'wrong' | 'wait'> {
    const now = Date.now(), f = this.failed.get(address);
    if (f && f.n >= TRIES && f.until > now) return 'wait';
    if (await samePassword(password, this.env.OFFICE_PASSWORD!)) { this.failed.delete(address); return 'ok'; }
    if (this.failed.size > 5000) this.failed.clear();
    const last = this.failed.get(address); // read again: other tries may have come in meanwhile
    this.failed.set(address, { n: last && last.until > now ? last.n + 1 : 1, until: now + WAIT_MS });
    return 'wrong';
  }

  request(method: string, path: string, body: unknown): { status: number; json: string } {
    const r = handle(this.db, method, path, body);
    return { status: r.status, json: JSON.stringify(r.body) };
  }
}

const answer = (status: number, error: string) => Response.json({ error }, { status });

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!env.OFFICE_PASSWORD) return answer(500, 'Something went wrong. Try again.');
    try {
      let body: Record<string, unknown> = {};
      if (req.method !== 'GET') {
        // A form on another website cannot send this type, so it cannot act for someone who is signed in here.
        if (!req.headers.get('content-type')?.startsWith('application/json')) return answer(415, 'Not found.');
        const raw = await req.text();
        if (raw.length > MAX_BODY) return answer(413, 'That is too much text.');
        try { body = raw ? JSON.parse(raw) : {}; } catch { return answer(400, 'Not found.'); }
      }
      const office = env.OFFICE.get(env.OFFICE.idFromName('office'));
      const secure = url.protocol === 'https:';
      if (url.pathname === '/api/sign-in' && req.method === 'POST') {
        const result = await office.signIn(req.headers.get('cf-connecting-ip') ?? '', String(body?.password ?? ''));
        if (result === 'wait') return answer(429, 'Too many tries. Wait a minute.');
        if (result === 'wrong') return answer(403, 'Wrong password.');
        return Response.json({ ok: true }, { headers: { 'set-cookie': await sessionCookie(env.OFFICE_PASSWORD, secure) } });
      }
      if (url.pathname === '/api/sign-out' && req.method === 'POST') return Response.json({ ok: true }, { headers: { 'set-cookie': await sessionCookie(null, secure) } });
      if (!(await validSession(req.headers.get('cookie') ?? '', env.OFFICE_PASSWORD))) return answer(401, 'Sign in first.');

      const r = await office.request(req.method, url.pathname.slice(4) + url.search, body);
      return new Response(r.json, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    } catch (e) {
      console.error(e);
      return answer(500, 'Something went wrong. Try again.');
    }
  },
} satisfies ExportedHandler<Env>;
