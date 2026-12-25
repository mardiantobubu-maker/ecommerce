import { Product } from "@/types/product";

const shopData: Product[] = [
  {
    title: "Paket Seragam SD Lengkap",
    category: "Seragam SD",
    gender: "Uniseks",
    sizes: ["M", "L", "XL"],
    colors: ["red", "white"],
    reviews: 15,
    price: 150000,
    discountedPrice: 125000,
    id: 1,
    imgs: {
      thumbnails: [
        "/images/products/terbaru-seragam-sd.webp",
        "/images/products/terbaru-seragam-sd.webp",
      ],
      previews: [
        "/images/products/terbaru-seragam-sd.webp",
        "/images/products/terbaru-seragam-sd.webp",
      ],
    },
  },
  {
    title: "Seragam SMP Putih Biru Lengkap",
    category: "Seragam SMP",
    gender: "Uniseks",
    sizes: ["L", "XL", "XXL"],
    colors: ["blue", "white"],
    reviews: 5,
    price: 175000,
    discountedPrice: 150000,
    id: 2,
    imgs: {
      thumbnails: [
        "/images/products/seragam-smp.webp",
        "/images/products/seragam-smp.webp",
      ],
      previews: [
        "/images/products/seragam-smp.webp",
        "/images/products/seragam-smp.webp",
      ],
    },
  },
  {
    title: "Seragam SMA Putih Abu-abu Lengkap",
    category: "Seragam SMA",
    gender: "Uniseks",
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["purple", "white"],
    reviews: 5,
    price: 200000,
    discountedPrice: 175000,
    id: 3,
    imgs: {
      thumbnails: [
        "/images/products/seragam-sma.webp",
        "/images/products/seragam-sma.webp",
      ],
      previews: [
        "/images/products/seragam-sma.webp",
        "/images/products/seragam-sma.webp",
      ],
    },
  },
  {
    title: "Seragam Pramuka Penggalang Lengkap",
    category: "Seragam Pramuka",
    gender: "Laki-laki",
    sizes: ["M", "L", "XL"],
    colors: ["orange"],
    reviews: 6,
    price: 180000,
    discountedPrice: 160000,
    id: 4,
    imgs: {
      thumbnails: [
        "/images/products/seragam-pramuka.webp",
        "/images/products/seragam-pramuka.webp",
      ],
      previews: [
        "/images/products/seragam-pramuka.webp",
        "/images/products/seragam-pramuka.webp",
      ],
    },
  },
];

export default shopData;
