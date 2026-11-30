import React from "react";
import { buildCategoryMetadata, CategoryLandingPage } from "@/components/ShopWithSidebar/CategoryLandingPage";

export const revalidate = 60;
export const metadata = buildCategoryMetadata("seragam-sma");

export default function SeragamSMAPage() {
  return <CategoryLandingPage slug="seragam-sma" />;
}
