// Excerpt from Loremapper src/model/rivers.ts. See ../LICENSE.
/** The old cartographic width: kept for small generated maps and sources saved before physical widths. */
export function cartographicWidthForFlow(q: number, cellKm: number): number {
  return Math.max((0.0045 * Math.sqrt(Math.max(0, q))) / cellKm, 0.3 + 0.4 * Math.pow(Math.max(0, q) / 100, 0.35));
}
