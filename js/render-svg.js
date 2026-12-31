import { W, H } from './sheet.js';
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => +v.toFixed(3);

export function toSvg(page, label = 'Лист с заданиями') {
  const out = page.items.map((i) => {
    if (i.t === 'text') return `<text x="${n(i.x)}" y="${n(i.y)}" font-size="${n(i.size)}" fill="${i.color}"${i.font === 'b' ? ' font-weight="700"' : ''}>${esc(i.str)}</text>`;
    if (i.t === 'line') return `<line x1="${n(i.x1)}" y1="${n(i.y1)}" x2="${n(i.x2)}" y2="${n(i.y2)}" stroke="${i.color}" stroke-width="${i.w}"${i.dash ? ` stroke-dasharray="${i.dash}"` : ''}/>`;
    const d = i.d.map(([c, ...a]) => c + a.map(n).join(' ')).join('');
    return `<path d="${d}" fill="${i.fill ?? 'none'}"${i.stroke ? ` stroke="${i.stroke}" stroke-width="${i.w}"` : ''}/>`;
  }).join('');
  return `<svg class="paper" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" stroke-linecap="round" stroke-linejoin="round">${out}</svg>`;
}
