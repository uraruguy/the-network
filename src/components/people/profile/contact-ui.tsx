"use client";
import { AtSign, Camera, Globe, Link2, Mail, MessageCircle, MessageSquareText, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "@/components/ui/Toast";
import type { ContactKind, ContactLink } from "../contact";

export const CONTACT_ICON: Record<ContactKind, ReactNode> = {
  sms: <MessageCircle />,
  call: <Phone />,
  whatsapp: <MessageSquareText />,
  email: <Mail />,
  linkedin: <Link2 />,
  x: <AtSign />,
  instagram: <Camera />,
  website: <Globe />,
};

export function openLink(l: Pick<ContactLink, "href" | "external">) {
  if (l.external) window.open(l.href, "_blank", "noopener,noreferrer");
  else window.location.href = l.href;
}

export async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`, { duration: 2000 });
  } catch {
    toast.error("Couldn’t copy");
  }
}
