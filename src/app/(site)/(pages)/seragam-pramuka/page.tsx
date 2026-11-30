import React from "react";
import { buildCategoryMetadata, CategoryLandingPage } from "@/components/ShopWithSidebar/CategoryLandingPage";

export const revalidate = 60;
export const metadata = buildCategoryMetadata("seragam-pramuka");

export default function SeragamPramukaPage() {
  return <CategoryLandingPage slug="seragam-pramuka" />;
}
