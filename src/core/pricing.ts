import { addDays, daysBetween } from './dates';

export const DEPOSIT_PCT = 30;
export const BALANCE_DAYS = 30;      // the balance is due this many days before arrival
export const DEPOSIT_GRACE_DAYS = 3; // days to pay the first 30%
export const DAMAGE_DEPOSIT = 200_00;

/** All money is in integer cents. */
export const pct = (cents: number, percent: number) => Math.round((cents * percent) / 100);

export const EXTRAS = {
  transfer: { name: 'Airport transfer, one way', price: 65_00 },
  late_shop: { name: 'Shopping before a late arrival', price: 25_00 },
  cot: { name: 'Cot and high chair', price: 20_00 },
  beach: { name: 'Beach kit for the whole stay', price: 30_00 },
} as const;
export type ExtraCode = keyof typeof EXTRAS;

/** Commission the portal keeps, in percent. Sample values, stored on each booking when it is made. */
export const CHANNELS = { direct: 0, 'Booking.com': 15, Airbnb: 15 } as const;
export type Channel = keyof typeof CHANNELS;

export interface Rates { rate_low: number; rate_mid: number; rate_high: number; cleaning_fee: number }

export function season(date: string): 'low' | 'mid' | 'high' {
  const m = Number(date.slice(5, 7));
  if (m === 7 || m === 8) return 'high';
  return m >= 4 && m <= 10 ? 'mid' : 'low';
}

/** Each night is priced by its own season; long stays get a discount on the rent only. */
export function price(r: Rates, arrival: string, departure: string) {
  const nights = daysBetween(arrival, departure);
  let sum = 0;
  for (let i = 0; i < nights; i++) sum += r[`rate_${season(addDays(arrival, i))}`];
  const discount = nights >= 28 ? 20 : nights >= 7 ? 5 : 0;
  const rent = sum - pct(sum, discount);
  return { nights, rent, cleaning: r.cleaning_fee, discount, total: rent + r.cleaning_fee };
}

/** What should have been paid by `today`, and when the next part falls due. */
export function schedule(total: number, paid: number, createdOn: string, arrival: string, today: string) {
  const deposit = pct(total, DEPOSIT_PCT);
  const balanceDue = addDays(arrival, -BALANCE_DAYS) > createdOn ? addDays(arrival, -BALANCE_DAYS) : createdOn;
  const graceEnd = addDays(createdOn, DEPOSIT_GRACE_DAYS);
  const depositDue = graceEnd < balanceDue ? graceEnd : balanceDue;
  const required = today >= balanceDue ? total : today >= depositDue ? deposit : 0;
  return {
    deposit, depositDue, balanceDue,
    outstanding: total - paid,
    overdue: Math.max(0, required - paid),
  };
}
