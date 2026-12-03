# gig-system

Next.js + daisyUI (`apps/web`) และ Django REST Framework (`apps/api`) ดูวิธีรันได้ใน README.md

## กฎการ commit

Commit message ต้องอยู่ในรูปแบบ:

```
{method}({module}): {เนื้อหา}
```

- **method**: ประเภทของการเปลี่ยนแปลง
  - `feat`: เพิ่ม feature
  - `fix`: แก้ไขหรือลบ
  - `chore`: งานด้าน operation เช่น config, dependency, tooling, CI
- **module**: ส่วนของระบบที่เปลี่ยน เช่น `registration`, `employee`, `web`, `api`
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

