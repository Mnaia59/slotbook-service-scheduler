# SlotBook Service Scheduler

Build "SlotBook", a booking app for small service businesses (tutors, coaches, hair salons). For now build the UI ONLY, with sample data inside the code. No backend, no database, no real login yet, and do NOT enable Lovable Cloud: I will connect my own Supabase project later.

Pages:
1. Landing page: what SlotBook does, 3 benefits, "Get started" button.
2. Sign up and Log in pages (forms only).
3. Provider dashboard: today's bookings, upcoming bookings, total deposits received.
4. Services (provider): list + add/edit service (name, duration in minutes, full price, deposit amount).
5. Availability (provider): weekly opening hours per day + days off.
6. Public booking page /book/:slug: the customer picks a service, a date and a free time slot, enters name, email and phone, sees the deposit to pay, and clicks "Pay deposit".
7. Booking confirmed page and Payment cancelled page.
8. Settings (provider): business name, public link slug, time zone.

Clean, modern, mobile-friendly design. English only.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f95cae58-1296-4346-a52e-ff5a01cee499).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
