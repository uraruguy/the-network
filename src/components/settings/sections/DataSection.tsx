"use client";
import { Download, FileUp, Trash2 } from "lucide-react";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { toast } from "@/components/ui/Toast";
import { useStats } from "@/lib/queries/misc";
import { useTaxonomy } from "@/lib/queries/taxonomy";
import { BackupGroup } from "../BackupGroup";
import { SectionPage } from "../SettingsShell";

function download() {
  // A plain navigation keeps the browser's own download UI (and works for large exports).
  const a = document.createElement("a");
  a.href = "/api/export";
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast({ title: "Preparing your export…", description: "The JSON file downloads in a moment." });
}

export function DataSection() {
  const { data: stats } = useStats();
  const { data: taxonomy } = useTaxonomy();
  return (
    <SectionPage id="data">
      <InsetGroup header="In your network">
        <ListRow label="People" value={stats?.people.toLocaleString("en") ?? "–"} />
        <ListRow label="Cities" value={stats?.cities.toLocaleString("en") ?? "–"} />
        <ListRow label="Categories · activities · tags" value={taxonomy ? `${taxonomy.categories.length} · ${taxonomy.activities.length} · ${taxonomy.tags.length}` : "–"} />
      </InsetGroup>

      <BackupGroup />

      <InsetGroup header="Export" footer="One JSON file with people, notes, reminders, categories, activities, tags and places.">
        <ListRow icon={<Download />} iconColor="var(--palette-teal)" label="Export everything" onClick={download} chevron />
      </InsetGroup>

      <InsetGroup header="Import" footer="Bring in Apple Notes exports or pasted text; you review every person before anything is saved.">
        <ListRow icon={<FileUp />} iconColor="var(--palette-sky)" label="Import notes" href="/import" />
      </InsetGroup>

      <InsetGroup header="Removed people" footer="They stay here with their notes and follow-ups until you restore them. Nothing is erased.">
        <ListRow icon={<Trash2 />} iconColor="var(--palette-coral)" label="Recently deleted" href="/people/deleted" />
      </InsetGroup>
    </SectionPage>
  );
}
