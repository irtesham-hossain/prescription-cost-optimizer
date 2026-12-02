"use client";

import Link from "next/link";
import { Icon } from "./ui";
import { useT } from "@/lib/i18n";
import { useUser } from "@/lib/supabase";

/** Top right of Home: opens Settings. Shows the user's initial when logged in. */
export default function AccountChip() {
  const { user, loading } = useUser();
  const { t } = useT();
  const label = user ? t("Settings and account: {email}", { email: user.email ?? "" }) : t("Settings and account");
  return (
    <Link
      href="/settings"
      aria-label={label}
      className={`flex h-9 w-9 items-center justify-center rounded-full ${
        user ? "bg-white text-sm font-bold text-teal-900" : "border border-white/40 text-white"
      }`}
    >
      {loading ? null : user ? (user.email || "?").charAt(0).toUpperCase() : <Icon name="user" size={20} />}
    </Link>
  );
}
