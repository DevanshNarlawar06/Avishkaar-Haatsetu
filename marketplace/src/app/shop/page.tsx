import type { Metadata } from "next";
import { Suspense } from "react";

import { Shop } from "./shop";

export const metadata: Metadata = { title: "Shop" };

export default function Page() {
  return (
    <Suspense>
      <Shop />
    </Suspense>
  );
}
