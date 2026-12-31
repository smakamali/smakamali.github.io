export const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
export const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(selector)];
export const button = (e: Event): HTMLButtonElement | null => (e.target as Element).closest('button');

/** Makes sure a linked item can be seen: clears the publication filters and opens closed roles. */
export function reveal(id: string): HTMLElement | null {
  const target = document.getElementById(id);
  if (!target) return null;
  if (target.hidden) dispatchEvent(new Event('site:show-all-papers'));
  if (target instanceof HTMLDetailsElement) target.open = true;
  return target;
}
