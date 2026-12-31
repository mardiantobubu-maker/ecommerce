"use client";
import React, { useEffect, useState } from "react";
import Breadcrumb from "../Common/Breadcrumb";
import dynamic from "next/dynamic";
const Login = dynamic(() => import("./Login"), { ssr: false });
const Shipping = dynamic(() => import("./Shipping"), { ssr: false });
const ShippingMethod = dynamic(() => import("./ShippingMethod"), { ssr: false });
const PaymentMethod = dynamic(() => import("./PaymentMethod"), { ssr: false });
const Coupon = dynamic(() => import("./Coupon"), { ssr: false });
const BookingOption = dynamic(() => import("./BookingOption"), { ssr: false });
const DPPaymentMethod = dynamic(() => import("./DPPaymentMethod"), { ssr: false });

import { useAppDispatch, useAppSelector } from "@/redux/store";
import { useSelector } from "react-redux";
import { removeAllItemsFromCart, selectTotalKodi, selectTotalPrice, selectTotalWeight, selectTotalQuantity, selectCartSubtotal } from "@/redux/features/cart-slice";
import { formatRupiah, getKodiDiscount } from "@/utils/kodiPricing";
import { calculateCouponDiscount, validateCoupon } from "@/lib/coupon";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import PreLoader, { Spinner } from "../Common/PreLoader";
import Skeleton from "../Common/Skeleton";
import CameraProofCapture from "../Orders/CameraProofCapture";
import { useCartSync } from "@/hooks/useCartSync";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";
import SettlementCheckout from "./SettlementCheckout";

const Checkout = () => {
  const searchParams = useSearchParams();
  const settlementOrderId = searchParams.get("settlement");

  if (settlementOrderId) {
    return <SettlementCheckout orderId={settlementOrderId} />;
  }

  return <StandardCheckout />;
};

const StandardCheckout = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const cartItems = useAppSelector((state) => state.cartReducer.items);
  const { clearAllCartSupabase, performGlobalSync, hydrateLocalCartImages } = useCartSync();
  const totalPrice = useSelector(selectTotalPrice);
  const subtotal = useSelector(selectCartSubtotal);
  const totalKodi = useAppSelector(selectTotalKodi);
  const totalWeight = useAppSelector(selectTotalWeight);
  const [isProfileComplete, setIsProfileComplete] = useState(true);
  const [loading, setLoading] = useState(true);
  const [processingOrder, setProcessingOrder] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [showLoginDropdown, setShowLoginDropdown] = useState(false);
  const [showShippingDropdown, setShowShippingDropdown] = useState(false);

  // Notes, discount, and booking states
  const [notes, setNotes] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [appliedCode, setAppliedCode] = useState("");

  const [isBooking, setIsBooking] = useState(false);
  const [bookingPeriod, setBookingPeriod] = useState("");
  const [dpOption, setDpOption] = useState("dp50");
  const [dpAmount, setDpAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("bank");
  const [shippingAddress, setShippingAddress] = useState<any>(null);
  const [shippingMethod, setShippingMethod] = useState("free");
  const [courier, setCourier] = useState("Ambil di Toko");
  const [shippingService, setShippingService] = useState("");
  const [shippingCost, setShippingCost] = useState(0);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [mouUrl, setMouUrl] = useState("");
  const [uploadingMou, setUploadingMou] = useState(false);

  const handleApplyDiscount = (coupon: any, code: string) => {
    const validationError = validateCoupon(coupon, totalPrice);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setAppliedCoupon(coupon);
    setAppliedCode(code);
  };

  const handleRemoveDiscount = () => {
    setAppliedCoupon(null);
    setAppliedCode("");
  };

  const handleBookingChange = (booking: boolean, period: string) => {
    setIsBooking(booking);
    setBookingPeriod(period);
    if (!booking) {
      setDpOption("dp50");
      setDpAmount(0);
    } else {
      setPaymentMethod((prev) => (prev === "cash" || prev === "invoice" ? "bank" : prev));
      if (dpOption !== "lunas") {
        setShippingMethod("dp_pending");
        setShippingCost(0);
        setCourier("Ditentukan saat pelunasan");
        setShippingService("");
      }
    }
  };

  const handleDPChange = (option: string, amount: number) => {
    setDpOption(option);
    setDpAmount(amount);
    if (option !== "lunas") {
      setShippingMethod("dp_pending");
      setShippingCost(0);
      setCourier("Ditentukan saat pelunasan");
      setShippingService("");
    }
  };

  const isDpPayment = isBooking && dpOption !== "lunas";

  const volumeDiscountInfo = getKodiDiscount(totalKodi);
  const volumeDiscountAmount = volumeDiscountInfo ? subtotal * volumeDiscountInfo.discount : 0;

  const discountAmount = calculateCouponDiscount(appliedCoupon, totalPrice);

  useEffect(() => {
    if (!appliedCoupon) return;
    const validationError = validateCoupon(appliedCoupon, totalPrice);
    if (validationError) {
      setAppliedCoupon(null);
      setAppliedCode("");
      toast.error(`Kupon dilepas: ${validationError}`);
    }
  }, [appliedCoupon, totalPrice]);
  const effectiveShippingCost = isDpPayment ? 0 : shippingCost;
  const finalPrice = Math.max(0, totalPrice - discountAmount + effectiveShippingCost);
  const dpPercent = dpOption === "dp30" ? 30 : dpOption === "dp50" ? 50 : 100;
  const effectiveDpAmount = isBooking
    ? Math.round((finalPrice * dpPercent) / 100)
    : dpAmount;

  useEffect(() => {
    let isMounted = true;
    const checkUserSafe = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!isMounted) return;
      setUser(currentUser);
      
      if (currentUser) {
        const meta = currentUser.user_metadata;
        let isComplete = false;
        
        if (meta && meta.company_name && meta.whatsapp && meta.business_type && meta.store_photo_url) {
          isComplete = true;
        } else {
          const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', currentUser.id)
            .maybeSingle();

          if (isMounted && !error && profile && profile.company_name && profile.whatsapp && profile.business_type && profile.store_photo_url) {
            isComplete = true;
          }
        }

        if (isMounted) {
          if (!isComplete) {
            setIsProfileComplete(false);
            localStorage.setItem('profile_incomplete', 'true');
            toast.error(
              (t) => (
                <div 
                  className="cursor-pointer hover:underline" 
                  onClick={() => {
                    toast.dismiss(t.id);
                    router.push("/my-account?tab=account-details");
                  }}
                >
                  Profil bisnis belum lengkap. Mohon lengkapi data untuk melanjutkan transaksi. <span className="font-bold">Klik di sini.</span>
                </div>
              ),
              {
                duration: 5000,
                icon: '⚠️'
              }
            );
          } else {
            setIsProfileComplete(true);
            localStorage.setItem('profile_incomplete', 'false');
          }
        }
      }
      if (isMounted) setLoading(false);
    };
    checkUserSafe();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) setUser(session?.user ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  // Ensure cart items have latest product weight & images from DB before shipping cost calculation
  useEffect(() => {
    if (loading) return;
    if (user) {
      performGlobalSync();
    } else {
      hydrateLocalCartImages();
    }
  }, [loading, user, performGlobalSync, hydrateLocalCartImages]);

  const handleUploadMou = async (file: Blob) => {
    setUploadingMou(true);
    const toastId = toast.loading("Mengunggah foto dokumen MOU...");

    try {
      const contentType = file.type || "image/webp";
      const fileExt = contentType === "image/png" ? "png" : contentType === "image/jpeg" ? "jpg" : "webp";
      const fileName = `mou/${Date.now()}.${fileExt}`;
      const { data, error } = await supabase.storage
        .from('payment-proofs')
        .upload(fileName, file, { contentType });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('payment-proofs')
        .getPublicUrl(data.path);

      setMouUrl(publicUrl);
      toast.success("Foto MOU berhasil diunggah!", { id: toastId });
    } catch (error: any) {
      toast.error("Gagal mengunggah MOU: " + error.message, { id: toastId });
      throw error;
    } finally {
      setUploadingMou(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0) {
      toast.error("Keranjang Anda kosong!");
      return;
    }

    setProcessingOrder(true);

    // 0. Validasi Kelengkapan Profil Bisnis
    if (!isProfileComplete) {
      toast.error("Profil bisnis Anda belum lengkap! Silakan lengkapi Nama Perusahaan, WhatsApp, dan Foto Toko di menu Akun.");
      setProcessingOrder(false);
      // Opsional: Buka modal lengkapi profil atau arahkan ke dashboard
      router.push("/my-account?tab=account-details"); 
      return;
    }

    // 1. Validasi Alamat Pengiriman
    if (!shippingAddress ||
      !shippingAddress.recipientName ||
      !shippingAddress.streetAddress ||
      !shippingAddress.kelurahan ||
      !shippingAddress.kecamatan ||
      !shippingAddress.kota ||
      !shippingAddress.provinsi ||
      !shippingAddress.kodePos ||
      !shippingAddress.phone) {
      toast.error("Silakan lengkapi alamat pengiriman Anda!");
      setShowShippingDropdown(true); // Buka jika belum lengkap
      setProcessingOrder(false);
      return;
    }

    // Jika alamat sudah lengkap, tutup dropdown alamat
    setShowShippingDropdown(false);

    if (appliedCoupon) {
      const couponError = validateCoupon(appliedCoupon, totalPrice);
      if (couponError) {
        setAppliedCoupon(null);
        setAppliedCode("");
        toast.error(couponError);
        setProcessingOrder(false);
        return;
      }
    }

    if (paymentMethod === "invoice" && !mouUrl) {
      toast.error("Wajib mengunggah dokumen kerjasama MOU untuk metode ini!");
      setProcessingOrder(false);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        toast.error("Silakan masuk untuk melakukan pemesanan");
        setShowLoginDropdown(true); // Buka dropdown login
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setProcessingOrder(false);
        return;
      }

      // Jika sudah login, pastikan dropdown login tertutup
      setShowLoginDropdown(false);

      // 1. Ensure profile exists in public.profiles to satisfy fk_orders_user
      // This is critical for social login users who may not have a profile row yet.
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || "User",
          company_name: user.user_metadata?.company_name || "",
          whatsapp: user.user_metadata?.whatsapp || "",
          business_type: user.user_metadata?.business_type || "",
          store_photo_url: user.user_metadata?.store_photo_url || "",
        }, { onConflict: 'id' });

      if (profileError) {
        console.error("Profile sync error details:", profileError);
        toast.error(`Gagal sinkronisasi akun: ${profileError.message}. Silakan coba lagi.`);
        setProcessingOrder(false);
        return;
      }

      const normalizedOrderItems = cartItems.map((item) => ({
        ...item,
        weight: resolveProductUnitWeightGrams(item.weight),
      }));
      const effectivePaymentMethod = isBooking ? "bank" : paymentMethod;
      const effectiveShippingMethod = isDpPayment ? "dp_pending" : shippingMethod;
      const formattedCourier = isDpPayment
        ? "Ditentukan saat pelunasan"
        : shippingMethod === "free"
        ? "Ambil di Toko"
        : shippingService
        ? `${courier} (${shippingService})`
        : courier;

      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert([
          {
            user_id: user.id,
            status: 'pending',
            total_amount: finalPrice,
            items: normalizedOrderItems,
            notes: notes,
            payment_method: effectivePaymentMethod,
            shipping_method: effectiveShippingMethod,
            shipping_cost: effectiveShippingCost,
            is_booking: isBooking,
            booking_period: bookingPeriod,
            shipping_address: shippingAddress,
            payment_proof: effectivePaymentMethod === 'invoice' ? mouUrl : null,
            dp_option: isBooking ? dpOption : null,
            dp_amount: isBooking ? effectiveDpAmount : null,
            courier: formattedCourier,
          }
        ])
        .select()
        .single();

      if (orderError) {
        console.error("Order insertion error details:", orderError);
        throw orderError;
      }

      if (orderData?.id) {
        fetch("/api/orders/notify-admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: orderData.id }),
          keepalive: true,
        }).catch(() => {});
      }

      // 3. Tambahkan Notifikasi untuk User
      await supabase.from('notifications').insert([
        {
          user_id: user.id,
          type: 'order',
          title: 'Pesanan Berhasil Dibuat!',
          message: `Pesanan Anda #${orderData?.id?.slice(-6).toUpperCase() || 'BARU'} telah berhasil kami terima dan sedang menunggu verifikasi.`,
          link: `/transactions?id=${orderData?.id}`,
          status: 'Pending'
        }
      ]);

      // 4. Sinkronisasi Alamat ke tabel 'addresses' secara otomatis
      try {
        // 1. Ambil semua alamat user untuk pengecekan manual
        const { data: allAddresses } = await supabase
          .from('addresses')
          .select('id, recipient_name, street_address, is_default')
          .eq('user_id', user.id);

        // 2. Cari apakah ada yang SANGAT identik (Nama + Jalan)
        const existingIdentical = allAddresses?.find(a => 
          a.recipient_name === shippingAddress.recipientName && 
          a.street_address === shippingAddress.streetAddress
        );

        const trimmedPhone = (shippingAddress.phone || "").trim();
        const formattedAddress = `${shippingAddress.streetAddress}, ${shippingAddress.kelurahan}, ${shippingAddress.kecamatan}, ${shippingAddress.kota}, ${shippingAddress.provinsi}, ${shippingAddress.kodePos}`;

        const addressData = {
          user_id: user.id,
          recipient_name: shippingAddress.recipientName,
          street_address: shippingAddress.streetAddress,
          kelurahan: shippingAddress.kelurahan,
          kecamatan: shippingAddress.kecamatan,
          kota: shippingAddress.kota,
          provinsi: shippingAddress.provinsi,
          kode_pos: shippingAddress.kodePos,
          name: `Alamat ${shippingAddress.recipientName}`,
          // Simpan nomor WA di dalam string address karena tabel addresses belum memiliki kolom phone/whatsapp
          address: trimmedPhone ? `[WA:${trimmedPhone}] ${formattedAddress}` : formattedAddress,
          is_default: existingIdentical ? Boolean(existingIdentical.is_default) : (allAddresses?.length === 0)
        };

        const { error: syncError } = existingIdentical
          ? await supabase.from('addresses').update(addressData).eq('id', existingIdentical.id)
          : await supabase.from('addresses').insert([addressData]);

        if (syncError) {
          console.error("Gagal sinkronisasi alamat:", syncError);
          toast.error(`Gagal simpan alamat: ${syncError.message}`);
        }
      } catch (e) {
        console.error("Kesalahan sistem saat sinkronisasi alamat:", e);
      }

      // Clear cart from BOTH local state AND Supabase database
      // This prevents the background SyncInitializer from restoring items from the DB
      await clearAllCartSupabase();
      dispatch(removeAllItemsFromCart());
      router.push(`/transactions?id=${orderData?.id}`); // Redirect to transactions with auto-open modal
    } catch (error: any) {
      toast.error(error.message || "Gagal membuat pesanan");
    } finally {
      setProcessingOrder(false);
    }
  };

  if (loading) return (
    <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0 py-10 lg:py-20 flex flex-col gap-6">
      <Skeleton className="w-1/3 h-8 mb-4" />
      <div className="flex flex-col lg:flex-row gap-7.5">
        <Skeleton className="w-full lg:w-2/3 h-96" />
        <Skeleton className="w-full lg:w-1/3 h-96" />
      </div>
    </div>
  );

  return (
    <>
      <Breadcrumb title={"Pembayaran"} pages={["pembayaran"]} />

      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-20 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div>
            <div className="flex flex-col lg:flex-row gap-7.5 xl:gap-11">
              {/* <!-- checkout left --> */}
              <div className="lg:max-w-[670px] w-full">
                {/* Coupon Box (Desktop & Mobile) */}
                <div className="mb-7.5">
                  <Coupon 
                    onApplyDiscount={handleApplyDiscount} 
                    appliedCode={appliedCode} 
                    onRemoveDiscount={handleRemoveDiscount}
                    totalPrice={totalPrice}
                  />
                </div>
                {/* <!-- login box --> */}
                {!user && (
                  <Login isOpen={showLoginDropdown} setIsOpen={setShowLoginDropdown} />
                )}

                {/* <!-- address box two --> */}
                <Shipping 
                  onChange={(data) => setShippingAddress(data)} 
                  isOpen={showShippingDropdown} 
                  setIsOpen={setShowShippingDropdown} 
                />
                
                {/* <!-- booking options --> */}
                <BookingOption onBookingChange={handleBookingChange} />

                {/* <!-- DP Payment Method (hanya untuk booking) --> */}
                {isBooking && (
                  <DPPaymentMethod
                    totalPrice={finalPrice}
                    dpOption={dpOption}
                    bookingPeriod={bookingPeriod}
                    onDPChange={handleDPChange}
                  />
                )}

              </div>

              {/* // <!-- checkout right --> */}
              <div className="lg:max-w-[455px] w-full">
                {/* // <!-- shipping box (sembunyikan saat pembayaran DP) --> */}
                {!isDpPayment && (
                  <ShippingMethod 
                    isBooking={isBooking}
                    totalWeight={totalWeight}
                    items={cartItems}
                    destination={shippingAddress}
                    onShippingChange={(method, cost, courierLabel, service) => {
                      setShippingMethod(method);
                      setShippingCost(cost);
                      setCourier(courierLabel);
                      setShippingService(service || "");
                      if (method === "free" && !isBooking) {
                        setPaymentMethod("cash");
                      } else {
                        setPaymentMethod((prev) => (prev === "cash" ? "bank" : prev));
                      }
                    }} 
                  />
                )}

                {/* <!-- payment box --> */}
                <PaymentMethod
                  selected={isBooking ? "bank" : paymentMethod}
                  onSelect={setPaymentMethod}
                  isBooking={isBooking}
                  shippingMethod={isDpPayment ? "dp_pending" : shippingMethod}
                />

                {/* <!-- MOU Upload for B2B --> */}
                {paymentMethod === 'invoice' && (
                  <div className="bg-white shadow-1 rounded-[10px] mt-7.5 p-6 sm:p-8 border-2 border-dashed border-blue/20">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
                        </svg>
                      </div>
                      <div>
                        <h4 className="font-bold text-dark">Kerjasama MOU (Wajib)</h4>
                        <p className="text-xs text-dark-4">Wajib foto langsung dokumen MOU instansi/sekolah Anda menggunakan kamera (tidak bisa upload file).</p>
                      </div>
                    </div>

                    {mouUrl ? (
                      <div className="space-y-4">
                        <div className="relative group overflow-hidden rounded-xl border border-gray-2 shadow-sm bg-gray-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={mouUrl}
                            alt="Foto Dokumen MOU"
                            className="w-full h-auto max-h-[350px] object-contain mx-auto"
                          />
                          <button
                            type="button"
                            onClick={() => setMouUrl("")}
                            className="absolute top-2 right-2 w-9 h-9 rounded-full bg-red text-white flex items-center justify-center hover:bg-red-dark transition-all shadow-xl z-20 active:scale-95 cursor-pointer"
                            title="Hapus Foto MOU"
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </button>
                        </div>
                        <p className="text-center text-xs font-bold text-green">
                          ✓ Foto MOU berhasil dikirim dan siap diproses bersama pesanan
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="rounded-xl bg-red/5 border border-red/20 p-3 text-xs text-red font-semibold">
                          Wajib ambil foto dokumen MOU langsung dari kamera HP/perangkat (tidak diperbolehkan upload file dari galeri).
                        </div>
                        <CameraProofCapture
                          onUpload={handleUploadMou}
                          idleButtonText="Ambil Foto Dokumen MOU"
                          confirmButtonText="Kirim Foto MOU"
                          previewAlt="Preview Foto Dokumen MOU"
                          permissionErrorText="Izin kamera ditolak. Aktifkan izin kamera di browser untuk memfoto dokumen MOU."
                        />
                      </div>
                    )}
                    {uploadingMou && <p className="text-center text-xs text-blue mt-4 animate-pulse font-medium">Sedang memproses foto dokumen...</p>}
                  </div>
                )}

                {/* <!-- order list box (Accordion) --> */}
                <div className="bg-white shadow-1 rounded-[10px] overflow-hidden mt-7.5">
                  <div 
                    className="flex items-center justify-between border-b border-gray-3 py-5 px-4 sm:px-8.5 cursor-pointer hover:bg-gray-1 transition-colors duration-200"
                    onClick={() => setIsOrdersOpen(!isOrdersOpen)}
                  >
                    <div className="flex items-center gap-4 text-dark">
                      <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0 shadow-sm border border-blue/5">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>
                        </svg>
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em] leading-none mb-1.5">Rincian Barang</span>
                        <span className="font-medium text-[18px] sm:text-xl">Pesanan Anda</span>
                      </div>
                    </div>
                    <span className={`transform transition-transform duration-300 ${isOrdersOpen ? "rotate-180" : ""}`}>
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </span>
                  </div>

                  <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isOrdersOpen ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"}`}>
                    <div className="pt-2.5 pb-8.5 px-4 sm:px-8.5">
                    {/* <!-- title --> */}
                    <div className="flex items-center justify-between py-5 border-b border-gray-3">
                      <div>
                        <h4 className="font-medium text-dark">Produk</h4>
                      </div>
                      <div>
                        <h4 className="font-medium text-dark text-right">
                          Subtotal
                        </h4>
                      </div>
                    </div>

                    {/* <!-- product item --> */}
                    {cartItems.map((item, key) => {
                      const isWholesale = item.quantity >= 20 && item.quantity % 20 === 0;
                      return (
                        <div key={key} className="flex items-center justify-between py-5 border-b border-gray-3">
                          <div className="flex-1 pr-4">
                            <p className="text-dark font-medium">{item.title}</p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-xs bg-gray-2 text-dark-4 px-2 py-0.5 rounded">
                                {(item.quantity / 20).toLocaleString("id-ID")} Kodi ({(item.quantity || 0).toLocaleString("id-ID")} Unit)
                              </span>
                              {(item.sleeve || item.color) && (
                                <span className="text-[10px] font-bold text-blue bg-blue/5 px-2 py-0.5 rounded uppercase tracking-wider border border-blue/10">
                                  {[item.color, item.sleeve].filter(Boolean).join(' ')}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-dark font-bold">{formatRupiah(item.discountedPrice * item.quantity)}</p>
                            {isWholesale && (
                              <p className="text-[10px] text-[#3C50E0] font-bold">{formatRupiah(item.discountedPrice * 20)} / kodi</p>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* <!-- shipping item --> */}
                    <div className="flex items-center justify-between py-5 border-b border-gray-3">
                      <div>
                        <p className="text-dark">Biaya Pengiriman</p>
                        <p className="text-xs text-dark-4">
                          {isDpPayment
                            ? "Ditentukan saat pelunasan"
                            : shippingMethod === "free"
                            ? "Ambil di Toko"
                            : shippingService
                            ? `${courier} (${shippingService})`
                            : courier || "Ekspedisi"}
                          {totalWeight > 0 && !isDpPayment && shippingMethod !== "free"
                            ? ` · ${Math.max(1, Math.ceil(totalWeight / 1000))} Kg`
                            : ""}
                        </p>
                      </div>
                      <div>
                        <p className={`text-right font-medium ${isDpPayment ? "text-dark-4 text-sm" : effectiveShippingCost === 0 ? "text-green" : "text-dark"}`}>
                          {isDpPayment
                            ? "Belum termasuk"
                            : effectiveShippingCost === 0
                            ? "Gratis"
                            : `Rp${effectiveShippingCost.toLocaleString("id-ID")}`}
                        </p>
                      </div>
                    </div>

                    {/* <!-- volume discount item --> */}
                    {volumeDiscountAmount > 0 && (
                      <div className="flex items-center justify-between py-5 border-b border-gray-3 bg-orange/5 -mx-4 sm:-mx-8.5 px-4 sm:px-8.5">
                        <div>
                          <p className="text-orange font-bold">Potongan Volume ({totalKodi}+ Kodi)</p>
                          <p className="text-orange text-xs">
                            Diskon {volumeDiscountInfo?.label.split("→")[1].trim()}
                          </p>
                        </div>
                        <div>
                          <p className="text-orange text-right font-bold">-{formatRupiah(volumeDiscountAmount)}</p>
                        </div>
                      </div>
                    )}

                    {/* <!-- discount item --> */}
                    {discountAmount > 0 && (
                      <div className="flex items-center justify-between py-5 border-b border-gray-3">
                        <div>
                          <p className="text-green">Diskon ({appliedCode})</p>
                          <p className="text-green text-xs">
                            {appliedCoupon?.discount_type === 'percentage' ? `-${appliedCoupon.discount_value}%` : `-${appliedCoupon?.discount_value?.toLocaleString('id-ID')}`}
                          </p>
                        </div>
                        <div>
                          <p className="text-green text-right font-medium">-{formatRupiah(discountAmount)}</p>
                        </div>
                      </div>
                    )}

                    {/* <!-- booking info item --> */}
                    {isBooking && (
                      <div className="border-b border-gray-3 bg-blue/5 -mx-4 sm:-mx-8.5 px-4 sm:px-8.5 mt-2">
                        <div className="py-3">
                          <p className="text-sm text-blue mb-1 font-medium">Jadwal Pengiriman (Pre-Order):</p>
                          <p className="text-sm text-dark">{bookingPeriod}</p>
                        </div>
                        <div className="py-3 border-t border-blue/10">
                          <div className="flex justify-between items-center">
                            <p className="text-sm text-blue font-medium">Dibayar Sekarang ({dpOption === 'dp30' ? '30%' : dpOption === 'dp50' ? '50%' : '100%'}):</p>
                            <p className="text-sm font-bold text-blue">{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(effectiveDpAmount)}</p>
                          </div>
                          {dpOption !== 'lunas' && (
                            <div className="flex justify-between items-center mt-1">
                              <p className="text-xs text-dark-4">Sisa Pelunasan:</p>
                              <p className="text-xs font-bold text-dark">{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(finalPrice - effectiveDpAmount)}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* <!-- total --> */}
                    <div className="flex items-center justify-between pt-5">
                      <div>
                        <p className="font-medium text-lg text-dark">Total</p>
                      </div>
                      <div>
                        <p className="font-medium text-lg text-dark text-right">
                          {formatRupiah(finalPrice)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                </div>

                {/* <!-- others note box --> */}
                <div className="bg-white shadow-1 rounded-[10px] overflow-hidden mt-7.5 mb-7.5">
                  <div className="py-5 px-4 sm:px-8.5 border-b border-gray-3 flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0 shadow-sm border border-blue/5">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em] leading-none mb-1.5">Informasi Tambahan</span>
                      <span className="font-medium text-[18px] sm:text-xl">Catatan Lainnya</span>
                    </div>
                  </div>
                  <div className="p-4 sm:p-8.5">
                    <textarea
                      name="notes"
                      id="notes"
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Catatan tentang pesanan Anda, mis. catatan khusus untuk pengiriman."
                      className="rounded-md border border-gray-3 bg-gray-1 placeholder:text-dark-5 w-full p-5 outline-none duration-200 focus:border-transparent focus:shadow-input focus:ring-2 focus:ring-blue/20"
                    ></textarea>
                  </div>
                </div>

                {/* <!-- checkout button --> */}
                <button
                  type="button"
                  disabled={processingOrder || !isProfileComplete}
                  className={`w-full flex items-center justify-center gap-2 font-bold text-white py-4 px-6 rounded-lg ease-out duration-200 mt-7.5 shadow-lg uppercase tracking-wider ${
                    !isProfileComplete 
                      ? "bg-gray-4 cursor-not-allowed opacity-70" 
                      : "bg-blue hover:bg-blue-dark active:scale-95"
                  }`}
                  onClick={handlePlaceOrder}
                >
                  {processingOrder && <Spinner className="h-5 w-5 border-white border-t-transparent border-r-transparent border-l-transparent" />}
                  {processingOrder 
                    ? "Sedang Memproses..." 
                    : !isProfileComplete 
                      ? "Lengkapi Profil untuk Order" 
                      : "Konfirmasi Pesanan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default Checkout;
