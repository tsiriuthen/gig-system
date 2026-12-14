import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DesktopFrame, MobileFrame } from "../../storybook/frames";
import { RegisterScreen } from "./RegisterScreen";
import type { RegisterValues } from "./validation";
import { SAMPLE_ADDRESS_DATA } from "./thai-address";
import { SITES } from "./sample";

const sites = SITES;

const personal: Partial<RegisterValues> = {
  firstName: "มาลี",
  lastName: "แสงทอง",
  nickname: "มะลิ",
  phone: "0891234567",
  email: "malee.s@gmail.com",
  birthDate: "2003-05-14",
  idCard: "1103700123458",
  race: "ไทย",
  nationality: "ไทย",
  religion: "พุทธ",
  addressLine1: "99/1 ซอยพหลโยธิน 5 ถนนพหลโยธิน",
  addressLine2: "อาคารสุขใจ ชั้น 3 ห้อง 305",
  provinceId: "10",
  districtId: "1014",
  subdistrictId: "101401",
  zipcode: "10400",
  hasVehicle: "yes",
  vehicle: "รถจักรยานยนต์",
};
const complete: Partial<RegisterValues> = {
  ...personal,
  siteIds: ["siam", "ari"],
  days: ["ศ.", "ส.", "อา."],
  timeSlots: ["afternoon", "evening"],
  experience: "เคยเป็นพนักงานเสิร์ฟร้านกาแฟ 1 ปี",
};

const meta = {
  title: "Recruit/Register",
  component: RegisterScreen,
  parameters: { layout: "centered", frame: "mobile" },
  // Pick the frame per story with `parameters.frame`: "mobile" (390px) or "desktop" (1440px).
  decorators: [
    (Story, ctx) =>
      ctx.parameters.frame === "desktop" ? (
        <DesktopFrame>
          <Story />
        </DesktopFrame>
      ) : (
        <MobileFrame>
          <Story />
        </MobileFrame>
      ),
  ],
  args: { sites, addressData: SAMPLE_ADDRESS_DATA, today: "2026-12-10", onSubmit: fn() },
  argTypes: { initialStep: { control: "inline-radio", options: [1, 2, 3] } },
} satisfies Meta<typeof RegisterScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const desktop = { parameters: { frame: "desktop" } };

/** ขั้น 1 ข้อมูลส่วนตัวและการติดต่อ (รวมขั้นติดต่อกับข้อมูลเบื้องต้นไว้ด้วยกัน) */
export const Step1Personal: Story = {};

/** ขั้น 1 กดถัดไปทั้งที่ยังกรอกไม่ครบ */
export const Step1Errors: Story = {
  args: { defaultValues: { firstName: "มาลี", phone: "08912" }, showErrors: true },
};

/** ขั้น 1 อายุไม่ถึง 18 ปี */
export const Step1Underage: Story = {
  args: { defaultValues: { ...personal, birthDate: "2010-01-20" }, showErrors: true },
};

/** ขั้น 1 เลือกว่ามีพาหนะแต่ยังไม่ได้ระบุว่าเป็นอะไร */
export const Step1VehicleMissing: Story = {
  args: { defaultValues: { ...personal, vehicle: "" }, showErrors: true },
};

/** ขั้น 1 เลขบัตรประชาชนครบ 13 หลักแต่เลขหลักสุดท้ายไม่ตรง (พิมพ์ผิด) */
export const Step1IdCardInvalid: Story = {
  args: { defaultValues: { ...personal, idCard: "1103700123450" }, showErrors: true },
};

/** ขั้น 1 ที่อยู่ต่างจังหวัด ใช้คำว่าอำเภอ/ตำบล (กรุงเทพฯ ใช้เขต/แขวง) */
export const Step1AddressUpcountry: Story = {
  args: {
    defaultValues: { ...personal, addressLine1: "12 หมู่ 3 ถนนห้วยแก้ว", addressLine2: "", provinceId: "50", districtId: "5001", subdistrictId: "500108", zipcode: "50200" },
  },
};

/** ขั้น 1 เลือกจังหวัดแล้ว ยังไม่ได้เลือกอำเภอ ตำบลยังเลือกไม่ได้ */
export const Step1AddressInProgress: Story = {
  args: {
    defaultValues: { ...personal, provinceId: "12", districtId: "", subdistrictId: "", zipcode: "" },
    showErrors: true,
  },
};

/** ขั้น 1 พิมพ์ค้นหาจังหวัด ไม่ต้องไถหาใน 77 จังหวัด */
export const Step1ProvinceSearch: Story = {
  args: {
    defaultValues: { ...personal, provinceId: "", districtId: "", subdistrictId: "", zipcode: "" },
    addressSearch: { field: "provinceId", query: "นคร" },
  },
};

/** ขั้น 1 พิมพ์ค้นหาตำบล รายการแสดงรหัสไปรษณีย์ด้วย */
export const Step1SubdistrictSearch: Story = {
  args: {
    defaultValues: { ...personal, addressLine1: "12 หมู่ 3 ถนนห้วยแก้ว", addressLine2: "", provinceId: "50", districtId: "5001", subdistrictId: "", zipcode: "" },
    addressSearch: { field: "subdistrictId", query: "ช้าง" },
  },
};

/** ขั้น 2 ความพร้อมทำงาน */
export const Step2Availability: Story = { args: { initialStep: 2, defaultValues: { ...personal, siteIds: ["siam"] } } };

/** ขั้น 2 เปิด dropdown เลือกสถานที่ */
export const Step2SiteDropdownOpen: Story = {
  args: { initialStep: 2, defaultValues: { ...personal, siteIds: ["ari"] }, siteDropdownOpen: true },
};

/** ขั้น 2 พิมพ์ค้นหาสถานที่ */
export const Step2SiteSearch: Story = {
  args: { initialStep: 2, defaultValues: { ...personal, siteIds: ["siam"] }, siteDropdownOpen: true, siteSearchQuery: "เมือง" },
};

/** ขั้น 2 ค้นหาแล้วไม่พบสถานที่ */
export const Step2SiteNotFound: Story = {
  args: { initialStep: 2, defaultValues: personal, siteDropdownOpen: true, siteSearchQuery: "ภูเก็ต" },
};

/** ขั้น 2 ยังไม่ได้เลือกอะไร */
export const Step2Errors: Story = { args: { initialStep: 2, defaultValues: personal, showErrors: true } };

/** ขั้น 3 ตรวจสอบและยืนยัน */
export const Step3Review: Story = { args: { initialStep: 3, defaultValues: complete } };

/** ขั้น 3 ยังไม่ติ๊กยินยอม */
export const Step3ConsentMissing: Story = { args: { initialStep: 3, defaultValues: complete, showErrors: true } };

/** กำลังส่ง */
export const Submitting: Story = { args: { initialStep: 3, defaultValues: { ...complete, consent: true }, submitting: true } };

/** เบอร์นี้ส่งใบสมัครไว้แล้ว */
export const DuplicatePending: Story = {
  args: { initialStep: 3, defaultValues: { ...complete, consent: true }, result: { kind: "duplicate_pending" } },
};

/** เบอร์นี้เป็นพนักงานอยู่แล้ว */
export const AlreadyEmployee: Story = {
  args: { initialStep: 3, defaultValues: { ...complete, consent: true }, result: { kind: "already_employee" } },
};

/** API ไม่รับใบสมัคร เช่น สถานที่ที่เลือกปิดรับสมัครไปแล้วระหว่างกรอก */
export const ServerRejected: Story = {
  args: {
    initialStep: 3,
    defaultValues: { ...complete, consent: true },
    result: { kind: "invalid", messages: ["มีสถานที่ที่ไม่เปิดรับสมัครแล้ว เลือกใหม่อีกครั้ง"] },
  },
};

/** ส่งหลายครั้งเกินไปจากเครื่องเดียวกัน */
export const RateLimited: Story = {
  args: { initialStep: 3, defaultValues: { ...complete, consent: true }, result: { kind: "rate_limited" } },
};

/** ส่งไม่ได้เพราะเน็ต */
export const NetworkError: Story = {
  args: { initialStep: 3, defaultValues: { ...complete, consent: true }, result: { kind: "network" } },
};

/** ส่งสำเร็จ */
export const Success: Story = {
  args: { defaultValues: complete, result: { kind: "success", applicationNo: "RC-2569-00123" } },
};

/** จอคอม: ขั้น 1 ฟอร์มสองคอลัมน์ */
export const DesktopStep1: Story = { ...desktop, args: { defaultValues: { firstName: "มาลี" } } };

/** จอคอม: ขั้น 1 มี error */
export const DesktopStep1Errors: Story = { ...desktop, args: { defaultValues: { firstName: "มาลี", phone: "08912" }, showErrors: true } };

/** จอคอม: ขั้น 2 ค้นหาสถานที่ */
export const DesktopStep2: Story = {
  ...desktop,
  args: { initialStep: 2, defaultValues: { ...personal, siteIds: ["siam"], days: ["ส.", "อา."] }, siteDropdownOpen: true, siteSearchQuery: "กรุงเทพ" },
};

/** จอคอม: ขั้น 3 สรุปสองคอลัมน์ */
export const DesktopStep3: Story = { ...desktop, args: { initialStep: 3, defaultValues: complete } };

/** จอคอม: ส่งสำเร็จ */
export const DesktopSuccess: Story = {
  ...desktop,
  args: { defaultValues: complete, result: { kind: "success", applicationNo: "RC-2569-00123" } },
};
