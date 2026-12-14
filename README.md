# SlotBook — booking + deposits for small service businesses

> **Practice project, not client work.** I built it to show how I finish a half-built AI app (Lovable) and make it safe and ready to launch.

**Live demo:** https://slotbook-demo.lovable.app
**Public booking page:** https://slotbook-demo.lovable.app/book/bright-minds

![SlotBook demo: pick a service, a date and a free time, then pay a deposit](docs/slotbook_demo_v1.gif)

## Before → after
| Before (Lovable UI demo) | After (finished) |
|---|---|
| Login accepted anything | Real accounts: sign up, email confirmation, log in, reset password |
| Sample data in the code, lost on reload | Supabase Postgres database |
| No privacy rules | Row Level Security on every table; customer details never public |
| Free times were fake | Real free times from opening hours, days off and bookings, in the business time zone |
| Two people could book the same time | Double booking blocked by the database itself (exclusion constraint) |
| "Pay deposit" did nothing | Stripe Checkout deposit + signed webhook, 30-minute hold on the slot |
| Anyone could open a "Booking confirmed" page | Confirmed page reads the real booking from the server |
| No legal pages | Privacy + Terms templates |

## Tests
- 18 database security tests (rolled back after running)
- 33 automated tests (Vitest), TypeScript 0 errors, build passing
- Browser bundle searched: no server secrets

## Demo notes
- Stripe is not connected in this demo (it needs the business owner's own Stripe account), so "Pay deposit" shows a safe "online payments aren't set up" message.
- Setup for a real launch: docs/LAUNCH_SETUP.md
- Mobile app (Expo, Android + iOS) on the same database: https://github.com/Mnaia59/slotbook-mobile
- n8n automation demo for the same business (website message → AI triage + reply draft): [docs/n8n-demo](docs/n8n-demo/README.md)

## Stack
Lovable · React · TanStack Start · TypeScript · Tailwind · Supabase (Postgres, RLS, Auth) · Stripe Checkout + webhooks · Vitest · Claude Code

Built by Mustapha Naia — I build, fix and launch web and mobile apps made with AI tools.
