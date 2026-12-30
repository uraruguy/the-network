import type { Metadata } from "next";
import { CalendarClock, Check, LinkIcon } from "lucide-react";
import { AuthScreen, StatusIcon } from "@/components/auth/AuthScreen";
import { loadLink, otherAction, signAlternate, verifyReminderLink } from "../../_lib/reminder-link";
import { ConfirmAction, OpenAppLink } from "./ConfirmAction";

export const metadata: Metadata = { title: "Follow-up", referrer: "no-referrer" };

type Props = { params: Promise<{ id: string; action: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Landing page for the digest's one-click buttons. Opening it changes nothing (mail scanners
 * prefetch links); the owner confirms with a tap, which POSTs the signature back.
 */
export default async function ReminderLinkPage({ params, searchParams }: Props) {
  const { id, action } = await params;
  const sp = await searchParams;
  const exp = typeof sp.exp === "string" ? sp.exp : undefined;
  const sig = typeof sp.sig === "string" ? sp.sig : undefined;

  if (!verifyReminderLink(id, action, exp, sig)) {
    return (
      <AuthScreen
        icon={
          <StatusIcon tone="warning">
            <LinkIcon />
          </StatusIcon>
        }
        title="This link has expired"
        subtitle="E-mail buttons work for 30 days. Open The Network to handle this follow-up."
        footer={<OpenAppLink />}
      />
    );
  }

  const link = await loadLink(id, action);
  if (!link) {
    return <AuthScreen title="Nothing to do" subtitle="This follow-up no longer exists." footer={<OpenAppLink />} />;
  }
  if (link.settled) {
    const { done, title, subtitle } = link.settled;
    return (
      <AuthScreen
        icon={<StatusIcon tone={done ? "success" : "accent"}>{done ? <Check strokeWidth={2.6} /> : <CalendarClock />}</StatusIcon>}
        title={title}
        subtitle={subtitle}
        footer={<OpenAppLink />}
      />
    );
  }

  return (
    <AuthScreen title={link.title} subtitle={link.subtitle}>
      <ConfirmAction id={id} primary={{ action, exp: Number(exp), sig: sig! }} secondary={signAlternate(id, otherAction(action))} name={link.name} />
    </AuthScreen>
  );
}
