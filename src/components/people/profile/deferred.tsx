"use client";
import { cloneElement, useState, type ReactElement, type ReactNode, type SyntheticEvent } from "react";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { Menu, type MenuItem, type MenuProps } from "@/components/ui/Menu";
import { Mounted } from "@/lib/mounted";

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
