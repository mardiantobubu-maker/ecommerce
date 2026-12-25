"use client";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

const ProfileStatusChecker = () => {
  useEffect(() => {
    let isMounted = true;
    const checkProfile = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!isMounted) return;

        if (!user) {
          localStorage.setItem('profile_incomplete', 'false');
          return;
        }

        // 1. Cek metadata terlebih dahulu
        const meta = user.user_metadata;
        let isComplete = false;

        if (meta && meta.company_name && meta.whatsapp && meta.business_type && meta.store_photo_url) {
          isComplete = true;
        } else {
          // 2. Fallback cek ke tabel profiles
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

          if (profile && profile.company_name && profile.whatsapp && profile.business_type && profile.store_photo_url) {
            isComplete = true;
          }
        }

        if (isMounted) {
          localStorage.setItem('profile_incomplete', (!isComplete).toString());
        }
      } catch {
        // Ignore transient network/offline errors during background profile check
      }
    };

    const deferCheck = () => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        window.requestIdleCallback(() => { if (isMounted) checkProfile(); });
      } else {
        setTimeout(() => { if (isMounted) checkProfile(); }, 3000);
      }
    };

    deferCheck();
    
    // Check periodically or on focus
    const interval = setInterval(() => {
      if (isMounted) checkProfile();
    }, 30000); // 30s
    const focusHandler = () => { if (isMounted) checkProfile(); };
    window.addEventListener('focus', focusHandler);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('focus', focusHandler);
    };
  }, []);

  return null;
};

export default ProfileStatusChecker;
