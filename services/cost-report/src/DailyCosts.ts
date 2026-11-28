/** date (YYYY-MM-DD) -> project tag value ('' when untagged) -> service -> cost */
export type DailyCosts = Record<string, Record<string, Record<string, number>>>;
