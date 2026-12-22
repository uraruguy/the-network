/**
 * "Search" from anywhere (⌘K, the sidebar, tapping Home while on Home): the most recently mounted
 * target answers. The shell registers the palette; Home registers its own search field on top.
 */
type Target = () => void;
const targets: Target[] = [];

export const openSearch = () => targets.at(-1)?.();

export function registerSearch(target: Target): () => void {
  targets.push(target);
  return () => void targets.splice(targets.indexOf(target), 1);
}
