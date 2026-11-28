# Rentfloor

Rentfloor is a property management app for landlords and property managers, with a portal for their tenants. It keeps rent, leases, tenants and repairs in one place.

**Live app:** https://rentfloor.vercel.app  
**Source:** https://github.com/codekid69/rentfloor

![Manager overview: rent collected, overdue tenants, occupancy, repairs and a 6-month collection chart](docs/dashboard.png)

<table>
  <tr>
    <td width="62%"><img src="docs/properties.png" alt="Stacking plan: every building drawn floor by floor, units coloured by rent state" /></td>
    <td width="19%"><img src="docs/mobile-dashboard.png" alt="Manager overview on a phone" /></td>
    <td width="19%"><img src="docs/mobile-portal.png" alt="Tenant portal on a phone with the Pay button" /></td>
  </tr>
</table>

## Try it

Open the live app and pick a demo account on the sign-in page. You don't need a password.

| Account | What to try |
| --- | --- |
| **Property manager** (Ritika) | Record a payment for an overdue tenant. Add a property and its units. Let a vacant unit to Tanvi Desai. Move a repair to resolved. |
| **Tenant** (Arjun) | Pay this month's rent (demo checkout, no money moves). Report a repair, then sign in as the manager and see it arrive. |

Other visitors share the demo data. Use **Reset demo data** in the yellow bar to put it back to the starting state. You can also create your own manager account from the sign-up page, which starts empty.

## Features

**For managers**
- **Overview.** Rent collected this month, overdue amount, occupancy, open repairs, overdue tenants, leases ending within 60 days, and a 6-month collection chart.
- **Stacking plan.** Each building is drawn floor by floor, and every unit is coloured by its rent state (paid, due, overdue, vacant). You can see who hasn't paid and what's empty at a glance.
- **Properties and units.** Add, edit and delete them. A property or unit with an active lease can't be deleted until the lease ends.
- **Tenants.** Search tenants, see who owes money and who uses the portal, and start or end leases.
- **Rent ledger.** A charge is created automatically each month for every active lease. You can filter by unpaid, overdue or paid and by month, and record full or part payments by UPI, bank transfer, cash or cheque.
- **Repairs.** Log a repair, set its priority, assign a vendor, and move it through open, in progress and resolved.

**For tenants**
- See what you owe, pay it, and check your payment history.
- See your lease details and your manager's contact.
- Report repairs and follow their status.

## Stack

- **Next.js 15** and **React 19** (App Router, Server Components, Server Actions), TypeScript
- **PostgreSQL** on Supabase, with **Drizzle ORM** and SQL migrations
- **Tailwind CSS v4**, Radix Dialog, lucide icons, sonner toasts
- Session auth: bcrypt password hashes and an HS256-signed JWT in an httpOnly cookie (`jose`)
- **Zod** validation on every server action
- **Playwright** end-to-end tests (Chromium and WebKit)
- Deployed on **Vercel** in Mumbai (`bom1`), next to the database in `ap-south-1`

## How it works

- **Server-first.** Pages are Server Components that query Postgres directly. All writes are Server Actions, and the client only sends forms.
- **Access control is enforced on the server, not the UI:**
  - Every action calls `requireManager()` or `requireTenant()`, which checks the signed cookie *and* that the user still exists.
  - Every record id is checked against the caller's account (`src/app/actions/guards.ts`). Another manager's id fails the same way as an id that doesn't exist.
  - A tenant's repair request takes its unit from the tenant's own active lease, never from the form.
  - The middleware only redirects for convenience.
- **Rent charges are generated idempotently.** `ensureCharges` runs a single `INSERT ... SELECT generate_series(...) ON CONFLICT DO NOTHING` for each active lease, from the lease start up to the current month. A unique index on `(lease_id, period)` makes repeat runs no-ops, so no cron job is needed.
- **Money is safe under concurrency:**
  - Recording a payment locks the charge row (`SELECT ... FOR UPDATE`) and checks the remaining balance inside the transaction, so two people recording at once can't overpay a month.
  - Creating a lease locks the unit, so two submits can't double-let it.
- **The first month is never due before the lease starts.** A lease signed on the 28th with rent due on the 5th starts as "due", not "overdue".
- **Charge status is derived, not stored.** Paid, part paid, due and overdue are computed from payments and the due date in IST, so status never drifts out of sync.
- **Forms keep what you typed.** Dialogs submit through a transition rather than `action={...}`, so a server-side error (a duplicate unit number, say) doesn't wipe the form. The success toast fires from the submit handler, so it still shows when the action changes the list the dialog sits in.
- **Supabase's Data API can't read the tables.** RLS is on for every table, and the app connects as the database owner.

```
src/
  app/
    (auth)/        sign in, sign up
    (manager)/     dashboard, properties, tenants, rent, maintenance
    portal/        tenant portal
    actions/       server actions (auth, manager, tenant) + ownership guards
  components/      UI primitives, stacking plan, form dialogs
  db/              schema, client, demo seed
  lib/             auth/session, data queries, formatting
drizzle/           SQL migrations
```

## Run locally

```bash
pnpm install
cp .env.example .env.local     # set DATABASE_URL and SESSION_SECRET
pnpm db:migrate
pnpm db:seed                   # demo accounts and sample data
pnpm dev
```

## Tests

`pnpm e2e [url]` runs a Playwright smoke suite (`e2e/smoke.mjs`) of 15 flows against a running app:
- demo logins and reset
- adding units, including the duplicate-number error, which keeps your input
- tenants and leases (checking a new lease's first month isn't overdue)
- part and full payments, with overpayment blocked
- ending leases and deleting units, tenants and properties
- a repair raised by the tenant and resolved by the manager
- the tenant paying rent
- sign-up rules: a tenant can only join once added by a manager; email login and wrong-password handling
- one manager can't open another's property

- saving while offline, which shows an error and keeps your input

All 15 pass against https://rentfloor.vercel.app in Chromium and WebKit (`BROWSER=webkit pnpm e2e <url>`).

## Design notes

- The signature is the **stacking plan**: a building drawn floor by floor, each unit coloured by rent state. Colour is used only for rent and repair state. The rest of the UI stays quiet: one typeface (Schibsted Grotesk), slate ink, cool stone canvas, and brass for the key-tag accent.
- Motion is quiet and answers what you do:
  - Each page settles in once when you move between sections.
  - Dashboard bars grow in on arrival.
  - Save buttons show a spinner without changing width.
  - Paying rent ends on a check mark.
  - Building cells lift slightly under the pointer.
  - Buttons react the moment they're pressed.
  - Dialogs leave the way they came in.
  - On phones every dialog is a bottom sheet you can flick down to close. It follows the finger, resists being pulled up, and uses velocity to decide whether to close.
- Accessibility:
  - 44px touch targets on touch screens, and visible keyboard focus.
  - Text and badge colours meet WCAG AA contrast.
  - Reduced-motion, reduced-transparency and high-contrast modes are all honoured.
  - Layouts are tested at 375px.

## With more time

- Real payments through Razorpay or Stripe, with webhook-confirmed receipts
- Email and WhatsApp reminders before rent is due
- Lease documents and photos on repair requests (object storage)
- Expenses per property, and a profit and loss report
- Teams, so several managers can work in one account
- Email verification for sign-up, and password reset
- Pro-rated rent for a part first or last month
