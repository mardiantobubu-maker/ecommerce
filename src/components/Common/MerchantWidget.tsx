"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    merchantwidget?: {
      start: (config: {
        merchant_id: number;
        position?: "LEFT_BOTTOM" | "RIGHT_BOTTOM";
        region?: string;
        language?: string;
        sideMargin?: number;
        bottomMargin?: number;
        mobileSideMargin?: number;
        mobileBottomMargin?: number;
      }) => void;
    };
  }
}

const MERCHANT_ID = 5924154801;
const MERCHANT_SCRIPT_ID = "merchantWidgetScript";
const MERCHANT_SCRIPT_SRC =
  "https://www.gstatic.com/shopping/merchant/merchantwidget.js";

export default function MerchantWidget() {
  const pathname = usePathname();
  const isAllowedRoute =
    !pathname.startsWith("/seragamsekolah-admin") &&
    !pathname.startsWith("/admin");
  const isAllowedRef = useRef(isAllowedRoute);
  isAllowedRef.current = isAllowedRoute;

  useEffect(() => {
    if (typeof window === "undefined") return;

    let safeProbe: HTMLDivElement | null = null;
    let rafPending = false;
    let cleanedUp = false;

    const getSafeBottom = () => {
      if (!document.body) return 0;
      if (!safeProbe || !safeProbe.isConnected) {
        safeProbe = document.createElement("div");
        safeProbe.style.cssText =
          "position:fixed;bottom:0;left:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;z-index:-1;";
        document.body.appendChild(safeProbe);
      }
      return Math.round(safeProbe.getBoundingClientRect().height || 0);
    };

    const getMargins = () => {
      const isCompact = window.innerWidth < 1280;
      const safeBottom = getSafeBottom();
      const mobileBottom = 92 + safeBottom;
      return {
        isCompact,
        bottomPx: isCompact ? mobileBottom : 24,
        sidePx: isCompact ? 12 : 20,
        bottomMargin: isCompact ? mobileBottom : 24,
        mobileBottomMargin: mobileBottom,
        sideMargin: isCompact ? 28 : 36,
        mobileSideMargin: 28,
      };
    };

    const syncWrapper = () => {
      if (cleanedUp) return;
      const wrapper = document.getElementById(
        "google-merchantwidget-iframe-wrapper"
      ) as HTMLElement | null;
      if (!wrapper) return;

      if (!isAllowedRef.current) {
        wrapper.style.setProperty("display", "none", "important");
        return;
      }

      wrapper.style.removeProperty("display");
      wrapper.style.zIndex = "998";
      const margins = getMargins();
      wrapper.style.setProperty("bottom", `${margins.bottomPx}px`, "important");
      wrapper.style.setProperty("left", `${margins.sidePx}px`, "important");
    };

    const scheduleSync = () => {
      if (rafPending || cleanedUp) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        syncWrapper();
      });
    };

    const startWidget = () => {
      if (
        !isAllowedRef.current ||
        document.getElementById("google-merchantwidget-iframe-wrapper") ||
        !window.merchantwidget?.start
      ) {
        syncWrapper();
        return;
      }

      const margins = getMargins();
      window.merchantwidget.start({
        merchant_id: MERCHANT_ID,
        position: "LEFT_BOTTOM",
        region: "ID",
        language: "id",
        bottomMargin: margins.bottomMargin,
        mobileBottomMargin: margins.mobileBottomMargin,
        sideMargin: margins.sideMargin,
        mobileSideMargin: margins.mobileSideMargin,
      });
      syncWrapper();
    };

    let deferredTimer: number | null = null;
    let idleCallbackId: number | null = null;
    let scriptStarted = false;
    const interactionEvents = ["scroll", "pointerdown", "touchstart", "keydown"] as const;

    const cleanupTriggers = () => {
      if (deferredTimer !== null) {
        window.clearTimeout(deferredTimer);
        deferredTimer = null;
      }
      if (idleCallbackId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleCallbackId);
        idleCallbackId = null;
      }
      window.removeEventListener("load", scheduleLoad);
      interactionEvents.forEach((evt) => window.removeEventListener(evt, loadScript));
    };

    const loadScript = () => {
      if (cleanedUp || scriptStarted || !isAllowedRef.current) return;
      scriptStarted = true;
      cleanupTriggers();

      if (window.merchantwidget?.start) {
        startWidget();
        return;
      }

      let script = document.getElementById(
        MERCHANT_SCRIPT_ID
      ) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = MERCHANT_SCRIPT_ID;
        script.src = MERCHANT_SCRIPT_SRC;
        script.defer = true;
        script.addEventListener("load", startWidget);
        document.body.appendChild(script);
      } else {
        script.addEventListener("load", startWidget);
      }
    };

    function scheduleLoad() {
      if (cleanedUp || scriptStarted) return;
      deferredTimer = window.setTimeout(() => {
        if (cleanedUp || scriptStarted) return;
        if (typeof window.requestIdleCallback === "function") {
          idleCallbackId = window.requestIdleCallback(loadScript, { timeout: 2000 });
        } else {
          loadScript();
        }
      }, 2500);
    }

    if (isAllowedRef.current) {
      if (window.merchantwidget?.start) {
        startWidget();
      } else {
        interactionEvents.forEach((evt) =>
          window.addEventListener(evt, loadScript, { passive: true, once: true })
        );
        if (document.readyState === "complete") {
          scheduleLoad();
        } else {
          window.addEventListener("load", scheduleLoad, { once: true });
        }
      }
    } else {
      syncWrapper();
    }

    window.addEventListener("resize", scheduleSync, { passive: true });
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleSync, {
      passive: true,
    });

    return () => {
      cleanedUp = true;
      cleanupTriggers();
      const script = document.getElementById(
        MERCHANT_SCRIPT_ID
      ) as HTMLScriptElement | null;
      script?.removeEventListener("load", startWidget);
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("scroll", scheduleSync);
      window.visualViewport?.removeEventListener("resize", scheduleSync);
      safeProbe?.remove();
    };
  }, [isAllowedRoute]);

  return null;
}
