"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, MessageCircle, Phone, Send } from "lucide-react";
import type { Vehicle } from "@/lib/vehicles";
import { cn } from "@/lib/utils";
import { MobileSheet } from "./MobileSheet";

export function ContactActions({ vehicle, className }: { vehicle: Vehicle; className?: string }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const name = `${vehicle.brand} ${vehicle.model}`;
  const message = `Hello, I am interested in the ${vehicle.year} ${name} listed at ETB ${vehicle.price.toLocaleString("en-US")}. Is it still available?`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vehicleId: vehicle.id, name: form.get("name"), contact: form.get("contact"), message: form.get("message"), website: form.get("website") }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "We could not validate this inquiry.");
      setReference(data.reference);
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setStatus("error");
    }
  }

  return (
    <>
      <div className={cn("contact-actions", className)}>
        <a href={`tel:${vehicle.seller.phone}`} className="contact-action" aria-label={`Call demo seller for ${name}`}><Phone size={19} /><span>Call seller</span></a>
        <a href={`https://wa.me/${vehicle.seller.whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="contact-action whatsapp-action" aria-label={`WhatsApp demo seller about ${name}`}><MessageCircle size={19} /><span>WhatsApp</span></a>
        <button type="button" className="contact-action inquiry-action" onClick={() => { setOpen(true); setStatus("idle"); }}><Send size={18} /><span>Send inquiry</span></button>
      </div>
      <MobileSheet open={open} onClose={() => setOpen(false)} title="Ask the seller" eyebrow={name.toUpperCase()} className="inquiry-sheet" footer={status === "success" ? <button type="button" className="button button-primary sheet-success-done" onClick={() => setOpen(false)}>Done</button> : <button type="submit" form="inquiry-form" className="button button-primary sheet-inquiry-submit" disabled={status === "sending"}>{status === "sending" ? "Validating…" : "Send demo inquiry"}<Send size={17} /></button>}>
        {status === "success" ? <div className="inquiry-success" role="status"><CheckCircle2 size={44} /><h3>Inquiry validated</h3><p>Your demo inquiry passed server validation. Reference: <strong>{reference}</strong>.</p><div className="demo-notice">No message was delivered. A production messaging provider and authorized seller contact are required.</div></div> : <form id="inquiry-form" className="inquiry-form" onSubmit={submit}>
          <div className="demo-notice">Demo only: this validates your inquiry but does not deliver it or reveal authorized contact details.</div>
          <label className="field"><span>Your name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Full name" /></label>
          <label className="field"><span>Phone or email</span><input className="input" name="contact" autoComplete="email" required minLength={5} maxLength={120} placeholder="How the seller can reach you" /></label>
          <label className="field"><span>Message</span><textarea className="textarea" name="message" required minLength={10} maxLength={1200} defaultValue={message} rows={5} /></label>
          <label className="honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
          <label className="checkbox-label"><input type="checkbox" required /><span>I confirm this is a genuine vehicle inquiry.</span></label>
          {status === "error" && <p className="field-error" role="alert">{error}</p>}
        </form>}
      </MobileSheet>
    </>
  );
}
