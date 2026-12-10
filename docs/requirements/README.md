# Requirements

## ภาพรวมระบบ

<!-- TODO: concept ของระบบ / อะไรที่ทำให้แปลกใหม่ -->

## ผู้ใช้ (Roles)

| Role | คือใคร | ใช้เว็บไหน |
|---|---|---|
| <!-- TODO --> | | |

## สถาปัตยกรรม Frontend

แยกเป็น 3 เว็บ เพื่อ deploy แยกกันได้ ทุกเว็บเป็น Next.js + daisyUI และเรียก Django API ตัวเดียวกัน (`apps/api`)

| เว็บ | โฟลเดอร์ | ผู้ใช้ | หน้าที่ |
|---|---|---|---|
| Backoffice | `apps/backoffice` | แอดมิน / HR | จัดการพนักงาน, งาน, รายงาน |
| Timeclock | `apps/timeclock` | พนักงาน, เครื่องคอมประจำสถานที่ | เครื่องคอมเปิดหน้า `/station` แสดง QR ของสถานที่ พนักงานใช้มือถือสแกนเพื่อ Clock in / Clock out หรือพิมพ์รหัสพนักงานที่เครื่องคอม |
| Recruit | `apps/recruit` | ผู้สมัคร | สมัครเป็นพนักงานชั่วคราว |

ส่วนที่ใช้ร่วมกัน (theme และ component ของ daisyUI, API client, types) จะอยู่ใน `packages/`

## โมดูล

แต่ละเว็บมีโฟลเดอร์ของตัวเอง โดยเขียน 1 ไฟล์ต่อ 1 โมดูล ตั้งชื่อไฟล์ให้ตรงกับชื่อ module ที่ใช้ใน commit และเริ่มจาก [_template.md](_template.md)

- [backoffice/](backoffice/) เริ่มที่ [overview.md](backoffice/overview.md)
- [timeclock/](timeclock/)
- [recruit/](recruit/)
