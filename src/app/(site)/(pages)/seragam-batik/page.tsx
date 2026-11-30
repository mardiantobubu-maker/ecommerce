import React from "react";
import { buildCategoryMetadata, CategoryLandingPage } from "@/components/ShopWithSidebar/CategoryLandingPage";

export const revalidate = 60;
export const metadata = buildCategoryMetadata("seragam-batik");

export default function SeragamBatikPage() {
  return <CategoryLandingPage slug="seragam-batik" />;
}
