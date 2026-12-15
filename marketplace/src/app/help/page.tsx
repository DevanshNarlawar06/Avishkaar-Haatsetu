import type { Metadata } from "next";

import { rupees, STUDIO_URL } from "@/lib/brand";
import { COD_FEE, COD_LIMIT, FREE_OVER, RETURN_DAYS } from "@/lib/delivery";

export const metadata: Metadata = { title: "Delivery, returns and help" };

const QA = [
  ["What does delivery cost?", `Standard delivery is free on orders of ${rupees(FREE_OVER)} or more. Below that, it depends on the weight and how far the parcel travels. Enter your PIN code on any piece to see the price and date.`],
  ["When will it arrive?", "Makers pack a ready piece in about two working days. After that it takes two to seven working days to most of India, and up to eleven to the North-East, Jammu & Kashmir, Ladakh and the islands. Made-to-order pieces need about ten more working days."],
  ["Why does my order come in separate parcels?", "Each maker sends their own pieces from their own home, so two makers means two parcels. You see a date for each one before you pay."],
  ["How can I pay?", `By UPI, credit or debit card, net banking, or cash on delivery. Cash on delivery adds ${rupees(COD_FEE)}, and works for orders up to ${rupees(COD_LIMIT)} where the courier offers it.`],
  ["Can I return something?", `Yes, within ${RETURN_DAYS} days of delivery, if it arrives damaged or is not as described. Small differences in colour and shape are part of handmade work.`],
  ["What is a Craft Passport?", "A signed record of who made a piece, where, and in how many hours. Pieces from the studio carry one, and you can check it yourself."],
  ["Where are my addresses and orders kept?", "On this device only. There are no accounts, so clearing your browser clears them."],
];

export default function Help() {
  return (
    <div className="bz-wrap bz-top !max-w-3xl">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Delivery and help</h1>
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
