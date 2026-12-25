/**
 * Compress an image File in the browser as WebP.
 * Set `preserveAlpha = true` for assets with transparent backgrounds (e.g., category icons/banners).
 */
export async function compressImageToWebP(
  file: File,
  maxDim = 1200,
  quality = 0.85,
  preserveAlpha = false
): Promise<File> {
  const normalizedType = file.type.toLowerCase();
  const compressibleTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
  if (!compressibleTypes.includes(normalizedType)) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        if (!preserveAlpha) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            const shouldUseBlob =
              blob &&
              blob.type === "image/webp" &&
              (normalizedType !== "image/webp" || blob.size < file.size);
            if (shouldUseBlob) {
              const webpName = file.name.replace(/\.[^.]+$/, "") + ".webp";
              resolve(new File([blob], webpName, { type: "image/webp" }));
            } else {
              resolve(file);
            }
          },
          "image/webp",
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
