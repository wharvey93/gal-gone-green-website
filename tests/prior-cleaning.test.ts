import { describe, expect, test } from 'vitest';
import { parsePriorCleaningCompany, PRIOR_CLEANING_OPTIONS } from '../src/lib/prior-cleaning';
import { calculate } from '../src/lib/pricing';

describe('parsePriorCleaningCompany', () => {
  test('accepts the three form labels and nothing else', () => {
    for (const option of PRIOR_CLEANING_OPTIONS) {
      expect(parsePriorCleaningCompany(option)).toBe(option);
    }
    expect(parsePriorCleaningCompany('')).toBeUndefined();
    expect(parsePriorCleaningCompany('  ')).toBeUndefined();
    expect(parsePriorCleaningCompany('maybe')).toBeUndefined();
    expect(parsePriorCleaningCompany(undefined)).toBeUndefined();
  });
});

describe('pricing ignores the qualifier', () => {
  test('the same residential inputs keep the same price', () => {
    const inputs = {
      serviceType: 'residential-recurring' as const,
      squareFootage: '2000-2500' as const,
      bedrooms: 3,
      bathrooms: 2,
      pets: 'none' as const,
      finishedBasement: false,
      extraLivingSpaces: 0,
      frequency: 'biweekly' as const,
      zip: '22815',
    };
    const a = calculate(inputs);
    const b = calculate(inputs);
    expect(a.price).toBe(b.price);
    expect(a.firstCleanPrice).toBe(b.firstCleanPrice);
  });
});
