"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { useFavorites } from "./FavoritesProvider";

export function SavedCount() {
  const { favorites, ready } = useFavorites();
  return <strong>{ready ? favorites.length : "—"}</strong>;
}

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  async function signOut() {
    setLoading(true);
    await fetch("/api/auth/demo", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }
  return <button type="button" className="button button-outline" onClick={signOut} disabled={loading}><LogOut size={17} />{loading ? "Signing out…" : "Sign out"}</button>;
}
