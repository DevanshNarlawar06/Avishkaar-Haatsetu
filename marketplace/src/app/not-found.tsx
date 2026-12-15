import { EmptyState } from "@/components/piece";

export default function NotFound() {
  return (
    <div className="bz-wrap bz-top">
      <EmptyState title="This page is not here" body="The link may be old, or mistyped." href="/shop" cta="Go to the shop" />
    </div>
  );
}
