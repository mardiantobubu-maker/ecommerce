"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { useAppDispatch } from "@/redux/store";
import { removeAllItemsFromCart } from "@/redux/features/cart-slice";
import { setWishlistItems } from "@/redux/features/wishlist-slice";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  signOut: () => Promise<void>;
  loading: boolean;
  isProfileComplete: boolean;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  signOut: async () => {},
  loading: true,
  isProfileComplete: true,
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(true);
  const [isProfileComplete, setIsProfileComplete] = useState(true);

  const checkProfile = (u: User | null) => {
    if (!u) return true;
    const metadata = u.user_metadata;
    return !!(metadata?.company_name && metadata?.whatsapp && metadata?.business_type);
  };

  const isInvalidRefreshTokenError = (error: unknown) => {
    if (!error || typeof error !== "object") return false;
    const err = error as { message?: string; code?: string };
    const code = String(err.code || "").toLowerCase();
    const message = String(err.message || "").toLowerCase();
    return (
      code === "refresh_token_not_found" ||
      code === "refresh_token_already_used" ||
      message.includes("invalid refresh token") ||
      message.includes("refresh token not found")
    );
  };

  useEffect(() => {
    let isMounted = true;

    // Get initial session
    const initializeAuth = async () => {
      try {
        const {
          data: { session: currentSession },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError && isInvalidRefreshTokenError(sessionError)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
          if (isMounted) {
            setSession(null);
            setUser(null);
            setIsProfileComplete(true);
            setLoading(false);
          }
          return;
        }

        if (isMounted) {
          setSession(currentSession);
          setUser(currentSession?.user ?? null);
          setIsProfileComplete(checkProfile(currentSession?.user ?? null));
          setLoading(false);
        }
      } catch (error) {
        if (isInvalidRefreshTokenError(error)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
          if (isMounted) {
            setSession(null);
            setUser(null);
            setIsProfileComplete(true);
          }
        } else {
          console.error("Error initializing auth:", error);
        }
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (isMounted) {
          setSession(newSession);
          setUser(newSession?.user ?? null);
          setIsProfileComplete(checkProfile(newSession?.user ?? null));

          if (
            event === "PASSWORD_RECOVERY" &&
            typeof window !== "undefined" &&
            window.location.pathname !== "/reset-password"
          ) {
            router.replace("/reset-password");
          }
        }
      }
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [router]);

  const signOut = async () => {
    await supabase.auth.signOut({ scope: "local" });
    dispatch(removeAllItemsFromCart());
    dispatch(setWishlistItems([]));
  };

  return (
    <AuthContext.Provider value={{ session, user, signOut, loading, isProfileComplete }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
