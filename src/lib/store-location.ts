export const STORE_PICKUP_LOCATION = {
  name: "Seragam Grosir",
  addressLine1:
    "Jl. Ulujami Raya, Gg. Rajai II Blk. F No.70, RT.3/RW.4, Ulujami, Kec. Pesanggrahan",
  addressLine2:
    "Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12250",
  fullAddress:
    "Jl. Ulujami Raya, Gg. Rajai II Blk. F No.70, RT.3/RW.4, Ulujami, Kec. Pesanggrahan, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12250",
  googleMapsUrl:
    "https://www.google.com/maps/place/Seragam+grosir/@-6.2427413,106.7586488,17z/data=!3m1!4b1!4m6!3m5!1s0x2e69f10943a1f8af:0xe2aca13f9ae3dae7!8m2!3d-6.2427466!4d106.7612237!16s%2Fg%2F11p7f8vlw3?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D",
} as const;

/** Returns true when an order uses COD / cash payment at the store. */
export function isCodOrder(paymentMethod?: string | null): boolean {
  return String(paymentMethod || "").trim().toLowerCase() === "cash";
}
