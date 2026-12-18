// Nome do jogador: limpeza, tamanho e filtro de palavras ofensivas. O mesmo código roda no servidor e no navegador.
// Regras deste arquivo: sem imports, só "export const" / "export function" (é embutido no .exe).
export const NAME_MAX = 16;
export function cleanText(s, max) { return String(s || '').replace(/[^\p{L}\p{N} _\-.!?,:()]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max); }

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '!': 'i' };
// minúsculas, sem acento, com números trocados por letras e sem letra repetida ("P0rrrA" vira "pora")
const flat = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[0134578!]/g, c => LEET[c]).replace(/(.)\1+/g, '$1');
// Pega em qualquer posição. Só entram termos que não aparecem dentro de palavras comuns.
const ANYWHERE = ['caralho', 'buceta', 'boceta', 'arrombad', 'cuzao', 'cuzinho', 'punhet', 'piroca', 'xoxota', 'viadinho', 'filhodaput', 'filhadaput',
  'vagabund', 'retardad', 'estupr', 'pedofil', 'hitler', 'nazist', 'fuck', 'bitch', 'nigger', 'nigga', 'faggot', 'putinha', 'putaria'].map(flat);
// Só como palavra inteira: dentro de outras seriam inocentes ("computador", "porrada").
const WHOLE = ['cu', 'puta', 'puto', 'porra', 'merda', 'bosta', 'foda', 'fode', 'foder', 'fodase', 'viado', 'bicha', 'sapatao', 'traveco', 'vadia', 'corno',
  'nazi', 'cunt', 'rapist', 'pqp', 'fdp', 'vsf', 'vtnc', 'tnc'].map(flat);
export function offensive(name) {
  const words = flat(name).split(/[^a-z]+/).filter(Boolean), joined = words.join('');
  if (ANYWHERE.some(w => joined.includes(w)) || words.some(w => WHOLE.includes(w))) return true;
  return words.length > 1 && words.every(w => w.length === 1) && WHOLE.includes(flat(joined));   // "p u t a"
}
// Nome pronto para usar; '' quando está vazio ou é ofensivo.
export function safeName(s) { const n = cleanText(s, NAME_MAX); return n && !offensive(n) ? n : ''; }
