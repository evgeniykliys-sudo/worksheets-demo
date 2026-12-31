const base = new URL('..', import.meta.url);
let ready;

const script = (src) => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('Не загрузился модуль PDF')); };
  document.head.append(s);
});
const b64 = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Не загрузился шрифт для PDF');
  const bytes = new Uint8Array(await r.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const prepare = () => ready ??= Promise.all([
  script(new URL('vendor/jspdf.umd.min.js', base)),
  b64(new URL('fonts/Andika-Regular.ttf', base)),
  b64(new URL('fonts/Andika-Bold.ttf', base)),
]).catch((e) => { ready = null; throw e; });

export async function toPdf(pages, title) {
  const [, regular, bold] = await prepare();
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title });
  doc.addFileToVFS('r.ttf', regular); doc.addFont('r.ttf', 'Andika', 'normal');
  doc.addFileToVFS('b.ttf', bold); doc.addFont('b.ttf', 'Andika', 'bold');
  pages.forEach((page, k) => {
    if (k) doc.addPage('a4');
    doc.setLineCap('round'); doc.setLineJoin('round');
    for (const i of page.items) {
      if (i.t === 'text') {
        doc.setFont('Andika', i.font === 'b' ? 'bold' : 'normal');
        doc.setFontSize(i.size * 72 / 25.4); doc.setTextColor(i.color);
        doc.text(i.str, i.x, i.y);
      } else if (i.t === 'line') {
        doc.setDrawColor(i.color); doc.setLineWidth(i.w);
        doc.setLineDashPattern(i.dash ?? [], 0);
        doc.line(i.x1, i.y1, i.x2, i.y2);
      } else {
        doc.setLineDashPattern([], 0);
        doc.path(i.d.map(([c, ...a]) => ({ op: { M: 'm', L: 'l', C: 'c', Z: 'h' }[c], c: a })));
        if (i.fill) doc.setFillColor(i.fill);
        if (i.stroke) { doc.setDrawColor(i.stroke); doc.setLineWidth(i.w); }
        if (i.fill && i.stroke) doc.fillStroke(); else if (i.fill) doc.fill(); else doc.stroke();
      }
    }
  });
  return doc.output('blob');
}
