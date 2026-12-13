/** Decodifica base64 do GitHub como UTF-8 (atob direto corrompe acentos). */
export function decodificarBase64(base64: string): string {
  const binario = atob(base64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binario.length);
  for (let indice = 0; indice < binario.length; indice += 1) {
    bytes[indice] = binario.charCodeAt(indice);
  }
  return new TextDecoder().decode(bytes);
}
