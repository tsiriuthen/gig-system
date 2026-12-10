import { RegisterScreen } from "@/features/register/RegisterScreen";
import { SAMPLE_ADDRESS_DATA } from "@/features/register/thai-address";

// Sample sites and address data until the API is wired up.
const sites = [
  { id: "siam", name: "สาขาสยาม", area: "ปทุมวัน กรุงเทพฯ" },
  { id: "ari", name: "สาขาอารีย์", area: "พญาไท กรุงเทพฯ" },
];

export default function RegisterPage() {
  return (
    // Full width: the form switches between phone and desktop layouts on its own.
    <div className="min-h-dvh">
      <RegisterScreen sites={sites} addressData={SAMPLE_ADDRESS_DATA} />
    </div>
  );
}
