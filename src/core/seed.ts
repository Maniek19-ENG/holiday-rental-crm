import { Crm, type GuestInput } from './crm';
import { addDays, officeDay } from './dates';
import type { Db } from './db';
import type { Channel, ExtraCode } from './pricing';
import type { Lang } from './types';
import { SCHEMA } from './schema';

// Everything here is invented. Emails use example.com and phone numbers use the UK range reserved for fiction.
const OWNERS: [string, number][] = [['Ingrid Solberg', 20], ['Piotr Zawadzki', 18], ['Carmen Ibáñez', 20], ['Tom and Ruth Ellery', 22]];
// name, area, bedrooms, sleeps, owner, min nights, low, mid, high, cleaning (euros)
const FLATS: [string, string, number, number, number, number, number, number, number, number][] = [
  ['Almendro 3B', 'La Mata', 2, 4, 1, 3, 52, 74, 118, 55],
  ['Bahía 12', 'Torrevieja', 1, 2, 1, 3, 41, 58, 89, 45],
  ['Casa Limón', 'Guardamar', 3, 6, 2, 5, 84, 122, 205, 85],
  ['Duna Azul', 'La Mata', 2, 5, 2, 3, 57, 82, 132, 60],
  ['El Faro 7', 'Torrevieja', 2, 4, 3, 3, 49, 71, 112, 55],
  ['Higuera', 'Cabo Roig', 3, 6, 3, 5, 78, 114, 189, 80],
  ['Mirador 5A', 'Punta Prima', 2, 4, 4, 3, 61, 88, 141, 60],
  ['Villa Retama', 'Orihuela Costa', 4, 8, 4, 7, 128, 186, 320, 120],
];
// First names and surnames are combined, so most guests are new and a few come back.
const NAMES: Record<Lang, [string[], string[]]> = {
  en: [['Hanna', 'Gareth', 'Declan', 'Sophie', 'Joost', 'Moira', 'Priya', 'Henrik', 'Yvonne', 'Callum', 'Niamh'], ['Lindqvist', 'Pugh', 'Moran', 'Aldridge', 'van Rijn', 'Sutherland', 'Nair', 'Dahl', 'Baptiste', 'Thackeray']],
  pl: [['Marek', 'Agnieszka', 'Tomasz', 'Beata', 'Paweł', 'Ewa', 'Rafał', 'Magda', 'Piotr', 'Zofia', 'Łukasz'], ['Kowal', 'Wróbel', 'Żuk', 'Sikora', 'Gołąb', 'Mazurek', 'Dudek', 'Zając']],
  es: [['Lucía', 'Íñigo', 'Rosa', 'Andrés', 'Nerea'], ['Ferrándiz', 'Larrea', 'Quintanilla', 'Alcaraz']],
};
const MIX: Lang[] = ['en', 'pl', 'en', 'es', 'en', 'pl', 'en'];
const CLEANERS = ['Dolores', 'Oksana', 'Beatriz'];

/** Small fixed random generator, so the demo looks the same for everyone on the same day. */
function random(seedValue: number) {
  let s = seedValue;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

function wipe(db: Db) {
  for (const t of ['activity', 'cleanings', 'payments', 'extras', 'enquiries', 'bookings', 'guests', 'apartments', 'owners']) db.run(`DROP TABLE IF EXISTS ${t}`);
}

/**
 * Builds the demo by replaying about five months of work through the same rules the app uses:
 * the clock is moved day by day and bookings, payments, check-ins and cleanings happen in order.
 */
export function seed(db: Db, realNow: Date) {
  const today = officeDay(realNow);
  let now = realNow;
  const crm = new Crm(db, () => now);
  const rnd = random(20261);
  const pick = <V>(a: readonly V[]) => a[Math.floor(rnd() * a.length)];
  const events: { at: string; order: number; run: () => void }[] = [];
  const on = (at: string, order: number, run: () => void) => events.push({ at, order, run });

  const known: GuestInput[] = [];
  const used: Record<Lang, number> = { en: 0, pl: 0, es: 0 };
  const person = (): GuestInput => {
    const i = known.length;
    if (i > 12 && rnd() < 0.12) return known[Math.floor(rnd() * (i - 10))];
    const language = MIX[i % MIX.length], [first, last] = NAMES[language], n = used[language]++;
    const g = { name: `${first[n % first.length]} ${last[n % last.length]}`, language, email: `guest${i + 1}@example.com`, phone: i % 4 === 3 ? null : `+44 7700 900${100 + (i % 100)}` };
    known.push(g);
    return g;
  };

  const plan = (flat: number, arrival: string, nights: number, opt: { unpaid?: boolean } = {}) => {
    const departure = addDays(arrival, nights);
    const lead = addDays(arrival, -4 - Math.floor(rnd() * 60));
    const booked = lead < today ? lead : addDays(today, -1 - Math.floor(rnd() * 20));
    const channel: Channel = opt.unpaid ? 'direct' : pick(['direct', 'direct', 'Booking.com', 'Airbnb'] as const);
    const guests = 1 + Math.floor(rnd() * FLATS[flat - 1][3]);
    const extra = pick<ExtraCode | null>(['transfer', 'beach', 'cot', 'late_shop', null, null]);
    const cleaner = pick(CLEANERS);
    const method = channel === 'direct' ? pick(['transfer', 'card']) : 'portal';
    let id = 0, n = 0;
    const settle = (share: 'deposit' | 'all') => {
      const b = crm.bookingDetail(id).booking;
      const amount = share === 'all' ? b.outstanding : b.deposit;
      if (amount > 0) crm.pay(id, `seed-${id}-${n++}`, 'payment', method, amount);
    };
    on(booked, 5, () => {
      id = crm.createBooking({ apartmentId: flat, arrival, departure, guests, channel }, person());
      if (extra) crm.setExtra(id, extra, extra === 'transfer' ? 2 : 1);
      crm.setCleaning(crm.bookingDetail(id).cleaning!.id, false, cleaner);
    });
    const depositDay = addDays(booked, 1);
    if (depositDay <= today) on(depositDay, 4, () => settle('deposit'));
    const early = addDays(arrival, -31);
    const balanceDay = early > depositDay ? early : addDays(depositDay, 1);
    if (balanceDay <= today && !opt.unpaid) on(balanceDay, 4, () => settle('all'));
    if (arrival < today) {
      on(arrival, 3, () => { settle('all'); crm.checkIn(id); });
      if (departure < today) {
        on(departure, 1, () => crm.checkOut(id, 0, ''));
        on(departure, 2, () => crm.setCleaning(crm.bookingDetail(id).cleaning!.id, true, cleaner));
      }
    }
  };

  // Fixed scenes, so today always has work in it: a same-day turnover, a plain arrival and a plain departure.
  const fixed: Record<number, [number, number, { unpaid?: boolean }?][]> = {
    1: [[-6, 6], [0, 7]], 3: [[-5, 5]], 4: [[0, 5, { unpaid: true }]], 5: [[-3, 8]], 7: [[-9, 14]], 8: [[12, 10, { unpaid: true }]],
  };
  FLATS.forEach((f, i) => {
    const flat = i + 1, scenes = fixed[flat] ?? [];
    let day = -110 + Math.floor(rnd() * 12);
    while (day < 100) {
      const nights = f[5] + Math.floor(rnd() * 8);
      const hit = scenes.find(([start, len]) => day < start + len && day + nights > start);
      if (hit) { day = hit[0] + hit[1] + Math.floor(rnd() * 3); continue; }
      // Random stays never touch today: that day belongs to the fixed scenes.
      if (day > 0 || day + nights < 0) plan(flat, addDays(today, day), nights);
      day += nights + Math.floor(rnd() * (day > 0 ? 24 : 9));
    }
    for (const [start, len, opt] of scenes) plan(flat, addDays(today, start), len, opt);
  });

  const ask = (daysAgo: number, start: number, nights: number, guests: number, source: string, who: GuestInput, message: string, after?: (id: number) => void) =>
    on(addDays(today, -daysAgo), 7, () => {
      const id = crm.createEnquiry({ arrival: addDays(today, start), departure: addDays(today, start + nights), guests, message, source }, who);
      after?.(id);
    });
  const g = (name: string, language: GuestInput['language'], n: number, phone = true): GuestInput => ({ name, language, email: `enquiry${n}@example.com`, phone: phone ? `+44 7700 900${200 + n}` : null });
  const quoteFirstFree = (start: number, nights: number, guests: number) => (id: number) => {
    const o = crm.availability(addDays(today, start), addDays(today, start + nights), guests).find((x) => x.free);
    if (o) crm.quote(id, o.apartment.id);
  };
  ask(2, 40, 7, 4, 'whatsapp', g('Joanna Pietrzak', 'pl', 1), 'Dzień dobry, szukamy apartamentu dla 2 dorosłych i 2 dzieci, najlepiej blisko plaży. Czy jest łóżeczko?');
  ask(1, 64, 10, 2, 'website', g('Martin Oakes', 'en', 2), 'Is there parking near the apartment? We land in Alicante after 22:00.');
  ask(0, 21, 5, 5, 'email', g('Elena Robledo', 'es', 3, false), '¿Tienen algo para cinco personas? Viajamos con un perro pequeño.');
  ask(4, 52, 7, 4, 'phone', g('Siobhan Keane', 'en', 4), 'Wants a terrace and a lift. Call back after 17:00.', quoteFirstFree(52, 7, 4));
  ask(3, 75, 14, 6, 'website', g('Grzegorz Hałas', 'pl', 5), 'Dwa tygodnie dla sześciu osób, zależy nam na klimatyzacji.', quoteFirstFree(75, 14, 6));
  ask(9, 33, 7, 2, 'website', g('Wendy Marsh', 'en', 6), 'Any discount for a week?', (id) => crm.loseEnquiry(id, 'price'));
  // The owner of Bahía 12 stays in her own apartment, if it is still free.
  on(today, 8, () => {
    for (let d = 5; d < 60; d++) {
      const o = crm.availability(addDays(today, d), addDays(today, d + 6), 1).find((x) => x.apartment.name === 'Bahía 12');
      if (o?.free) { crm.block(o.apartment.id, addDays(today, d), addDays(today, d + 6), 'owner'); return; }
    }
  });

  events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.order - b.order));
  db.tx(() => {
    wipe(db);
    db.script(SCHEMA);
    OWNERS.forEach(([name, commission], i) => db.run('INSERT INTO owners VALUES (?,?,?,?)', i + 1, name, `owner${i + 1}@example.com`, commission));
    FLATS.forEach(([name, area, beds, sleeps, owner, min, low, mid, high, cleaning], i) =>
      db.run('INSERT INTO apartments VALUES (?,?,?,?,?,?,?,?,?,?,?)', i + 1, name, area, beds, sleeps, owner, min, low * 100, mid * 100, high * 100, cleaning * 100));
    for (const e of events) {
      now = e.at === today ? realNow : new Date(`${e.at}T${String(8 + e.order).padStart(2, '0')}:15:00Z`);
      e.run();
    }
  });
}
