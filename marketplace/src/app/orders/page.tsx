import type { Metadata } from "next";
import { Suspense } from "react";

import { Orders } from "./orders";

export const metadata: Metadata = { title: "Your orders" };

export default function Page() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
