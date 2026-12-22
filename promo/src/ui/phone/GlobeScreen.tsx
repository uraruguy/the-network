import { ChevronDown, Globe2, House, Info, Minus, Plus, Route, Search, Share2, type LucideIcon } from "lucide-react";
import { Fragment } from "react";
import { STATS } from "../../data/demo";
import { Globe, type GlobeArc } from "../common/Globe";
import { PAGE_PB, SAT, Screen } from "./parts";
import { PHONE_W } from "../../devices/IPhone";

/** Where the in-phone globe sits (screen pt), so a scene can lift it out of the phone exactly. */
export const PHONE_GLOBE = { cx: PHONE_W / 2, cy: 512, r: 218 };

type GlobeScreenProps = {
  people?: number;
  rotate: [number, number];
  reveal?: number;
  /** Hide the in-phone globe (a canvas-level globe has taken its place). */
  globeHidden?: boolean;
  /** Fades the in-phone globe in while the canvas globe fades out over it. */
  globeOpacity?: number;
  /** 0→1: the map chrome fades away (the globe is about to break out). */
  chromeOut?: number;
  /** Shared with the canvas globe so both cluster identically (arc destinations seed clusters). */
  arcs?: GlobeArc[];
  clusterAngle?: number;
  raise?: string[];
  hideLabels?: string[];
};

/** The Globe tab on a phone (GlobeView: MapHeader, ViewSwitch, map FilterBar, controls). */
export function GlobeScreen({ people = STATS.people, rotate, reveal = 1, globeHidden = false, globeOpacity = 1, chromeOut = 0, arcs, clusterAngle, raise, hideLabels }: GlobeScreenProps) {
  const c = 1 - chromeOut;
  return (
    <Screen style={{ background: "var(--bg)" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 80% at 50% 45%, var(--bg) 0%, var(--bg-2) 100%)" }} />
      {!globeHidden && (
        <Globe style={{ opacity: globeOpacity }} width={402} height={874} radius={PHONE_GLOBE.r} center={[PHONE_GLOBE.cx, PHONE_GLOBE.cy]} rotate={rotate} theme="light" reveal={reveal} labels uiScale={0.92} atmosphere={0.7} arcs={arcs} clusterAngle={clusterAngle} raise={raise} hideLabels={hideLabels} />
      )}
      <div className="absolute inset-x-0 top-0 z-10 px-3" style={{ paddingTop: SAT + 10 - 24, opacity: c, transform: `translateY(${-14 * chromeOut}px)` }}>
        <div className="flex items-start justify-between gap-2">
          <div className="glass-map specular min-w-0 rounded-lg px-4 py-2">
            <h1 className="text-title3 leading-tight text-fg">Globe</h1>
            <p className="truncate text-footnote text-fg-2 tabular-nums">
              {people} people · {STATS.cities} cities
            </p>
          </div>
          <div className="glass-map specular flex rounded-full p-1">
            <span className="grid h-9 w-11 place-items-center rounded-full bg-[var(--segment-thumb)] text-fg shadow-e1">
              <Globe2 size={18} />
            </span>
            <span className="grid h-9 w-11 place-items-center rounded-full text-fg-2">
              <Share2 size={18} />
            </span>
          </div>
        </div>
        <div className="mt-2">
          <div className="glass-map flex w-full min-w-0 flex-col gap-2 rounded-lg p-2">
            <div className="relative flex h-9 w-full items-center rounded-sm bg-fill-2">
              <Search size={17} strokeWidth={2.2} className="absolute left-3 text-fg-3" />
              <span className="pl-[38px] text-body text-fg-3">Search people</span>
            </div>
            <div className="flex gap-1.5 overflow-hidden">
              {["Category", "Warmth", "Activities", "Tags"].map((l) => (
                <span key={l} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-fill-2 px-3 text-footnote font-medium text-fg-2">
                  {l}
                  <ChevronDown size={14} strokeWidth={2.6} className="-mr-0.5 opacity-70" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute right-3 z-10 flex flex-col gap-2.5" style={{ bottom: PAGE_PB + 6, opacity: c }}>
        <Capsule icons={[Plus, Minus]} />
        <Capsule icons={[House, Globe2, Route]} />
      </div>
      <div className="glass-map absolute left-3 z-10 inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-caption2 text-fg-3" style={{ bottom: PAGE_PB + 6, opacity: c }}>
        <Info size={13} /> OpenFreeMap © OpenMapTiles
      </div>
    </Screen>
  );
}

function Capsule({ icons }: { icons: LucideIcon[] }) {
  return (
    <div className="glass-map specular flex flex-col items-center rounded-full p-0.5">
      {icons.map((Icon, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="h-[0.5px] w-6 bg-separator" />}
          <span className="grid size-11 place-items-center text-fg-2">
            <Icon size={20} />
          </span>
        </Fragment>
      ))}
    </div>
  );
}
