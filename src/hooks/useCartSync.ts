import { useCallback, useRef } from "react";
import { useAppDispatch } from "@/redux/store";
import { supabase } from "@/lib/supabase";
import { setCartItems, CartItem } from "@/redux/features/cart-slice";
import { useAuth } from "@/app/context/AuthContext";
import toast from "react-hot-toast";
import { store } from "@/redux/store";
import { normalizeImageSrc } from "@/lib/image-url";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";

const DEFAULT_FALLBACK_IMAGE = "/images/products/terbaru-seragam-sd.webp";

interface ProductCartMeta {
  imageUrl: string;
  weightGrams: number;
}

export function resolveCartItemImage(item: any): string {
  return normalizeImageSrc(
    item?.image_url ||
      item?.image ||
      item?.imgs?.thumbnails?.[0] ||
      item?.imgs?.previews?.[0],
    ""
  );
}

async function fetchProductMetaMap(
  productIds: Array<number | string>
): Promise<Map<string, ProductCartMeta>> {
  const uniqueIds = Array.from(
    new Set(productIds.filter((id) => id !== null && id !== undefined && id !== ""))
  );
  const metaMap = new Map<string, ProductCartMeta>();
  if (uniqueIds.length === 0) return metaMap;

  try {
    const { data } = await supabase
      .from("products")
      .select("id, image_url, weight")
      .in("id", uniqueIds);

    (data || []).forEach((row: any) => {
      if (row?.id === undefined) return;
      metaMap.set(String(row.id), {
        imageUrl: normalizeImageSrc(row?.image_url, ""),
        weightGrams: resolveProductUnitWeightGrams(row?.weight),
      });
    });
  } catch {
    // Ignore product metadata lookup error
  }

  return metaMap;
}

export const useCartSync = () => {
  const dispatch = useAppDispatch();
  const { user } = useAuth();

  const isSyncing = useRef(false);

  // Function to sync a single item (used by components)
  const syncCartItemToSupabase = useCallback(async (item: any, isRemoving: boolean = false) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (isRemoving) {
      await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', item.id)
        .eq('color', item.color || '')
        .eq('sleeve', item.sleeve || '')
        .eq('fit', item.fit || '');
    } else {
      const resolvedImage = resolveCartItemImage(item);
      const { data: existingData, error: lookupError } = await supabase
        .from('cart_items')
        .select('id')
        .eq('user_id', user.id)
        .eq('product_id', item.id)
        .eq('color', item.color || '')
        .eq('sleeve', item.sleeve || '')
        .eq('fit', item.fit || '')
        .limit(1);

      if (lookupError) {
        console.error("Cart Lookup Error Detail:", JSON.stringify(lookupError, null, 2));
        return;
      }

      const existing = existingData && existingData.length > 0 ? existingData[0] : null;

      if (existing) {
        const { error: updateError } = await supabase
          .from('cart_items')
          .update({
            title: item.title,
            price: item.price,
            discounted_price: item.discountedPrice,
            quantity: item.quantity,
            image: resolvedImage,
            variant_details: item.variantBreakdown || {}
          })
          .eq('id', existing.id);

        if (updateError) {
          console.error("Cart Update Error Detail:", updateError);
          toast.error("Gagal memperbarui keranjang di database");
        }
      } else {
        const insertData = {
          user_id: user.id,
          product_id: item.id,
          title: item.title || "Produk",
          price: Number(item.price || 0),
          discounted_price: Number(item.discountedPrice || item.discounted_price || item.price || 0),
          quantity: Number(item.quantity || 1),
          color: item.color || '',
          size: '', // B2B stores sizes in variant_details
          sleeve: item.sleeve || '',
          fit: item.fit || '',
          image: resolvedImage,
          variant_details: item.variantBreakdown || {}
        };

        const { error: insertError } = await supabase
          .from('cart_items')
          .insert(insertData);

        if (insertError) {
          console.error("Cart Insert Error Detail:", JSON.stringify(insertError, null, 2));
          console.error("Attempted Data:", JSON.stringify(insertData, null, 2));
        }
      }
    }
  }, []);

  const clearAllCartSupabase = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('cart_items')
      .delete()
      .eq('user_id', user.id);
  }, []);

  const hydrateLocalCartImages = useCallback(async () => {
    const currentLocalItems = store.getState().cartReducer.items;
    if (!currentLocalItems || currentLocalItems.length === 0) return;

    const metaMap = await fetchProductMetaMap(currentLocalItems.map((i) => i.id));
    if (metaMap.size === 0) return;

    let changed = false;
    const updatedItems: CartItem[] = currentLocalItems.map((item) => {
      const dbMeta = metaMap.get(String(item.id));
      if (!dbMeta) return item;

      const currentImg = resolveCartItemImage(item);
      const nextImg = dbMeta.imageUrl || currentImg || DEFAULT_FALLBACK_IMAGE;
      const nextWeight = dbMeta.weightGrams;

      if (
        (dbMeta.imageUrl && dbMeta.imageUrl !== currentImg) ||
        Number(item.weight) !== nextWeight
      ) {
        changed = true;
        return {
          ...item,
          weight: nextWeight,
          image_url: nextImg,
          imgs: {
            thumbnails: [nextImg],
            previews: [nextImg],
          },
        };
      }
      return item;
    });

    if (changed) {
      dispatch(setCartItems(updatedItems));
    }
  }, [dispatch]);

  // Global Sync Logic - Stabilized to avoid infinite loops
  const performGlobalSync = useCallback(async () => {
    if (!user || isSyncing.current) return;
    isSyncing.current = true;

    try {
      const { data: remoteData } = await supabase
        .from('cart_items')
        .select('*')
        .eq('user_id', user.id);

      const dbDuplicatesToCleanup: string[] = [];
      const consolidatedRemote = (remoteData || []).reduce((acc: any[], current: any) => {
        // Use consistent normalization for variant matching (B2B: size is in variantBreakdown)
        const color = (current.color === 'N/A' ? '' : current.color) || '';
        const sleeve = (current.sleeve === 'N/A' ? '' : current.sleeve) || '';
        const fit = (current.fit === 'Standard' || current.fit === 'N/A' ? '' : current.fit) || '';

        const variantKey = `${current.product_id}-${color}-${sleeve}-${fit}`;
        const existingIndex = acc.findIndex(item => {
          const iColor = (item.color === 'N/A' ? '' : item.color) || '';
          const iSleeve = (item.sleeve === 'N/A' ? '' : item.sleeve) || '';
          const iFit = (item.fit === 'Standard' || item.fit === 'N/A' ? '' : item.fit) || '';
          return `${item.id}-${iColor}-${iSleeve}-${iFit}` === variantKey;
        });

        if (existingIndex > -1) {
          dbDuplicatesToCleanup.push(current.id);
        } else {
          const normalizedRemoteImg = normalizeImageSrc(current.image, "");
          acc.push({
            id: current.product_id,
            title: current.title || "Produk",
            price: Number(current.price || 0),
            discountedPrice: Number(current.discounted_price || current.price || 0),
            quantity: Number(current.quantity || 1),
            color: color,
            size: '',
            sleeve: sleeve,
            fit: fit,
            variantBreakdown: current.variant_details || {},
            image_url: normalizedRemoteImg || DEFAULT_FALLBACK_IMAGE,
            imgs: {
              thumbnails: [normalizedRemoteImg || DEFAULT_FALLBACK_IMAGE],
              previews: [normalizedRemoteImg || DEFAULT_FALLBACK_IMAGE],
            },
            _rawRemoteImage: normalizedRemoteImg,
          });
        }
        return acc;
      }, []);

      let hasChanges = false;
      const finalItems = [...consolidatedRemote];

      // Get the freshest state directly from the store to avoid race conditions with hydration
      const currentLocalItems = store.getState().cartReducer.items;

      for (const localItem of currentLocalItems) {
        // Normalize local item properties for consistent matching
        const lColor = (localItem.color === 'N/A' ? '' : localItem.color) || '';
        const lSleeve = (localItem.sleeve === 'N/A' ? '' : localItem.sleeve) || '';
        const lFit = (localItem.fit === 'Standard' || localItem.fit === 'N/A' ? '' : localItem.fit) || '';

        const variantKey = `${localItem.id}-${lColor}-${lSleeve}-${lFit}`;
        const remoteIdx = finalItems.findIndex(item => {
          const rColor = (item.color === 'N/A' ? '' : item.color) || '';
          const rSleeve = (item.sleeve === 'N/A' ? '' : item.sleeve) || '';
          const rFit = (item.fit === 'Standard' || item.fit === 'N/A' ? '' : item.fit) || '';
          return `${item.id}-${rColor}-${rSleeve}-${rFit}` === variantKey;
        });

        if (remoteIdx > -1) {
          if (finalItems[remoteIdx].quantity !== localItem.quantity) {
            finalItems[remoteIdx].quantity = Math.max(finalItems[remoteIdx].quantity, localItem.quantity);
            hasChanges = true;
          }
          const localImg = resolveCartItemImage(localItem);
          if (!finalItems[remoteIdx]._rawRemoteImage && localImg) {
            finalItems[remoteIdx].image_url = localImg;
            finalItems[remoteIdx].imgs = { thumbnails: [localImg], previews: [localImg] };
            hasChanges = true;
          }
        } else {
          finalItems.push({
            ...localItem,
            color: lColor,
            size: '',
            sleeve: lSleeve,
            fit: lFit
          });
          hasChanges = true;
        }
      }

      // Repair/hydrate real product image_url and weight from products table
      const metaMap = await fetchProductMetaMap(finalItems.map((i) => i.id));
      const cleanedFinalItems: CartItem[] = finalItems.map((item) => {
        const dbMeta = metaMap.get(String(item.id));
        const dbImg = dbMeta?.imageUrl || "";
        const dbWeight = dbMeta?.weightGrams ?? resolveProductUnitWeightGrams(item.weight);
        const currentImg = resolveCartItemImage(item);
        const rawRemoteImg = item._rawRemoteImage;
        const nextItem = { ...item, weight: dbWeight };
        delete nextItem._rawRemoteImage;

        if (Number(item.weight) !== dbWeight) {
          hasChanges = true;
        }

        if (dbImg && (dbImg !== currentImg || (rawRemoteImg !== undefined && rawRemoteImg !== dbImg))) {
          hasChanges = true;
          return {
            ...nextItem,
            image_url: dbImg,
            imgs: {
              thumbnails: [dbImg],
              previews: [dbImg],
            },
          };
        }

        const safeImg = currentImg || DEFAULT_FALLBACK_IMAGE;
        return {
          ...nextItem,
          image_url: safeImg,
          imgs: nextItem.imgs || { thumbnails: [safeImg], previews: [safeImg] },
        };
      });

      if (hasChanges || dbDuplicatesToCleanup.length > 0) {
        for (const item of cleanedFinalItems) {
          await syncCartItemToSupabase(item);
        }

        if (dbDuplicatesToCleanup.length > 0) {
          await supabase.from('cart_items').delete().in('id', dbDuplicatesToCleanup);
        }
      }

      dispatch(setCartItems(cleanedFinalItems));
    } finally {
      isSyncing.current = false;
    }
  }, [user?.id, dispatch, syncCartItemToSupabase]);

  return { syncCartItemToSupabase, clearAllCartSupabase, performGlobalSync, hydrateLocalCartImages };
};
