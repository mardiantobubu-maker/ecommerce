import React from "react";
import { buildCategoryMetadata, CategoryLandingPage } from "@/components/ShopWithSidebar/CategoryLandingPage";

export const revalidate = 60;
export const metadata = buildCategoryMetadata("aksesoris");

export default function AksesorisPage() {
  return <CategoryLandingPage slug="aksesoris" />;
}
