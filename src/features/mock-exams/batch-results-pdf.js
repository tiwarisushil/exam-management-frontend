import { jsPDF } from 'jspdf';
import { formatPercent } from '../../lib/format.js';

const ink = '#182b3a';
const muted = '#526373';
const green = '#195e4d';
const margin = 30;
const date = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

// The built-in PDF font covers Latin text. Use the browser's font fallback and
// shaping for other scripts so names stay readable without bundling font files.
function label(pdf, value, x, y, width, size, color, bold = false) {
  const text = value.replace(/\s+/g, ' ').trim();
  const lineHeight = size * 1.3;
  if (/^[\x20-\x7e\u00a0-\u00ff]*$/.test(text)) {
    pdf
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color);
    const lines = pdf.splitTextToSize(text, width);
    if (x != null) pdf.text(lines, x, y, { lineHeightFactor: 1.3 });
    return lines.length * lineHeight;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = (bold ? 'bold ' : '') + size + 'px sans-serif';
  ctx.font = font;
  const lines = [];
  let line = '';
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(
    text,
  )) {
    if (line && ctx.measureText(line + segment).width > width - 2) {
      lines.push(line);
      line = '';
    }
    line += segment;
  }
  lines.push(line);
  const height = lines.length * lineHeight;
  if (x != null) {
    canvas.width = Math.ceil(width * 3);
    canvas.height = Math.ceil(height * 3);
    ctx.scale(3, 3);
    ctx.font = font;
    ctx.fillStyle = color;
    lines.forEach((part, index) => ctx.fillText(part, 1, size + index * lineHeight));
    pdf.addImage(canvas, 'PNG', x, y - size, width, height);
  }
  return height;
}

export function batchResultsPdf({ title, batch, items, attempts, average, highest }) {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.setProperties({ title: title + ' - ' + batch + ' - Results' });
  const width = pdf.internal.pageSize.getWidth() - 2 * margin;
  const bottom = pdf.internal.pageSize.getHeight() - 42;
  const columns = [
    ['Marks', 235],
    ['Score', 312],
    ['Correct', 374],
    ['Wrong', 434],
    ['Skipped', 494],
    ['Attempts', 556],
    ['Best', 615],
    ['Last graded', 707],
  ];

  function write(text, x, y, size, color = ink, bold = false, align = 'left') {
    pdf
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color);
    pdf.text(String(text), margin + x, y, { align });
  }

  function header() {
    write('MOCK EXAM RESULTS', 0, 31, 9, green, true);
    let y = 54;
    y += label(pdf, title, margin, y, width, 17, ink, true);
    y += label(pdf, 'Batch   /   ' + batch, margin, y, width, 11, green, true);
    y += 8;
    const metrics = [
      ['Graded students', items.length],
      ['Graded attempts', attempts],
      ['Average score', formatPercent(average)],
      ['Highest score', formatPercent(highest)],
    ];
    pdf.setFillColor('#edf5f1').rect(margin, y, width, 29, 'F');
    metrics.forEach(([name, value], index) => {
      const x = (width / metrics.length) * index;
      write(name, x + 9, y + 18, 10, muted);
      write(value, x + width / metrics.length - 12, y + 18, 11, green, true, 'right');
    });
    y += 39;
    pdf.setFillColor(green).rect(margin, y, width, 24, 'F');
    write('Student / Registration no.', 8, y + 15, 9, '#ffffff', true);
    for (const [name, x] of columns) write(name, x, y + 15, 9, '#ffffff', true, 'center');
    return y + 24;
  }

  let y = header();
  items.forEach(({ fullName, registrationNumber, latest, attempts, best }, index) => {
    const name = (x, top) => label(pdf, fullName, x, top, 181, 10, ink, true);
    const registration = (x, top) =>
      registrationNumber ? label(pdf, registrationNumber, x, top, 181, 9, muted) : 0;
    const height = name() + registration() + 12;
    if (y + height > bottom) {
      pdf.addPage();
      y = header();
    }
    if (index % 2) pdf.setFillColor('#f4f6f8').rect(margin, y, width, height, 'F');
    const nameHeight = name(margin + 8, y + 15);
    registration(margin + 8, y + 15 + nameHeight);
    const values = [
      latest.score + ' / ' + Number(latest.maxScore.toFixed(4)),
      formatPercent(latest.percentage),
      latest.correctCount,
      latest.wrongCount,
      latest.unansweredCount,
      attempts,
      formatPercent(best),
      date.format(new Date(latest.gradedAt)),
    ];
    values.forEach((value, i) => {
      const size = i === 0 ? Math.min(9, 132 / value.length) : 9;
      write(
        value,
        columns[i][1],
        y + height / 2 + 3,
        size,
        i === 1 ? green : ink,
        i === 1,
        'center',
      );
    });
    y += height;
  });

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setDrawColor('#cad4d9').line(margin, bottom + 5, margin + width, bottom + 5);
    write(
      'Each student is counted once using their latest graded attempt. Best includes all graded attempts.',
      0,
      bottom + 21,
      9,
      muted,
    );
    write('Page ' + page + ' of ' + pages, width, bottom + 21, 9, muted, true, 'right');
  }
  return pdf.output('blob');
}
