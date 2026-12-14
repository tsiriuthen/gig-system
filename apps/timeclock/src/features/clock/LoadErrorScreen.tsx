import { AlertIcon } from "./icons";

/** The phone could not load the clock from the API. */
export function LoadErrorScreen({ onRetry }: { onRetry?: () => void }) {
  return (
    <div role="alert" className="flex min-h-full flex-col items-center justify-center gap-4 bg-base-200 px-8 py-24 text-center">
      <AlertIcon className="size-12 text-muted" />
      <h1 className="text-xl font-semibold">โหลดข้อมูลไม่ได้</h1>
      <p className="text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
      <button type="button" className="btn btn-primary h-13 w-full max-w-64 text-base" onClick={onRetry}>
        ลองอีกครั้ง
      </button>
    </div>
  );
}
