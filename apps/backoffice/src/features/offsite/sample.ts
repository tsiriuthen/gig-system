import { addDays } from "../dashboard/thaiDate";
import { TODAY } from "../sample-data";
import type { LatLng, OffsiteRequest } from "./types";

/** Site locations, set in the Sites module later (offsite-approvals.md, [เสนอ]). */
export const SITE_LOCATIONS: Record<string, LatLng> = {
  siam: { lat: 13.7456, lng: 100.534 },
  ari: { lat: 13.7797, lng: 100.5446 },
  thonglor: { lat: 13.7325, lng: 100.5832 },
};

const ago = (d: number) => addDays(TODAY, -d);

function req(id: number, r: Omit<OffsiteRequest, "id" | "status"> & Partial<Pick<OffsiteRequest, "status">>): OffsiteRequest {
  return { id: `os${id}`, status: "pending", ...r };
}

export const OFFSITE_REQUESTS: OffsiteRequest[] = [
  req(1, {
    employeeCode: "EMP-0142", firstName: "วิภา", lastName: "รัตนชัย", nickname: "วิ", siteId: "siam", action: "in",
    date: ago(2), time: "10:12", shift: { start: "10:00", end: "16:00" },
    location: { lat: 13.7563, lng: 100.5018, accuracy: 20 },
    reason: "สาขาให้ไปช่วยออกบูธงานอีเวนต์ที่สนามหลวง",
  }),
  req(2, {
    employeeCode: "EMP-0142", firstName: "วิภา", lastName: "รัตนชัย", nickname: "วิ", siteId: "siam", action: "out",
    date: ago(2), time: "16:05", shift: { start: "10:00", end: "16:00" },
    location: { lat: 13.7561, lng: 100.5021, accuracy: 15 },
    reason: "ออกงานที่บูธ",
  }),
  req(3, {
    employeeCode: "EMP-0138", firstName: "อนุชา", lastName: "ดวงดี", nickname: "นุ", siteId: "ari", action: "out",
    date: TODAY, time: "13:40", shift: { start: "08:00", end: "14:00" },
    location: { lat: 13.7725, lng: 100.5416, accuracy: 240 },
    reason: "ไปส่งอาหารให้ลูกค้าที่สำนักงานใกล้ร้าน แล้วไม่ได้กลับมาที่ร้าน",
  }),
  req(4, {
    employeeCode: "EMP-0031", firstName: "ปกรณ์", lastName: "มีสุข", siteId: "siam", action: "in",
    date: TODAY, time: "09:05", shift: { start: "09:00", end: "18:00" },
    reason: "ประชุมกับซัพพลายเออร์ที่สำนักงานใหญ่ทั้งเช้า",
    requesterUser: "ปกรณ์ มีสุข",
  }),
  req(5, {
    employeeCode: "EMP-0131", firstName: "ศุภชัย", lastName: "แสงทอง", nickname: "ชัย", siteId: "siam", action: "in",
    date: TODAY, time: "17:20", shift: { start: "17:00", end: "23:00" },
    location: { lat: 13.7466, lng: 100.5393, accuracy: 30 },
    reason: "เครื่อง Station ที่ร้านเปิดไม่ติด",
  }),
  req(6, {
    employeeCode: "EMP-0145", firstName: "กัญญา", lastName: "ใจเย็น", nickname: "แก้ว", siteId: "thonglor", action: "in",
    date: ago(1), time: "08:55", shift: { start: "09:00", end: "17:00" },
    location: { lat: 13.7246, lng: 100.5856, accuracy: 12 },
    reason: "อบรมพนักงานใหม่ที่สาขาเอกมัย",
  }),
  req(7, {
    employeeCode: "EMP-0127", firstName: "ประเสริฐ", lastName: "บุญยืน", nickname: "เสริฐ", siteId: "siam", action: "in",
    date: ago(4), time: "06:03", shift: { start: "06:00", end: "12:00" },
    location: { lat: 13.7378, lng: 100.5602, accuracy: 18 },
    reason: "ไปรับวัตถุดิบที่ตลาดก่อนเข้าร้าน",
    status: "approved",
    decision: { by: "ปกรณ์ มีสุข", at: ago(4) },
  }),
  req(8, {
    employeeCode: "EMP-0124", firstName: "ณัฐธิดา", lastName: "วงศ์ดี", nickname: "ฝน", siteId: "siam", action: "in",
    date: ago(5), time: "11:47", shift: { start: "10:00", end: "18:00" },
    location: { lat: 13.8621, lng: 100.5144, accuracy: 25 },
    reason: "รถติดมาก ขอลงเวลาก่อน",
    status: "rejected",
    decision: { by: "ปกรณ์ มีสุข", at: ago(5), note: "อยู่ห่างร้านมาก ยังไม่ได้เริ่มงาน ให้ลงเวลาเมื่อมาถึงร้าน" },
  }),
  req(9, {
    employeeCode: "EMP-0119", firstName: "รัชนี", lastName: "พูลสวัสดิ์", nickname: "นี", siteId: "ari", action: "out",
    date: ago(8), time: "19:02", shift: { start: "11:00", end: "19:00" },
    location: { lat: 13.7801, lng: 100.5448, accuracy: 10 },
    reason: "ลืมกดออกที่ร้าน กดจากหน้าร้าน",
    status: "approved",
    decision: { by: "วรรณา ศรีสุข", at: ago(7) },
  }),
];

const FIRST = ["ภานุ", "ศิริพร", "อรรถพล", "กมลวรรณ", "เอกชัย", "พิมพ์ชนก", "ชยพล", "นภัสสร", "วีระ", "ขวัญใจ"];
const LAST = ["ใจงาม", "มั่นคง", "สุขเจริญ", "ทองดี", "วงศ์ไทย"];
const SITES = ["siam", "ari", "thonglor"];

/** 39 requests, for paging. */
export const BUSY_OFFSITE: OffsiteRequest[] = [
  ...OFFSITE_REQUESTS,
  ...Array.from({ length: 30 }, (_, i) => {
    const site = SITES[i % 3];
    const base = SITE_LOCATIONS[site];
    return req(100 + i, {
      employeeCode: `EMP-0${200 + i}`, firstName: FIRST[i % 10], lastName: LAST[i % 5], siteId: site, action: i % 2 ? "out" : "in",
      date: ago(i % 6), time: i % 2 ? "17:10" : "09:10", shift: { start: "09:00", end: "17:00" },
      location: { lat: base.lat + 0.01 * ((i % 4) + 1), lng: base.lng, accuracy: 20 },
      reason: "ออกไปทำงานข้างนอกตามที่สาขามอบหมาย",
    });
  }),
];
