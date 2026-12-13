import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { FiCameraOff, FiX } from "react-icons/fi";

/**
 * Camera QR scanner powered by jsQR. Requires a secure context (HTTPS or
 * localhost) for getUserMedia. The decoded text is handed to onScan; the
 * server still verifies the pickup code.
 */
export default function QrScanner({ onScan, onClose, className = "" }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastScanRef = useRef(0);
  const scannedRef = useRef(false);
  const onScanRef = useRef(onScan);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let active = true;

    const start = async () => {
      if (!window.isSecureContext) {
        setError(
          "Camera access requires HTTPS (or localhost). Open the app through the HTTPS LAN address, or enter the 6-digit code manually."
        );
        setStarting(false);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser does not support camera access. Enter the 6-digit code manually.");
        setStarting(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          try {
            await video.play();
          } catch {
            // Autoplay is muted + inline, but keep scanning resilient.
          }
        }
        setStarting(false);

        const tick = (time) => {
          if (!active || scannedRef.current) return;
          rafRef.current = requestAnimationFrame(tick);
          if (time - lastScanRef.current < 250) return;
          lastScanRef.current = time;

          const currentVideo = videoRef.current;
          const canvas = canvasRef.current;
          if (!currentVideo || !canvas || currentVideo.readyState < 2) return;
          const width = currentVideo.videoWidth;
          const height = currentVideo.videoHeight;
          if (!width || !height) return;

          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          context.drawImage(currentVideo, 0, 0, width, height);
          const image = context.getImageData(0, 0, width, height);
          const result = jsQR(image.data, width, height, { inversionAttempts: "dontInvert" });
          if (result?.data) {
            scannedRef.current = true;
            stop();
            onScanRef.current?.(result.data);
          }
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        const message =
          err?.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in the browser settings or enter the code manually."
            : err?.name === "NotFoundError"
              ? "No camera was found on this device. Enter the 6-digit code manually."
              : "Could not start the camera. Enter the 6-digit code manually.";
        setError(message);
        setStarting(false);
      }
    };

    start();
    return () => {
      active = false;
      stop();
    };
  }, [stop]);

  const close = () => {
    stop();
    onClose?.();
  };

  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Scan customer QR
        </p>
        <button type="button" onClick={close} aria-label="Close scanner" className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
          <FiX size={14} />
        </button>
      </div>

      {error ? (
        <div className="flex items-start gap-2 p-4 text-[11px] leading-5 text-amber-800 dark:text-amber-300">
          <FiCameraOff className="mt-0.5 shrink-0" size={14} />
          {error}
        </div>
      ) : (
        <div className="relative aspect-video bg-slate-950">
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" aria-label="QR scanner camera preview" />
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-emerald-400/70" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-1/2 h-0.5 animate-pulse bg-emerald-400/80" />
          {starting && (
            <p className="absolute inset-0 grid place-items-center bg-slate-950/70 text-[11px] font-bold text-white">
              Starting camera…
            </p>
          )}
        </div>
      )}
      <p className="px-3 py-2 text-[10px] leading-4 text-slate-400">
        Point the camera at the customer's pickup pass. The code is still verified by the server.
      </p>
    </div>
  );
}
