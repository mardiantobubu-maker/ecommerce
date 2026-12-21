import React, { useCallback, useEffect, useRef, useState } from "react";
import SingleOrder, { ORDER_TABLE_GRID_CLASS } from "./SingleOrder";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Skeleton from "../Common/Skeleton";
import { useAuth } from "@/app/context/AuthContext";

const ORDERS_CACHE_PREFIX = "orders_list_cache_v1_";

function buildReturnState(rows: any[]) {
  const returnedIds = new Set<string>();
  const returnStatusByOrderId: Record<string, string> = {};

  for (const item of rows || []) {
    const oid = String(item?.order_id || "");
    if (!oid) continue;
    returnedIds.add(oid);
    if (!(oid in returnStatusByOrderId)) {
      returnStatusByOrderId[oid] = String(item?.status || "return").toLowerCase();
    }
  }

  return { returnedIds, returnStatusByOrderId };
}

function readOrdersCache(userId: string): {
  orders: any[];
  returnedIds: string[];
  returnStatusByOrderId: Record<string, string>;
} | null {
  try {
    const raw = sessionStorage.getItem(`${ORDERS_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.orders)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeOrdersCache(
  userId: string,
  orders: any[],
  returnedIds: Set<string>,
  returnStatusByOrderId: Record<string, string>
) {
  try {
    sessionStorage.setItem(
      `${ORDERS_CACHE_PREFIX}${userId}`,
      JSON.stringify({
        orders,
        returnedIds: Array.from(returnedIds),
        returnStatusByOrderId,
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const isReturnOrder = (order: any, returnedOrderIds?: Set<string>) => {
  const s = (order?.status || "pending").toLowerCase();
  return (
    Boolean(returnedOrderIds?.has(String(order?.id))) ||
    s === "return" ||
    s === "returned"
  );
};

const matchesStatusFilter = (
  order: any,
  filter: string,
  returnedOrderIds?: Set<string>
) => {
  const s = (order?.status || "pending").toLowerCase();
  if (filter === "all") return true;
  const returned = isReturnOrder(order, returnedOrderIds);
  if (filter === "return") return returned;
  if (returned) return false;
  if (filter === "pending") return s === "pending" || s === "on-hold";
  if (filter === "processing") return s === "processing";
  if (filter === "shipping") return s === "shipping" || s === "shipped";
  if (filter === "delivered") return s === "delivered" || s === "completed";
  if (filter === "canceled") return s === "canceled" || s === "cancelled";
  return s === filter;
};

const STATUS_TABS = [
  {
    value: "pending",
    label: "Belum Bayar",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
        <path d="M3 7h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3a2 2 0 0 1 0-4h5" />
        <circle cx="16.5" cy="13" r="0.8" fill="currentColor" />
      </svg>
    ),
  },
  {
    value: "processing",
    label: "Diproses",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
        <path d="m7.5 4.27 9 5.15" />
      </svg>
    ),
  },
  {
    value: "shipping",
    label: "Dikirim",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
        <path d="M15 18H9" />
        <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
        <circle cx="17" cy="18" r="2" />
        <circle cx="7" cy="18" r="2" />
      </svg>
    ),
  },
  {
    value: "delivered",
    label: "Selesai",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9.5" />
        <polygon points="12 7.2 13.45 10.15 16.7 10.62 14.35 12.91 14.9 16.15 12 14.62 9.1 16.15 9.65 12.91 7.3 10.62 10.55 10.15 12 7.2" />
      </svg>
    ),
  },
];

const FULL_STATUS_TABS = [
  { value: "all", label: "Semua" },
  { value: "pending", label: "Belum Bayar" },
  { value: "processing", label: "Diproses" },
  { value: "shipping", label: "Dikirim" },
  { value: "delivered", label: "Selesai" },
  { value: "return", label: "Pengembalian" },
  { value: "canceled", label: "Dibatalkan" },
];

const getOrderTabSeenKey = (
  order: any,
  tabValue: string,
  returnStatusByOrderId: Record<string, string>
) => {
  const id = String(order?.id || "");
  if (tabValue === "return") {
    const returnStatus = String(
      returnStatusByOrderId?.[id] || "return"
    ).toLowerCase();
    return `${id}:return:${returnStatus}`;
  }
  const orderStatus = String(order?.status || "pending").toLowerCase();
  return `${id}:${orderStatus}`;
};

const TransactionStatusTabs = ({
  value,
  onChange,
  orders,
  returnedOrderIds,
  returnStatusByOrderId,
  seenOrderIdsByTab,
  showAllTabs,
  onOpenAllOrders,
  onCollapseAllOrders,
}: {
  value: string;
  onChange: (val: string) => void;
  orders: any[];
  returnedOrderIds: Set<string>;
  returnStatusByOrderId: Record<string, string>;
  seenOrderIdsByTab: Record<string, string[]>;
  showAllTabs: boolean;
  onOpenAllOrders: () => void;
  onCollapseAllOrders: () => void;
}) => {
  if (showAllTabs) {
    return (
      <div className="bg-white rounded-2xl border border-gray-3 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCollapseAllOrders}
              aria-label="Kembali ke Status Transaksi"
              className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-full text-dark hover:text-blue hover:bg-blue/5 transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
            </button>
            <h3 className="text-base font-bold text-dark">Pesanan Saya</h3>
          </div>
          <span className="text-xs sm:text-[13px] font-medium text-dark-4">
            {orders.filter((o) => matchesStatusFilter(o, value, returnedOrderIds)).length} Pesanan
          </span>
        </div>

        <div className="flex items-center gap-5 sm:gap-7 px-4 sm:px-5 border-t border-gray-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FULL_STATUS_TABS.map((tab) => {
            const isActive = value === tab.value;
            const tabOrders =
              tab.value === "all"
                ? orders
                : orders.filter((o) =>
                    matchesStatusFilter(o, tab.value, returnedOrderIds)
                  );
            const seenSet = new Set(seenOrderIdsByTab?.[tab.value] || []);
            const unseenCount = tabOrders.filter(
              (o) =>
                !seenSet.has(
                  getOrderTabSeenKey(o, tab.value, returnStatusByOrderId)
                )
            ).length;

            return (
              <button
                key={tab.value}
                type="button"
                onClick={(e) => {
                  onChange(tab.value);
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    inline: "center",
                    block: "nearest",
                  });
                }}
                className={`relative inline-flex items-center gap-1.5 py-3.5 text-sm sm:text-[15px] whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? "font-bold text-blue"
                    : "font-medium text-dark-3 hover:text-blue"
                }`}
              >
                <span>{tab.label}</span>
                {tab.value !== "all" &&
                  !isActive &&
                  unseenCount > 0 && (
                    <span
                      className="w-2 h-2 rounded-full bg-red shrink-0"
                      aria-label={`${unseenCount} pesanan belum dilihat`}
                    />
                  )}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-3 shadow-sm p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[15px] font-bold text-dark">Status Transaksi</h3>
        <button
          type="button"
          onClick={onOpenAllOrders}
          className="inline-flex items-center gap-1 text-[13px] font-bold text-dark-4 hover:text-blue transition-colors"
        >
          <span>Lihat Pesanan</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
        {STATUS_TABS.map((tab) => {
          const isActive = value === tab.value;
          const matchingOrders = orders.filter((o) =>
            matchesStatusFilter(o, tab.value, returnedOrderIds)
          );
          const count = matchingOrders.length;
          const seenSet = new Set(seenOrderIdsByTab?.[tab.value] || []);
          const unseenCount = matchingOrders.filter(
            (o) =>
              !seenSet.has(
                getOrderTabSeenKey(o, tab.value, returnStatusByOrderId)
              )
          ).length;
          const showDeliveredDot =
            tab.value === "delivered" && !isActive && unseenCount > 0;
          const badgeCount = tab.value === "delivered" ? 0 : count;

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onChange(tab.value)}
              className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl transition-all ${
                isActive
                  ? "bg-blue/5 text-blue"
                  : "text-dark hover:bg-gray-1"
              }`}
            >
              <div className="relative inline-flex items-center justify-center mb-1.5">
                {tab.icon}
                {showDeliveredDot && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red border-2 border-white"
                    aria-label={`${unseenCount} pesanan selesai belum dilihat`}
                  />
                )}
                {badgeCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 inline-flex items-center justify-center rounded-full bg-red text-white text-[10px] font-black leading-none border-2 border-white ${
                      badgeCount < 10 ? "w-[20px] h-[20px]" : "min-w-[20px] h-[20px] px-1"
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </div>
              <span
                className={`text-xs sm:text-[13px] text-center leading-tight ${
                  isActive ? "font-bold text-blue" : "font-medium text-dark"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const VALID_STATUS_TABS = new Set(STATUS_TABS.map((t) => t.value));
const VALID_FULL_STATUS_TABS = new Set(FULL_STATUS_TABS.map((t) => t.value));
const EXPANDED_ONLY_TABS = new Set(["all", "return", "canceled"]);

const getInitialStatusFilter = (
  ordersList: any[],
  urlStatus: string | null,
  urlOrderId: string | null,
  returnedOrderIds?: Set<string>
) => {
  if (urlStatus && VALID_FULL_STATUS_TABS.has(urlStatus)) {
    return urlStatus;
  }

  if (urlOrderId) {
    const matchedOrder = ordersList.find((o) => String(o.id) === String(urlOrderId));
    const matchedTab = matchedOrder
      ? STATUS_TABS.find((t) => matchesStatusFilter(matchedOrder, t.value, returnedOrderIds))
      : undefined;
    if (matchedTab) return matchedTab.value;
  }

  const firstPopulatedTab = STATUS_TABS.find((t) =>
    ordersList.some((o) => matchesStatusFilter(o, t.value, returnedOrderIds))
  );
  return firstPopulatedTab?.value || "pending";
};

const Orders = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusFromUrl = searchParams.get("status");
  const { user: authUser, session, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [returnedOrderIds, setReturnedOrderIds] = useState<Set<string>>(() => new Set());
  const [returnStatusByOrderId, setReturnStatusByOrderId] = useState<Record<string, string>>({});
  const [seenOrderIdsByTab, setSeenOrderIdsByTab] = useState<Record<string, string[]>>({});
  const [seenLoadedUserId, setSeenLoadedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [showAllTabs, setShowAllTabs] = useState(() =>
    Boolean(statusFromUrl && EXPANDED_ONLY_TABS.has(statusFromUrl))
  );
  const [statusFilter, setStatusFilter] = useState(() =>
    statusFromUrl && VALID_FULL_STATUS_TABS.has(statusFromUrl) ? statusFromUrl : "pending"
  );
  const hasInitializedFilterRef = useRef(false);
  const hasAutoPoppedRef = useRef(false);
  const authUserId = authUser?.id || null;
  const latestAuthUserRef = useRef(authUser);
  latestAuthUserRef.current = authUser;
  const latestAccessTokenRef = useRef<string | undefined>(session?.access_token);
  latestAccessTokenRef.current = session?.access_token;

  const handleStatusChange = (nextStatus: string) => {
    setStatusFilter(nextStatus);
    const url = new URL(window.location.href);
    url.searchParams.set("status", nextStatus);
    window.history.replaceState({}, "", url.pathname + url.search);
  };

  const handleOpenAllOrders = () => {
    setShowAllTabs(true);
    handleStatusChange("all");
  };

  const handleCollapseAllOrders = () => {
    setShowAllTabs(false);
    if (!VALID_STATUS_TABS.has(statusFilter)) {
      const firstPopulated = STATUS_TABS.find((t) =>
        orders.some((o) => matchesStatusFilter(o, t.value, returnedOrderIds))
      );
      handleStatusChange(firstPopulated?.value || "pending");
    }
  };

  const checkAndAutoPop = useCallback((ordersList: any[], isFresh: boolean) => {
    if (hasAutoPoppedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('id')) {
      hasAutoPoppedRef.current = true;
      return;
    }

    const unpaidOrder = ordersList.find(o => 
      o.status === 'pending' && 
      o.payment_method === 'bank' && 
      !o.payment_proof
    );

    if (unpaidOrder) {
      hasAutoPoppedRef.current = true;
      router.replace(`${window.location.pathname}?id=${unpaidOrder.id}`, { scroll: false });
    } else if (isFresh) {
      hasAutoPoppedRef.current = true;
    }
  }, [router]);

  useEffect(() => {
    if (authLoading) return;

    hasInitializedFilterRef.current = false;
    hasAutoPoppedRef.current = false;

    if (!authUserId) {
      setUser(null);
      setOrders([]);
      setReturnedOrderIds(new Set());
      setReturnStatusByOrderId({});
      setLoading(false);
      return;
    }

    let isMounted = true;
    const userId = authUserId;
    setUser(latestAuthUserRef.current);

    const urlStatus = new URLSearchParams(window.location.search).get("status");
    const urlOrderId = new URLSearchParams(window.location.search).get("id");

    const applyInitialFilterAndPop = (
      ordersList: any[],
      returnedIds: Set<string>,
      isFresh: boolean
    ) => {
      if (!hasInitializedFilterRef.current && (isFresh || ordersList.length > 0)) {
        hasInitializedFilterRef.current = true;
        if (urlStatus && EXPANDED_ONLY_TABS.has(urlStatus)) {
          setShowAllTabs(true);
        }
        setStatusFilter(
          getInitialStatusFilter(ordersList, urlStatus, urlOrderId, returnedIds)
        );
      }
      checkAndAutoPop(ordersList, isFresh);
    };

    const cached = readOrdersCache(userId);
    const canHydrateCache =
      cached &&
      (!urlOrderId ||
        cached.orders.some((o) => String(o?.id) === String(urlOrderId)));

    if (canHydrateCache && cached) {
      const cachedReturnedIds = new Set<string>(cached.returnedIds || []);
      setOrders(cached.orders);
      setReturnedOrderIds(cachedReturnedIds);
      setReturnStatusByOrderId(cached.returnStatusByOrderId || {});
      applyInitialFilterAndPop(cached.orders, cachedReturnedIds, false);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const fetchOrdersAndReturns = async () => {
      const [ordersResult, returnsResult] = await Promise.all([
        supabase
          .from("orders")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("order_returns")
          .select("order_id, status")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      ]);

      if (!isMounted) return;

      const freshOrders =
        ordersResult.data && !ordersResult.error ? ordersResult.data : null;

      let nextReturnedIds = new Set<string>();
      let nextReturnStatusByOrderId: Record<string, string> = {};

      if (!returnsResult.error && Array.isArray(returnsResult.data)) {
        const mapped = buildReturnState(returnsResult.data);
        nextReturnedIds = mapped.returnedIds;
        nextReturnStatusByOrderId = mapped.returnStatusByOrderId;
        setReturnedOrderIds(nextReturnedIds);
        setReturnStatusByOrderId(nextReturnStatusByOrderId);
      } else if (latestAccessTokenRef.current) {
        // Fallback asynchronously without blocking orders rendering if direct table query is unavailable
        fetch("/api/orders/return?scope=mine", {
          headers: { Authorization: `Bearer ${latestAccessTokenRef.current}` },
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((json) => {
            if (!isMounted || !Array.isArray(json?.returnRequests)) return;
            const mapped = buildReturnState(json.returnRequests);
            setReturnedOrderIds(mapped.returnedIds);
            setReturnStatusByOrderId(mapped.returnStatusByOrderId);
            if (freshOrders) {
              writeOrdersCache(
                userId,
                freshOrders,
                mapped.returnedIds,
                mapped.returnStatusByOrderId
              );
            }
          })
          .catch((err) => {
            console.warn("Gagal mengambil riwayat pengembalian:", err);
          });
      }

      if (freshOrders) {
        setOrders(freshOrders);
        applyInitialFilterAndPop(freshOrders, nextReturnedIds, true);
        if (!returnsResult.error) {
          writeOrdersCache(
            userId,
            freshOrders,
            nextReturnedIds,
            nextReturnStatusByOrderId
          );
        }
      }

      setLoading(false);
    };

    fetchOrdersAndReturns();

    // Setup Realtime Subscription for Orders using known userId (no redundant getUser round-trip)
    const channel = supabase
      .channel(`user_orders_realtime_${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (!isMounted) return;
          if (payload.eventType === "UPDATE") {
            setOrders((prev) =>
              prev.map((o) => (o.id === payload.new.id ? { ...o, ...payload.new } : o))
            );
          } else if (payload.eventType === "INSERT") {
            setOrders((prev) => {
              const exists = prev.some((o) => o.id === payload.new.id);
              if (exists) return prev;
              return [payload.new, ...prev];
            });
          } else if (payload.eventType === "DELETE") {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [authLoading, authUserId, checkAndAutoPop]);

  useEffect(() => {
    if (!authUserId || loading) return;
    writeOrdersCache(authUserId, orders, returnedOrderIds, returnStatusByOrderId);
  }, [authUserId, loading, orders, returnedOrderIds, returnStatusByOrderId]);

  useEffect(() => {
    if (!user?.id) {
      setSeenOrderIdsByTab({});
      setSeenLoadedUserId(null);
      return;
    }
    try {
      const raw = localStorage.getItem(`orders_seen_tab_keys_v2_${user.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setSeenOrderIdsByTab(parsed);
          setSeenLoadedUserId(user.id);
          return;
        }
      }
    } catch {
      // Ignore invalid localStorage payload
    }
    setSeenOrderIdsByTab({});
    setSeenLoadedUserId(user.id);
  }, [user?.id]);

  useEffect(() => {
    const shouldMarkSeen =
      statusFilter === "delivered" ||
      (showAllTabs && statusFilter !== "all");

    if (
      loading ||
      !user?.id ||
      seenLoadedUserId !== user.id ||
      !shouldMarkSeen
    ) {
      return;
    }

    const matchingKeys = orders
      .filter((o) => matchesStatusFilter(o, statusFilter, returnedOrderIds))
      .map((o) => getOrderTabSeenKey(o, statusFilter, returnStatusByOrderId))
      .filter(Boolean);

    if (matchingKeys.length === 0) return;

    setSeenOrderIdsByTab((prev) => {
      const existing = prev[statusFilter] || [];
      const existingSet = new Set(existing);
      const hasNew = matchingKeys.some((key) => !existingSet.has(key));
      if (!hasNew) return prev;

      const merged = Array.from(new Set([...existing, ...matchingKeys]));
      const next = { ...prev, [statusFilter]: merged };
      try {
        localStorage.setItem(
          `orders_seen_tab_keys_v2_${user.id}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, [
    showAllTabs,
    loading,
    user?.id,
    seenLoadedUserId,
    statusFilter,
    orders,
    returnedOrderIds,
    returnStatusByOrderId,
  ]);

  const filteredOrders = orders.filter((orderItem) =>
    matchesStatusFilter(orderItem, statusFilter, returnedOrderIds)
  );

  const activeTabLabel =
    FULL_STATUS_TABS.find((t) => t.value === statusFilter)?.label || "";

  const firstPopulatedTab = STATUS_TABS.find((t) =>
    orders.some((o) => matchesStatusFilter(o, t.value, returnedOrderIds))
  );

  return (
    <>
      {/* Status Tabs UI */}
      {user && orders.length > 0 && (
        <div className="mb-6">
          <TransactionStatusTabs
            value={statusFilter}
            onChange={handleStatusChange}
            orders={orders}
            returnedOrderIds={returnedOrderIds}
            returnStatusByOrderId={returnStatusByOrderId}
            seenOrderIdsByTab={seenOrderIdsByTab}
            showAllTabs={showAllTabs}
            onOpenAllOrders={handleOpenAllOrders}
            onCollapseAllOrders={handleCollapseAllOrders}
          />
        </div>
      )}

      {loading ? (
        <div className="w-full flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-gray-3 shadow-sm p-4 sm:p-5">
            <Skeleton className="w-36 h-5 mb-4 rounded-md" />
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              <Skeleton className="w-full h-16 rounded-xl" />
              <Skeleton className="w-full h-16 rounded-xl" />
              <Skeleton className="w-full h-16 rounded-xl" />
              <Skeleton className="w-full h-16 rounded-xl" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-3 shadow-sm p-4 sm:p-6 space-y-3">
            <Skeleton className="w-full h-14 rounded-xl" />
            <Skeleton className="w-full h-14 rounded-xl" />
          </div>
        </div>
      ) : !user ? (
        /* === Tampilan untuk pengguna yang belum login === */
        <div className="flex flex-col items-center justify-center bg-white rounded-[10px] py-16 px-4">
          <div className="w-20 h-20 mb-6 text-blue/20">
            <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
          </div>
          <h3 className="text-xl font-bold text-dark mb-2 text-center">Belum ada transaksi</h3>
          <p className="text-dark-4 mb-8 text-center max-w-[400px]">
            Anda belum melakukan pembelian apapun. Mulai belanja sekarang untuk melihat riwayat pesanan Anda di sini.
          </p>
          <Link
            href="/seragamsekolah"
            className="inline-flex justify-center items-center py-3 px-10 text-white bg-blue font-bold rounded-full ease-out duration-200 hover:bg-blue-dark shadow-lg transform active:scale-95"
          >
            Mulai Belanja
          </Link>
        </div>
      ) : (
        <div className="w-full">
          {filteredOrders.length > 0 ? (
            <div className="w-full md:bg-white md:rounded-2xl md:border md:border-gray-3 md:shadow-sm">
              {/* <!-- order header - tablet & desktop --> */}
              <div className={`${ORDER_TABLE_GRID_CLASS} py-4 border-b border-gray-3 bg-gray-1/60 rounded-t-2xl`}>
                <p className="text-xs lg:text-custom-sm font-bold text-dark-4 uppercase whitespace-nowrap">ID Pesanan</p>
                <p className="text-xs lg:text-custom-sm font-bold text-dark-4 uppercase whitespace-nowrap">Tanggal</p>
                <p className="text-xs lg:text-custom-sm font-bold text-dark-4 uppercase whitespace-nowrap">Status</p>
                <p className="text-xs lg:text-custom-sm font-bold text-dark-4 uppercase whitespace-nowrap">Produk</p>
                <p className="text-xs lg:text-custom-sm font-bold text-dark-4 uppercase whitespace-nowrap">Total</p>
                <p className="text-xs lg:text-custom-sm font-bold text-dark-4 uppercase whitespace-nowrap text-right">Aksi</p>
              </div>

              {filteredOrders.map((orderItem, key) => (
                <SingleOrder
                  key={orderItem.id || key}
                  orderItem={orderItem}
                  isReturned={isReturnOrder(orderItem, returnedOrderIds)}
                  isLast={key === filteredOrders.length - 1}
                />
              ))}
            </div>
          ) : orders.length > 0 ? (
            <div className="flex flex-col items-center justify-center bg-white rounded-2xl py-14 px-4 border border-gray-3 shadow-sm">
              <h3 className="text-lg font-bold text-dark mb-1.5 text-center">
                Tidak ada pesanan dengan status {activeTabLabel}
              </h3>
              <p className="text-sm text-dark-4 mb-6 text-center max-w-[380px]">
                Silakan pilih tab status lainnya untuk melihat pesanan Anda.
              </p>
              {firstPopulatedTab && firstPopulatedTab.value !== statusFilter && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(firstPopulatedTab.value)}
                  className="inline-flex justify-center items-center py-2.5 px-7 text-white bg-blue font-bold text-sm rounded-full hover:bg-blue-dark transition-all"
                >
                  Lihat Pesanan {firstPopulatedTab.label}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center bg-white rounded-[10px] py-16 px-4">
              <div className="w-20 h-20 mb-6 text-blue/20">
                <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-dark mb-2 text-center">Belum ada transaksi</h3>
              <p className="text-dark-4 mb-8 text-center max-w-[400px]">
                Anda belum melakukan pembelian apapun. Mulai belanja sekarang untuk melihat riwayat pesanan Anda di sini.
              </p>
              <Link
                href="/seragamsekolah"
                className="inline-flex justify-center items-center py-3 px-10 text-white bg-blue font-bold rounded-full ease-out duration-200 hover:bg-blue-dark shadow-lg transform active:scale-95"
              >
                Mulai Belanja
              </Link>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default Orders;
