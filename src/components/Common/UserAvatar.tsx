"use client";
import React, { useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";

export function getUserDisplayInfo(user: User | null | undefined) {
  const avatarUrl =
    user?.user_metadata?.custom_avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    "";

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Profil Saya";

  const initial = (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    "P"
  )
    .trim()
    .charAt(0)
    .toUpperCase();

  return { avatarUrl, displayName, initial };
}

interface UserAvatarProps {
  user: User | null | undefined;
  sizePx?: number;
  className?: string;
  initialClassName?: string;
  fallbackIcon: React.ReactNode;
}

/**
 * Shared profile avatar that renders the user's photo, falls back to a blue
 * initial badge when authenticated without a photo, and renders fallbackIcon for guests.
 */
const UserAvatar = ({
  user,
  sizePx = 40,
  className = "",
  initialClassName = "text-base",
  fallbackIcon,
}: UserAvatarProps) => {
  const [avatarError, setAvatarError] = useState(false);
  const { avatarUrl, displayName, initial } = getUserDisplayInfo(user);

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl]);

  if (!user) {
    return <>{fallbackIcon}</>;
  }

  return (
    <div className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 ${className}`}>
      {avatarUrl && !avatarError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={displayName}
          width={sizePx}
          height={sizePx}
          referrerPolicy="no-referrer"
          onError={() => setAvatarError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span
          className={`w-full h-full bg-blue text-white font-bold flex items-center justify-center uppercase select-none ${initialClassName}`}
        >
          {initial}
        </span>
      )}
    </div>
  );
};

export default UserAvatar;
