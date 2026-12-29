import type { Channel, ExtraCode } from './pricing';

export type Lang = 'en' | 'pl' | 'es';
export type Status = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';

export interface Owner { id: number; name: string; email: string | null; commission_pct: number }
export interface Apartment {
  id: number; name: string; area: string; bedrooms: number; max_guests: number; owner_id: number; min_nights: number;
  rate_low: number; rate_mid: number; rate_high: number; cleaning_fee: number;
}
export interface Guest { id: number; name: string; email: string | null; phone: string | null; language: Lang; erased: number; created_at: string }
export interface Booking {
  id: number; kind: 'stay' | 'block'; apartment_id: number; guest_id: number | null; arrival: string; departure: string; guests: number;
  channel: Channel; channel_pct: number; commission_pct: number; status: Status; rent: number; cleaning: number; reason: string | null;
  damage_status: 'none' | 'held' | 'returned' | 'part_kept'; damage_kept: number; damage_note: string | null; created_at: string;
}
/** A booking with names and money worked out, ready to show. */
export interface BookingView extends Booking {
  apartment: string; guest: string | null; phone: string | null; extras_total: number; total: number; paid: number;
  outstanding: number; overdue: number; deposit: number; deposit_due: string; balance_due: string;
}
export interface Extra { code: ExtraCode; qty: number; unit_price: number }
export interface Payment { id: string; kind: 'payment' | 'refund'; method: string; amount: number; paid_on: string }
export interface Cleaning { id: number; booking_id: number; apartment_id: number; apartment: string; date: string; cleaner: string | null; done: number; next_arrival: string | null }
export interface Activity { id: number; booking_id: number | null; at: string; kind: string; text: string }
export interface BookingDetail { booking: BookingView; extras: Extra[]; payments: Payment[]; cleaning: Cleaning | null; refundable: number }
export interface Enquiry {
  id: number; guest_id: number; guest: string; email: string | null; phone: string | null; language: Lang; source: string;
  arrival: string; departure: string; guests: number; message: string; status: 'new' | 'quoted' | 'booked' | 'lost';
  apartment_id: number | null; apartment: string | null; quote_rent: number | null; quote_cleaning: number | null; quoted_at: string | null;
  lost_reason: string | null; booking_id: number | null; created_at: string; reply: string | null;
}
export interface Option {
  apartment: Apartment; free: boolean; why: '' | 'taken' | 'small' | 'short';
  nights: number; rent: number; cleaning: number; discount: number; total: number;
}
export interface Today {
  today: string; arrivals: (BookingView & { ready: boolean })[]; departures: BookingView[]; cleanings: Cleaning[];
  overdue: BookingView[]; enquiries: Enquiry[]; in_house: number; apartments: number;
}
export interface CalendarData { today: string; from: string; days: number; apartments: Apartment[]; bookings: BookingView[] }
export interface GuestRow extends Guest { stays: number; last_departure: string | null; next_arrival: string | null; spent: number }
export interface GuestDetail { guest: Guest; bookings: BookingView[]; enquiries: Enquiry[]; activity: Activity[] }
export interface StatementLine {
  booking_id: number; apartment: string; arrival: string; departure: string; channel: string;
  rent: number; channel_fee: number; commission: number; payout: number;
}
export interface Statement {
  owner: Owner; apartments: Apartment[]; lines: StatementLine[]; rent: number; channel_fee: number; commission: number; payout: number;
}
