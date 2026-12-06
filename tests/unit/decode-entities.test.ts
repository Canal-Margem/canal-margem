import { describe, expect, it } from 'vitest';
import { decodeEntities } from '../../scripts/lib/decode-entities.mjs';

describe('decodeEntities', () => {
  it('decodifica cada entidade uma única vez', () => {
    expect(decodeEntities('&amp;lt;script&amp;gt;')).toBe('&lt;script&gt;');
  });

  it('decodifica aspas e apóstrofos', () => {
    expect(decodeEntities('&quot;olá&quot; &#39;mundo&#39;')).toBe('"olá" \'mundo\'');
  });
});
