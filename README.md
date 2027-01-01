# Nil Dental Studio

![Homepage](public/readme-screens/home.webp)

A booking site for a fictional dental clinic, in English and Polish. Visitors
browse services and prices; signed-in patients pick a free time and pay for the
visit through Stripe Checkout. Stripe runs in test mode only, and the clinic's
prices, opening hours and contact details are invented.

**[Live demo](https://nil-dental-studio.vercel.app)**: sign up with a made-up
name and any made-up email ending in `@example.com` (no emails are sent), then
pay with Stripe's test card `4242 4242 4242 4242`, any future expiry date and
any CVC. Never enter a real card. The first page can take a moment to load,
because the free database sleeps when idle.

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791)](https://neon.tech/)
[![Stripe](https://img.shields.io/badge/Stripe-test_mode-635bff)](https://stripe.com/)

## Table of Contents
- [Screenshots](#screenshots)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Technical Decisions](#technical-decisions)
- [Structure](#structure)
- [Get Started](#get-started)
- [Tests](#tests)

## Screenshots

<details>
<summary>Services, service page and Polish version (click to open)</summary>

#### Services and prices
![Services and prices](public/readme-screens/services.webp)

#### Service page
![Service page](public/readme-screens/service.webp)

#### Homepage in Polish
![Homepage in Polish](public/readme-screens/home-pl.webp)

</details>

## Features

### Booking and payment
- **Free times only**: patients choose from the next 14 days. A time is offered
  only if the whole visit fits inside opening hours, overlaps nothing already
  booked or blocked, and starts at least 2 hours from now.
- **Held while you pay**: the slot is reserved before Stripe Checkout opens and
  can be booked again if the payment is cancelled, fails or expires.
- **Late payments**: if a payment lands after the hold was released, the patient
  gets the slot back if it is still free, or a refund if it is not.

### Patient accounts
- Email and password sign-up and sign-in. Patients who were asked to sign
  in on the way to a page land on that page afterwards.
- Upcoming and past visits with their payment status, and a detail page for each.

### Two languages
- Every page lives under `/en` or `/pl`. A URL without a language redirects to
  the best match for the browser's `Accept-Language`.
- The language switch keeps the current page and the chosen booking time.
- Public pages declare canonical and `hreflang` links and are listed in the
  sitemap; account, booking and admin pages are `noindex`.

### Not built yet
- `/admin` checks the role but only shows a welcome page, so services, opening
  hours and blocked times are changed in the database.
- There are no confirmation emails, and patients cannot cancel a paid visit
  online.

## Tech Stack

- **[Next.js 16](https://nextjs.org/)** (App Router, Cache Components) and
  **React 19**
- **[TypeScript](https://www.typescriptlang.org/)** in strict mode
- **[Tailwind CSS 4](https://tailwindcss.com/)** with the project's own colour
  and type tokens
- **[Neon Postgres](https://neon.tech/)** and
  **[Drizzle ORM](https://orm.drizzle.team/)**
- **[Better Auth](https://www.better-auth.com/)** for accounts and sessions
- **[Stripe](https://stripe.com/)** Checkout and webhooks
- **`node:test`**, run through `tsx`

## Technical Decisions

### The database prevents double booking
Checking for a free slot and then inserting leaves a gap in which someone else
can book it. A Postgres `EXCLUDE` constraint closes that gap by rejecting any
appointment that overlaps one already held or confirmed:

```sql
EXCLUDE USING gist (tstzrange("starts_at", "ends_at", '[)') WITH &&)
WHERE ("status" IN ('pending', 'confirmed'))
```

If two patients book at the same moment, one insert succeeds. The other fails
with error `23P01`, which the app shows as "time taken". A unique start time
would not be enough, because visits differ in length and can overlap without
starting together.
([migration](drizzle/0004_appointments_no_overlap.sql))

### Payment is confirmed from two places, once
Stripe's webhook and the patient's return to the site both call the same
function, so a visit is confirmed even if the patient closes the tab. The
function reads the session from Stripe again instead of trusting the URL or the
event body, then runs one `UPDATE` that matches only a row that is still
`pending`. Whichever call arrives second changes nothing.
([`checkout.ts`](src/lib/checkout.ts))

```mermaid
sequenceDiagram
    actor P as Patient
    participant A as Next.js
    participant DB as Postgres
    participant S as Stripe
    P->>A: Book and pay
    A->>DB: Insert pending appointment
    A->>S: Create Checkout Session
    A-->>P: Redirect to Stripe
    P->>S: Pay
    par Webhook
        S->>A: checkout.session.completed
    and Return URL
        P->>A: /api/checkout/return
    end
    A->>S: Read the session again
    A->>DB: Set confirmed where still pending
```

### The browser never sends a price
The booking form submits only the language, the service and the start time. The
price and duration come from the database, and the start time is checked again
on the server with the same function that built the list.
([`booking-input.ts`](src/lib/booking-input.ts))

### Times follow the clinic's clock
Opening hours are stored as wall-clock times and appointments as `timestamptz`.
One module converts between them in `Europe/Warsaw`, so results do not depend on
the server's or the patient's time zone, including on the two days a year when
the clocks change. ([`clinic-time.ts`](src/lib/clinic-time.ts))

### Health data stays out of Stripe and the logs
A treatment name says something about a patient's health, so the Checkout line
item is just "visit" with a date. Payment errors are logged as error codes and
ids, never messages, because messages can quote customer data.
([`log-error.ts`](src/lib/log-error.ts))

### The proxy is not the security check
It only looks for a session cookie, as a shortcut to the sign-in page.
Pages and the booking action check the session themselves, and appointment
queries filter by the patient's id in SQL, so another patient's appointment
looks the same as one that does not exist.
([`session.ts`](src/lib/session.ts))

## Structure

```
src/
  app/
    [lang]/                 Pages: home, services, booking, account, auth, admin
    api/auth/[...all]/      Better Auth route handler
    api/checkout/           Stripe return and cancel URLs
    api/stripe/webhook/     Stripe webhook, verified by signature
    sitemap.ts, robots.ts
  components/               UI, grouped by area
  db/
    schema/                 Clinic, auth and booking tables
    seed.ts, promote.ts     Sample data, admin role script
  i18n/                     Dictionaries (en, pl) and language helpers
  lib/
    availability.ts         Free start times (pure function)
    clinic-time.ts          Wall-clock time to instant and back
    appointments.ts         Appointment queries
    checkout.ts             Booking, payment confirmation, refunds
  proxy.ts                  Language redirect, sign-in shortcut
drizzle/                    SQL migrations, some written by hand
```

## Get Started

You need Node.js 24, a Neon Postgres database and a Stripe account in
test mode.

**1. Install**

```bash
git clone https://github.com/nil1143/nil-dental-studio.git
cd nil-dental-studio
npm install
```

**2. Create `.env.local`**

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon's pooled connection string |
| `BETTER_AUTH_SECRET` | A long random string |
| `BETTER_AUTH_URL` | `http://localhost:3000` |
| `APP_URL` | `http://localhost:3000` |
| `STRIPE_SECRET_KEY` | A test key (`sk_test_` or `rk_test_`); live keys are refused |
| `STRIPE_WEBHOOK_SECRET` | The `whsec_` value printed in step 4 |

A restricted key (`rk_test_`) needs write access to Checkout Sessions and to
Charges and Refunds.

**3. Set up the database and start the app**

```bash
npm run db:migrate
npm run db:seed      # nine sample services and opening hours
npm run dev
```

Seed before running `npm run build`: the service pages are generated from the
database.

**4. Forward Stripe webhooks** (in a second terminal, with the
[Stripe CLI](https://docs.stripe.com/stripe-cli))

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Copy the `whsec_` value into `.env.local`. To pay, use Stripe's test card
`4242 4242 4242 4242` with any future expiry date and any CVC.

### Other scripts

| Script | Purpose |
| --- | --- |
| `npm run build` / `npm start` | Production build / production server |
| `npm run lint` | ESLint |
| `npm run db:generate` | Create a migration from schema changes |
| `npm run db:studio` | Open Drizzle Studio |
| `npm run auth:generate` | Regenerate the Better Auth schema file |
| `npm run auth:promote -- <email>` | Give an existing account the admin role |

There is no `db:push` script on purpose: it would skip the hand-written
migrations, including the double-booking constraint.

## Tests

```bash
npm test
```

51 unit tests run without a database, network or browser. They cover:

- time conversion, including both clock-change days
- free start times: opening hours, blocked times, lead time and booking window
- booking form validation, including ignoring a price sent by the browser
- how visits are sorted and which payment status they show
- when a late payment is refunded and when the visit is kept
- translations: both languages must have the same keys and placeholders
- language switching and `hreflang` links
- error summaries that leave out the original message

The rest of the payment flow and the database constraint have no automated tests
yet.
