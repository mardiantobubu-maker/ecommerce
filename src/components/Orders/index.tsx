import React, { useEffect, useState } from "react";
import SingleOrder from "./SingleOrder";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Skeleton from "../Common/Skeleton";
import GoogleCustomerReviewsOptIn from "../Common/GoogleCustomerReviewsOptIn";

const matchesStatusFilter = (order: any, filter: string) => {
  const s = (order?.status || "pending").toLowerCase();
  if (filter === "all") return true;
  if (filter === "pending") return s === "pending" || s === "on-hold";
  if (filter === "processing") return s === "processing";
  if (filter === "shipping") return s === "shipping" || s === "shipped";
  if (filter === "delivered") return s === "delivered" || s === "completed";
  return s === filter;
};

const STATUS_TABS = [
  {
    value: "pending",
    label: "Menunggu",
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

const TransactionStatusTabs = ({
  value,
  onChange,
  orders,
}: {
  value: string;
  onChange: (val: string) => void;
  orders: any[];
}) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-3 shadow-sm p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[14px] font-bold text-dark">Status Transaksi</h3>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
        {STATUS_TABS.map((tab) => {
          const isActive = value === tab.value;
          const count = orders.filter((o) => matchesStatusFilter(o, tab.value)).length;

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
                {count > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 inline-flex items-center justify-center rounded-full bg-red text-white text-[10px] font-black leading-none border-2 border-white ${
                      count < 10 ? "w-[20px] h-[20px]" : "min-w-[20px] h-[20px] px-1"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] sm:text-xs text-center leading-tight ${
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

const getInitialStatusFilter = (
  ordersList: any[],
  urlStatus: string | null,
  urlOrderId: string | null
) => {
  if (urlStatus && VALID_STATUS_TABS.has(urlStatus)) {
    return urlStatus;
  }

  if (urlOrderId) {
    const matchedOrder = ordersList.find((o) => String(o.id) === String(urlOrderId));
    const matchedTab = matchedOrder
      ? STATUS_TABS.find((t) => matchesStatusFilter(matchedOrder, t.value))
      : undefined;
    if (matchedTab) return matchedTab.value;
  }

  const firstPopulatedTab = STATUS_TABS.find((t) =>
    ordersList.some((o) => matchesStatusFilter(o, t.value))
  );
  return firstPopulatedTab?.value || "pending";
};

const Orders = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderIdFromUrl = searchParams.get("id");
  const statusFromUrl = searchParams.get("status");
  const isConfirmedOrder = searchParams.get("confirmed") === "1";
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState(() =>
    statusFromUrl && VALID_STATUS_TABS.has(statusFromUrl) ? statusFromUrl : "pending"
  );

  const handleStatusChange = (nextStatus: string) => {
    setStatusFilter(nextStatus);
    const url = new URL(window.location.href);
    url.searchParams.set("status", nextStatus);
    window.history.replaceState({}, "", url.pathname + url.search);
  };

  const checkAndAutoPop = (ordersList: any[]) => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get('id')) {
      const unpaidOrder = ordersList.find(o => 
        o.status === 'pending' && 
        o.payment_method === 'bank' && 
        !o.payment_proof
      );

      if (unpaidOrder) {
        router.replace(`${window.location.pathname}?id=${unpaidOrder.id}`, { scroll: false });
      }
    }
  };

  useEffect(() => {
    let isMounted = true;

    const fetchOrdersOnMount = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      
      if (!isMounted) return;
      
      if (!currentUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      setUser(currentUser);

      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (isMounted) {
        if (data && !error) {
          setOrders(data);
          setStatusFilter(
            getInitialStatusFilter(
              data,
              new URLSearchParams(window.location.search).get("status"),
              new URLSearchParams(window.location.search).get("id")
            )
          );
          checkAndAutoPop(data);
        }
        setLoading(false);
      }
    };

    fetchOrdersOnMount();

    // Setup Realtime Subscription for Orders
    let channel: any = null;

    const setupOrdersSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !isMounted) return;

      channel = supabase
        .channel(`user_orders_realtime_${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen for any event (UPDATE, INSERT, DELETE)
            schema: 'public',
            table: 'orders',
            filter: `user_id=eq.${user.id}`
          },
          (payload) => {
            if (!isMounted) return;
            console.log('Realtime order change detected:', payload);
            if (payload.eventType === 'UPDATE') {
              setOrders(prev => prev.map(o => o.id === payload.new.id ? { ...o, ...payload.new } : o));
            } else if (payload.eventType === 'INSERT') {
              setOrders(prev => {
                const exists = prev.some(o => o.id === payload.new.id);
                if (exists) return prev;
                return [payload.new, ...prev];
              });
            } else if (payload.eventType === 'DELETE') {
              setOrders(prev => prev.filter(o => o.id !== payload.old.id));
            }
          }
        )
        .subscribe();
    };

    setupOrdersSubscription();

    return () => {
      isMounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const filteredOrders = orders.filter((orderItem) =>
    matchesStatusFilter(orderItem, statusFilter)
  );

  const matchingUrlOrder =
    orderIdFromUrl && user?.email
      ? orders.find((o) => String(o.id) === String(orderIdFromUrl)) || null
      : null;

  const isRecentOrder = Boolean(
    matchingUrlOrder?.created_at &&
      Date.now() - new Date(matchingUrlOrder.created_at).getTime() <=
        30 * 60 * 1000
  );

  const gcrOrder =
    matchingUrlOrder && (isConfirmedOrder || isRecentOrder)
      ? matchingUrlOrder
      : null;

  const activeTabLabel =
    STATUS_TABS.find((t) => t.value === statusFilter)?.label || "";

  const firstPopulatedTab = STATUS_TABS.find((t) =>
    orders.some((o) => matchesStatusFilter(o, t.value))
  );

  return (
    <>
      <GoogleCustomerReviewsOptIn
        order={gcrOrder}
        customerEmail={user?.email}
      />
      {/* Status Tabs UI */}
      {user && orders.length > 0 && (
        <div className="mb-6 px-1">
          <TransactionStatusTabs
            value={statusFilter}
            onChange={handleStatusChange}
            orders={orders}
          />
        </div>
      )}

      {loading ? (
        <div className="w-full flex flex-col gap-4 mt-6">
          <Skeleton className="w-full h-16 rounded-lg" />
          <Skeleton className="w-full h-16 rounded-lg" />
          <Skeleton className="w-full h-16 rounded-lg" />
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
            <div className="md:min-w-[770px]">
              {/* <!-- order header - only desktop --> */}
              <div className="items-center justify-between py-4.5 px-7.5 hidden md:flex ">
                <div className="min-w-[120px]">
                  <p className="text-custom-sm font-bold text-dark-4 uppercase">ID Pesanan</p>
                </div>
                <div className="min-w-[150px]">
                  <p className="text-custom-sm font-bold text-dark-4 uppercase">Tanggal</p>
                </div>

                <div className="min-w-[120px]">
                  <p className="text-custom-sm font-bold text-dark-4 uppercase">Status</p>
                </div>

                <div className="min-w-[200px]">
                  <p className="text-custom-sm font-bold text-dark-4 uppercase">Produk</p>
                </div>

                <div className="min-w-[120px]">
                  <p className="text-custom-sm font-bold text-dark-4 uppercase">Total</p>
                </div>

                <div className="min-w-[100px] text-right">
                  <p className="text-custom-sm font-bold text-dark-4 uppercase pr-5">Aksi</p>
                </div>
              </div>

              {filteredOrders.map((orderItem, key) => (
                <SingleOrder key={orderItem.id || key} orderItem={orderItem} />
              ))}
            </div>
          ) : orders.length > 0 ? (
            <div className="flex flex-col items-center justify-center bg-white rounded-[10px] py-14 px-4 border border-gray-2">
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
