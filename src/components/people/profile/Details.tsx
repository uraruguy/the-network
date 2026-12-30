"use client";
import { Cake, Copy, ExternalLink, FileText, Heart, Languages, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { Chip } from "@/components/glass/Chip";
import { Journey } from "@/components/to-meet/ToMeetCard";
import { formatBirthday } from "@/components/ui/date/birthday";
import { IconButton } from "@/components/ui/IconButton";
import { ListRow } from "@/components/ui/ListRow";
import type { MenuItem } from "@/components/ui/Menu";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { formatDate, formatRelative } from "@/lib/format";
import { displayTitle } from "@/lib/notes/title";
import { isTempId } from "@/lib/queries/people-cache";
import { useActivities } from "@/lib/queries/taxonomy";
import type { PersonDetailApi } from "@/lib/queries/types";
import { cn, flag } from "@/lib/utils";
import type { ContactLink } from "../contact";
import { firstName } from "../first-name";
import { CONTACT_ICON, copyText, openLink } from "./contact-ui";
import { TargetMenu } from "./deferred";
import { birthdayNote, missingDetails } from "./details";
import { useToday } from "./useToday";

type Props = { person: PersonDetailApi; links: ContactLink[]; onEdit: () => void };

/** Everything that supports the notes: how to reach them, the facts, who and what they're connected to. */
export function Details({ person, links, onEdit }: Props) {
  const first = firstName(person.displayName);
  return (
    <div className="space-y-6">
      <Facts person={person} links={links} />
      <HowWeMet person={person} />
      {person.stage === "network" && person.joinedAt && (
        <Block title="From To meet to your network">
          <div className="space-y-3 px-4 py-3">
            {person.meetReason && <p className="text-subhead whitespace-pre-wrap text-fg select-text">{person.meetReason}</p>}
            <Journey person={person} />
          </div>
        </Block>
      )}
      {person.howICanHelp && <TextBlock title="How I can help">{person.howICanHelp}</TextBlock>}
      {person.whatICanAsk && <TextBlock title={`What I can ask ${first}`}>{person.whatICanAsk}</TextBlock>}
      <Activities ids={person.activityIds} />
      {person.tags.length > 0 && (
        <Block title="Tags" plain>
          {person.tags.map((t) => {
            const chip = <Chip color={t.color ?? undefined}>{t.name}</Chip>;
            return isTempId(t.id) ? (
              <span key={t.id}>{chip}</span>
            ) : (
              <Link key={t.id} href={`/people?tag=${t.id}`} prefetch={false} className="pressable hit-44 rounded-full">
                {chip}
              </Link>
            );
          })}
        </Block>
      )}
      {person.introduced.length > 0 && (
        <Block title={`Met through ${first}`}>
          {person.introduced.map((p) => (
            <PersonLink key={p.id} person={p} description={p.headline} />
          ))}
        </Block>
      )}
      {person.mentions.length > 0 && (
        <Block title="Mentioned in">
          {person.mentions.map(({ note }) => (
            <ListRow
              key={note.id}
              icon={<FileText />}
              label={displayTitle(note)}
              description={
                <>
                  {note.personName}’s note · <RelativeTime date={note.occurredAt} />
                </>
              }
              href={`/people/${note.personId}/notes/${note.id}`}
            />
          ))}
        </Block>
      )}
      <AddDetails labels={missingDetails(person, links.length > 0).filter((l) => person.stage === "network" || !["How you met", "Birthday"].includes(l))} onEdit={onEdit} />
      <p className="px-1 text-caption text-fg-3">
        Added {formatDate(person.createdAt)}
        {person.sourceKind === "apple-notes" && " from Apple Notes"}
        {person.lastInteractionAt && (
          <>
            {" · "}
            <RelativeTime date={person.lastInteractionAt} format={(d, now) => `last in touch ${formatRelative(d, Math.max(now, d.getTime()))}`} />
          </>
        )}
      </p>
    </div>
  );
}

/** A titled group: a card of rows, or (`plain`) chips right on the page. */
function Block({ title, plain, children }: { title: string; plain?: boolean; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-subhead font-semibold text-fg-2">{title}</h2>
      <div className={plain ? "flex flex-wrap gap-2" : "surface overflow-hidden rounded-lg"}>{children}</div>
    </section>
  );
}

function TextBlock({ title, children }: { title: string; children: string }) {
  return (
    <Block title={title}>
      <p className="px-4 py-3 text-subhead whitespace-pre-wrap text-fg select-text">{children}</p>
    </Block>
  );
}

function PersonLink({ person: p, description }: { person: { id: string; displayName: string; avatarUrl: string | null }; description?: string | null }) {
  return <ListRow leading={<Avatar name={p.displayName} src={p.avatarUrl} size={30} />} label={p.displayName} description={description || undefined} href={`/people/${p.id}`} />;
}

function Activities({ ids }: { ids: string[] }) {
  const { data } = useActivities();
  const list = (data ?? []).filter((a) => ids.includes(a.id));
  if (!list.length) return null;
  return (
    <Block title="Do together" plain>
      {list.map((a) => (
        <Link key={a.id} href={`/people?act=${a.id}`} prefetch={false} className="pressable hit-44 rounded-full">
          <Chip>
            {a.emoji && (
              <span aria-hidden className="text-subhead leading-none">
                {a.emoji}
              </span>
            )}
            {a.name}
          </Chip>
        </Link>
      ))}
    </Block>
  );
}

function HowWeMet({ person: { metContext, metAt, metLocation, introducedBy } }: { person: PersonDetailApi }) {
  if (!metContext && !metAt && !metLocation && !introducedBy) return null;
  const where = [metLocation && `${flag(metLocation.countryCode)} ${metLocation.name}`, metAt && formatDate(metAt)].filter(Boolean).join(" · ");
  return (
    <Block title="How we met">
      {(metContext || where) && (
        <div className="px-4 py-3 not-last:border-b-[0.5px] not-last:border-separator">
          {metContext && <p className="text-subhead whitespace-pre-wrap text-fg select-text">{metContext}</p>}
          {where && <p className={cn("text-footnote text-fg-3", metContext && "mt-1")}>{where}</p>}
        </div>
      )}
      {introducedBy && <PersonLink person={introducedBy} description="Introduced you" />}
    </Block>
  );
}

type Fact = { id: string; label: string; value: string; note?: string | null; icon: ReactNode; link?: Pick<ContactLink, "href" | "external">; openLabel?: string };

/** Tap a row to act on it; copy from the button on hover, or with a long press / right-click. */
function Facts({ person, links }: { person: PersonDetailApi; links: ContactLink[] }) {
  const today = useToday();
  const home = person.homeLocation;
  const facts: Fact[] = links
    // The phone number is one row; the Message menu has its other channels.
    .filter((l) => l.kind !== "sms" && l.kind !== "whatsapp")
    .map((l) => ({
      id: l.kind,
      label: l.kind === "call" ? "Phone" : l.label,
      value: l.value,
      note: l.external && l.kind !== "website" ? l.label : null,
      icon: CONTACT_ICON[l.kind],
      link: l,
      openLabel: l.kind === "call" ? "Call" : l.kind === "email" ? "Send e-mail" : "Open",
    }));
  if (home) {
    const parts = [home.name, home.admin !== home.name && home.admin, home.country];
    facts.push({ id: "city", label: "City", value: parts.filter(Boolean).join(", "), icon: <MapPin />, link: { href: `/people?city=${home.id}`, external: false }, openLabel: `People in ${home.name}` });
  }
  if (person.birthday) facts.push({ id: "birthday", label: "Birthday", value: formatBirthday(person.birthday), note: birthdayNote(person.birthday, today), icon: <Cake /> });
  if (person.languages?.length) facts.push({ id: "languages", label: "Languages", value: person.languages.join(", "), icon: <Languages /> });
  if (person.interests?.length) facts.push({ id: "interests", label: "Interests", value: person.interests.join(", "), icon: <Heart /> });
  if (!facts.length) return null;

  const menu = (id: string) => {
    const f = facts.find((x) => x.id === id);
    if (!f) return null;
    const items: MenuItem[] = [{ label: `Copy ${f.label.toLowerCase()}`, icon: <Copy />, onSelect: () => void copyText(f.value, f.label) }];
    if (f.link) items.push({ label: f.openLabel!, icon: <ExternalLink />, onSelect: () => openLink(f.link!) });
    return { title: f.label, items };
  };

  return (
    <TargetMenu menu={menu} className="surface overflow-hidden rounded-lg">
      <h2 className="sr-only">Details</h2>
      <ul>
        {facts.map((f) => (
          <FactRow key={f.id} fact={f} />
        ))}
      </ul>
    </TargetMenu>
  );
}

function FactRow({ fact: f }: { fact: Fact }) {
  const body = (
    <>
      <span aria-hidden className="shrink-0 text-fg-3 [&_svg]:size-[18px]">
        {f.icon}
      </span>
      <span className="min-w-0 flex-1 py-3 text-subhead break-words">
        <span className="sr-only">{f.label}: </span>
        <span className={cn("select-text", f.link?.external || f.link?.href.includes(":") ? "text-accent-text" : "text-fg")}>{f.value}</span>
        {f.note && <span className="ml-2 text-footnote text-fg-3">{f.note}</span>}
      </span>
    </>
  );
  const row = "flex min-h-11 items-center gap-3 px-4";
  const press = "transition-colors duration-150 active:bg-fill-2 focus-visible:bg-fill-1 [@media(hover:hover)]:hover:bg-fill-1";
  return (
    <li data-menu-id={f.id} title={f.label} className="group/fact relative before:absolute before:right-0 before:top-0 before:left-[46px] before:h-[0.5px] before:bg-separator first:before:hidden">
      {!f.link ? (
        <div className={row}>{body}</div>
      ) : f.link.href.startsWith("/") ? (
        <Link href={f.link.href} prefetch={false} className={cn(row, press)}>
          {body}
        </Link>
      ) : (
        <a href={f.link.href} target={f.link.external ? "_blank" : undefined} rel={f.link.external ? "noopener noreferrer" : undefined} className={cn(row, press)}>
          {body}
        </a>
      )}
      <IconButton
        label={`Copy ${f.label.toLowerCase()}`}
        size="sm"
        icon={<Copy />}
        onClick={() => void copyText(f.value, f.label)}
        className="absolute! top-1/2 right-3 -translate-y-1/2 opacity-0 group-hover/fact:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
      />
    </li>
  );
}

function AddDetails({ labels, onEdit }: { labels: string[]; onEdit: () => void }) {
  if (!labels.length) return null;
  return (
    <section aria-label="Add details" className="flex flex-wrap gap-2">
      {labels.map((label) => (
        <button
          key={label}
          type="button"
          onClick={onEdit}
          aria-label={`Add ${label.toLowerCase()}`}
          className="pressable hit-44 inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-hairline-strong pr-3 pl-2 text-footnote font-medium text-fg-3 hover:border-accent hover:text-accent-text"
        >
          <Plus size={14} strokeWidth={2.4} aria-hidden />
          {label}
        </button>
      ))}
    </section>
  );
}
