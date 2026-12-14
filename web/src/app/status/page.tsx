import type { Metadata } from "next";

import { StatusBoard } from "./status-board";

/* Hidden on purpose: nothing links here and search engines are told to skip it.
   Open /status to see whether the backend and everything behind it is up. */
export const metadata: Metadata = {
  title: "Status",
  robots: { index: false, follow: false },
};

export default function StatusPage() {
  return <StatusBoard />;
}
