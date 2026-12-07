import { toCsv } from '../csv';

describe('CSV', () => {
  it('starts with a byte order mark and separates with commas', () => {
    expect(toCsv([['date', 'note']])).toBe('﻿date,note\r\n');
  });

  it('quotes fields that would break the columns', () => {
    expect(toCsv([['a,b', 'say "hi"', 'two\nlines', 'é']])).toBe(
      '﻿"a,b","say ""hi""","two\nlines",é\r\n',
    );
  });
});
