import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cell, statementCsv } from '../src/core/csv';
import type { Statement } from '../src/core/types';
import { parseEuro, plain } from '../src/web/format';
import { PL, translate } from '../src/web/i18n';
import { samePassword, sessionCookie, validSession } from '../src/worker/session';

it('reads amounts the way people type them', () => {
  expect(['120', '120.5', '1 200,50', '€85', '', '-5', '1.200,50', '12.345', 'abc'].map(parseEuro)).toEqual([12000, 12050, 120050, 8500, null, null, null, null, null]);
});

it('finds Polish and Spanish names typed without accents', () => expect([plain('Beata Kołodziej'), plain('Íñigo Żak')]).toEqual(['beata kolodziej', 'inigo zak']));

it('writes a CSV that opens safely in a spreadsheet', () => {
  expect([cell('=1+1'), cell('Casa "Sol", 2'), cell('Bahía 12')]).toEqual(["'=1+1", '"Casa ""Sol"", 2"', 'Bahía 12']);
  const sum = { rent: 15000, channel_fee: 0, commission: 3000, payout: 12000 };
  const s = { lines: [{ booking_id: 1, apartment: 'One', arrival: '2027-03-01', departure: '2027-03-04', channel: 'direct', ...sum }], ...sum } as unknown as Statement;
  expect(statementCsv(s).split('\r\n').slice(1)).toEqual(['B-1001,One,2027-03-01,2027-03-04,direct,150.00,0.00,30.00,120.00', 'Total,,,,,150.00,0.00,30.00,120.00', '']);
});

it('has a Polish text for everything the interface and the rules can say', () => {
  const web = readdirSync('src/web').filter((f) => /\.tsx?$/.test(f) && f !== 'i18n.ts').map((f) => 'src/web/' + f);
  const missing = new Set<string>();
  let found = 0;
  for (const f of [...web, 'src/core/crm.ts', 'src/core/api.ts', 'src/worker/index.ts']) {
    const src = readFileSync(f, 'utf8');
    const texts = [
      ...src.matchAll(/(?:\bt\(|(?:Rule|Api)Error\(|error: |answer\(\d+, |\?\? )'([^']+)'/g),
      ...src.matchAll(/'refund' \? '([^']+)' : '([^']+)'/g),
      ...[...src.matchAll(/^(?:export )?const (?:PAGES|STATUS|METHOD|LOST|SOURCE|EVENT|LANGUAGE)\b.*?\};?/gms)].flatMap((m) => [...m[0].matchAll(/: '([^']+)'/g)]),
    ].flatMap((m) => m.slice(1));
    for (const x of texts) if (/^[A-Z{]/.test(x)) { found++; if (!(x in PL)) missing.add(x); }
  }
  expect([...missing]).toEqual([]);
  expect(found).toBeGreaterThan(200);
});

it('fills in names and numbers', () => {
  expect(translate('pl', '{apartment} sleeps {n} at most.', { apartment: 'Duna', n: 4 })).toBe('Duna: liczba miejsc to 4.');
  expect([translate('en', '{n} nights', { n: 1 }), translate('en', '{n} nights', { n: 2 })]).toEqual(['1 night', '2 nights']);
});

describe('signing in', () => {
  const now = 1_800_000_000_000, value = (c: string) => c.split(';')[0];
  it('lasts until it expires or the password changes', async () => {
    const c = await sessionCookie('secret', true, now);
    expect(c).toMatch(/HttpOnly; SameSite=Strict; Secure$/);
    expect(await validSession(`a=1; ${value(c)}`, 'secret', now)).toBe(true);
    expect(await validSession(value(c), 'other', now)).toBe(false);
    expect(await validSession(value(c), 'secret', now + 13 * 3_600_000)).toBe(false);
  });
  it('cannot be extended or made up', async () => {
    const c = value(await sessionCookie('secret', true, now));
    expect(await validSession(c.replace('=18', '=19'), 'secret', now)).toBe(false);
    expect(await validSession('session=9999999999999.' + '0'.repeat(64), 'secret')).toBe(false);
    expect(await validSession('', 'secret')).toBe(false);
  });
  it('compares passwords', async () => expect([await samePassword('a', 'a'), await samePassword('', 'a'), await samePassword('ab', 'a')]).toEqual([true, false, false]));
});
