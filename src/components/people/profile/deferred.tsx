"use client";
import { cloneElement, Suspense, useState, type ReactElement, type ReactNode, type SyntheticEvent } from "react";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { Menu, type MenuItem, type MenuProps } from "@/components/ui/Menu";
import { Mounted } from "@/lib/mounted";

/**
 * Mounts a (lazy) sheet the first time it opens, closed for one commit so it still slides in, and
 * keeps it for the exit animation and the next time. Closed sheets are most of a page's mount cost.
 */
export function WhenOpened({ open, children }: { open: boolean; children: (open: boolean) => ReactNode }) {
  const [used, setUsed] = useState(open);
  const [ready, setReady] = useState(false);
  if (open && !used) setUsed(true);
  if (!used) return null;
  return (
    <Suspense fallback={null}>
      {children(ready && open)}
      <Mounted onMount={() => setReady(true)} />
    </Suspense>
  );
}

type Pressable = { onClick?: () => void; "aria-haspopup"?: "menu" };

/** A `Menu` that is only its trigger until the first press. */
export function DeferredMenu({ trigger, ...menu }: Omit<MenuProps, "open" | "onOpenChange" | "trigger"> & { trigger: ReactElement<Pressable> }) {
  const [used, setUsed] = useState(false);
  const [open, setOpen] = useState(false);
  if (!used) return cloneElement(trigger, { onClick: () => setUsed(true), "aria-haspopup": "menu" });
  return (
    <>
      <Menu {...menu} trigger={trigger} open={open} onOpenChange={setOpen} />
      <Mounted onMount={() => setOpen(true)} />
    </>
  );
}

/** One context menu for a whole list: rows carry `data-menu-id`, `menu` says what each offers. */
export function TargetMenu({ menu, children, className }: { menu: (id: string) => { title: string; items: MenuItem[] } | null; children: ReactNode; className?: string }) {
  const [id, setId] = useState<string | null>(null);
  const target = id ? menu(id) : null;
  const aim = (e: SyntheticEvent) => {
    const row = (e.target as Element).closest<HTMLElement>("[data-menu-id]");
    if (row) setId(row.dataset.menuId!);
    else e.stopPropagation();
  };
  return (
    <ContextMenu title={target?.title} items={target?.items ?? []} className={className}>
      <div onContextMenuCapture={aim} onTouchStartCapture={aim}>
        {children}
      </div>
    </ContextMenu>
  );
}
