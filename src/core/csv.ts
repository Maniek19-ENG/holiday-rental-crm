import type { Statement } from './types';

/** Quotes a cell and stops spreadsheets from running text that looks like a formula. */
export const cell = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

export function statementCsv(s: Statement): string {
  const e = (c: number) => (c / 100).toFixed(2);
  const rows = [
    ['Booking', 'Apartment', 'Arrival', 'Departure', 'Channel', 'Rent EUR', 'Portal fee EUR', 'Commission EUR', 'Owner receives EUR'],
    ...s.lines.map((l) => [`B-${1000 + l.booking_id}`, l.apartment, l.arrival, l.departure, l.channel, e(l.rent), e(l.channel_fee), e(l.commission), e(l.payout)]),
    ['Total', '', '', '', '', e(s.rent), e(s.channel_fee), e(s.commission), e(s.payout)],
  ];
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
