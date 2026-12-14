import { Suspense } from "react";
import { ResetPasswordPage } from "./ResetPasswordPage";

// The token comes from the link in the email, read inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordPage />
    </Suspense>
  );
}
