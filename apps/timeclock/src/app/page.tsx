import { HomeScreen } from "@/features/clock/HomeScreen";

// Sample data until the API is wired up.
export default function Home() {
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <HomeScreen
        employee={{ name: "สมชาย ใจดี", code: "EMP-0142" }}
        status="off_duty"
        shift={{ siteName: "สาขาสยาม", start: "09:00", end: "18:00", earliestClockIn: "08:30" }}
        totals={{ week: "32.5 ชม.", month: "41.0 ชม." }}
      />
    </div>
  );
}
