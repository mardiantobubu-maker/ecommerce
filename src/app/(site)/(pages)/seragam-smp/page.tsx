import React from "react";
import { buildCategoryMetadata, CategoryLandingPage } from "@/components/ShopWithSidebar/CategoryLandingPage";

export const revalidate = 60;
export const metadata = buildCategoryMetadata("seragam-smp");

export default function SeragamSMPPage() {
  return <CategoryLandingPage slug="seragam-smp" />;
}
