import type { Site } from "./RegisterScreen";

// Sample data shared by the stories and the demo page until the API is wired up.

/** Sites currently hiring. */
export const SITES: Site[] = [
  { id: "siam", name: "สาขาสยาม", area: "ปทุมวัน กรุงเทพฯ" },
  { id: "ari", name: "สาขาอารีย์", area: "พญาไท กรุงเทพฯ" },
  { id: "bangna", name: "คลังสินค้าบางนา", area: "บางนา กรุงเทพฯ" },
  { id: "rangsit", name: "สาขารังสิต", area: "ธัญบุรี ปทุมธานี" },
  { id: "nonthaburi", name: "สาขางามวงศ์วาน", area: "เมืองนนทบุรี นนทบุรี" },
  { id: "chiangmai", name: "สาขานิมมาน", area: "เมืองเชียงใหม่ เชียงใหม่" },
  { id: "khonkaen", name: "คลังสินค้าขอนแก่น", area: "เมืองขอนแก่น ขอนแก่น" },
  { id: "pattaya", name: "สาขาพัทยากลาง", area: "บางละมุง ชลบุรี" },
];

/** Phones that already belong to an employee: the timeclock demo user. */
export const EMPLOYEE_PHONES = ["0812345678"];
