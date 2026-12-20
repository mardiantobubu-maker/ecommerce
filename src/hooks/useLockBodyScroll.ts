import { useEffect } from "react";

let lockCount = 0;
let previousOverflow: string | null = null;

/**
 * Locks document body scrolling while `isLocked` is true.
 * Reference-counted so nested modals restore scrolling only when all close.
 */
export function useLockBodyScroll(isLocked: boolean) {
  useEffect(() => {
    if (!isLocked) return;

    if (lockCount === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = previousOverflow ?? "";
        previousOverflow = null;
      }
    };
  }, [isLocked]);
}
