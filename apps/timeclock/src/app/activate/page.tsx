import { Suspense } from "react";
import { ActivatePage } from "./ActivatePage";

// The token comes from the link in the email, read inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ActivatePage />
    </Suspense>
  );
}
