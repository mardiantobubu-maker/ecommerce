import toast from "react-hot-toast";

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text || typeof window === "undefined") {
    return false;
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export async function copyUrlWithToast(
  url: string,
  successMessage = "Link berhasil disalin!"
): Promise<boolean> {
  const copied = await copyTextToClipboard(url);
  if (copied) {
    toast.success(successMessage);
  } else {
    toast.error("Gagal menyalin link.");
  }
  return copied;
}

export async function shareViaNativeOrCopy({
  title,
  text,
  url,
  platformLabel,
}: {
  title: string;
  text: string;
  url: string;
  platformLabel: string;
}): Promise<void> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title,
        text,
        url,
      });
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return;
      }
    }
  }

  await copyUrlWithToast(
    url,
    `Link disalin! Silakan tempel di ${platformLabel} Anda.`
  );
}

export function openFacebookShare({
  url,
  quote,
}: {
  url: string;
  quote: string;
}): void {
  if (url.includes("localhost") || url.includes("127.0.0.1")) {
    toast.error("Facebook tidak bisa membaca link localhost. Web harus online.");
  }
  const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    url
  )}&quote=${encodeURIComponent(quote)}`;
  window.open(shareUrl, "_blank", "noopener,noreferrer");
}

export function openWhatsAppShare({
  message,
}: {
  message: string;
}): void {
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(shareUrl, "_blank", "noopener,noreferrer");
}
