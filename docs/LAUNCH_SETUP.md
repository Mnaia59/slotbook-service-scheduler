# SlotBook launch setup

Everything SlotBook needs outside the code. **Never put secret values in the repo**: set them only
where this page says.

## 1. Environment variables (server)

Set these in the hosting environment's **Secrets** (in Lovable: project → Cloud/Settings → Secrets).
They are read by name on the server only and never sent to the browser.

| Name | Where to get it | Used by | If missing |
|---|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API keys → *service_role* / secret key | Checkout, confirmation page, cancel page, webhook | Those server calls fail with a clear "Server misconfigured" error; the webhook returns 500 |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys → Secret key (`sk_test_…` while testing, `sk_live_…` in production) | Creating and expiring Checkout Sessions | "Pay deposit" shows an error; nothing is booked |
| `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard → Developers → Webhooks → your endpoint → Signing secret (`whsec_…`) | Verifying webhook signatures | Webhook returns 500 and bookings stay pending until they expire |
| `SITE_URL` **(required in production)** | Your public site address, `https://` only, e.g. `https://book.example.com` (any path is ignored) | Stripe success/cancel links | **Production:** "Pay deposit" shows "Online payments aren't set up on this site yet" and the server logs `Server misconfigured: SITE_URL is not set`. Outside production: falls back to localhost (see below) |

Public values (already in `src/integrations/supabase/client.ts`, not secrets): Supabase project URL and
publishable key.

Use **test** Stripe keys with a test-mode webhook until everything works, then switch all three Stripe
values to live mode together.

## 2. Stripe webhook

Stripe Dashboard → Developers → Webhooks → **Add endpoint**:

- **URL:** `https://<your-domain>/api/public/stripe-webhook`
- **Events to send** (exactly these four):
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `checkout.session.expired`
- Copy the endpoint's **Signing secret** into `STRIPE_WEBHOOK_SECRET`.

Local testing with the Stripe CLI: `stripe listen --forward-to localhost:<port>/api/public/stripe-webhook`
prints a temporary `whsec_…` to use as `STRIPE_WEBHOOK_SECRET` locally.

Checkout currency comes from each business's **Settings → Currency**. Stripe has minimum amounts per
currency (e.g. about £0.30 / $0.50): a deposit below that will fail at checkout.

### How the Stripe return links are built

- **Production** (`NODE_ENV=production` or a production build): only `SITE_URL` is used. The request's
  `Host`/`Origin` headers are **never** trusted, so a forged header can't send customers to another site
  after paying. A missing, invalid or non-`https` `SITE_URL` is a clear server error and no booking is made.
- **Not production** (local dev, `build:dev` previews): `SITE_URL` is used if set (`http://` allowed);
  otherwise the request origin **only if it is localhost**, else `http://localhost:8080`. To test Stripe
  returns on a non-local preview, set `SITE_URL` to that preview's address.

Set `SITE_URL` to the same address as the Supabase **Site URL** below.

## 3. Supabase Auth URLs

Supabase Dashboard → Authentication → **URL Configuration**:

- **Site URL:** `https://<your-domain>`
- **Redirect URLs** (add each; add the same with your preview/dev origins if you test there):
  - `https://<your-domain>/login` — email confirmation after sign-up
  - `https://<your-domain>/reset-password` — password reset link

Keep **Confirm email** turned on (Authentication → Sign In / Providers → Email).

## 4. Database

Apply the migrations in `supabase/migrations/` in filename order (SQL editor or your usual process).

## 5. "PAID BUT NOT CONFIRMED — refund needed"

This line appears in the server logs when Stripe reports a successful deposit payment but SlotBook
**cannot** confirm the booking, for example:

- the customer paid after their 30-minute hold ran out and someone else booked that time meanwhile;
- the booking had already been cancelled;
- the payment can't be matched to a booking.

The customer has been charged but has **no booking**. What to do:

1. Find the payment in Stripe using the `payment_intent` / `session` shown in the log line.
2. Refund the deposit in the Stripe Dashboard (Payments → the payment → Refund), or contact the
   customer to offer another time and book it manually.
3. The webhook still answers 200 so Stripe does not retry; the log line is the only alert, so check
   the logs (or set up log alerts on that text) regularly.

Note: owner cancellations from the dashboard also do **not** refund automatically — refunds are made
in the Stripe Dashboard. All deposits go to the single Stripe account whose key is configured; paying
out to individual businesses would need Stripe Connect.
