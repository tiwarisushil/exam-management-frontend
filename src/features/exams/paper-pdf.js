import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

import { PaperContent } from './PaperContent.jsx';

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const PAGE_PADDING = 58;

const styles = `
  * { box-sizing: border-box; }
  body { margin: 0; color: #191919; font-size: 18px; line-height: 1.42; }
  main { width: ${PAGE_WIDTH}px; }
  .page { width: ${PAGE_WIDTH}px; padding: ${PAGE_PADDING}px; background: #fff; }
  .block { display: flow-root; padding-bottom: 18px; overflow-wrap: anywhere; }
  .paper-label { text-align: center; font-size: 13px; font-weight: bold; letter-spacing: 3px; text-transform: uppercase; }
  h1 { text-align: center; font-size: 32px; line-height: 1.18; margin: 10px 0 20px; }
  .specifications { display: flex; justify-content: space-between; gap: 16px; border-top: 2px solid #222; border-bottom: 1px solid #222; padding: 9px 0; font-size: 16px; }
  .candidate { display: grid; grid-template-columns: 3fr 2fr; gap: 36px; padding: 24px 0; font-size: 16px; }
  .candidate div { display: flex; align-items: baseline; gap: 9px; }
  .candidate span { flex: 1; border-bottom: 1px solid #777; }
  h3 { margin: 0 0 4px; font-size: 17px; }
  header.block p, .instructions { font-size: 16px; }
  .section-heading { display: flex; align-items: center; gap: 16px; margin: 4px 0 16px; }
  .section-heading::before, .section-heading::after { content: ''; flex: 1; border-top: 1px solid #777; }
  h2 { margin: 0; max-width: 80%; text-align: center; font-size: 18px; letter-spacing: 1.4px; text-transform: uppercase; }
  p, ol, ul { margin: 0 0 6px; }
  .instructions { white-space: pre-wrap; margin-bottom: 12px; }
  .question-heading { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 6px; }
  .marks { padding-left: 14px; white-space: nowrap; }
  .deduction { margin-left: 6px; }
  .question-body { margin-left: 40px; }
  .options { margin: 7px 0 0; padding: 0; list-style: none; display: grid; gap: 5px 22px; }
  .options.short { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .options li { display: grid; grid-template-columns: 31px minmax(0, 1fr); }
  .question em { font-style: italic; font-size: 15px; }
  img { display: block; max-width: 100%; max-height: 230px; margin: 6px 0; object-fit: contain; }
  .options img { max-height: 120px; }
  .answer-line { width: 65%; height: 28px; border-bottom: 1px solid #788391; }
`;

export async function createPaperPdf(exam) {
  const questions = exam.sections.flatMap((section) => section.questions);
  if (!questions.length) throw new Error('Add a question and save the paper before downloading.');
  if (questions.some((entry) => !entry.question)) {
    throw new Error('The paper contains a question that is no longer available.');
  }

  const frame = document.createElement('iframe');
  frame.title = 'Preparing exam paper PDF';
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: `${PAGE_WIDTH + 20}px`,
    height: `${PAGE_HEIGHT}px`,
    border: '0',
  });
  document.body.append(frame);

  try {
    const doc = frame.contentDocument;
    const fontFamily = getComputedStyle(document.body).fontFamily;
    doc.body.style.fontFamily = fontFamily;
    const fontSheet = document.getElementById('workspace-font').cloneNode();
    const fontSheetReady = new Promise((resolve) => {
      fontSheet.onload = fontSheet.onerror = resolve;
    });
    doc.head.append(fontSheet);
    const sheet = doc.createElement('style');
    sheet.textContent = styles;
    doc.head.append(sheet);
    // Pagination moves DOM nodes. Give it a static copy of the client-rendered paper.
    const container = doc.createElement('div');
    const root = createRoot(container);
    try {
      flushSync(() => root.render(createElement(PaperContent, { exam })));
      doc.body.append(container.firstElementChild.cloneNode(true));
    } finally {
      root.unmount();
    }
    await Promise.all(Array.from(doc.images, (image) => image.decode())).catch(() => {
      throw new Error('A paper image could not be loaded. Check its availability and try again.');
    });

    await fontSheetReady;
    await doc.fonts.load('italic 10pt ' + fontFamily).catch(() => {});
    await doc.fonts.ready;
    const source = doc.querySelector('main');
    const blocks = Array.from(source.children);
    // Measure at the same width the blocks will have on the PDF page.
    source.style.width = `${PAGE_WIDTH - 2 * PAGE_PADDING}px`;
    const heights = blocks.map((block) => block.getBoundingClientRect().height);
    const page = doc.createElement('div');
    page.className = 'page';
    doc.body.prepend(page);
    const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true, putOnlyUsedFonts: true });
    pdf.setProperties({ title: exam.title });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    let contentHeight = 0;
    let pageNumber = 0;

    async function writePage() {
      const canvas = await html2canvas(page, { scale: 2, useCORS: true, logging: false });
      if (pageNumber > 0) pdf.addPage();
      pageNumber += 1;
      const height = Math.min((canvas.height / canvas.width) * pageWidth, pageHeight - 10);
      const width = (canvas.width / canvas.height) * height;
      pdf.addImage(canvas, 'PNG', (pageWidth - width) / 2, 0, width, height, undefined, 'FAST');
      page.replaceChildren();
      contentHeight = 0;
    }

    const contentLimit = PAGE_HEIGHT - 2 * PAGE_PADDING - 40;
    for (const [index, block] of blocks.entries()) {
      if (contentHeight && contentHeight + heights[index] > contentLimit) await writePage();
      page.append(block);
      contentHeight += heights[index];
    }
    if (contentHeight) await writePage();
    const footer = doc.createElement('canvas');
    footer.width = 600;
    footer.height = 60;
    const context = footer.getContext('2d');
    context.font = 'italic 40px ' + fontFamily;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (let index = 1; index <= pageNumber; index++) {
      pdf.setPage(index);
      pdf.setDrawColor(160);
      pdf.setLineWidth(0.18);
      pdf.line(15, pageHeight - 17, pageWidth - 15, pageHeight - 17);
      context.clearRect(0, 0, footer.width, footer.height);
      context.fillText(`Page ${index} of ${pageNumber}`, footer.width / 2, footer.height / 2);
      pdf.addImage(footer, 'PNG', pageWidth / 2 - 26.5, pageHeight - 14.5, 53, 5.3);
    }

    const name = exam.title
      .replace(/[<>:"/\\|?*]/g, '-')
      .trim()
      .slice(0, 100);
    return { blob: pdf.output('blob'), filename: `${name || 'exam'}-paper.pdf` };
  } finally {
    frame.remove();
  }
}
