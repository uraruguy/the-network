"use client";
import "./profile/profile.css";
import { Bell, ClipboardPaste, Merge, MoreHorizontal, Pencil, Trash2, UserRoundSearch } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { lazy, useDeferredValue, useEffect, useEffectEvent, useRef, useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { FollowUpHistory } from "@/components/followups/FollowUpHistory";
import { primeKeyboard } from "@/components/notes/keyboard";
import { PersonNotesSection } from "@/components/notes/PersonNotesSection";
import { ToMeetCard } from "@/components/to-meet/ToMeetCard";
import { useApproachActions } from "@/components/to-meet/useApproachActions";
import { PersonBodySkeleton, PersonSkeleton } from "@/components/skeletons/PersonSkeleton";
import { confirm } from "@/components/ui/confirm";
import { IconButton } from "@/components/ui/IconButton";
import { LoadError } from "@/components/ui/LoadError";
import type { MenuItem } from "@/components/ui/Menu";
import { toast } from "@/components/ui/Toast";
import { useOnIdle } from "@/lib/idle";
import { useCacheReady } from "@/lib/offline/useCacheReady";
import { useLoad } from "@/lib/offline/useLoad";
import { cameBack } from "@/lib/navigation";
import { listReturnHref } from "@/lib/people/list-memory";
import { useRecordVisit } from "@/lib/people/recent";
import { useNewNote } from "@/lib/queries/notes";
import { useCategories, usePersonProfile, usePersonWrites } from "@/lib/queries/people";
import { contactLinks } from "./contact";
import { WhenOpened } from "@/components/ui/WhenOpened";
import { DeferredMenu } from "./profile/deferred";
import { Details } from "./profile/Details";
import { Dock } from "./profile/Dock";
import { FollowUps } from "./profile/FollowUps";
import { Hero, type Head } from "./profile/Hero";
import { ProfileBar } from "./profile/ProfileBar";
import { RemovedPerson } from "./RemovedPerson";

// Each sheet is its own chunk, fetched when the page is idle and mounted when it first opens.
const loadEdit = () => import("./PersonSheet");
const loadFollowUp = () => import("@/components/followups/FollowUpSheet");
const loadDone = () => import("@/components/followups/DoneSheet");
const loadMerge = () => import("./MergePersonSheet");
const loadImport = () => import("@/components/import/QuickImportSheet");
const EditPersonSheet = lazy(() => loadEdit().then((m) => ({ default: m.EditPersonSheet })));
const FollowUpSheet = lazy(() => loadFollowUp().then((m) => ({ default: m.FollowUpSheet })));
const MergePersonSheet = lazy(() => loadMerge().then((m) => ({ default: m.MergePersonSheet })));
const QuickImportSheet = lazy(() => loadImport().then((m) => ({ default: m.QuickImportSheet })));

type SheetName = "edit" | "followUp" | "import" | "merge";

/**
 * A person's profile: who they are at a glance, then what you wrote and what's next, with the
 * details alongside (below, on phones). Renders instantly from the cached index row while the full
 * detail loads; every action is optimistic.
 */
export function PersonDetail({ id }: { id: string }) {
  const router = useRouter();
  const deepLink = useSearchParams().get("reminder") === "1";
  const writes = usePersonWrites();
  const startNote = useNewNote();
  useRecordVisit(id);
  const profile = usePersonProfile(id);
  const { person, preview } = profile;
  const load = useLoad(profile);
  const { data: categories } = useCategories();
  // Opening someone shows the hero at once and their notes and details a moment later, so the tap
  // never waits for the whole page. Going back needs the full height for the scroll position.
  const [whole] = useState(cameBack);
  const showBody = useDeferredValue(!!person, whole && !!person);
  const [sheet, setSheet] = useState<SheetName | null>(deepLink ? "followUp" : null);
  const heading = useRef<HTMLHeadingElement>(null);
  const approach = useApproachActions();

  // ?reminder=1 (deep link from elsewhere) opens the follow-up sheet once; drop it from the URL.
  useEffect(() => {
    if (deepLink) router.replace(`/people/${id}`, { scroll: false });
  }, [deepLink, id, router]);

  useOnIdle(() => [loadFollowUp, loadDone, loadEdit, loadMerge, loadImport].forEach((load) => load().catch(() => {})));

  const edit = () => person && setSheet("edit");
  useEditShortcut(edit);

  // Cached data only once it may render (after hydration and the IndexedDB restore — see
  // useCacheReady): the server never has it, so the first render must match its skeleton. On
  // client navigations this is true immediately, so the hero (and the avatar morph) is there.
  const cacheReady = useCacheReady();
  const head: Head | undefined = cacheReady ? (person ?? preview) : undefined;
  const back = () => (window.history.length > 1 ? router.back() : router.push("/people"));

  if (load.missing || (!head && load.failed)) {
    return (
      <div>
        <ProfileBar onBack={back} />
        {load.missing ? (
          <RemovedPerson id={id} onRestored={() => router.replace(`/people/${id}`, { scroll: false })} onAll={() => router.push(listReturnHref())} />
        ) : (
          <LoadError what="this person" load={load} />
        )}
      </div>
    );
  }
  if (!head) return <PersonSkeleton />;

  const name = head.displayName;
  const links = person && contactLinks(person);
  const toMeet = head.stage === "to_meet";
  const toggle = (which: SheetName) => (open: boolean) => setSheet((s) => (open ? which : s === which ? null : s));

  // Same path as every "New note": a local draft first (opens offline too), caret in it.
  const newNote = () => {
    primeKeyboard();
    startNote(id);
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Remove ${name}?`,
      message: "Their notes and follow-ups go with them. You can undo right after.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    writes.remove(id);
    // Back to the list you came from (same filters), at the same spot (list-memory restores it).
    router.replace(toMeet ? "/to-meet" : listReturnHref(), { scroll: false });
    toast.undo(
      `${name} removed`,
      () => {
        writes.restore(id).catch(() => {});
        router.push(`/people/${id}`);
      },
      { description: "They’re in Recently deleted." },
    );
  };

  const moveToMeet = async () => {
    const ok = await confirm({
      title: `Move ${name} to To meet?`,
      message: "They leave your network, the globe and your counts until you mark that you’ve met. Notes and follow-ups stay.",
      confirmLabel: "Move",
    });
    if (ok) writes.unmeet(id);
  };

  const moreItems: MenuItem[] = [
    { label: "Edit", icon: <Pencil />, onSelect: edit, shortcut: "E" },
    { label: "Add follow-up", icon: <Bell />, onSelect: () => setSheet("followUp") },
    { label: "Paste from Apple Notes", icon: <ClipboardPaste />, onSelect: () => setSheet("import") },
    { label: "Merge with…", icon: <Merge />, onSelect: () => setSheet("merge") },
    ...(toMeet ? [] : [{ label: "Haven’t met yet", icon: <UserRoundSearch />, onSelect: () => void moveToMeet() }]),
    "separator",
    { label: toMeet ? "Remove" : "Remove from Network", icon: <Trash2 />, destructive: true, onSelect: () => void remove() },
  ];

  return (
    <div className="profile relative isolate mx-auto max-lg:max-w-2xl">
      <ProfileBar onBack={back} person={head} heading={heading}>
        <GlassButton variant="plain" size="sm" onClick={edit}>
          Edit
        </GlassButton>
        <DeferredMenu title={name} items={moreItems} trigger={<IconButton label="More" variant="plain" icon={<MoreHorizontal strokeWidth={2.2} />} disabled={!person} />} />
      </ProfileBar>
      <Hero head={head} categories={person?.categories ?? (categories ?? []).filter((c) => head.categoryIds.includes(c.id))} ref={heading} />
      <Dock personId={id} name={name} links={links} onNote={newNote} onFollowUp={() => (toMeet && person ? approach.actions.date(person) : setSheet("followUp"))} onEdit={edit} />

      <div className="profile-body">
        {person && showBody ? (
          <>
            <div className="min-w-0">
              {toMeet && <ToMeetCard person={person} actions={approach.actions} />}
              <FollowUps person={person} />
              <PersonNotesSection personId={id} personName={name} />
              <FollowUpHistory person={person} className="mt-8" />
            </div>
            <Details person={person} links={links!} onEdit={edit} />
          </>
        ) : load.failed ? (
          <LoadError compact what="notes and details" load={load} />
        ) : (
          <PersonBodySkeleton followUp={!!head.nextFollowupAt} />
        )}
      </div>

      {person && <WhenOpened open={sheet === "edit"}>{(open) => <EditPersonSheet person={person} open={open} onClose={() => toggle("edit")(false)} />}</WhenOpened>}
      <WhenOpened open={sheet === "followUp"}>{(open) => <FollowUpSheet open={open} onOpenChange={toggle("followUp")} personId={id} personName={name} toMeet={toMeet} />}</WhenOpened>
      <WhenOpened open={sheet === "import"}>{(open) => <QuickImportSheet open={open} onOpenChange={toggle("import")} personId={id} personName={name} />}</WhenOpened>
      <WhenOpened open={sheet === "merge"}>
        {(open) => (
          <MergePersonSheet
            open={open}
            onOpenChange={toggle("merge")}
            person={{ ...head, createdAt: person?.createdAt ?? preview?.createdAt }}
            // Kept the other card: this page's person is gone, so continue on theirs.
            onMerged={(kept) => kept.id !== id && router.replace(`/people/${kept.id}`)}
          />
        )}
      </WhenOpened>
      {approach.sheets}
    </div>
  );
}

/** "E" opens Edit (desktop), when nothing else has focus. */
function useEditShortcut(onEdit: () => void) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== "e" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented) return;
    const t = (document.activeElement ?? e.target) as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest("[role=dialog],[role=menu],[role=listbox]"))) return;
    e.preventDefault();
    onEdit();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
