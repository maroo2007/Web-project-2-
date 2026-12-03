import { matchAnswer, normalizeAnswer } from '../src/lib/answerMatcher';

// Test 18: answer normalizer unit test (Arabic forms, ordinals, spelling families).
describe('answer normalizer (master doc 6)', () => {
  const ramsesII = ['Ramses II', 'ramesses ii', 'رمسيس الثاني'].map(normalizeAnswer);

  it('treats Ramses II, رمسيس الثاني and ramesses 2 as the same answers', () => {
    expect(normalizeAnswer('Ramses II')).toBe('ramses 2');
    expect(normalizeAnswer('ramesses 2')).toBe('ramses 2');
    expect(normalizeAnswer('Rameses the Second')).toBe('ramses 2');
    expect(normalizeAnswer('رمسيس الثاني')).toBe('رمسيس 2');
    expect(matchAnswer('ramesses 2', ramsesII)).toBe('CORRECT');
    expect(matchAnswer('  King RAMSES  ii! ', ramsesII)).toBe('CORRECT');
    expect(matchAnswer('رَمْسِيس الثانى', ramsesII)).toBe('CORRECT');
  });

  it('normalizes Arabic hamza forms, taa marbuta, alef maqsura, tashkeel and tatweel', () => {
    expect(normalizeAnswer('أنوبيس')).toBe(normalizeAnswer('انوبيس'));
    expect(normalizeAnswer('إخناتون')).toBe(normalizeAnswer('اخناتون'));
    expect(normalizeAnswer('المسلة')).toBe('المسله');
    expect(normalizeAnswer('مـــوت')).toBe('موت');
    expect(normalizeAnswer('تمثال الملك خفرع')).toBe('خفرع');
  });

  it('removes punctuation, stop words and Latin diacritics', () => {
    expect(normalizeAnswer('The Statue of Queen Arsinoë II.')).toBe('arsinoe 2');
    expect(normalizeAnswer('Re-Horakhty')).toBe('re horakhty');
    expect(normalizeAnswer('the god Ptah')).toBe('ptah');
  });

  it('says CLOSE when only the ordinal differs or is missing', () => {
    const ramsesIII = ['Ramesses III', 'رمسيس الثالث'].map(normalizeAnswer);
    expect(matchAnswer('Ramses II', ramsesIII)).toBe('CLOSE');
    expect(matchAnswer('رمسيس الثاني', ramsesIII)).toBe('CLOSE');
    expect(matchAnswer('Ramesses', ramsesIII)).toBe('CLOSE');
    expect(matchAnswer('Ramesses the third', ramsesIII)).toBe('CORRECT');
  });

  it('says WRONG for other names and empty input', () => {
    expect(matchAnswer('Hatshepsut', ramsesII)).toBe('WRONG');
    expect(matchAnswer('the king', ramsesII)).toBe('WRONG');
    expect(matchAnswer('   ', ramsesII)).toBe('WRONG');
  });
});
