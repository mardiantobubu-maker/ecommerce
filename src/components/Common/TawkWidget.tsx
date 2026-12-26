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
const TAWK_CONSOLE_PATCHED = Symbol.for("seragamgrosir.tawkConsolePatched");
const TAWK_ONLOAD_PATCHED = Symbol.for("seragamgrosir.tawkOnLoadPatched");
let latestTawkSync: (() => void) | null = null;

type PatchedConsoleError = ((...args: unknown[]) => void) & {
  [TAWK_CONSOLE_PATCHED]?: boolean;
};

type PatchedOnLoad = (() => void) & {
  [TAWK_ONLOAD_PATCHED]?: boolean;
};

function isTawkInternalConsoleLog(args: unknown[]): boolean {
  const firstArg = args[0];
  if (typeof firstArg === "string" && firstArg.startsWith("[Tawk/")) {
    return true;
  }

  try {
    const stack = new Error().stack;
    if (stack && stack.includes("embed.tawk.to")) {
      return true;
    }
  } catch {
    // Ignore stack inspection failures
  }

  return false;
}

/**
 * Prevent third-party Tawk internal logs (e.g. "[Tawk/Logger]: Error report sent true")
 * from triggering the Next.js dev Console Error overlay while keeping them visible as warnings.
 */
function installTawkConsoleFilter(): void {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") {
    return;
  }

  const currentError = window.console.error as PatchedConsoleError | undefined;
  if (!currentError || currentError[TAWK_CONSOLE_PATCHED]) {
    return;
  }

  const originalError = currentError.bind(window.console);
  const filteredError: PatchedConsoleError = (...args: unknown[]) => {
    if (isTawkInternalConsoleLog(args)) {
      window.console.warn(...args);
      return;
    }
    originalError(...args);
  };

  filteredError[TAWK_CONSOLE_PATCHED] = true;
  window.console.error = filteredError;
}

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

    installTawkConsoleFilter();

    let bodyObserver: MutationObserver | null = null;
    let containerObserver: MutationObserver | null = null;
    let deferredTimer: number | null = null;
    let idleCallbackId: number | null = null;
    let isApplying = false;
    let rafId: number | null = null;
    let cleanedUp = false;
    const interactionEvents = ["scroll", "pointerdown", "touchstart", "keydown"] as const;

    const getTargetOffsets = () => {
      const isCompact = window.innerWidth < 1280;
      const baseBottom = isCompact ? 154 : 88;
      const targetRight = isCompact ? 14 : 20;
      let targetBottomCss = isCompact
        ? "calc(154px + env(safe-area-inset-bottom, 0px))"
        : "88px";

      const scrollBtn = document.querySelector(".scroll-to-top-btn");
      if (scrollBtn) {
        const btnRect = scrollBtn.getBoundingClientRect();
        if (btnRect.height > 0 && window.innerHeight > 0) {
          const btnOffset = Math.round(window.innerHeight - btnRect.top + 24);
          if (btnOffset > baseBottom) {
            targetBottomCss = `${btnOffset}px`;
          }
        }
      }

      return { bottomCss: targetBottomCss, right: targetRight, isCompact };
    };

    const findMinWidgetIframe = (): HTMLIFrameElement | null => {
      const container = document.querySelector(".widget-visible");
      if (!container) return null;
      const iframes = container.querySelectorAll("iframe");
      for (let i = 0; i < iframes.length; i++) {
        const el = iframes[i];
        if (el.hasAttribute("srcdoc")) continue;
        const w = parseFloat(el.getAttribute("width") || el.style.width || "0");
        if (w >= 20 && w <= 180) {
          const isFixed =
            el.style.position === "fixed" ||
            window.getComputedStyle(el).position === "fixed";
          if (isFixed) return el;
        }
      }
      return null;
    };

    const syncVisibilityAndPosition = () => {
      if (cleanedUp) return;

      if (!isHomeRef.current) {
        try {
          if (window.Tawk_API?.isChatMaximized?.()) {
            window.Tawk_API.minimize?.();
          }
          window.Tawk_API?.hideWidget?.();
        } catch {
          // Tawk internal store may not be initialized yet
        }
        return;
      }

      try {
        window.Tawk_API?.showWidget?.();
      } catch {
        // Tawk internal store may not be initialized yet
      }

      if (isApplying) return;
      const iframe = findMinWidgetIframe();
      if (!iframe) return;

      const offsets = getTargetOffsets();
      const nextRight = `${offsets.right}px`;

      if (
        iframe.style.getPropertyValue("bottom") !== offsets.bottomCss ||
        iframe.style.getPropertyPriority("bottom") !== "important" ||
        iframe.style.getPropertyValue("right") !== nextRight ||
        iframe.style.getPropertyPriority("right") !== "important"
      ) {
        isApplying = true;
        try {
          iframe.style.setProperty("bottom", offsets.bottomCss, "important");
          iframe.style.setProperty("right", nextRight, "important");
        } finally {
          isApplying = false;
        }
      }
    };

    const scheduleSync = () => {
      if (rafId !== null || cleanedUp) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncVisibilityAndPosition();
      });
    };

    syncFnRef.current = scheduleSync;
    latestTawkSync = scheduleSync;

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
      scheduleSync();
      return true;
    };

    const cleanupInitTriggers = () => {
      if (deferredTimer !== null) {
        window.clearTimeout(deferredTimer);
        deferredTimer = null;
      }
      if (idleCallbackId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleCallbackId);
        idleCallbackId = null;
      }
      window.removeEventListener("load", scheduleInit);
      interactionEvents.forEach((evt) => window.removeEventListener(evt, ensureInitialized));
    };

    const ensureInitialized = () => {
      if (cleanedUp || initializedRef.current || !isHomeRef.current) return;
      initializedRef.current = true;
      cleanupInitTriggers();
      installTawkConsoleFilter();

      const isCompact = window.innerWidth < 1280;
      window.Tawk_API = window.Tawk_API || {};
      if (!window.Tawk_LoadStart) {
        window.Tawk_LoadStart = new Date();
      }
      window.Tawk_API.customStyle = {
        zIndex: 10000,
        visibility: {
          desktop: {
            position: "br",
            xOffset: isCompact ? 14 : 20,
            yOffset: isCompact ? 154 : 88,
          },
          mobile: {
            position: "br",
            xOffset: 14,
            yOffset: 154,
          },
        },
      };

      const existingOnLoad = window.Tawk_API.onLoad as PatchedOnLoad | undefined;
      if (!existingOnLoad?.[TAWK_ONLOAD_PATCHED]) {
        const wrappedOnLoad: PatchedOnLoad = () => {
          if (typeof existingOnLoad === "function") existingOnLoad();
          latestTawkSync?.();
          setTimeout(() => latestTawkSync?.(), 300);
        };
        wrappedOnLoad[TAWK_ONLOAD_PATCHED] = true;
        window.Tawk_API.onLoad = wrappedOnLoad;
      }

      if (!document.getElementById(TAWK_SCRIPT_ID)) {
        const script = document.createElement("script");
        script.id = TAWK_SCRIPT_ID;
        script.async = true;
        script.src = TAWK_SCRIPT_SRC;
        script.charset = "UTF-8";
        script.setAttribute("crossorigin", "*");
        script.onerror = () => {
          initializedRef.current = false;
          script.remove();
        };
        const firstScript = document.getElementsByTagName("script")[0];
        if (firstScript?.parentNode) {
          firstScript.parentNode.insertBefore(script, firstScript);
        } else {
          document.head.appendChild(script);
        }
      }
    };

    function scheduleInit() {
      if (cleanedUp || initializedRef.current || !isHomeRef.current || deferredTimer !== null) return;
      deferredTimer = window.setTimeout(() => {
        deferredTimer = null;
        if (cleanedUp || initializedRef.current || !isHomeRef.current) return;
        if (typeof window.requestIdleCallback === "function") {
          idleCallbackId = window.requestIdleCallback(ensureInitialized, { timeout: 2000 });
        } else {
          ensureInitialized();
        }
      }, 1500);
    }

    initFnRef.current = () => {
      if (initializedRef.current || !isHomeRef.current) return;
      if (document.readyState === "complete") {
        scheduleInit();
      } else {
        interactionEvents.forEach((evt) =>
          window.addEventListener(evt, ensureInitialized, { passive: true, once: true })
        );
        window.addEventListener("load", scheduleInit, { once: true });
      }
    };

    initFnRef.current();

    if (!observeWidgetContainer() && document.body) {
      bodyObserver = new MutationObserver(() => {
        if (observeWidgetContainer()) {
          bodyObserver?.disconnect();
          bodyObserver = null;
        }
      });
      bodyObserver.observe(document.body, { childList: true });
    }

    window.addEventListener("resize", scheduleSync, { passive: true });
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("scrolltotop-visibility", scheduleSync, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleSync, { passive: true });

    scheduleSync();

    return () => {
      cleanedUp = true;
      cleanupInitTriggers();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (latestTawkSync === scheduleSync) {
        latestTawkSync = null;
      }
      syncFnRef.current = null;
      initFnRef.current = null;
      bodyObserver?.disconnect();
      containerObserver?.disconnect();
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("scrolltotop-visibility", scheduleSync);
      window.visualViewport?.removeEventListener("resize", scheduleSync);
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
