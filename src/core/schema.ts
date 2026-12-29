export const SCHEMA = `
CREATE TABLE owners (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, commission_pct INTEGER NOT NULL);
CREATE TABLE apartments (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL, bedrooms INTEGER NOT NULL, max_guests INTEGER NOT NULL,
  owner_id INTEGER NOT NULL REFERENCES owners(id), min_nights INTEGER NOT NULL,
  rate_low INTEGER NOT NULL, rate_mid INTEGER NOT NULL, rate_high INTEGER NOT NULL, cleaning_fee INTEGER NOT NULL);
CREATE TABLE guests (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, phone TEXT, language TEXT NOT NULL DEFAULT 'en',
  erased INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE UNIQUE INDEX guest_email ON guests(email) WHERE email IS NOT NULL;
CREATE TABLE bookings (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('stay','block')),
  apartment_id INTEGER NOT NULL REFERENCES apartments(id), guest_id INTEGER REFERENCES guests(id),
  arrival TEXT NOT NULL, departure TEXT NOT NULL, guests INTEGER NOT NULL DEFAULT 0,
  channel TEXT NOT NULL DEFAULT 'direct', channel_pct INTEGER NOT NULL DEFAULT 0, commission_pct INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('confirmed','checked_in','checked_out','cancelled')),
  rent INTEGER NOT NULL DEFAULT 0, cleaning INTEGER NOT NULL DEFAULT 0, reason TEXT,
  damage_status TEXT NOT NULL DEFAULT 'none', damage_kept INTEGER NOT NULL DEFAULT 0, damage_note TEXT,
  created_at TEXT NOT NULL, CHECK (departure > arrival));
CREATE INDEX booking_dates ON bookings(apartment_id, arrival, departure);
CREATE INDEX booking_guest ON bookings(guest_id);
CREATE TABLE enquiries (
  id INTEGER PRIMARY KEY, guest_id INTEGER NOT NULL REFERENCES guests(id), source TEXT NOT NULL,
  arrival TEXT NOT NULL, departure TEXT NOT NULL, guests INTEGER NOT NULL, message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new','quoted','booked','lost')),
  apartment_id INTEGER REFERENCES apartments(id), quote_rent INTEGER, quote_cleaning INTEGER, quoted_at TEXT,
  lost_reason TEXT, booking_id INTEGER REFERENCES bookings(id), created_at TEXT NOT NULL);
CREATE TABLE extras (
  booking_id INTEGER NOT NULL REFERENCES bookings(id), code TEXT NOT NULL, qty INTEGER NOT NULL, unit_price INTEGER NOT NULL,
  PRIMARY KEY (booking_id, code));
CREATE TABLE payments (
  id TEXT PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id), kind TEXT NOT NULL CHECK (kind IN ('payment','refund')),
  method TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0), paid_on TEXT NOT NULL);
CREATE INDEX payment_booking ON payments(booking_id);
CREATE TABLE cleanings (
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id), apartment_id INTEGER NOT NULL,
  date TEXT NOT NULL, cleaner TEXT, done INTEGER NOT NULL DEFAULT 0);
CREATE INDEX cleaning_apartment ON cleanings(apartment_id, done);
CREATE TABLE activity (
  id INTEGER PRIMARY KEY, guest_id INTEGER, booking_id INTEGER, at TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL DEFAULT '');
CREATE INDEX activity_guest ON activity(guest_id);

-- Last line of defence: even if the code above it is wrong, two live bookings can never share a night.
-- Leaving and arriving on the same day is allowed.
CREATE TRIGGER no_overlap_insert BEFORE INSERT ON bookings WHEN NEW.status <> 'cancelled' AND EXISTS (
  SELECT 1 FROM bookings b WHERE b.apartment_id = NEW.apartment_id AND b.status <> 'cancelled'
    AND b.arrival < NEW.departure AND b.departure > NEW.arrival)
BEGIN SELECT RAISE(ABORT, 'overlap'); END;
CREATE TRIGGER no_overlap_update BEFORE UPDATE OF apartment_id, arrival, departure, status ON bookings
WHEN NEW.status <> 'cancelled' AND EXISTS (
  SELECT 1 FROM bookings b WHERE b.id <> NEW.id AND b.apartment_id = NEW.apartment_id AND b.status <> 'cancelled'
    AND b.arrival < NEW.departure AND b.departure > NEW.arrival)
BEGIN SELECT RAISE(ABORT, 'overlap'); END;
`;
