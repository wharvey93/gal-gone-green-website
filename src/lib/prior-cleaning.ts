// Optional /quote qualifier: "Have you had a cleaning company before?"
// Never used in pricing. Empty or unknown values are dropped so a blank
// answer cannot block submit.

export const PRIOR_CLEANING_OPTIONS = [
  'Yes, regularly',
  'Yes, once or twice',
  'No, this would be my first',
] as const;

export type PriorCleaningCompany = (typeof PRIOR_CLEANING_OPTIONS)[number];

export function parsePriorCleaningCompany(value: unknown): PriorCleaningCompany | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return (PRIOR_CLEANING_OPTIONS as readonly string[]).includes(trimmed)
    ? (trimmed as PriorCleaningCompany)
    : undefined;
}
