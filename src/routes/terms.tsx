import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/slotbook/LegalPage";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of service — SlotBook" },
      { name: "description", content: "Terms for using SlotBook (template)." },
      { property: "og:title", content: "Terms of service — SlotBook" },
      { property: "og:description", content: "Terms for using SlotBook (template)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <LegalPage title="Terms of service" updated="[date]">
      <section><h2>About these terms</h2>
        <p>These terms apply to SlotBook, operated by [company name], [address]. By using SlotBook you agree to them.</p></section>
      <section><h2>For customers making a booking</h2>
        <ul>
          <li>Your booking is with the business, not with SlotBook. The business is responsible for the service it provides.</li>
          <li>A booking is confirmed only after the deposit payment succeeds.</li>
          <li>The remaining price is paid to the business at the appointment.</li>
          <li>Cancellations and refunds follow the business's own policy: [describe default deposit/refund rules].</li>
        </ul></section>
      <section><h2>For businesses</h2>
        <ul>
          <li>You must give accurate information and keep your login details secure.</li>
          <li>You are responsible for your services, prices, opening hours and how you treat customer data.</li>
          <li>[Fees, payouts and how deposits reach you.]</li>
          <li>We may suspend accounts that break these terms or the law.</li>
        </ul></section>
      <section><h2>Payments</h2>
        <p>Deposits are processed by Stripe and subject to Stripe's terms. [Who is the merchant of record.]</p></section>
      <section><h2>Liability</h2>
        <p>[Limitation of liability wording suited to your jurisdiction. Nothing limits liability that cannot be limited by law.]</p></section>
      <section><h2>Changes and law</h2>
        <p>We may update these terms and will show the date above. These terms are governed by the laws of [jurisdiction].</p></section>
      <section><h2>Contact</h2><p>[contact email]</p></section>
    </LegalPage>
  );
}
