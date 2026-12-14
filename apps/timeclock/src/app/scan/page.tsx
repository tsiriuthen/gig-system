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
/** jsQR reads a frame scaled down to this width: enough for a QR filling part of the view, and fast. */
const FRAME_WIDTH = 480;

/** The browser's own reader where there is one (Chrome on Android), else jsQR (Safari on iPhone). */
async function reader(): Promise<Detector> {
  const Found = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Found) return new Found({ formats: ["qr_code"] });
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return {
    async detect(video) {
      if (!video.videoWidth) return [];
      canvas.width = FRAME_WIDTH;
      canvas.height = Math.round((video.videoHeight / video.videoWidth) * FRAME_WIDTH);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
      return found ? [{ rawValue: found.data }] : [];
    },
  };
}

// The back camera looks for the station QR. Without a camera the page says so; the station keypad still works.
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
      if (!navigator.mediaDevices?.getUserMedia) return setCamera("unavailable");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch (e) {
        return setCamera(e instanceof DOMException && e.name === "NotAllowedError" ? "permission_denied" : "unavailable");
      }
      if (stop || !video.current) return;
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);
      const detector = await reader().catch(() => undefined);
      if (stop) return;
      if (!detector) return setCamera("unsupported");
      setCamera("scanning");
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
