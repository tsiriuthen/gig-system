"use client";

import { useShell } from "@/features/session/session";
import { ShiftsScreen } from "@/features/shifts/ShiftsScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts).
export default function ShiftsPage() {
  const shell = useShell("shifts");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <ShiftsScreen {...shell.props} today={TODAY} employees={EMPLOYEES} />
    </div>
  );
}
