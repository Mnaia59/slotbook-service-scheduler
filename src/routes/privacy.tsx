import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/slotbook/LegalPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — SlotBook" },
      { name: "description", content: "How SlotBook handles personal data (template)." },
      { property: "og:title", content: "Privacy policy — SlotBook" },
      { property: "og:description", content: "How SlotBook handles personal data (template)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="[date]">
      <section><h2>Who we are</h2>
        <p>SlotBook is operated by [company name], [address] ("we"). Contact: [contact email]. For bookings, the business you book
          with decides why and how your details are used; we process them on its behalf.</p></section>
      <section><h2>What we collect</h2>
        <ul>
          <li>Business accounts: email address, password (stored hashed by our authentication provider), business name and settings.</li>
          <li>Customers making a booking: name, email address, phone number, the service, date and time booked.</li>
          <li>Payments: handled by Stripe. We receive the payment status and a reference, never your full card details.</li>
          <li>Technical data: basic logs needed to run and secure the service.</li>
        </ul></section>
      <section><h2>Why we use it</h2>
        <ul>
          <li>To create and manage bookings and take deposits (performance of a contract).</li>
          <li>To keep the service secure and prevent fraud (legitimate interests).</li>
          <li>To meet legal and accounting obligations (legal obligation).</li>
        </ul></section>
      <section><h2>Who we share it with</h2>
        <p>The business you booked with; Supabase (database and authentication); Stripe (payments); our hosting provider
          [hosting provider]. Some providers may process data outside [your country/region] under appropriate safeguards.</p></section>
      <section><h2>How long we keep it</h2>
        <p>[Retention periods — e.g. booking records for X years for accounting.] Accounts can be deleted on request.</p></section>
      <section><h2>Your rights</h2>
        <p>Depending on where you live you may have the right to access, correct, delete or export your data, to object to or
          restrict processing, and to complain to your data protection authority [e.g. the ICO in the UK]. Contact [contact email].</p></section>
      <section><h2>Cookies and storage</h2>
        <p>We use browser storage only to keep business owners signed in. [Describe any analytics if added.]</p></section>
    </LegalPage>
  );
}
