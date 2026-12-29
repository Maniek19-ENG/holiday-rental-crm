export type Val = string | number | null;

/** The few database calls the CRM needs. Implemented for Durable Objects (server), Node (tests) and the browser (public demo). */
export interface Db {
  all<T>(sql: string, ...params: Val[]): T[];
  run(sql: string, ...params: Val[]): void;
  script(sql: string): void;
  tx<T>(fn: () => T): T;
}

/** A business rule said no. The message is a template so the interface can translate it. */
export class RuleError extends Error {
  constructor(message: string, readonly params: Record<string, string | number> = {}, readonly status = 409) {
    super(message);
  }
}
