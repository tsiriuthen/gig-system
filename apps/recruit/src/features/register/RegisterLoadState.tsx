/**
 * What /register shows before the form: sites and the address list come from the API,
 * so the form waits for them.
 */
export function RegisterLoadState({ failed = false, onRetry }: { failed?: boolean; onRetry?: () => void }) {
  return (
    <div className="flex h-full items-center justify-center bg-base-200 px-5 py-12 text-base-content">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 p-8 text-center shadow-sm">
        {failed ? (
          <>
            <h1 className="text-lg font-semibold">เปิดใบสมัครไม่ได้</h1>
            <p className="text-sm leading-relaxed text-muted">โหลดรายชื่อสถานที่และที่อยู่ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary h-12 w-full" onClick={onRetry}>
              ลองอีกครั้ง
            </button>
          </>
        ) : (
          <div role="status" className="flex flex-col items-center gap-3 py-4">
            <span className="loading loading-spinner loading-md text-primary" />
            <p className="text-sm text-muted">กำลังเปิดใบสมัคร…</p>
          </div>
        )}
      </div>
    </div>
  );
}
