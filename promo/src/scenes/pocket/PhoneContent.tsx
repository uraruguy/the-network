import { useState, type ReactNode, type Ref } from "react";
import { PHONE_W } from "../../devices/IPhone";
import { ASK, STATS } from "../../data/demo";
import { hueFor } from "../../kit/Avatar";
import { EASE, clamp01, progress, springAt, SPRINGS, tween, typed } from "../../kit/motion";
import { AddSheet, CHIPS_Y, ChipRuler, type ChipLayout } from "../../ui/phone/AddSheet";
import { ChatScreen } from "../../ui/phone/ChatScreen";
import { GlobeScreen } from "../../ui/phone/GlobeScreen";
import { HomeScreen } from "../../ui/phone/HomeScreen";
import { HomeIndicator, Tap, TabBar } from "../../ui/phone/parts";
import { PersonScreen } from "../../ui/phone/PersonScreen";
import { CHIP_STATES, SHEET_TOP, chipLayout, chipPops, chipState, cityQueryAt, easeHue, nameAt, noteAt, panelAt, panelHeight, sheetRise } from "./adding";
import { B } from "./beats";
import { Flight, landedAt } from "./Flight";
import { CLUSTER_ANGLE, HIDE_LABELS, RAISE, arcsAt, globeRotation } from "./GlobeBreakout";
import type { Anchors } from "./measure";

/** iOS push: `from` slides 30% left and dims, `to` slides in from the right with an edge shadow. `reverse` pops. */
function Push({ t, from, to, reverse = false }: { t: number; from: ReactNode; to: ReactNode; reverse?: boolean }) {
  const a = reverse
    ? { transform: `translateX(${t * PHONE_W}px)`, boxShadow: `-12px 0 30px rgba(0,30,40,${0.18 * (1 - t)})` }
    : { transform: `translateX(${-0.3 * t * PHONE_W}px)`, filter: `brightness(${1 - 0.06 * t})` };
  const b = reverse
    ? { transform: `translateX(${-0.3 * (1 - t) * PHONE_W}px)`, filter: `brightness(${1 - 0.06 * (1 - t)})` }
    : { transform: `translateX(${(1 - t) * PHONE_W}px)`, boxShadow: `-12px 0 30px rgba(0,30,40,${0.18 * t})` };
  return (
    <>
      <div style={{ position: "absolute", inset: 0, zIndex: reverse ? 2 : 1, ...a }}>{from}</div>
      <div style={{ position: "absolute", inset: 0, zIndex: reverse ? 1 : 2, ...b }}>{to}</div>
    </>
  );
}

const PEOPLE_AFTER = STATS.people + 1;
const QUERY = "jose";

/** The phone's screen at any frame: which screen, its animation state, in-app transitions, taps. */
export function PhoneContent({ frame, personRef, personScroll, anchors }: { frame: number; personRef: Ref<HTMLDivElement>; personScroll: number; anchors: Anchors }) {
  const [layouts, setLayouts] = useState<ChipLayout[]>();
  const adding = frame >= B.addTap - 10 && frame < B.popToHome;
  const layout = layouts && adding ? chipLayout(frame, layouts) : undefined;

  const person = <PersonScreen rootRef={personRef} landed={landedAt(frame)} scrollY={personScroll} />;

  let screen: ReactNode;
  let tab = 0;
  if (frame < B.saved) {
    screen = homeBefore(frame);
  } else if (frame < B.leave + 32) {
    const t = progress(frame, B.leave + 2, 30, EASE.ios);
    screen = <Push t={t} from={homeBefore(frame)} to={person} />;
    tab = t;
  } else if (frame < B.popToHome) {
    screen = person;
    tab = 1;
  } else if (frame < B.popToHome + 28) {
    const t = progress(frame, B.popToHome, 28, EASE.ios);
    screen = <Push reverse t={t} from={person} to={homeAfter(frame)} />;
    tab = 1 - t;
  } else if (frame < B.globeSwap) {
    screen = homeAfter(frame);
  } else if (frame < B.chatSwap) {
    // Tab swaps are instant on the tap's release frame; only the pill slides.
    screen = globe(frame);
    tab = 2 * progress(frame, B.globeSwap, 16, EASE.out);
  } else {
    screen = chat(frame);
    tab = 2 + progress(frame, B.chatSwap, 14, EASE.out);
  }

  // The tab bar slides away while the globe is out of the phone, and back when it returns.
  const barOut = frame >= B.breakout && frame < B.chatSwap ? progress(frame, B.breakout, 30, EASE.in) * (1 - progress(frame, B.globeExit + 6, 24, EASE.out)) : 0;
  return (
    <>
      <ChipRuler states={CHIP_STATES} onLayout={setLayouts} />
      {screen}
      <TabBar active={tab} y={barOut * 120} press={dip(frame, B.addTap)} />
      {layout && frame < B.leave + 40 && sheet(frame, layout)}
      {layout && <Flight frame={frame} layout={layout} anchors={anchors} />}
      <HomeIndicator />
      {layout && <SheetTaps frame={frame} layout={layout} />}
      <Tap x={44} y={442} t={frame - B.dueTap} hold={8} />
      <Tap x={355} y={809} t={frame - B.addTap} hold={6} />
      <Tap x={150} y={197} t={frame - B.searchTap} hold={6} />
      <Tap x={201} y={809} t={frame - B.globeTap} hold={B.globeSwap - B.globeTap} />
      <Tap x={274} y={809} t={frame - B.chatTap} hold={B.chatSwap - B.chatTap} />
      <Tap x={360} y={730} t={frame - B.askSend} hold={5} />
    </>
  );
}

/** A control pressed at `at`: dips in and springs back. */
const dip = (frame: number, at: number) => progress(frame, at, 4) * (1 - progress(frame, at + 6, 14));

const homeBefore = (frame: number) => (
  <HomeScreen
    done={progress(frame, B.dueDone, 22, EASE.out)}
    fold={progress(frame, B.dueFold, 18, EASE.inOut)}
    toast={springAt(frame, B.toast, SPRINGS.snappy) * (1 - progress(frame, B.toastOut, 14, EASE.in))}
  />
);

function homeAfter(frame: number) {
  const n = B.typeAt.filter((f) => frame >= f).length;
  return (
    <HomeScreen
      people={PEOPLE_AFTER}
      added
      fold={1}
      frame={frame}
      focused={progress(frame, B.searchTap + 3, 10)}
      searching={progress(frame, B.typeAt[0], 22, EASE.ios)}
      query={QUERY.slice(0, n)}
      prevQuery={QUERY.slice(0, Math.max(0, n - 1))}
      k={n ? progress(frame, B.typeAt[n - 1]!, 14, EASE.out) : 1}
    />
  );
}

function sheet(frame: number, layout: ChipLayout) {
  const name = nameAt(frame);
  const { panel, panelIn } = panelAt(frame);
  const open = chipState(frame).open;
  const up = springAt(frame, B.sheet, SPRINGS.sheet);
  return (
    <AddSheet
      frame={frame}
      dim={up * (1 - progress(frame, B.leave - 2, 18, EASE.out))}
      up={up * (1 - progress(frame, B.leave, 24, EASE.in))}
      name={name}
      hue={easeHue(frame, hueFor)}
      letters={progress(frame, B.typeName + 2, 12)}
      note={noteAt(frame)}
      caret={open ?? (frame < B.typeNote - 4 ? "name" : frame < B.cityTap ? "note" : undefined)}
      state={chipState(frame)}
      layout={layout}
      pops={chipPops(frame)}
      panelH={panelHeight(frame)}
      panel={panel}
      panelIn={panelIn}
      cityQuery={cityQueryAt(frame)}
      suggest={progress(frame, B.suggest, 10) * (1 - progress(frame, B.cityPick + 4, 8, EASE.in))}
      done={progress(frame, B.saved, 12, EASE.out)}
      press={dip(frame, B.save)}
      flown={frame >= B.leave}
    />
  );
}

/** The touches on the sheet follow the control they press, wherever the layout has moved it. */
function SheetTaps({ frame, layout }: { frame: number; layout: ChipLayout }) {
  const top = SHEET_TOP - sheetRise(frame);
  const chip = (id: "city" | "met" | "followUp") => {
    const r = layout.rects[id];
    return { x: r.x + r.w / 2, y: top + CHIPS_Y + r.y + 18 };
  };
  return (
    <>
      <Tap {...chip("city")} t={frame - B.cityTap} hold={5} />
      <Tap x={130} y={688} t={frame - B.cityPick} hold={5} />
      <Tap {...chip("met")} t={frame - B.metTap} hold={5} />
      <Tap {...chip("followUp")} t={frame - B.followTap} hold={5} />
      <Tap x={258} y={top + CHIPS_Y + 108} t={frame - B.followPick} hold={5} />
      <Tap x={347} y={top + CHIPS_Y + 72} t={frame - B.editorDone} hold={5} />
      <Tap x={357} y={top + 38} t={frame - B.save} hold={4} />
    </>
  );
}

function globe(frame: number) {
  return (
    <GlobeScreen
      people={PEOPLE_AFTER}
      rotate={globeRotation(frame)}
      reveal={progress(frame, B.globeSwap + 4, 40, EASE.out)}
      globeHidden={frame >= B.breakout && frame < B.globeBack}
      globeOpacity={frame >= B.globeBack ? progress(frame, B.globeBack, B.globeHome - B.globeBack, (q) => q) : 1}
      chromeOut={progress(frame, B.breakout - 8, 24, EASE.in) * (1 - progress(frame, B.globeExit + 4, 24, EASE.out))}
      arcs={arcsAt(frame)}
      clusterAngle={CLUSTER_ANGLE}
      raise={RAISE}
      hideLabels={HIDE_LABELS}
    />
  );
}

function chat(frame: number) {
  const p1 = B.askSent + 12;
  const p2 = B.askSent + 24;
  const pills = [
    { label: "Searching people", doneLabel: "Searched people", detail: "3 people", t: clamp01((frame - p1) / 8), done: frame >= p1 + 28 },
    { label: "Reading notes", doneLabel: "Read notes", detail: "4 notes", t: clamp01((frame - p2) / 8), done: frame >= p2 + 28 },
  ];
  return (
    <ChatScreen
      frame={frame}
      draft={frame < B.askSent ? typed(ASK.question, frame, B.askType, 52) : ""}
      caret={frame < B.askSent}
      sent={springAt(frame, B.askSent, SPRINGS.snappy)}
      tools={frame >= p1 ? pills : []}
      answer={progress(frame, B.answer, 18, EASE.inOut)}
      chars={Math.floor(Math.max(0, frame - B.answer - 2) * 1.8)}
      rows={tween(frame, [B.answer + 18, B.answer + 54], [0, 3], (t) => t)}
    />
  );
}
