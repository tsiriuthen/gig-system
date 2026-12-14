import { SettingsScreen } from "@/features/settings/SettingsScreen";
import { MASTER_POSITIONS, QUOTAS, SITE_RATES, USERS, USER_CANDIDATES } from "@/features/settings/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITE_INFOS } from "@/features/sites/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up. Admins only.
export default function SettingsPage() {
  return (
    <div className="h-dvh">
      <SettingsScreen
        role="admin"
        userName="ธนา ผู้ดูแล"
        me="EMP-0001"
        sites={SITES}
        siteId="all"
        siteInfos={SITE_INFOS}
        today={TODAY}
        users={USERS}
        candidates={USER_CANDIDATES}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        quotas={QUOTAS}
        employees={EMPLOYEES}
      />
    </div>
  );
}
