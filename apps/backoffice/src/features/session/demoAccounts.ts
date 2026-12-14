import type { Role } from "../shell/nav";

/**
 * The accounts `python manage.py seed_backoffice` creates for local development, so the login
 * page can fill one in. Keep in step with apps/api/accounts/management/commands/seed_backoffice.py.
 */
export const DEMO_PASSWORD = "gig-demo-2026";

export const DEMO_ACCOUNTS: { name: string; email: string; role: Role }[] = [
  { name: "ธนา ผู้ดูแล", email: "thana@example.com", role: "admin" },
  { name: "วรรณา ศรีสุข", email: "wanna@example.com", role: "hr" },
  { name: "ปกรณ์ มีสุข", email: "pakorn@example.com", role: "manager" },
  { name: "อรุณี แก้วใส", email: "arunee@example.com", role: "manager" },
];
