export type Locale = 'en' | 'pl';

/** English texts are the keys. A test checks that none is missing here. */
export const PL: Record<string, string> = {
  // navigation
  'Today': 'Dziś', 'Enquiries': 'Zapytania', 'Calendar': 'Kalendarz', 'Guests': 'Goście', 'Owners': 'Właściciele', 'Main menu': 'Menu główne', 'Skip to content': 'Przejdź do treści',
  'Language': 'Język', '{n} new': 'Nowe: {n}', 'Demo. The company and all people are invented. Your changes stay in this browser.': 'Wersja pokazowa. Firma i wszystkie osoby są wymyślone. Zmiany zostają w tej przeglądarce.',
  'Sign in': 'Zaloguj', 'Sign out': 'Wyloguj', 'Password': 'Hasło', 'Wrong password.': 'Złe hasło.', 'Too many tries. Wait a minute.': 'Za dużo prób. Poczekaj minutę.', 'Sign in first.': 'Najpierw się zaloguj.',
  'Reset the demo': 'Zacznij od nowa', 'Yes, reset': 'Tak, od nowa', 'No': 'Nie', 'Demo data is back to the start.': 'Dane pokazowe są znów takie jak na początku.',
  'Loading…': 'Wczytuję…', 'Try again': 'Spróbuj ponownie', 'Close': 'Zamknij',
  // today
  'Guests are in {n} of {all} apartments.': 'Zajęte apartamenty: {n} z {all}.', 'Leaving': 'Wyjeżdżają', 'Nobody else leaves today.': 'Nikt więcej dziś nie wyjeżdża.', 'was due {day}': 'termin minął {day}',
  'Check out': 'Wymelduj', 'To clean': 'Do sprzątania', 'Every apartment is clean.': 'Wszystkie apartamenty są czyste.', 'Nobody assigned': 'Nikt nieprzypisany', 'next guest arrives today': 'następny gość przyjeżdża dziś',
  'next guest {day}': 'następny gość {day}', 'Guest still inside': 'Gość jeszcze w środku', 'Mark as clean': 'Posprzątane', '{apartment} is clean.': '{apartment}: posprzątane.',
  'Arriving': 'Przyjeżdżają', 'Nobody else arrives today.': 'Nikt więcej dziś nie przyjeżdża.', '{n} guests': 'gości: {n}', '{sum} to pay': 'do zapłaty {sum}', 'Not clean yet': 'Jeszcze nieposprzątane', 'Check in': 'Zamelduj', 'Open': 'Otwórz',
  'Waiting for a reply': 'Czekają na odpowiedź', 'No new enquiries.': 'Brak nowych zapytań.', 'Reply': 'Odpowiedz', 'Payments overdue': 'Zaległe wpłaty', 'Nobody is late with a payment.': 'Nikt nie zalega z wpłatą.', 'arrives {day}': 'przyjazd {day}',
  // stay picker and guest fields
  'Arrival': 'Przyjazd', 'Departure': 'Wyjazd', 'Choose dates to see free apartments.': 'Wybierz daty, żeby zobaczyć wolne apartamenty.', 'Taken': 'Zajęty', 'Sleeps {n}': 'Miejsc: {n}', 'Minimum {n} nights': 'Minimum nocy: {n}',
  'Apartment': 'Apartament', 'Nothing is free for these dates. Try others.': 'W tych dniach nic nie jest wolne. Spróbuj innych dat.', '{n} bedrooms': 'sypialnie: {n}', '{n} nights, {d}% off': 'nocy: {n}, rabat {d}%', '{n} nights': 'nocy: {n}',
  'Full name': 'Imię i nazwisko', 'Email': 'E-mail', 'Phone': 'Telefon', 'Writes in': 'Pisze po', 'English': 'angielsku', 'Polish': 'polsku', 'Spanish': 'hiszpańsku',
  // enquiries
  'New': 'Nowe', 'Offer sent': 'Oferta gotowa', 'Booked': 'Zarezerwowane', 'Lost': 'Stracone', 'Too expensive': 'Za drogo', 'Dates not free': 'Zajęty termin', 'No reply': 'Brak odpowiedzi', 'Other reason': 'Inny powód',
  'Website': 'Strona www', 'WhatsApp': 'WhatsApp', 'Add enquiry': 'Dodaj zapytanie', 'Deleted guest': 'Usunięty gość', 'Empty': 'Pusto', 'Copied. Paste it into WhatsApp or email.': 'Skopiowane. Wklej do WhatsAppa albo maila.', 'Select the text and copy it by hand.': 'Zaznacz tekst i skopiuj go ręcznie.',
  'Guest card': 'Karta gościa', 'Reply to the guest': 'Odpowiedź dla gościa', 'Copy the reply': 'Kopiuj odpowiedź', 'Offer another apartment': 'Zaproponuj inny apartament', 'Booked at the offered price.': 'Zarezerwowane w cenie z oferty.',
  'Guest accepted, make the booking': 'Gość się zgodził, zarezerwuj', 'Prepare the offer': 'Przygotuj ofertę', 'Not happening?': 'Nic z tego?', 'Choose a reason': 'Wybierz powód', 'Mark as lost': 'Oznacz jako stracone', 'Open the booking': 'Otwórz rezerwację',
  'Enquiry saved.': 'Zapytanie zapisane.', 'Came by': 'Skąd przyszło', 'What they asked': 'O co pytają', 'Save enquiry': 'Zapisz zapytanie',
  // calendar
  'New booking': 'Nowa rezerwacja', 'Earlier': 'Wcześniej', 'Later': 'Później', 'Direct': 'Bezpośrednio', 'Portal': 'Portal', 'Payment overdue': 'Zaległa wpłata', 'Closed': 'Zamknięte', 'Click an empty day to book it. {from} to {to}.': 'Kliknij pusty dzień, żeby go zarezerwować. Od {from} do {to}.',
  'Bookings by apartment and day': 'Rezerwacje według apartamentu i dnia', 'Owner stays': 'Pobyt właściciela', 'Repair': 'Remont', 'Booking saved.': 'Rezerwacja zapisana.', 'The dates are closed.': 'Termin jest zamknięty.', 'Close dates': 'Zamknij termin',
  'For': 'Dla kogo', 'A guest': 'Gość', 'The owner': 'Właściciel', 'Repair work': 'Remont', 'Booked through': 'Skąd rezerwacja', '{n}% fee': 'prowizja {n}%', 'Save booking': 'Zapisz rezerwację',
  // booking
  'Confirmed': 'Potwierdzona', 'In the apartment': 'Gość w apartamencie', 'Finished': 'Zakończona', 'Cancelled': 'Odwołana', 'Bank transfer': 'Przelew', 'Card': 'Karta', 'Cash': 'Gotówka', 'Through the portal': 'Przez portal',
  'The dates are open again.': 'Termin jest znów wolny.', 'Open these dates': 'Zwolnij ten termin', 'Checked in. Take {sum} damage deposit.': 'Zameldowano. Pobierz {sum} kaucji.', 'Bill': 'Rachunek', 'Rent': 'Wynajem', 'Cleaning': 'Sprzątanie', 'Remove one': 'Odejmij jeden',
  'Total': 'Razem', 'Refund': 'Zwrot', 'Paid': 'Wpłacono', 'Left to pay': 'Zostało do zapłaty', 'Paid in full': 'Opłacone w całości', '{sum} should have been paid by now.': '{sum} powinno już być wpłacone.', 'First {sum} due {day}.': 'Pierwsza wpłata {sum} do {day}.', 'The rest is due {day}.': 'Reszta do {day}.',
  'Add to the bill': 'Dolicz do rachunku', 'The 30% deposit stays with the company. {sum} goes back to the guest.': 'Zaliczka 30% zostaje w firmie. {sum} wraca do gościa.', 'Damage deposit returned in full.': 'Kaucja oddana w całości.', '{sum} of the damage deposit was kept.': 'Z kaucji zatrzymano {sum}.',
  'Change dates or apartment': 'Zmień termin lub apartament', 'Cancel booking': 'Odwołaj rezerwację', 'Cancel this booking?': 'Odwołać tę rezerwację?', 'The dates open for others. This cannot be undone.': 'Termin będzie wolny dla innych. Tego nie da się cofnąć.', 'Booking cancelled.': 'Rezerwacja odwołana.', 'Yes, cancel it': 'Tak, odwołaj', 'Keep it': 'Zostaw',
  '{sum} recorded.': 'Zapisano {sum}.', 'Refund, €': 'Zwrot, €', 'Payment, €': 'Wpłata, €', 'How': 'Sposób', 'Record refund': 'Zapisz zwrot', 'Record payment': 'Zapisz wpłatę', 'Checked out. Give back {sum}.': 'Wymeldowano. Oddaj {sum}.', 'Something is damaged or missing': 'Coś jest zniszczone albo zginęło',
  'Keep from the {sum} deposit, €': 'Zatrzymaj z kaucji {sum}, €', 'What happened': 'Co się stało', 'Cleaning after the stay': 'Sprzątanie po pobycie', 'Done': 'Zrobione', 'Who cleans': 'Kto sprząta', 'Save': 'Zapisz', 'Saved.': 'Zapisano.',
  'Booking changed.': 'Rezerwacja zmieniona.', 'The stay gets a new price at current rates.': 'Pobyt dostanie nową cenę według obecnych stawek.', 'Save the change': 'Zapisz zmianę',
  'Airport transfer, one way': 'Transfer z lotniska, w jedną stronę', 'Shopping before a late arrival': 'Zakupy przed późnym przyjazdem', 'Cot and high chair': 'Łóżeczko i krzesełko', 'Beach kit for the whole stay': 'Zestaw plażowy na cały pobyt',
  // guests
  'Name, email or phone': 'Nazwisko, e-mail lub telefon', 'Search guests': 'Szukaj gości', 'Name': 'Nazwisko', 'Contact': 'Kontakt', 'Stays': 'Pobyty', 'Next arrival': 'Następny przyjazd', 'Last stay ended': 'Koniec ostatniego pobytu', 'No guest matches "{q}".': 'Nikt nie pasuje do „{q}”.',
  'Edit': 'Edytuj', 'Bookings': 'Rezerwacje', 'No bookings yet.': 'Jeszcze bez rezerwacji.', 'Notes and history': 'Notatki i historia', 'New note': 'Nowa notatka', 'Add': 'Dodaj',
  'Booking made': 'Rezerwacja', 'Booking changed, before: {x}': 'Zmiana rezerwacji, wcześniej: {x}', 'Booking cancelled': 'Rezerwacja odwołana', 'Checked in': 'Zameldowanie', 'Checked out': 'Wymeldowanie', 'Paid {x}': 'Wpłata {x}', 'Refunded {x}': 'Zwrot {x}', 'Asked: {x}': 'Pytanie: {x}', 'Offer sent: {x}': 'Przygotowana oferta: {x}', 'Enquiry closed': 'Zapytanie zamknięte', '{x}': '{x}',
  'Delete personal data?': 'Usunąć dane osobowe?', 'Name, contact, notes and messages are removed for good. Bookings stay in the accounts without a name.': 'Nazwisko, kontakt, notatki i wiadomości znikną na zawsze. Rezerwacje zostaną w rozliczeniach bez nazwiska.', 'Personal data deleted.': 'Dane osobowe usunięte.', 'Yes, delete': 'Tak, usuń', 'Download their data': 'Pobierz dane gościa', 'Delete personal data': 'Usuń dane osobowe',
  // owners
  'Stays that ended in this month. The portal fee comes off the rent first, then our commission.': 'Pobyty zakończone w tym miesiącu. Od wynajmu odejmujemy najpierw prowizję portalu, potem naszą.', 'Commission {n}%': 'Nasza prowizja {n}%', 'Owner receives': 'Dla właściciela', 'Booking': 'Rezerwacja', 'Stay': 'Pobyt', 'Portal fee': 'Prowizja portalu', 'Commission': 'Nasza prowizja',
  'No stays ended in this month.': 'W tym miesiącu nie skończył się żaden pobyt.', 'Download CSV': 'Pobierz CSV', 'Rates: {name}': 'Stawki: {name}', 'New rates apply to new bookings.': 'Nowe stawki działają dla nowych rezerwacji.', 'Night, November to March, €': 'Noc od listopada do marca, €', 'Night, April to June, September, October, €': 'Noc od kwietnia do czerwca oraz we wrześniu i październiku, €', 'Night, July and August, €': 'Noc w lipcu i sierpniu, €', 'Cleaning, €': 'Sprzątanie, €', 'Shortest stay, nights': 'Najkrótszy pobyt, noce', 'Bookings and offers already made keep their price.': 'Gotowe rezerwacje i oferty zachowują swoją cenę.', 'Save rates': 'Zapisz stawki',
  'Add owner': 'Dodaj właściciela', 'Our commission, %': 'Nasza prowizja, %', 'Add apartment': 'Dodaj apartament', 'Apartment name': 'Nazwa apartamentu', 'Town or area': 'Miejscowość', 'Bedrooms': 'Sypialnie', 'Sleeps': 'Liczba miejsc', 'Owner saved.': 'Właściciel zapisany.', 'Apartment saved.': 'Apartament zapisany.', 'Add an owner first, then their apartments.': 'Najpierw dodaj właściciela, potem jego apartamenty.', 'There is already an apartment with this name.': 'Jest już apartament o tej nazwie.',
  // rules
  'This record no longer exists.': 'Tego wpisu już nie ma.', 'This cannot be done at the current stage of the booking.': 'Na tym etapie rezerwacji nie da się tego zrobić.', 'Enter both dates.': 'Podaj obie daty.', 'Departure has to be after arrival.': 'Wyjazd musi być po przyjeździe.', 'A booking can last at most {n} nights.': 'Rezerwacja może trwać najwyżej {n} nocy.',
  '{apartment} is already taken from {from} to {to}.': '{apartment}: termin od {from} do {to} jest już zajęty.', '{apartment} sleeps {n} at most.': '{apartment}: liczba miejsc to {n}.', '{apartment} has a minimum stay of {n} nights.': '{apartment}: minimum nocy to {n}.', 'The arrival date has already passed.': 'Data przyjazdu już minęła.', 'These dates have already passed.': 'Ten termin już minął.',
  'The new stay costs less than the guest has already paid. Cancel this booking and make a new one.': 'Nowy pobyt kosztuje mniej, niż gość już wpłacił. Odwołaj tę rezerwację i zrób nową.', 'Check-in opens on the day of arrival.': 'Zameldować można dopiero w dniu przyjazdu.', 'Take the open balance before handing over the keys.': 'Zanim wydasz klucze, pobierz resztę płatności.', '{apartment} has not been cleaned yet.': '{apartment}: jeszcze nieposprzątane.', 'Take the open balance before check-out.': 'Przed wymeldowaniem pobierz resztę płatności.',
  'You can keep at most the damage deposit.': 'Można zatrzymać najwyżej całą kaucję.', 'Write down what was damaged.': 'Napisz, co zostało zniszczone.', 'This is already paid for, so it cannot be removed here.': 'To jest już opłacone, więc nie da się tego tu usunąć.', 'That is more than can be refunded.': 'To więcej, niż można zwrócić.', 'That is more than the guest still owes.': 'To więcej, niż gość ma jeszcze do zapłaty.', 'Enter an amount above zero.': 'Podaj kwotę większą od zera.',
  'Check the guest out first.': 'Najpierw wymelduj gościa.', 'This enquiry is already closed.': 'To zapytanie jest już zamknięte.', 'Another guest already uses this email.': 'Inny gość ma już ten adres e-mail.', 'This guest has an open booking. Finish or cancel it first.': 'Ten gość ma otwartą rezerwację. Najpierw ją zakończ albo odwołaj.',
  'Check this field: {field}.': 'Sprawdź pole: {field}.', 'Not found.': 'Nie znaleziono.', 'That is too much text.': 'Za dużo tekstu.', 'Something went wrong. Try again.': 'Coś poszło nie tak. Spróbuj ponownie.', 'No connection. Try again.': 'Brak połączenia. Spróbuj ponownie.',
  // field names in error messages
  name: 'imię i nazwisko', email: 'e-mail', phone: 'telefon', guests: 'goście', arrival: 'przyjazd', departure: 'wyjazd', amount: 'kwota', apartmentId: 'apartament', text: 'treść', note: 'opis', min_nights: 'najkrótszy pobyt',
  commission_pct: 'prowizja', bedrooms: 'sypialnie', max_guests: 'liczba miejsc', area: 'miejscowość', rate_low: 'stawka zimowa', rate_mid: 'stawka wiosenna i jesienna', rate_high: 'stawka letnia', cleaning_fee: 'sprzątanie', kept: 'kwota z kaucji', qty: 'liczba', message: 'treść', month: 'miesiąc', from: 'data',
};
const EN: Record<string, string> = {
  apartmentId: 'apartment', min_nights: 'shortest stay', rate_low: 'winter rate', rate_mid: 'spring and autumn rate', rate_high: 'summer rate', cleaning_fee: 'cleaning', kept: 'amount kept', qty: 'quantity', commission_pct: 'commission', max_guests: 'sleeps',
  'Offer sent': 'Offer ready', 'Offer sent: {x}': 'Offer prepared: {x}',
};
const ONE: Record<string, string> = { '{n} guests': '1 guest', '{n} nights': '1 night', '{n} bedrooms': '1 bedroom' };

export function translate(locale: Locale, text: string, params: Record<string, string | number> = {}) {
  if (locale === 'en' && params.n === 1 && ONE[text]) return ONE[text];
  const s = (locale === 'pl' ? PL[text] : EN[text]) ?? text;
  return s.replace(/\{(\w+)\}/g, (all, k: string) => (k in params ? String(params[k]) : all));
}
