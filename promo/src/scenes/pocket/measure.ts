/** An element's box in screen points, measured from the layout (transform-free). */
export type Box = { x: number; y: number; w: number; h: number };
export type Anchors = Record<string, Box>;

/** Sums offsets up to `root`, so positions ignore every transform (camera, scroll). */
export function measureAnchors(root: HTMLElement): Anchors {
  const out: Anchors = {};
  root.querySelectorAll<HTMLElement>("[data-anchor]").forEach((el) => {
    let x = 0;
    let y = 0;
    let n: HTMLElement | null = el;
    while (n && n !== root) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent as HTMLElement | null;
    }
    out[el.dataset.anchor!] = { x: x + root.offsetLeft, y: y + root.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  });
  return out;
}
