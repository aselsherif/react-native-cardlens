import { describe, expect, it } from 'vitest';

import { detectCardBrand, formatCardNumber, isLuhnValid } from './card';

describe('formatCardNumber', () => {
  it('groups digits in fours', () => {
    expect(formatCardNumber('4111111111111111')).toBe('4111 1111 1111 1111');
  });

  it('is idempotent, so a formatted value plus one keystroke formats again', () => {
    const once = formatCardNumber('41111111');
    expect(formatCardNumber(once)).toBe(once);
    expect(formatCardNumber(`${once}1`)).toBe('4111 1111 1');
  });

  it('drops everything that is not a digit and caps at 19', () => {
    expect(formatCardNumber('4111-1111 abc 1111')).toBe('4111 1111 1111');
    expect(formatCardNumber('1'.repeat(25)).replace(/ /g, '')).toHaveLength(19);
  });
});

describe('detectCardBrand', () => {
  it.each([
    ['4', 'visa'],
    ['34', 'amex'],
    ['37', 'amex'],
    ['51', 'mastercard'],
    ['55', 'mastercard'],
    ['2221', 'mastercard'],
    ['2720', 'mastercard'],
    ['5555 4444', 'mastercard'],
  ])('reads %s as %s', (prefix, brand) => {
    expect(detectCardBrand(prefix)).toBe(brand);
  });

  it('stays unknown until a prefix commits', () => {
    expect(detectCardBrand('')).toBe('unknown');
    expect(detectCardBrand('2')).toBe('unknown');
    expect(detectCardBrand('222')).toBe('unknown');
    expect(detectCardBrand('2220')).toBe('unknown');
    expect(detectCardBrand('2721')).toBe('unknown');
    expect(detectCardBrand('6')).toBe('unknown');
  });
});

describe('isLuhnValid', () => {
  it('accepts the scheme test numbers', () => {
    expect(isLuhnValid('4111111111111111')).toBe(true);
    expect(isLuhnValid('5555555555554444')).toBe(true);
    expect(isLuhnValid('378282246310005')).toBe(true);
  });

  it('rejects a single wrong digit and the empty string', () => {
    expect(isLuhnValid('4111111111111112')).toBe(false);
    expect(isLuhnValid('')).toBe(false);
  });
});
