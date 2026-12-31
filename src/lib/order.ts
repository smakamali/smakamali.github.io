/** Astro does not promise the order of a collection, so lists sorted by hand follow their JSON file. */
export const inFileOrder = <T extends { id: string }>(entries: T[], file: { id: string }[]): T[] =>
  file.map(({ id }) => entries.find((e) => e.id === id)!);
