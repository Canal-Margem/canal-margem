/**
 * Decodifica entidades HTML básicas uma única vez. `&amp;` fica por último para
 * evitar dupla decodificação (`&amp;lt;` vira `&lt;`, não `<`).
 *
 * @param {string} value
 * @returns {string}
 */
export function decodeEntities(value) {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}
