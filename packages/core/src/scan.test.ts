import { describe, expect, it } from 'vitest';

import {
  assembledNumber,
  type CardRead,
  type CardScanTally,
  cardScanPhase,
  EMPTY_CARD_SCAN_TALLY,
  GRACE_FRAMES,
  GROUP_VOTES,
  NUMBER_VOTES,
  readCardText,
  settledCardScan,
  tallyCardScan,
  withDetectedNumber,
} from './scan';

const VISA = '4242424242424242';
const AMEX = '378282246310005';
/** Luhn-valid, but no scheme this app knows (a Discover test number). */
const UNKNOWN_SCHEME = '6011111111111117';

describe('readCardText — number', () => {
  it('reads a number printed in groups on one line', () => {
    expect(readCardText(['4242 4242 4242 4242']).number).toBe(VISA);
  });

  it('reads an Amex number in its 4-6-5 groups', () => {
    expect(readCardText(['3782 822463 10005']).number).toBe(AMEX);
  });

  it('joins groups the scanner returned as separate lines', () => {
    expect(readCardText(['4242', '4242', '4242', '4242']).number).toBe(VISA);
  });

  it('finds the number inside a longer run of digits on the same line', () => {
    expect(readCardText(['4242 4242 4242 4242 12']).number).toBe(VISA);
  });

  it('turns lookalike letters back into digits inside a digit group', () => {
    expect(readCardText(['4242 4Z4Z 4242 4Z4Z']).number).toBe(VISA);
    expect(readCardText(['424Z 4242 4242 4242']).number).toBe(VISA);
  });

  it('joins groups ML Kit separates with several spaces', () => {
    expect(readCardText(['4242  4242   4242  4242']).number).toBe(VISA);
  });

  it('joins groups separated by a dot', () => {
    expect(readCardText(['4242.4242.4242.4242']).number).toBe(VISA);
  });

  it('joins lines that each hold more than one group with wide gaps', () => {
    expect(readCardText(['4242  4242', '4242  4242']).number).toBe(VISA);
  });

  it('turns the letters ML Kit reads for embossed 4, 7, 9 and 0 back into digits', () => {
    expect(readCardText(['A111 1111 1111 1111']).number).toBe('4111111111111111');
    expect(readCardText(['5555 5555 5555 4A44']).number).toBe('5555555555554444');
    expect(readCardText(['4UU0 0566 5566 5556']).number).toBe('4000056655665556');
    // Luhn-valid Visa-range numbers made up to carry a 7 and a 9.
    expect(readCardText(['4T00 0000 0000 0005']).number).toBe('4700000000000005');
    expect(readCardText(['4g00 0000 0000 0003']).number).toBe('4900000000000003');
  });

  it('does not touch a group that is all letters, even beside digits', () => {
    // "AAAA" has no digit, so it is a word, and the run is three groups long.
    expect(readCardText(['5555 5555 5555 AAAA']).number).toBeUndefined();
  });

  it('leaves a word with no digit in it alone', () => {
    expect(readCardText(['VALID THRU', 'GOLD']).number).toBeUndefined();
  });

  it('rejects a run that fails Luhn', () => {
    expect(readCardText(['4242 4242 4242 4243']).number).toBeUndefined();
  });

  it('rejects a Luhn-valid run that is too short to be a card number', () => {
    // 12 digits, Luhn-valid.
    expect(readCardText(['4242 4242 4242']).number).toBeUndefined();
  });

  it('prefers a number with a known scheme over one without', () => {
    expect(readCardText([UNKNOWN_SCHEME, '4242 4242 4242 4242']).number).toBe(VISA);
  });

  it('falls back to a Luhn-valid number of no known scheme', () => {
    expect(readCardText([UNKNOWN_SCHEME]).number).toBe(UNKNOWN_SCHEME);
  });

  it('leaves the number out when no line has one', () => {
    expect(readCardText(['ALI HASSAN', 'VALID THRU 12/27'])).not.toHaveProperty('number');
  });
});

describe('readCardText — expiry', () => {
  it('reads MM/YY', () => {
    expect(readCardText(['VALID THRU 08/29']).expiry).toBe('08/29');
  });

  it('reads MM/YYYY as MM/YY', () => {
    expect(readCardText(['08/2029']).expiry).toBe('08/29');
  });

  it('reads a dash and spaces around the separator', () => {
    expect(readCardText(['08 - 29']).expiry).toBe('08/29');
  });

  it('reads an expiry whose leading zero came back as the letter O', () => {
    expect(readCardText(['O8/29']).expiry).toBe('08/29');
  });

  it('takes the later of two dates, so VALID FROM is not the expiry', () => {
    expect(readCardText(['VALID FROM 01/22  VALID THRU 01/27']).expiry).toBe('01/27');
    expect(readCardText(['01/27', '01/22']).expiry).toBe('01/27');
  });

  it('ignores a month that cannot exist', () => {
    expect(readCardText(['13/27']).expiry).toBeUndefined();
  });

  it('does not read a slice of a dashed card number as a date', () => {
    expect(readCardText(['1012-3456-7890-1234']).expiry).toBeUndefined();
  });
});

describe('readCardText — holder name', () => {
  it('reads an upper-case name of two to four words', () => {
    expect(readCardText(['AHMED M ELSHERIF']).holderName).toBe('AHMED M ELSHERIF');
  });

  it('keeps the punctuation names carry', () => {
    expect(readCardText(["SARA O'NEIL-SMITH"]).holderName).toBe("SARA O'NEIL-SMITH");
  });

  it('skips lines made of card words, like the scheme or the tier', () => {
    expect(readCardText(['VISA PLATINUM', 'VALID THRU', 'WORLD ELITE'])).not.toHaveProperty(
      'holderName',
    );
  });

  it('skips a single word, which is a bank or a scheme, not a name', () => {
    expect(readCardText(['EMIRATESNBD']).holderName).toBeUndefined();
  });

  it('skips mixed-case lines, which are slogans and bank names', () => {
    expect(readCardText(['Bank of Example']).holderName).toBeUndefined();
  });

  it('skips a line longer than an embossed name can be', () => {
    expect(readCardText(['ABCDEFGHIJ KLMNOPQRST UVWXYZ']).holderName).toBeUndefined();
  });

  it('takes the last name-like line, since names sit below the issuer', () => {
    expect(readCardText(['ACME FINANCE', '4242 4242 4242 4242', 'NOOR AL SAYED']).holderName).toBe(
      'NOOR AL SAYED',
    );
  });
});

describe('readCardText — a whole card', () => {
  it('reads every field from a typical front', () => {
    expect(
      readCardText(['ACME', '4242 4242 4242 4242', 'VALID THRU 08/29', 'NOOR AL SAYED', 'VISA']),
    ).toEqual({
      number: VISA,
      expiry: '08/29',
      holderName: 'NOOR AL SAYED',
      seesCard: true,
      numberGroups: ['4242', '4242', '4242', '4242'],
    });
  });

  it('reads nothing from a frame with no card in it', () => {
    expect(readCardText(['Hello', 'world'])).toEqual({});
  });
});

describe('readCardText — seesCard', () => {
  // Lines an Android phone's ML Kit returned for an embossed Visa: the number
  // is there but mangled, so no valid number can be made of it.
  const MISREAD_FRONT = ['HSBC', 'Cashback', 'Credit', '2635582 0283S', 'VALID', '08/30', 'THRU►'];

  it('sees a card in a frame whose number is misread, with no number read', () => {
    const read = readCardText(MISREAD_FRONT);
    expect(read.number).toBeUndefined();
    expect(read.seesCard).toBe(true);
  });

  it('sees a card from a long digit run alone', () => {
    expect(readCardText(['4263 558 02s5']).seesCard).toBe(true);
  });

  it('sees a card from an expiry alone', () => {
    expect(readCardText(['VALID THRU 08/30']).seesCard).toBe(true);
  });

  it('does not see a card in a digit run shorter than half a number', () => {
    expect(readCardText(['Call 1234 567']).seesCard).toBeUndefined();
  });

  it('does not see a card in a name alone', () => {
    expect(readCardText(['NOOR AL SAYED']).seesCard).toBeUndefined();
  });
});

/** Feed the same read `times` times. */
function feed(tally: CardScanTally, read: CardRead, times: number): CardScanTally {
  let next = tally;
  for (let i = 0; i < times; i += 1) next = tallyCardScan(next, read);
  return next;
}

const FULL_READ: CardRead = { number: VISA, expiry: '08/29', holderName: 'NOOR AL SAYED' };

describe('tallyCardScan / settledCardScan', () => {
  it('keeps scanning until the number has been read enough times', () => {
    const tally = feed(EMPTY_CARD_SCAN_TALLY, FULL_READ, NUMBER_VOTES - 1);
    expect(settledCardScan(tally)).toBeNull();
  });

  it('settles as soon as the number, expiry and name all agree', () => {
    const tally = feed(EMPTY_CARD_SCAN_TALLY, FULL_READ, NUMBER_VOTES);
    expect(settledCardScan(tally)).toEqual({
      number: '4242 4242 4242 4242',
      expiry: '08/29',
      holderName: 'NOOR AL SAYED',
    });
  });

  it('waits for the expiry and name while the grace frames last', () => {
    const tally = feed(EMPTY_CARD_SCAN_TALLY, { number: VISA }, NUMBER_VOTES + GRACE_FRAMES - 1);
    expect(settledCardScan(tally)).toBeNull();
  });

  it('settles with the number alone once the grace frames run out', () => {
    const tally = feed(EMPTY_CARD_SCAN_TALLY, { number: VISA }, NUMBER_VOTES + GRACE_FRAMES);
    expect(settledCardScan(tally)).toEqual({ number: '4242 4242 4242 4242' });
  });

  it('carries a field that settled and drops one that did not', () => {
    let tally = feed(EMPTY_CARD_SCAN_TALLY, { number: VISA, expiry: '08/29' }, NUMBER_VOTES);
    tally = tallyCardScan(tally, { holderName: 'NOOR AL SAYED' });
    tally = feed(tally, {}, GRACE_FRAMES);
    expect(settledCardScan(tally)).toEqual({ number: '4242 4242 4242 4242', expiry: '08/29' });
  });

  it('never settles without a number, however much else it read', () => {
    const tally = feed(EMPTY_CARD_SCAN_TALLY, { expiry: '08/29', holderName: 'NOOR AL SAYED' }, 50);
    expect(settledCardScan(tally)).toBeNull();
  });

  it('takes the number read most often when frames disagree', () => {
    let tally = feed(EMPTY_CARD_SCAN_TALLY, { number: UNKNOWN_SCHEME }, NUMBER_VOTES);
    tally = feed(tally, { number: VISA }, NUMBER_VOTES + 1);
    tally = feed(tally, {}, GRACE_FRAMES);
    expect(settledCardScan(tally)?.number).toBe('4242 4242 4242 4242');
  });

  it('does not mutate the tally it is given', () => {
    const before = JSON.stringify(EMPTY_CARD_SCAN_TALLY);
    tallyCardScan(EMPTY_CARD_SCAN_TALLY, FULL_READ);
    expect(JSON.stringify(EMPTY_CARD_SCAN_TALLY)).toBe(before);
  });
});

describe('cardScanPhase', () => {
  /** The tally after one frame, and the phase that frame gives. */
  function phaseAfter(tally: CardScanTally, read: CardRead) {
    return cardScanPhase(tallyCardScan(tally, read), read);
  }

  it('is searching before any frame has arrived', () => {
    expect(cardScanPhase(EMPTY_CARD_SCAN_TALLY, null)).toBe('searching');
  });

  it('is searching when the frame read nothing', () => {
    expect(phaseAfter(EMPTY_CARD_SCAN_TALLY, {})).toBe('searching');
  });

  it('stays searching while a frame carries only a name', () => {
    expect(phaseAfter(EMPTY_CARD_SCAN_TALLY, { holderName: 'JANE DOE' })).toBe('searching');
  });

  it('is analysing when a frame shows a card but no number', () => {
    expect(phaseAfter(EMPTY_CARD_SCAN_TALLY, { expiry: '12/30', seesCard: true })).toBe(
      'analysing',
    );
  });

  it('is reading after a single frame holds a number', () => {
    expect(phaseAfter(EMPTY_CARD_SCAN_TALLY, { number: VISA, seesCard: true })).toBe('reading');
  });

  it('stays reading on a later frame that misses the number but still shows the card', () => {
    const read = tallyCardScan(EMPTY_CARD_SCAN_TALLY, { number: VISA, seesCard: true });
    expect(phaseAfter(read, { expiry: '12/30', seesCard: true })).toBe('reading');
  });

  it('drops from reading to searching on an empty frame', () => {
    const read = tallyCardScan(EMPTY_CARD_SCAN_TALLY, { number: VISA, seesCard: true });
    expect(phaseAfter(read, {})).toBe('searching');
  });

  it('drops from analysing to searching on an empty frame', () => {
    const seen = tallyCardScan(EMPTY_CARD_SCAN_TALLY, { seesCard: true });
    expect(phaseAfter(seen, {})).toBe('searching');
  });

  it('goes straight back to reading when the card returns after an empty frame', () => {
    const away = feed(EMPTY_CARD_SCAN_TALLY, { number: VISA, seesCard: true }, 1);
    const empty = tallyCardScan(away, {});
    expect(phaseAfter(empty, { seesCard: true })).toBe('reading');
  });
});

describe('readCardText — number groups', () => {
  it('places the whole groups of a line and skips a broken one', () => {
    expect(readCardText(['4263 558 02838315']).numberGroups).toEqual([
      '4263',
      null,
      '0283',
      '8315',
    ]);
  });

  it('votes both ends of a broken last group that spans two positions', () => {
    expect(readCardText(['4263 5582 0283815']).numberGroups).toEqual([
      '4263',
      '5582',
      '0283',
      '3815',
    ]);
  });

  it('votes the first and last four of one unbroken run', () => {
    expect(readCardText(['42635582028315']).numberGroups).toEqual(['4263', null, null, '8315']);
  });

  it('reads an embossed 2 that came back as P', () => {
    expect(readCardText(['4263 558P 02838315']).numberGroups?.[1]).toBe('5582');
  });

  it('places nothing when the line does not start with a whole group', () => {
    expect(readCardText(['2635582 0283S']).numberGroups).toBeUndefined();
  });

  it('places nothing when the groups do not add up to four positions', () => {
    expect(readCardText(['4263 5582 0283']).numberGroups).toBeUndefined();
  });

  it('places nothing from a run too short to be a number', () => {
    expect(readCardText(['1234 5678 90']).numberGroups).toBeUndefined();
  });
});

describe('assembledNumber', () => {
  const votes = (groups: string[], times: number) => groups.map((group) => ({ [group]: times }));

  it('joins the leading group at every position', () => {
    expect(assembledNumber(votes(['4242', '4242', '4242', '4242'], GROUP_VOTES))).toBe(VISA);
  });

  it('waits until every position has GROUP_VOTES', () => {
    expect(
      assembledNumber(votes(['4242', '4242', '4242', '4242'], GROUP_VOTES - 1)),
    ).toBeUndefined();
  });

  it('rejects groups that join into a number failing Luhn', () => {
    expect(assembledNumber(votes(['4242', '4242', '4242', '4243'], GROUP_VOTES))).toBeUndefined();
  });

  it('prefers the group read more often at a position', () => {
    const groups = votes(['4242', '4242', '4242', '4242'], 3);
    groups[3] = { '4242': 3, '4243': 2 };
    expect(assembledNumber(groups)).toBe(VISA);
  });
});

describe('tallyCardScan — assembling a number no frame held', () => {
  // The number lines a Redmi 8 read from one embossed HSBC Visa, in the order
  // they came. Not one of them is the whole number, 4263 5582 0283 8315.
  const REDMI_LINES = [
    '4263 558 02s315',
    '4263 5582 0283815',
    '4263 558 02838315',
    '4253 5582 0283815',
    '4263 5582 028315',
    '4263 558P 02835',
    '4263 558 028315',
    '2635582 0283S',
    '4263 5582 0S315',
    '4263 558 08315',
    '4263 5582 02835',
    '4263 558 02838315',
  ];

  it('settles the right number from frames that each misread it', () => {
    let tally = EMPTY_CARD_SCAN_TALLY;
    for (let pass = 0; pass < 2; pass += 1) {
      for (const line of REDMI_LINES) {
        tally = tallyCardScan(tally, readCardText(['HSBC', line, 'VALID THRU 08/30']));
      }
    }
    for (let i = 0; i < GRACE_FRAMES; i += 1) {
      tally = tallyCardScan(tally, readCardText(['VALID THRU 08/30']));
    }
    expect(settledCardScan(tally)?.number).toBe('4263 5582 0283 8315');
  });

  it('does not assemble from frames that do not show a card', () => {
    const groups: CardRead = { numberGroups: ['4242', '4242', '4242', '4242'] };
    const tally = feed(EMPTY_CARD_SCAN_TALLY, groups, NUMBER_VOTES + GROUP_VOTES);
    expect(Object.keys(tally.number)).toHaveLength(0);
  });

  it('counts an assembled number as one vote per frame, like a read one', () => {
    const read: CardRead = { numberGroups: ['4242', '4242', '4242', '4242'], seesCard: true };
    const tally = feed(EMPTY_CARD_SCAN_TALLY, read, GROUP_VOTES);
    expect(tally.number[VISA]).toBe(1);
  });
});

describe('withDetectedNumber', () => {
  it('leaves the read as it was when the model found no number', () => {
    const read: CardRead = { expiry: '12/28' };
    expect(withDetectedNumber(read, undefined)).toBe(read);
  });

  it("puts the model's number in a read the text reader found none in", () => {
    expect(withDetectedNumber({ expiry: '12/28' }, VISA)).toEqual({
      expiry: '12/28',
      number: VISA,
      seesCard: true,
    });
  });

  it("prefers the model's number over a different one the text reader made", () => {
    expect(withDetectedNumber({ number: AMEX, seesCard: true }, VISA).number).toBe(VISA);
  });

  it('counts as a card in view even when the text reader saw no card', () => {
    expect(withDetectedNumber({}, VISA).seesCard).toBe(true);
  });
});
