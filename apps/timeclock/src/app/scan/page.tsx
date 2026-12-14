"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { scanQr } from "@/features/clock/api";
import { DEV_QR_KEY, devScanning, saveScan } from "@/features/clock/lastScan";
import { ScanScreen, type CameraState } from "@/features/clock/ScanScreen";
import { useClock } from "@/features/clock/useClock";
import { useEmployee } from "@/features/session/session";

interface Detector { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type DetectorClass = new (options: { formats: string[] }) => Detector;
const LOOK_EVERY_MS = 250;

// The back camera looks for the station QR with the browser's own BarcodeDetector (Chrome on
// Android). Without it the page says so; the station keypad still works.
export default function ScanPage() {
  const employee = useEmployee();
  const { clock } = useClock(!!employee);
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<CameraState>("starting");
  const sent = useRef(false);

  const send = useCallback(async (token: string) => {
    if (sent.current) return;
    sent.current = true;
    setCamera("sending");
    saveScan(await scanQr(token));
    router.push("/scan/result");
  }, [router]);

  useEffect(() => {
    if (!employee) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop = false;
    const start = async () => {
      const Found = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
      if (!navigator.mediaDevices?.getUserMedia) return setCamera("unavailable");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch (e) {
        return setCamera(e instanceof DOMException && e.name === "NotAllowedError" ? "permission_denied" : "unavailable");
      }
      if (stop || !video.current) return;
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);
      if (!Found) return setCamera(devScanning ? "scanning" : "unsupported");
      setCamera("scanning");
      const detector = new Found({ formats: ["qr_code"] });
      const look = async () => {
        if (stop || !video.current) return;
        const codes = await detector.detect(video.current).catch(() => []);
        if (codes[0]?.rawValue) return send(codes[0].rawValue);
        timer = setTimeout(look, LOOK_EVERY_MS);
      };
      look();
    };
    start();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [employee, send]);

  if (!employee) return null;
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <ScanScreen
        nextAction={clock?.status === "off_duty" || !clock ? "clock_in" : "clock_out"}
        camera={camera}
        preview={
          <>
            <video ref={video} muted playsInline className="absolute inset-0 size-full object-cover" />
            {devScanning && camera !== "sending" && camera !== "starting" && (
              // Development only: uses the QR that /station shows in another tab of this browser.
              <div className="absolute inset-0 z-10 flex items-end justify-center pb-4">
                <button
                  type="button"
                  className="btn btn-sm border-white/30 bg-white/15 text-neutral-content"
                  onClick={() => {
                    const token = localStorage.getItem(DEV_QR_KEY);
                    if (token) send(token);
                    else alert("เปิด /station ในแท็บอื่นของเบราว์เซอร์นี้ก่อน");
                  }}
                >
                  ใช้ QR จาก /station (dev)
                </button>
              </div>
            )}
          </>
        }
      />
    </div>
  );
}
