import { DEPOSIT_PCT } from './pricing';
import type { Lang } from './types';

export const COMPANY = 'Brisanova Stays';

/** The reply an agent copies into WhatsApp or email, in the language the guest wrote in. */
export function quoteMessage(lang: Lang, q: { name: string; apartment: string; area: string; arrival: string; departure: string; nights: number; total: number; deposit: number }) {
  const locale = { en: 'en-GB', pl: 'pl-PL', es: 'es-ES' }[lang];
  const money = (c: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(c / 100);
  const day = (d: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
  const first = q.name.split(' ')[0];
  const [a, b, total, dep] = [day(q.arrival), day(q.departure), money(q.total), money(q.deposit)];
  if (lang === 'pl') return `Dzień dobry ${first},\n\napartament ${q.apartment} (${q.area}) jest wolny od ${a} do ${b}. Liczba nocy: ${q.nights}. Cena za cały pobyt ze sprzątaniem to ${total}.\n\nŻeby potwierdzić rezerwację, prosimy o wpłatę ${DEPOSIT_PCT}% (${dep}). Resztę płaci się 30 dni przed przyjazdem.\n\nPozdrawiamy,\n${COMPANY}`;
  if (lang === 'es') return `Hola, ${first}:\n\nEl apartamento ${q.apartment} (${q.area}) está libre del ${a} al ${b}. Noches: ${q.nights}. El precio total con limpieza es de ${total}.\n\nPara confirmar la reserva pedimos el ${DEPOSIT_PCT} % (${dep}). El resto se paga 30 días antes de la llegada.\n\nUn saludo,\n${COMPANY}`;
  return `Hello ${first},\n\n${q.apartment} (${q.area}) is free from ${a} to ${b}. Nights: ${q.nights}. The price for the whole stay with cleaning is ${total}.\n\nTo confirm the booking we ask for ${DEPOSIT_PCT}% (${dep}). The rest is due 30 days before you arrive.\n\nKind regards,\n${COMPANY}`;
}
