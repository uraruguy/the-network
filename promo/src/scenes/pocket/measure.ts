import { offsetIn } from "../../kit/offset";

/** An element's box in screen points, measured from the layout (transform-free). */
export type Box = { x: number; y: number; w: number; h: number };
export type Anchors = Record<string, Box>;

export function measureAnchors(root: HTMLElement): Anchors {
  const out: Anchors = {};
  root.querySelectorAll<HTMLElement>("[data-anchor]").forEach((el) => {
    const { x, y } = offsetIn(el, root);
    out[el.dataset.anchor!] = { x: x + root.offsetLeft, y: y + root.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  });
  return out;
}
