export interface Guide {
  source: string | string[];
  ref: string | string[];
  summary: string;
  points: string[];
  example: string;
  /** One original summary for each topic in the corresponding syllabus chapter. */
  notes: string[];
}
export const guide = (source: string | string[], ref: string | string[], summary: string, points: string[], example: string, notes: string[]): Guide =>
  ({ source, ref, summary, points, example, notes });
