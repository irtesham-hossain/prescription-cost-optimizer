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
        user ? "border-2 border-teal-300 bg-teal-900 text-sm font-extrabold text-white" : "bg-white/15 text-white hover:bg-white/25"
      }`}
    >
      {loading ? null : user ? (user.email || "?").charAt(0).toUpperCase() : <Icon name="user" size={20} />}
    </Link>
  );
}
