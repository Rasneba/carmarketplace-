"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Eye, EyeOff, LayoutDashboard, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DemoRole } from "@/lib/auth";
import { safeLocalPath } from "@/lib/utils";

export function AuthForm({ initialMessage = "" }: { initialMessage?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const [loading, setLoading] = useState<DemoRole | null>(null);

  async function demoLogin(role: DemoRole) {
    setLoading(role);
    setMessage("");
    try {
      const response = await fetch("/api/auth/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Demo sign-in is unavailable.");
      const requested = safeLocalPath(searchParams.get("next"));
      const fallback = role === "admin" ? "/admin" : role === "dealer" ? "/dealer" : "/account";
      const destination = requested || fallback;
      router.push(destination);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Demo sign-in is unavailable.");
      setLoading(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (mode === "register" && form.get("password") !== form.get("confirmPassword")) {
      setMessage("Passwords do not match. Please try again.");
      return;
    }
    setMessage("Live accounts are not connected in this demo. No password was sent or stored. Choose a demo workspace below to continue.");
  }

  return (
    <div className="auth-card">
      <div className="auth-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={mode === "signin"} className={cn(mode === "signin" && "active")} onClick={() => { setMode("signin"); setMessage(""); }}>Sign in</button><button type="button" role="tab" aria-selected={mode === "register"} className={cn(mode === "register" && "active")} onClick={() => { setMode("register"); setMessage(""); }}>Create account</button></div>
      <form onSubmit={submit} className="auth-form">
        {mode === "register" && <label className="field"><span>Full name</span><input className="input" name="name" autoComplete="name" required minLength={2} placeholder="Your full name" /></label>}
        <label className="field"><span>Email address</span><input className="input" type="email" name="email" autoComplete="email" required placeholder="you@example.com" /></label>
        <label className="field"><span>Password</span><span className="password-input"><input className="input" type={showPassword ? "text" : "password"} name="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={8} placeholder="At least 8 characters" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>
        {mode === "register" && <label className="field"><span>Confirm password</span><input className="input" type={showPassword ? "text" : "password"} name="confirmPassword" autoComplete="new-password" required minLength={8} placeholder="Repeat your password" /></label>}
        {mode === "signin" && <div className="auth-form-options"><label className="checkbox-label"><input type="checkbox" name="remember" /><span>Keep me signed in</span></label><button type="button" className="text-button" onClick={() => setMessage("Password recovery requires a live identity provider. No recovery email was sent.")}>Forgot password?</button></div>}
        {message && <p className={cn("auth-message", message.includes("not match") && "error")} role="status">{message}</p>}
        <button className="button button-primary button-full" type="submit">{mode === "signin" ? "Sign in" : "Create account"}<ArrowRight size={18} /></button>
      </form>
      <div className="auth-divider"><span>OR EXPLORE THE DEMO</span></div>
      <div className="demo-login-grid"><button type="button" onClick={() => demoLogin("customer")} disabled={loading !== null}><Check size={18} /><span><strong>Customer</strong><small>Account and favorites</small></span>{loading === "customer" ? "…" : <ArrowRight size={17} />}</button><button type="button" onClick={() => demoLogin("dealer")} disabled={loading !== null}><LayoutDashboard size={18} /><span><strong>Dealer</strong><small>Inventory workspace</small></span>{loading === "dealer" ? "…" : <ArrowRight size={17} />}</button><button type="button" onClick={() => demoLogin("admin")} disabled={loading !== null}><ShieldCheck size={18} /><span><strong>Administrator</strong><small>Moderation workspace</small></span>{loading === "admin" ? "…" : <ArrowRight size={17} />}</button></div>
      <p className="auth-demo-note">Demo sessions are signed, HTTP-only, and expire after two hours. They do not represent real user identities. Production demo access is disabled by default.</p>
    </div>
  );
}
