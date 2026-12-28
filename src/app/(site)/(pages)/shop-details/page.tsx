import { notFound, permanentRedirect } from "next/navigation";
import { resolveProductRedirectPathById } from "@/lib/product-detail-page";

type Props = {
  searchParams: Promise<{ id?: string }>;
};

const LegacyShopDetailsRedirectPage = async ({ searchParams }: Props) => {
  const { id } = await searchParams;
  const redirectPath = await resolveProductRedirectPathById(id);

  if (!redirectPath) {
    notFound();
  }

  permanentRedirect(redirectPath);
};

export default LegacyShopDetailsRedirectPage;
