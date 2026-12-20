"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";

interface CameraProofCaptureProps {
  onUpload?: (file: Blob) => Promise<void>;
  onCapture?: (file: Blob | null) => void;
  idleButtonText?: string;
  confirmButtonText?: string;
  previewAlt?: string;
  permissionErrorText?: string;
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
  confirmButtonText = "Kirim Bukti Pembayaran",
  previewAlt = "Preview Bukti Pembayaran",
  permissionErrorText = "Izin kamera ditolak. Aktifkan izin kamera di browser untuk mengambil foto bukti transfer.",
}: CameraProofCaptureProps) => {
  const [mode, setMode] = useState<"idle" | "camera" | "preview" | "uploading">("idle");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);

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

  const handleCloseCamera = () => {
    stopStream();
    clearPreview();
    onCapture?.(null);
    setCameraError(null);
    setMode("idle");
  };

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
        setMode("preview");
        onCapture?.(blob);
      },
      "image/jpeg",
      0.9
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
      setMode("preview");
    }
  };

  if (mode === "idle") {
    return (
      <button
        type="button"
        onClick={() => startCamera(facingMode)}
        className="w-full inline-flex items-center justify-center gap-3 bg-blue py-4 px-8 rounded-xl text-white text-base font-black cursor-pointer hover:bg-blue-dark transition-all shadow-lg active:scale-[0.98] group"
      >
        <svg
          width="24"
          height="24"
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
    );
  }

  return (
    <div className="rounded-xl border border-gray-3 bg-white p-3.5 space-y-3 shadow-sm">
      {mode === "camera" && (
        <>
          {cameraError ? (
            <div className="bg-red/5 border border-red/30 rounded-lg p-4 text-center space-y-3">
              <p className="text-xs sm:text-sm font-semibold text-red">{cameraError}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="px-4 py-2 rounded-lg bg-blue text-white text-xs font-bold hover:bg-blue-dark transition-colors"
                >
                  Coba Lagi
                </button>
                <button
                  type="button"
                  onClick={handleCloseCamera}
                  className="px-4 py-2 rounded-lg bg-gray-2 text-dark text-xs font-bold hover:bg-gray-3 transition-colors"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="relative w-full overflow-hidden rounded-lg bg-black aspect-[4/3] max-h-[280px] flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {isStarting && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs font-bold">
                    Membuka kamera...
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  disabled={isStarting}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-blue py-3 px-4 rounded-xl text-white text-sm font-black hover:bg-blue-dark transition-all disabled:opacity-50"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="4" fill="currentColor" />
                  </svg>
                  <span>Jepret Foto</span>
                </button>
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  disabled={isStarting}
                  className="px-3.5 py-3 rounded-xl bg-gray-1 border border-gray-3 text-dark text-xs font-bold hover:bg-gray-2 transition-colors disabled:opacity-50"
                  title="Ganti Kamera Depan/Belakang"
                >
                  Putar Kamera
                </button>
                <button
                  type="button"
                  onClick={handleCloseCamera}
                  className="px-3.5 py-3 rounded-xl bg-gray-1 border border-gray-3 text-dark-4 text-xs font-bold hover:bg-gray-2 transition-colors"
                >
                  Batal
                </button>
              </div>
            </>
          )}
        </>
      )}

      {(mode === "preview" || mode === "uploading") && previewUrl && (
        <>
          <div className="relative w-full overflow-hidden rounded-lg bg-black max-h-[280px] flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={previewAlt}
              className="w-full h-auto max-h-[280px] object-contain"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => startCamera(facingMode)}
              disabled={mode === "uploading"}
              className="px-4 py-3 rounded-xl bg-gray-1 border border-gray-3 text-dark text-xs sm:text-sm font-bold hover:bg-gray-2 transition-colors disabled:opacity-50"
            >
              Foto Ulang
            </button>
            {onUpload ? (
              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={mode === "uploading"}
                className="flex-1 bg-blue py-3 px-4 rounded-xl text-white text-xs sm:text-sm font-black hover:bg-blue-dark transition-all disabled:opacity-60"
              >
                {mode === "uploading" ? "Mengunggah..." : confirmButtonText}
              </button>
            ) : (
              <div className="flex-1 py-3 px-4 rounded-xl bg-green/10 text-green text-xs sm:text-sm font-bold text-center border border-green/20">
                Foto bukti kamera siap dikirim
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default CameraProofCapture;
