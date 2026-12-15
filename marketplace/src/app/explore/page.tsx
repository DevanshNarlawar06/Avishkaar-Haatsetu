import type { Metadata } from "next";

import { Explore } from "./explore";

export const metadata: Metadata = {
  title: "Explore",
  description: "One handmade piece at a time, in no order at all. Swipe left to pass, right to buy.",
};

export default function Page() {
  return <Explore />;
}
