# Holiday rental CRM

A small CRM for a company that looks after holiday apartments for their owners. It covers one booking from the first question to the owner's payout: enquiry, offer, booking, payments, check-in, cleaning, check-out, monthly statement.

**[Open the live demo](https://holiday-rental-crm.mariuszs094.workers.dev)** (no sign-up, works on a phone)

The company in the demo, Brisanova Stays, and everyone in it are invented. The workflow follows how holiday rental companies on the Costa Blanca describe their service on their public websites. No company ordered this project.

![Calendar with bookings by apartment](docs/calendar.png)

## What it does

- **Today** lists who leaves, what has to be cleaned, who arrives, who waits for a reply and who is late with a payment.
- **Enquiries** go from new to offer to booking. The offer is written in the guest's language (English, Polish or Spanish), ready to paste into WhatsApp or email.
- **Calendar** shows eight apartments over six weeks. A click on an empty day starts a booking there.
- **Bookings** hold the bill, extras such as airport transfers, payments, refunds and the €200 damage deposit.
- **Guests** keep one history per person. Their data can be downloaded or erased.
- **Owners** get a monthly statement on screen and as a CSV file.

The interface is in English and Polish and works on a phone.

## Rules the code enforces

- Two stays can never share a night. The code checks it and a database trigger checks it again. Leaving and arriving on the same day is allowed.
- Prices are worked out on the server, night by night, in whole cents. A price sent by the browser is ignored.
- A quoted price stays valid after the rates change, but the dates are checked again before booking.
- 30% is due after three days and the rest 30 days before arrival. After a cancellation the 30% stays with the company.
- No keys before the day of arrival, with an open balance, or in an apartment that has not been cleaned.
- A payment form sent twice is recorded once.
- An erased guest disappears from the records, while the amounts stay for the accounts.

![Check-in refused because of an open balance](docs/blocked.png)

## How it is built

TypeScript, React and SQLite. All rules live in `src/core`, which knows nothing about the browser or the server and talks to SQLite through four functions (`src/core/db.ts`). That lets the same code run in three places:

| Where | SQLite from | Used for |
|---|---|---|
| Browser | sql.js | the public demo; changes stay in the visitor's browser |
| Cloudflare Worker with a Durable Object | the object's own storage | a real office, behind a password |
| Node | `node:sqlite` | tests |

The first version gave every demo visitor a private database on the server. Measured, filling one with demo data read about 200,000 rows, so roughly 25 visitors would have used up the free daily limit of the whole account, including other projects on it. The demo moved into the browser.

The demo data is made by replaying about four months of work through the same rules, day by day, so a broken rule shows up there too.

## Run it

Needs Node 22.13 or newer.

```
npm install
npm run dev         # the demo, database in the browser
npm test
```

The server version starts empty and asks for a password:

```
echo "OFFICE_PASSWORD=choose-one" > .dev.vars
npm run dev:server
```

## Tested

`npm test` runs 51 tests: prices, overlaps, payments, cancellations, statements, bad input, sign-in, missing translations, and the demo data built for 73 different days of the year.

The main path was also run in Chromium at 1440 px, and every page was checked at 390 px. The server version, running locally, got 20 bookings for the same dates at once: it accepted one and refused 19.

## Not included

- No connection to Booking.com or Airbnb. Portal bookings are typed in, and the 15% portal fee is a sample value.
- One shared password for the office, no separate users or roles.
- It does not send messages or take payments. It records them.
- The server version has only been run locally so far.

Built with the help of an AI assistant (Claude). MIT licence.
