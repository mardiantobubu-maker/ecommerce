"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    Tawk_API?: {
      customStyle?: Record<string, unknown>;
      onLoad?: () => void;
      showWidget?: () => void;
      hideWidget?: () => void;
      minimize?: () => void;
      isChatMaximized?: () => boolean;
      [key: string]: unknown;
    };
    Tawk_LoadStart?: Date;
  }
}

const TAWK_SCRIPT_ID = "tawk-to-embed";
const TAWK_SCRIPT_SRC =
  "https://embed.tawk.to/6b138781e2258aa1a44597bf/1k924ikr9";

export default function TawkWidget() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isHomeRef = useRef(isHome);
  const initializedRef = useRef(false);
  const syncFnRef = useRef<(() => void) | null>(null);
  const initFnRef = useRef<(() => void) | null>(null);

  isHomeRef.current = isHome;

  useEffect(() => {
    if (typeof window === "undefined") return;

    let safeProbe: HTMLDivElement | null = null;
    let bottomAnchor: HTMLDivElement | null = null;
    let bodyObserver: MutationObserver | null = null;
    let containerObserver: MutationObserver | null = null;
    let isApplying = false;
    let rafPending = false;
    let cleanedUp = false;

    const ensureProbes = () => {
      if (!document.body) return false;
      if (!safeProbe || !safeProbe.isConnected) {
        safeProbe = document.createElement("div");
        safeProbe.style.cssText =
          "position:fixed;bottom:0;left:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;z-index:-1;";
        document.body.appendChild(safeProbe);
      }
      if (!bottomAnchor || !bottomAnchor.isConnected) {
        bottomAnchor = document.createElement("div");
        bottomAnchor.style.cssText =
          "position:fixed;bottom:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none;z-index:-1;";
        document.body.appendChild(bottomAnchor);
      }
      return true;
    };

    const getSafeBottom = () => {
      if (!ensureProbes() || !safeProbe) return 0;
      return Math.round(safeProbe.getBoundingClientRect().height || 0);
    };

    const getTargetOffsets = () => {
      const isCompact = window.innerWidth < 1280;
      const safeBottom = getSafeBottom();
      let targetBottom = isCompact ? 154 + safeBottom : 88;
      const targetRight = isCompact ? 14 : 20;

      if (ensureProbes() && bottomAnchor) {
        const scrollBtn = document.querySelector(".scroll-to-top-btn");
        if (scrollBtn) {
          const btnRect = scrollBtn.getBoundingClientRect();
          const anchorRect = bottomAnchor.getBoundingClientRect();
          if (btnRect.height > 0 && anchorRect.bottom > 0) {
            targetBottom = Math.max(
              targetBottom,
              Math.round(anchorRect.bottom - btnRect.top + 24)
            );
          }
        }
      }

      return { bottom: targetBottom, right: targetRight, safeBottom, isCompact };
    };

    const findMinWidgetIframe = (): HTMLIFrameElement | null => {
      const container = document.querySelector(".widget-visible") || document.body;
      if (!container) return null;
      const iframes = container.querySelectorAll("iframe");
      for (let i = 0; i < iframes.length; i++) {
        const el = iframes[i];
        if (el.hasAttribute("srcdoc")) continue;
        const w = parseFloat(el.getAttribute("width") || el.style.width || "0");
        if (
          w >= 20 &&
          w <= 180 &&
          window.getComputedStyle(el).position === "fixed"
        ) {
          return el;
        }
      }
      return null;
    };

    const syncVisibilityAndPosition = () => {
      if (cleanedUp) return;

      if (!isHomeRef.current) {
        if (window.Tawk_API?.isChatMaximized?.()) {
          window.Tawk_API.minimize?.();
        }
        window.Tawk_API?.hideWidget?.();
        return;
      }

      window.Tawk_API?.showWidget?.();

      if (isApplying) return;
      const iframe = findMinWidgetIframe();
      if (!iframe) return;

      const offsets = getTargetOffsets();
      const nextBottom = `${offsets.bottom}px`;
      const nextRight = `${offsets.right}px`;

      if (
        iframe.style.getPropertyValue("bottom") !== nextBottom ||
        iframe.style.getPropertyPriority("bottom") !== "important" ||
        iframe.style.getPropertyValue("right") !== nextRight ||
        iframe.style.getPropertyPriority("right") !== "important"
      ) {
        isApplying = true;
        try {
          iframe.style.setProperty("bottom", nextBottom, "important");
          iframe.style.setProperty("right", nextRight, "important");
        } finally {
          isApplying = false;
        }
      }
    };

    syncFnRef.current = syncVisibilityAndPosition;

    const scheduleSync = () => {
      if (rafPending || cleanedUp) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        syncVisibilityAndPosition();
      });
    };

    const observeWidgetContainer = () => {
      const container = document.querySelector(".widget-visible") as HTMLElement | null;
      if (!container || container.dataset.tawkPosObserved === "1") return false;
      container.dataset.tawkPosObserved = "1";
      containerObserver = new MutationObserver(() => {
        if (!isApplying) scheduleSync();
      });
      containerObserver.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style"],
      });
      syncVisibilityAndPosition();
      return true;
    };

    const ensureInitialized = () => {
      if (initializedRef.current || !isHomeRef.current) return;
      initializedRef.current = true;
      const initial = getTargetOffsets();
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_LoadStart = new Date();
      window.Tawk_API.customStyle = {
        zIndex: 10000,
        visibility: {
          desktop: {
            position: "br",
            xOffset: initial.isCompact ? 14 : 20,
            yOffset: initial.isCompact ? 154 + initial.safeBottom : 88,
          },
          mobile: {
            position: "br",
            xOffset: 14,
            yOffset: 154 + initial.safeBottom,
          },
        },
      };

      const prevOnLoad = window.Tawk_API.onLoad;
      window.Tawk_API.onLoad = () => {
        if (typeof prevOnLoad === "function") prevOnLoad();
        syncFnRef.current?.();
        setTimeout(() => syncFnRef.current?.(), 300);
      };

      if (!document.getElementById(TAWK_SCRIPT_ID)) {
        const script = document.createElement("script");
        script.id = TAWK_SCRIPT_ID;
        script.async = true;
        script.src = TAWK_SCRIPT_SRC;
        script.charset = "UTF-8";
        script.setAttribute("crossorigin", "*");
        const firstScript = document.getElementsByTagName("script")[0];
        if (firstScript?.parentNode) {
          firstScript.parentNode.insertBefore(script, firstScript);
        } else {
          document.head.appendChild(script);
        }
      }
    };

    initFnRef.current = ensureInitialized;
    ensureInitialized();

    if (!observeWidgetContainer() && document.body) {
      bodyObserver = new MutationObserver(() => {
        if (observeWidgetContainer()) {
          bodyObserver?.disconnect();
          bodyObserver = null;
        } else if (findMinWidgetIframe()) {
          scheduleSync();
        }
      });
      bodyObserver.observe(document.body, { childList: true });
    }

    window.addEventListener("resize", scheduleSync, { passive: true });
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("scrolltotop-visibility", scheduleSync, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleSync, { passive: true });

    syncVisibilityAndPosition();

    return () => {
      cleanedUp = true;
      syncFnRef.current = null;
      initFnRef.current = null;
      bodyObserver?.disconnect();
      containerObserver?.disconnect();
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("scrolltotop-visibility", scheduleSync);
      window.visualViewport?.removeEventListener("resize", scheduleSync);
      safeProbe?.remove();
      bottomAnchor?.remove();
    };
  }, []);

  useEffect(() => {
    if (isHome) {
      initFnRef.current?.();
    }
    syncFnRef.current?.();
    if (isHome) {
      const timer = setTimeout(() => syncFnRef.current?.(), 100);
      return () => clearTimeout(timer);
    }
  }, [isHome]);

  return null;
}
