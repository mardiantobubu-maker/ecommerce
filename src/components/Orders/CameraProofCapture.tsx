"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface CameraProofCaptureProps {
  onUpload?: (file: Blob) => Promise<void>;
  onCapture?: (file: Blob | null) => void;
  idleButtonText?: string;
  helperText?: string;
  confirmButtonText?: string;
  previewAlt?: string;
  permissionErrorText?: string;
  compact?: boolean;
  variant?: "solid" | "upload";
}

const mapCameraError = (err: any, permissionErrorText: string): string => {
  const name = err?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return permissionErrorText;
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "Kamera tidak ditemukan pada perangkat ini.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Kamera sedang digunakan oleh aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.";
  }
  return "Tidak dapat mengakses kamera. Pastikan browser mengizinkan akses kamera.";
};

const CameraProofCapture = ({
  onUpload,
  onCapture,
  idleButtonText = "Ambil foto",
  helperText,
  confirmButtonText = "Kirim",
  previewAlt = "Preview Foto Kamera",
  permissionErrorText = "Izin kamera ditolak. Aktifkan izin kamera di browser untuk mengambil foto bukti transfer.",
  compact = false,
  variant = "solid",
}: CameraProofCaptureProps) => {
  const [mode, setMode] = useState<"idle" | "camera" | "captured" | "uploading">("idle");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [mounted, setMounted] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setCapturedBlob(null);
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
      clearPreview();
    };
  }, [stopStream, clearPreview]);

  const isOverlayOpen = mode === "camera";

  useEffect(() => {
    if (!isOverlayOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOverlayOpen]);

  const attachVideoElement = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && streamRef.current && node.srcObject !== streamRef.current) {
      node.srcObject = streamRef.current;
      node.play().catch(() => {});
    }
  }, []);

  const startCamera = useCallback(
    async (targetFacing: "environment" | "user" = facingMode) => {
      stopStream();
      clearPreview();
      onCapture?.(null);
      setCameraError(null);
      setMode("camera");

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setCameraError(
          "Kamera langsung tidak didukung atau memerlukan koneksi HTTPS yang aman."
        );
        return;
      }

      setIsStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        setCameraError(mapCameraError(err, permissionErrorText));
      } finally {
        setIsStarting(false);
      }
    },
    [facingMode, stopStream, clearPreview, onCapture, permissionErrorText]
  );

  const handleCloseCamera = useCallback(() => {
    stopStream();
    clearPreview();
    onCapture?.(null);
    setCameraError(null);
    setMode("idle");
  }, [stopStream, clearPreview, onCapture]);

  useEffect(() => {
    if (!isOverlayOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleCloseCamera();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayOpen, handleCloseCamera]);

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextFacing);
    startCamera(nextFacing);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopStream();
        clearPreview();
        const objectUrl = URL.createObjectURL(blob);
        previewUrlRef.current = objectUrl;
        setCapturedBlob(blob);
        setPreviewUrl(objectUrl);
        onCapture?.(blob);
        setMode("captured");
      },
      "image/webp",
      0.88
    );
  };

  const handleConfirmUpload = async () => {
    if (!capturedBlob || !onUpload) return;
    setMode("uploading");
    try {
      await onUpload(capturedBlob);
      clearPreview();
      setMode("idle");
    } catch {
      setMode("captured");
    }
  };

  const cameraOverlay =
    mounted && isOverlayOpen
      ? createPortal(
          <div
            className="fixed inset-0 flex flex-col justify-between select-none"
            style={{
              backgroundColor: "#000000",
              zIndex: 9999999,
              paddingTop: "env(safe-area-inset-top, 0px)",
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
          >
            {/* Top Bar */}
            <div
              className="flex items-center justify-between px-4 py-3.5 sm:px-6 text-white shrink-0"
              style={{
                backgroundColor: "#0A0A0A",
                borderBottom: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <button
                type="button"
                onClick={handleCloseCamera}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-white text-xs sm:text-sm font-bold transition-colors"
                style={{ backgroundColor: "rgba(255,255,255,0.14)" }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                <span>Batal</span>
              </button>

              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                Kamera Langsung
              </span>

              {!cameraError ? (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  disabled={isStarting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-50"
                  style={{ backgroundColor: "rgba(255,255,255,0.14)" }}
                  title="Ganti Kamera Depan/Belakang"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="23 4 23 10 17 10" />
                    <polyline points="1 20 1 14 7 14" />
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                  </svg>
                  <span>Putar</span>
                </button>
              ) : (
                <div className="w-[72px]" />
              )}
            </div>

            {/* Main Viewport */}
            <div
              className="flex-1 relative flex items-center justify-center overflow-hidden p-2 sm:p-4"
              style={{ backgroundColor: "#000000" }}
            >
              {cameraError ? (
                <div className="max-w-sm w-full bg-white rounded-2xl p-6 text-center space-y-4 shadow-2xl">
                  <div className="w-12 h-12 rounded-full bg-red/10 text-red flex items-center justify-center mx-auto">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-red leading-relaxed">
                    {cameraError}
                  </p>
                  <div className="flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="px-5 py-2.5 rounded-xl bg-blue text-white text-xs sm:text-sm font-bold hover:bg-blue-dark transition-colors"
                    >
                      Coba Lagi
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseCamera}
                      className="px-5 py-2.5 rounded-xl bg-gray-2 text-dark text-xs sm:text-sm font-bold hover:bg-gray-3 transition-colors"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={attachVideoElement}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain rounded-lg"
                  />
                  {isStarting && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"
                      style={{ backgroundColor: "rgba(0,0,0,0.8)" }}
                    >
                      <div className="w-9 h-9 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                      <span className="text-sm font-bold">Membuka kamera...</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bottom Controls */}
            <div
              className="px-4 py-5 sm:px-6 shrink-0"
              style={{
                backgroundColor: "#0A0A0A",
                borderTop: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              {!cameraError && (
                <div className="flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    disabled={isStarting}
                    aria-label="Jepret Foto"
                    className="w-[72px] h-[72px] rounded-full border-4 border-white p-1.5 flex items-center justify-center hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                    style={{ backgroundColor: "rgba(255,255,255,0.2)" }}
                  >
                    <span className="w-full h-full rounded-full bg-white block" />
                  </button>
                  <p className="text-[11px] font-semibold text-white/80 text-center">
                    Ketuk tombol bulat untuk mengambil foto dari kamera
                  </p>
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {(mode === "captured" || mode === "uploading") && previewUrl ? (
        <div
          className={`space-y-4 ${
            compact && variant !== "upload" ? "max-w-sm" : ""
          }`}
        >
          <div className="relative group overflow-hidden rounded-xl border border-gray-2 shadow-sm bg-gray-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={previewAlt}
              className="w-full h-auto max-h-[350px] object-contain mx-auto"
            />
            <button
              type="button"
              onClick={handleCloseCamera}
              disabled={mode === "uploading"}
              className="absolute top-2 right-2 w-9 h-9 rounded-full bg-red text-white flex items-center justify-center hover:bg-red-dark transition-all shadow-xl z-20 active:scale-95 cursor-pointer disabled:opacity-50"
              title="Hapus Foto"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {onUpload ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={mode === "uploading"}
                className="w-full inline-flex items-center justify-center gap-2.5 bg-blue py-4 px-8 rounded-xl text-white text-base font-black cursor-pointer hover:bg-blue-dark transition-all shadow-lg active:scale-[0.98] disabled:opacity-60"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                <span>{mode === "uploading" ? "Mengirim..." : confirmButtonText}</span>
              </button>
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                disabled={mode === "uploading"}
                className="w-full py-3 px-6 rounded-xl bg-gray-1 border border-gray-3 text-dark text-sm font-bold hover:bg-gray-2 transition-colors disabled:opacity-50"
              >
                Ambil Foto Ulang
              </button>
            </div>
          ) : variant === "upload" ? (
            <button
              type="button"
              onClick={() => startCamera(facingMode)}
              className="flex items-center justify-center gap-2 w-full rounded-lg border-2 border-dashed border-blue-light-3 bg-blue-light-5/40 hover:border-blue hover:bg-blue-light-5 px-3 py-2.5 text-xs font-bold text-blue cursor-pointer transition-colors"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>Ambil Foto Ulang</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startCamera(facingMode)}
              className={
                compact
                  ? "w-full sm:w-fit inline-flex items-center justify-center gap-2 bg-blue py-2.5 px-5 rounded-lg text-white text-sm font-bold cursor-pointer hover:bg-blue-dark transition-all shadow-sm active:scale-[0.98]"
                  : "w-full inline-flex items-center justify-center gap-3 bg-blue py-4 px-8 rounded-xl text-white text-base font-black cursor-pointer hover:bg-blue-dark transition-all shadow-lg active:scale-[0.98]"
              }
            >
              <svg
                width={compact ? "18" : "22"}
                height={compact ? "18" : "22"}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>Ambil Foto Ulang</span>
            </button>
          )}
        </div>
      ) : variant === "upload" ? (
        <button
          type="button"
          onClick={() => startCamera(facingMode)}
          className="flex flex-col items-center justify-center gap-1.5 w-full rounded-xl border-2 border-dashed border-blue-light-3 bg-blue-light-5/40 hover:border-blue hover:bg-blue-light-5 px-4 py-5 text-center cursor-pointer transition-colors group"
        >
          <span className="w-10 h-10 rounded-full bg-white border border-blue-light-4 text-blue flex items-center justify-center shadow-sm group-hover:bg-blue group-hover:text-white group-hover:border-blue transition-colors">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </span>
          <span className="text-xs font-bold text-blue">{idleButtonText}</span>
          {helperText && (
            <span className="text-[11px] text-dark-4">{helperText}</span>
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => startCamera(facingMode)}
          className={
            compact
              ? "w-full sm:w-fit inline-flex items-center justify-center gap-2 bg-blue py-2.5 px-5 rounded-lg text-white text-sm font-bold cursor-pointer hover:bg-blue-dark transition-all shadow-sm active:scale-[0.98] group"
              : "w-full inline-flex items-center justify-center gap-3 bg-blue py-4 px-8 rounded-xl text-white text-base font-black cursor-pointer hover:bg-blue-dark transition-all shadow-lg active:scale-[0.98] group"
          }
        >
          <svg
            width={compact ? "18" : "24"}
            height={compact ? "18" : "24"}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="group-hover:scale-110 transition-transform"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <span>{idleButtonText}</span>
        </button>
      )}
      {cameraOverlay}
    </>
  );
};

export default CameraProofCapture;
