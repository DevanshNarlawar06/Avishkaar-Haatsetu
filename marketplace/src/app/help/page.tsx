import type { Metadata } from "next";

import { STUDIO_URL } from "@/lib/brand";

export const metadata: Metadata = { title: "Help with orders" };

const QA = [
  ["What happens after I order?", "Your order goes to the maker's inbox in the HaatSetu studio. They message you on WhatsApp to confirm the piece, agree the delivery and take payment."],
  ["When do I pay?", "After the maker confirms, straight to them by UPI, or in cash on delivery if they agree to it. This site never takes money."],
  ["What does delivery cost?", "It depends on the piece and where you live, so the maker tells you before you pay."],
  ["Can I return something?", "Agree this with the maker before you pay. This prototype does not handle returns for you."],
  ["What does Demo mean?", "A sample piece from a made-up maker, there so you can try the shop. You can place an order for it, but nothing is sent."],
  ["What is a Craft Passport?", "A signed record of who made a piece, where, and in how many hours. Pieces from the studio carry one, and you can check it yourself."],
  ["Where are my orders kept?", "On this device only. There are no accounts, so clearing your browser clears the list."],
];

export default function Help() {
  return (
    <div className="bz-wrap bz-top !max-w-3xl">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Help with orders</h1>
      <dl className="mt-10">
        {QA.map(([q, a]) => (
          <div key={q} className="lp-rule py-6">
            <dt className="text-[1.35rem] font-medium tracking-[-0.03em]">{q}</dt>
            <dd className="bz-soft mt-2 max-w-prose">{a}</dd>
          </div>
        ))}
      </dl>
      <p className="lp-rule pt-6">
        Want to sell?{" "}
        <a href={STUDIO_URL} className="bz-link font-medium">
          Open the HaatSetu studio
        </a>
      </p>
    </div>
  );
}
