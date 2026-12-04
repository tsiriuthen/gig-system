# gig-system

Frontend เป็น npm workspaces: Next.js + daisyUI แยกเป็น 3 เว็บ (`apps/timeclock` ตอนนี้, `apps/backoffice` และ `apps/recruit` ภายหลัง), component และ theme ที่ใช้ร่วมกันอยู่ใน `packages/ui`, Storybook ตัวเดียวรวมทุกเว็บอยู่ที่ `apps/storybook` ส่วน backend คือ Django REST Framework (`apps/api`) ดูวิธีรันได้ใน README.md

- หน้าจอทุกหน้าต้องมี story ครอบคลุมทุกสถานะ (`*.stories.tsx` ไว้ข้างไฟล์ component)
- requirement อยู่ใน `docs/requirements/`

## กฎการ commit

Commit message ต้องอยู่ในรูปแบบ:

```
{method}({module}): {เนื้อหา}
```

- **method**: ประเภทของการเปลี่ยนแปลง
  - `feat`: เพิ่ม feature
  - `fix`: แก้ไขหรือลบ
  - `chore`: งานด้าน operation เช่น config, dependency, tooling, CI
- **module**: ส่วนของระบบที่เปลี่ยน เช่น `registration`, `employee`, `timeclock`, `ui`, `api`
- **เนื้อหา**: สรุปสั้นๆ ว่าเปลี่ยนอะไร

ตัวอย่าง:

```
feat(registration): add email sign-up endpoint
fix(employee): remove duplicate profile query
chore(api): add django-environ settings
```

Hook `.githooks/commit-msg` ตรวจรูปแบบนี้ทุกครั้งที่ commit (ข้อความที่ git สร้างเอง เช่น `Merge ...`, `Revert ...` ผ่านได้) เปิดใช้หลัง clone ด้วย:

```
git config core.hooksPath .githooks
```

