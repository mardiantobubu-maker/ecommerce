"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import Breadcrumb from "@/components/Common/Breadcrumb";
import toast from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import {
  isNotificationAudioUnlocked,
  playNotificationChime,
  playOrderRingtone,
  stopActiveNotificationAudio,
  unlockNotificationAudio,
} from "@/utils/notificationSound";

const UNREAD_ORDERS_STORAGE_KEY = "admin_unread_order_alerts_v2";
const NEW_ORDER_TOAST_ID = "admin-new-order-alert";
const NEW_ORDER_INLINE_TOAST_ID = "admin-new-order-inline-alert";
const NEW_MESSAGE_TOAST_ID = "admin-new-message-alert";
const VALID_ADMIN_TABS = new Set([
  "products",
  "specifications",
  "blogs",
  "categories",
  "shipping",
  "countdown",
  "promo_banners",
  "orders",
  "returns",
  "testimonials",
  "coupons",
  "messages",
  "customers",
  "search_console",
]);

interface NewOrderAlertItem {
  id: string;
  orderCode: string;
  customerName: string;
  companyName?: string;
  totalAmount: number;
  paymentMethod?: string;
  createdAt?: string;
}

function formatPaymentLabel(method?: string): string {
  if (method === "invoice") return "B2B Invoice";
  if (method === "cash") return "Bayar COD";
  return "Transfer Bank";
}

function buildOrderAlertItem(raw: any): NewOrderAlertItem | null {
  const id = String(raw?.id || "");
  if (!id) return null;
  const profile = Array.isArray(raw?.profiles) ? raw.profiles[0] : raw?.profiles;
  return {
    id,
    orderCode: id.slice(-6).toUpperCase(),
    customerName: String(
      raw?.customer_name || profile?.full_name || "Pelanggan"
    ),
    companyName: String(raw?.company_name || profile?.company_name || ""),
    totalAmount: Number(raw?.total_amount || 0),
    paymentMethod: String(raw?.payment_method || ""),
    createdAt: raw?.created_at || new Date().toISOString(),
  };
}

const AdminLogin = dynamic(() => import("../../../components/Admin/AdminLogin"), { ssr: false });
const AdminProducts = dynamic(() => import("../../../components/Admin/Products"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminProductSpecifications = dynamic(() => import("../../../components/Admin/ProductSpecifications"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminOrders = dynamic(() => import("../../../components/Admin/Orders"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminReturns = dynamic(() => import("../../../components/Admin/Returns"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminShipping = dynamic(() => import("../../../components/Admin/Shipping"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminTestimonials = dynamic(() => import("../../../components/Admin/Testimonials"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminCoupons = dynamic(() => import("../../../components/Admin/Coupons"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminMessages = dynamic(() => import("../../../components/Admin/Messages"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminCategories = dynamic(() => import("../../../components/Admin/Categories"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminCountdown = dynamic(() => import("../../../components/Admin/Countdown"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminBlogs = dynamic(() => import("../../../components/Admin/Blogs"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminCustomers = dynamic(() => import("../../../components/Admin/Customers"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminPromoBanners = dynamic(() => import("../../../components/Admin/PromoBanners"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });
const AdminSearchConsole = dynamic(() => import("../../../components/Admin/SearchConsole"), { ssr: false, loading: () => <div className="py-10 text-center text-dark-4">Memuat...</div> });

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("products");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingReturnsCount, setPendingReturnsCount] = useState(0);
  const [unreadOrders, setUnreadOrders] = useState<NewOrderAlertItem[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  const activeTabRef = useRef(activeTab);
  const ordersBaselineLoadedRef = useRef(false);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const unreadOrdersRef = useRef<NewOrderAlertItem[]>([]);
  const messagesBaselineLoadedRef = useRef(false);
  const knownMessageIdsRef = useRef<Set<string>>(new Set());
  const unreadMessageIdsRef = useRef<Set<string>>(new Set());
  const ringtoneIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isSyncingOrdersRef = useRef(false);
  const baseTitleRef = useRef<string>("Dashboard Admin");

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const unreadOrdersCount = unreadOrders.length;

  const persistUnreadOrders = useCallback((items: NewOrderAlertItem[]) => {
    try {
      if (items.length > 0) {
        localStorage.setItem(UNREAD_ORDERS_STORAGE_KEY, JSON.stringify(items));
      } else {
        localStorage.removeItem(UNREAD_ORDERS_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const stopOrderRingtone = useCallback(() => {
    if (ringtoneIntervalRef.current) {
      clearInterval(ringtoneIntervalRef.current);
      ringtoneIntervalRef.current = null;
    }
    stopActiveNotificationAudio();
  }, []);

  const startOrderRingtone = useCallback(() => {
    void playOrderRingtone(0.42);
    if (ringtoneIntervalRef.current) return;
    ringtoneIntervalRef.current = setInterval(() => {
      if (unreadOrdersRef.current.length === 0) {
        stopOrderRingtone();
        return;
      }
      void playOrderRingtone(0.42);
    }, 3400);
  }, [stopOrderRingtone]);

  const acknowledgeUnreadOrders = useCallback(() => {
    stopOrderRingtone();
    toast.dismiss(NEW_ORDER_TOAST_ID);
    if (unreadOrdersRef.current.length > 0) {
      unreadOrdersRef.current = [];
      setUnreadOrders([]);
      persistUnreadOrders([]);
    }
  }, [persistUnreadOrders, stopOrderRingtone]);

  const handleSelectTab = useCallback(
    (tab: string) => {
      if (tab === "orders") {
        acknowledgeUnreadOrders();
        window.dispatchEvent(new CustomEvent("admin:orders-updated"));
      }
      if (tab === "messages") {
        unreadMessageIdsRef.current.clear();
        setUnreadMessagesCount(0);
        toast.dismiss(NEW_MESSAGE_TOAST_ID);
        window.dispatchEvent(new CustomEvent("admin:messages-updated"));
      }
      setActiveTab(tab);
    },
    [acknowledgeUnreadOrders]
  );

  const showNewOrderAlertToast = useCallback(
    (items: NewOrderAlertItem[]) => {
      if (items.length === 0) return;
      const latest = items[0];
      const count = items.length;
      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? "animate-enter" : "animate-leave"
            } max-w-md w-full bg-white shadow-2xl rounded-xl pointer-events-auto flex items-center gap-3 border border-gray-2 border-l-4 border-l-blue p-4`}
          >
            <div className="h-11 w-11 rounded-full bg-blue/10 flex items-center justify-center text-blue shrink-0 animate-pulse">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-dark">
                Pesanan Baru Masuk! ({count})
              </p>
              <p className="text-xs font-semibold text-blue truncate mt-0.5">
                #{latest.orderCode} • {latest.customerName} • Rp
                {latest.totalAmount.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-dark-4 mt-0.5">
                {formatPaymentLabel(latest.paymentMethod)} — Buka halaman Pesanan
                untuk menghentikan nada dering.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(t.id);
                handleSelectTab("orders");
              }}
              className="px-3.5 py-2 rounded-lg bg-blue text-white text-xs font-bold hover:bg-blue-dark transition-colors shrink-0"
            >
              Buka
            </button>
          </div>
        ),
        { id: NEW_ORDER_TOAST_ID, duration: Infinity }
      );
    },
    [handleSelectTab]
  );

  const showBrowserNotification = useCallback((items: NewOrderAlertItem[]) => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted" ||
      items.length === 0
    ) {
      return;
    }

    try {
      const latest = items[0];
      const title =
        items.length > 1
          ? `🔔 ${items.length} Pesanan Baru Masuk!`
          : `🔔 Pesanan Baru #${latest.orderCode}`;
      const body = `${latest.customerName} • Rp${latest.totalAmount.toLocaleString(
        "id-ID"
      )} (${formatPaymentLabel(latest.paymentMethod)})`;
      const notif = new Notification(title, {
        body,
        tag: "admin-new-order-alert",
      });
      notif.onclick = () => {
        window.focus();
        handleSelectTab("orders");
        notif.close();
      };
    } catch {
      // Ignore browser notification errors
    }
  }, [handleSelectTab]);

  const handleNewOrderAlerts = useCallback(
    (incomingItems: NewOrderAlertItem[]) => {
      if (incomingItems.length === 0) return;

      window.dispatchEvent(
        new CustomEvent("admin:orders-updated", {
          detail: { newOrderIds: incomingItems.map((i) => i.id) },
        })
      );

      const isActivelyViewingOrders =
        activeTabRef.current === "orders" &&
        typeof document !== "undefined" &&
        !document.hidden;

      if (isActivelyViewingOrders) {
        const latest = incomingItems[0];
        void playOrderRingtone(0.42);
        toast.custom(
          (t) => (
            <div
              className={`${
                t.visible ? "animate-enter" : "animate-leave"
              } max-w-md w-full bg-white shadow-2xl rounded-xl pointer-events-auto flex items-center gap-3 border border-gray-2 border-l-4 border-l-blue p-4`}
            >
              <div className="h-10 w-10 rounded-full bg-blue/10 flex items-center justify-center text-blue shrink-0">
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
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-dark">
                  Pesanan Baru Masuk!
                </p>
                <p className="text-xs font-semibold text-blue truncate mt-0.5">
                  #{latest.orderCode} • {latest.customerName} • Rp
                  {latest.totalAmount.toLocaleString("id-ID")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                className="px-3 py-1.5 rounded-lg bg-gray-1 text-dark text-xs font-bold hover:bg-gray-2 transition-colors shrink-0"
              >
                Tutup
              </button>
            </div>
          ),
          { id: NEW_ORDER_INLINE_TOAST_ID, duration: 5000 }
        );
        return;
      }

      const existingMap = new Map(
        unreadOrdersRef.current.map((item) => [item.id, item])
      );
      let addedCount = 0;
      const merged = [...unreadOrdersRef.current];

      for (const item of incomingItems) {
        if (!existingMap.has(item.id)) {
          merged.unshift(item);
          existingMap.set(item.id, item);
          addedCount += 1;
        }
      }

      if (addedCount === 0) return;

      unreadOrdersRef.current = merged;
      setUnreadOrders(merged);
      persistUnreadOrders(merged);
      showNewOrderAlertToast(merged);
      showBrowserNotification(merged);
      startOrderRingtone();
    },
    [
      persistUnreadOrders,
      showBrowserNotification,
      showNewOrderAlertToast,
      startOrderRingtone,
    ]
  );

  useEffect(() => {
    const loggedIn = localStorage.getItem("isAdminLoggedIn");
    if (loggedIn === "true") {
      setIsLoggedIn(true);
    }

    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam && VALID_ADMIN_TABS.has(tabParam)) {
      setActiveTab(tabParam);
    }

    if (typeof document !== "undefined" && document.title) {
      baseTitleRef.current = document.title;
    }
    setLoading(false);
  }, []);

  // Blink browser tab title whenever there are unread new orders
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!isLoggedIn || unreadOrders.length === 0) {
      document.title = baseTitleRef.current;
      return;
    }

    let toggle = false;
    const alertTitle = `🔔 (${unreadOrders.length}) Pesanan Baru! — ${baseTitleRef.current}`;
    document.title = alertTitle;

    const timer = setInterval(() => {
      toggle = !toggle;
      document.title = toggle ? baseTitleRef.current : alertTitle;
    }, 1200);

    return () => {
      clearInterval(timer);
      document.title = baseTitleRef.current;
    };
  }, [isLoggedIn, unreadOrders.length]);

  useEffect(() => {
    if (!isLoggedIn) {
      stopOrderRingtone();
      toast.dismiss(NEW_ORDER_TOAST_ID);
      toast.dismiss(NEW_ORDER_INLINE_TOAST_ID);
      toast.dismiss(NEW_MESSAGE_TOAST_ID);
      return;
    }

    const handleUserGesture = async () => {
      const wasLocked = !isNotificationAudioUnlocked();
      const unlocked = await unlockNotificationAudio();
      if (unlocked && wasLocked && unreadOrdersRef.current.length > 0) {
        startOrderRingtone();
      }
    };

    window.addEventListener("pointerdown", handleUserGesture);
    window.addEventListener("keydown", handleUserGesture);
    window.addEventListener("touchstart", handleUserGesture, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handleUserGesture);
      window.removeEventListener("keydown", handleUserGesture);
      window.removeEventListener("touchstart", handleUserGesture);
    };
  }, [isLoggedIn, startOrderRingtone, stopOrderRingtone]);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (activeTab === "orders" && !document.hidden) {
      acknowledgeUnreadOrders();
    }
  }, [isLoggedIn, activeTab, acknowledgeUnreadOrders]);

  // Order alerts: Realtime Broadcast + Postgres Changes + fast polling fallback
  useEffect(() => {
    if (!isLoggedIn) return;
    let mounted = true;
    ordersBaselineLoadedRef.current = false;
    knownOrderIdsRef.current = new Set();

    try {
      const savedRaw = localStorage.getItem(UNREAD_ORDERS_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const restored: NewOrderAlertItem[] = parsed
            .map((entry) =>
              typeof entry === "string"
                ? buildOrderAlertItem({ id: entry })
                : buildOrderAlertItem(entry)
            )
            .filter((item): item is NewOrderAlertItem => item !== null);
          if (restored.length > 0) {
            if (activeTabRef.current === "orders" && !document.hidden) {
              localStorage.removeItem(UNREAD_ORDERS_STORAGE_KEY);
            } else {
              unreadOrdersRef.current = restored;
              setUnreadOrders(restored);
              showNewOrderAlertToast(restored);
              startOrderRingtone();
            }
          }
        }
      }
    } catch {
      // Ignore invalid saved unread order list
    }

    const syncOrdersForAlert = async () => {
      if (isSyncingOrdersRef.current) return;
      isSyncingOrdersRef.current = true;

      try {
        const res = await fetch("/api/admin/orders", { cache: "no-store" });
        if (!res.ok || !mounted) return;
        const data = await res.json();
        if (!Array.isArray(data) || !mounted) return;

        const byId = new Map<string, NewOrderAlertItem>();
        data.forEach((raw: any) => {
          const item = buildOrderAlertItem(raw);
          if (item) byId.set(item.id, item);
        });

        // Prune deleted orders & enrich customer/payment metadata on existing unread alerts
        if (unreadOrdersRef.current.length > 0) {
          let changed = false;
          const nextUnread: NewOrderAlertItem[] = [];
          for (const existing of unreadOrdersRef.current) {
            const fresh = byId.get(existing.id);
            if (!fresh) {
              changed = true;
              continue;
            }
            if (
              fresh.customerName !== existing.customerName ||
              fresh.totalAmount !== existing.totalAmount
            ) {
              changed = true;
              nextUnread.push(fresh);
            } else {
              nextUnread.push(existing);
            }
          }

          if (changed) {
            unreadOrdersRef.current = nextUnread;
            setUnreadOrders(nextUnread);
            persistUnreadOrders(nextUnread);
            if (nextUnread.length === 0) {
              stopOrderRingtone();
              toast.dismiss(NEW_ORDER_TOAST_ID);
            } else {
              showNewOrderAlertToast(nextUnread);
            }
          }
        }

        if (!ordersBaselineLoadedRef.current) {
          ordersBaselineLoadedRef.current = true;
          byId.forEach((_, id) => knownOrderIdsRef.current.add(id));
          return;
        }

        const newItems: NewOrderAlertItem[] = [];
        byId.forEach((item, id) => {
          if (!knownOrderIdsRef.current.has(id)) {
            knownOrderIdsRef.current.add(id);
            newItems.push(item);
          }
        });

        if (newItems.length > 0 && mounted) {
          handleNewOrderAlerts(newItems);
        }
      } catch {
        // Ignore order polling error
      } finally {
        isSyncingOrdersRef.current = false;
      }
    };

    syncOrdersForAlert();
    const orderPollTimer = setInterval(syncOrdersForAlert, 5000);

    const handleVisibilityOrFocus = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        if (activeTabRef.current === "orders") {
          acknowledgeUnreadOrders();
        }
        void syncOrdersForAlert();
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    const broadcastChannel = supabase
      .channel("admin_order_alerts")
      .on("broadcast", { event: "new_order" }, (msg) => {
        if (!mounted) return;
        const item = buildOrderAlertItem(msg?.payload);
        if (!item) return;

        if (knownOrderIdsRef.current.has(item.id)) return;
        knownOrderIdsRef.current.add(item.id);
        handleNewOrderAlerts([item]);
      })
      .subscribe();

    const postgresChannel = supabase
      .channel("admin_dashboard_orders_alert_v2")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          if (!mounted) return;
          const item = buildOrderAlertItem(payload.new);
          if (!item) return;

          if (knownOrderIdsRef.current.has(item.id)) return;
          knownOrderIdsRef.current.add(item.id);
          handleNewOrderAlerts([item]);
          void syncOrdersForAlert();
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      clearInterval(orderPollTimer);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      supabase.removeChannel(broadcastChannel);
      supabase.removeChannel(postgresChannel);
      stopOrderRingtone();
      toast.dismiss(NEW_ORDER_TOAST_ID);
    };
  }, [
    isLoggedIn,
    acknowledgeUnreadOrders,
    handleNewOrderAlerts,
    persistUnreadOrders,
    showNewOrderAlertToast,
    startOrderRingtone,
    stopOrderRingtone,
  ]);

  // Customer contact messages alerts: Broadcast + Postgres Changes + polling
  useEffect(() => {
    if (!isLoggedIn) return;
    let mounted = true;
    messagesBaselineLoadedRef.current = false;
    knownMessageIdsRef.current = new Set();

    const notifyNewMessage = (msg: any) => {
      const id = String(msg?.id || "");
      if (!id) return;

      window.dispatchEvent(new CustomEvent("admin:messages-updated"));

      const sender = [msg?.first_name, msg?.last_name]
        .filter(Boolean)
        .join(" ")
        .trim() || "Pelanggan";
      const subject = msg?.subject ? String(msg.subject) : "Pesan Masuk";

      if (activeTabRef.current !== "messages") {
        unreadMessageIdsRef.current.add(id);
        setUnreadMessagesCount(unreadMessageIdsRef.current.size);
      }

      if (unreadOrdersRef.current.length === 0) {
        void playNotificationChime(0.28);
      }

      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? "animate-enter" : "animate-leave"
            } max-w-sm w-full bg-white shadow-xl rounded-xl pointer-events-auto flex items-center gap-3 border border-gray-2 border-l-4 border-l-blue p-4`}
          >
            <div className="h-9 w-9 rounded-full bg-blue/10 flex items-center justify-center text-blue shrink-0">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-dark">Pesan Baru Masuk!</p>
              <p className="text-xs text-dark-4 truncate mt-0.5">
                {sender}: {subject}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(t.id);
                handleSelectTab("messages");
              }}
              className="px-3 py-1.5 rounded-lg bg-blue text-white text-xs font-bold hover:bg-blue-dark transition-colors shrink-0"
            >
              Buka
            </button>
          </div>
        ),
        { id: NEW_MESSAGE_TOAST_ID, duration: 6000 }
      );
    };

    const syncMessagesForAlert = async () => {
      try {
        const res = await fetch("/api/admin/messages", { cache: "no-store" });
        if (!res.ok || !mounted) return;
        const data = await res.json();
        if (!Array.isArray(data) || !mounted) return;

        if (!messagesBaselineLoadedRef.current) {
          messagesBaselineLoadedRef.current = true;
          data.forEach((m: any) => {
            if (m?.id) knownMessageIdsRef.current.add(String(m.id));
          });
          return;
        }

        for (const msg of data) {
          const id = String(msg?.id || "");
          if (id && !knownMessageIdsRef.current.has(id)) {
            knownMessageIdsRef.current.add(id);
            notifyNewMessage(msg);
          }
        }
      } catch {
        // Ignore message polling errors
      }
    };

    syncMessagesForAlert();
    const messagePollTimer = setInterval(syncMessagesForAlert, 10000);

    const msgBroadcastChannel = supabase
      .channel("admin_message_alerts")
      .on("broadcast", { event: "new_message" }, (msg) => {
        if (!mounted) return;
        const payload = msg?.payload;
        const id = String(payload?.id || "");
        if (!id || knownMessageIdsRef.current.has(id)) return;
        knownMessageIdsRef.current.add(id);
        notifyNewMessage(payload);
      })
      .subscribe();

    const msgPostgresChannel = supabase
      .channel("admin_dashboard_messages_alert_v1")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "contacts",
        },
        (payload) => {
          if (!mounted) return;
          const row = payload.new as any;
          const id = String(row?.id || "");
          if (!id || knownMessageIdsRef.current.has(id)) return;
          if (
            typeof row?.subject === "string" &&
            row.subject.toLowerCase().startsWith("[retur")
          ) {
            return;
          }
          knownMessageIdsRef.current.add(id);
          notifyNewMessage(row);
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      clearInterval(messagePollTimer);
      supabase.removeChannel(msgBroadcastChannel);
      supabase.removeChannel(msgPostgresChannel);
      toast.dismiss(NEW_MESSAGE_TOAST_ID);
    };
  }, [isLoggedIn, handleSelectTab]);

  useEffect(() => {
    if (!isLoggedIn) return;
    let mounted = true;
    const fetchPendingCount = async () => {
      try {
        const res = await fetch("/api/admin/returns", { cache: "no-store" });
        if (!res.ok || !mounted) return;
        const data = await res.json();
        const count = Array.isArray(data)
          ? data.filter((item: any) => item.status === "pending").length
          : 0;
        if (mounted) setPendingReturnsCount(count);
      } catch {
        // Ignore badge polling error
      }
    };
    fetchPendingCount();
    const timer = setInterval(fetchPendingCount, 15000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [isLoggedIn, activeTab]);

  const handleLogout = () => {
    stopOrderRingtone();
    toast.dismiss(NEW_ORDER_TOAST_ID);
    toast.dismiss(NEW_ORDER_INLINE_TOAST_ID);
    toast.dismiss(NEW_MESSAGE_TOAST_ID);
    ordersBaselineLoadedRef.current = false;
    knownOrderIdsRef.current = new Set();
    unreadOrdersRef.current = [];
    setUnreadOrders([]);
    persistUnreadOrders([]);
    messagesBaselineLoadedRef.current = false;
    knownMessageIdsRef.current = new Set();
    unreadMessageIdsRef.current = new Set();
    setUnreadMessagesCount(0);
    if (typeof document !== "undefined") {
      document.title = baseTitleRef.current;
    }
    localStorage.removeItem("isAdminLoggedIn");
    window.dispatchEvent(new Event("admin:auth-changed"));
    setIsLoggedIn(false);
  };

  if (loading) return <div className="py-20 text-center">Memuat...</div>;

  // Tampilkan halaman login jika belum login
  if (!isLoggedIn) {
    return (
      <>
        <Breadcrumb title={"Login Admin"} pages={["admin", "login"]} />
        <AdminLogin onLogin={setIsLoggedIn} />
      </>
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <Breadcrumb title={"Dashboard Admin"} pages={["admin"]} maxW="max-w-[1280px]" />
      </div>

      <section className="overflow-hidden pt-[170px] px-0 pb-[16px] md:py-20 bg-white min-h-screen">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-0">
          <div className="flex flex-col xl:flex-row gap-5 xl:gap-7.5">
            {/* Sidebar Admin */}
            <div className="xl:max-w-[270px] w-full bg-white rounded-xl shadow-1 p-4 xl:p-6 h-fit border border-gray-3 sticky top-[65px] z-[40] xl:static">
              <div className="flex flex-row xl:flex-col gap-3 overflow-x-auto xl:overflow-x-visible no-scrollbar py-2 xl:pb-0">
                <button
                  onClick={() => handleSelectTab("products")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "products" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Produk
                </button>
                <button
                  onClick={() => handleSelectTab("specifications")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "specifications" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Informasi Bahan
                </button>
                <button
                  onClick={() => handleSelectTab("blogs")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "blogs" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Blog
                </button>
                <button
                  onClick={() => handleSelectTab("categories")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "categories" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Kategori
                </button>
                <button
                  onClick={() => handleSelectTab("shipping")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "shipping" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Pengiriman
                </button>
                <button
                  onClick={() => handleSelectTab("countdown")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "countdown" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Promo Countdown
                </button>
                <button
                  onClick={() => handleSelectTab("promo_banners")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "promo_banners" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Banner Hero
                </button>
                <button
                  onClick={() => handleSelectTab("orders")}
                  className={`flex items-center justify-between rounded-md gap-2.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "orders" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  <span>Pesanan</span>
                  {unreadOrdersCount > 0 && (
                    <span
                      className={`inline-flex items-center justify-center rounded-full text-[11px] font-black leading-none shrink-0 animate-pulse ${
                        unreadOrdersCount < 10 ? "w-[22px] h-[22px]" : "min-w-[22px] h-[22px] px-1.5"
                      } ${
                        activeTab === "orders"
                          ? "bg-white text-blue"
                          : "bg-red text-white"
                      }`}
                    >
                      {unreadOrdersCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => handleSelectTab("returns")}
                  className={`flex items-center justify-between rounded-md gap-2.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "returns" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  <span>Komplain Barang</span>
                  {pendingReturnsCount > 0 && (
                    <span
                      className={`inline-flex items-center justify-center rounded-full text-[11px] font-black leading-none shrink-0 ${
                        pendingReturnsCount < 10 ? "w-[22px] h-[22px]" : "min-w-[22px] h-[22px] px-1.5"
                      } ${
                        activeTab === "returns"
                          ? "bg-white text-blue"
                          : "bg-red text-white"
                      }`}
                    >
                      {pendingReturnsCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => handleSelectTab("testimonials")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "testimonials" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Testimoni
                </button>
                <button
                  onClick={() => handleSelectTab("coupons")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "coupons" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Kupon
                </button>
                <button
                  onClick={() => handleSelectTab("messages")}
                  className={`flex items-center justify-between rounded-md gap-2.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "messages" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  <span>Pesan</span>
                  {unreadMessagesCount > 0 && (
                    <span
                      className={`inline-flex items-center justify-center rounded-full text-[11px] font-black leading-none shrink-0 animate-pulse ${
                        unreadMessagesCount < 10 ? "w-[22px] h-[22px]" : "min-w-[22px] h-[22px] px-1.5"
                      } ${
                        activeTab === "messages"
                          ? "bg-white text-blue"
                          : "bg-red text-white"
                      }`}
                    >
                      {unreadMessagesCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => handleSelectTab("customers")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "customers" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Pelanggan
                </button>
                <button
                  onClick={() => handleSelectTab("search_console")}
                  className={`flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap transition-all ${activeTab === "search_console" ? "bg-blue text-white shadow-md" : "bg-gray-1 text-dark hover:bg-gray-3"
                    }`}
                >
                  Search Console
                </button>

                <div className="xl:mt-8 xl:pt-4 xl:border-t xl:border-gray-3 flex items-center">
                  <button
                    onClick={handleLogout}
                    className="flex items-center rounded-md gap-3.5 py-2.5 xl:py-3 px-5 font-medium whitespace-nowrap text-red bg-red/5 hover:bg-red/10 transition-all"
                  >
                    Keluar
                  </button>
                </div>
              </div>
            </div>

            {/* Content Admin */}
            <div className="flex-1 bg-white rounded-xl shadow-1 mt-10 md:mt-0 p-4 sm:p-6 border border-gray-3 overflow-hidden">
              {activeTab === "products" && <AdminProducts />}
              {activeTab === "specifications" && <AdminProductSpecifications />}
              {activeTab === "blogs" && <AdminBlogs />}
              {activeTab === "categories" && <AdminCategories />}
              {activeTab === "shipping" && <AdminShipping />}
              {activeTab === "countdown" && <AdminCountdown />}
              {activeTab === "promo_banners" && <AdminPromoBanners />}
              {activeTab === "orders" && <AdminOrders />}
              {activeTab === "returns" && <AdminReturns />}
              {activeTab === "testimonials" && <AdminTestimonials />}
              {activeTab === "coupons" && <AdminCoupons />}
              {activeTab === "messages" && <AdminMessages />}
              {activeTab === "customers" && <AdminCustomers />}
              {activeTab === "search_console" && <AdminSearchConsole />}

            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default AdminDashboard;
