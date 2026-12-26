import { downloadFile, REVISION } from './preparation-progress';

export type PrintMode = 'blank' | 'completed' | 'day' | 'all' | 'quick';
export const printModes: Record<PrintMode, string> = {
  blank: 'Complete Preparation Guide — Blank',
  completed: 'Complete Preparation Guide — Completed',
  day: 'Day-of-Test Checklist',
  all: 'All Certification Pathways',
  quick: 'Private Pilot Quick Review',
};

export function prepareDocument(source: HTMLElement, mode: PrintMode, edition: string, editionLabel = printModes[mode]) {
  const content = source.cloneNode(true) as HTMLElement;
  const originalInputs = source.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select');
  const completed = mode === 'completed' || mode === 'quick';
  content.querySelectorAll('input, textarea, select').forEach((element, index) => {
    const original = originalInputs[index];
    const output = document.createElement('span');
    if (original.dataset.review !== undefined || original.type === 'checkbox') {
      output.className = 'print-status';
      output.textContent = completed && original instanceof HTMLInputElement && original.checked ? '[X]' : '[  ]';
    } else {
      output.className = 'print-field-value';
      if (completed && original.value.trim()) output.dataset.entered = '';
      if (original.closest('.pp-compact-field')) output.classList.add('print-compact-value');
      output.textContent = output.hasAttribute('data-entered') ? original.value :
        original.closest('td') ? '________' : '_______________________';
    }
    element.replaceWith(output);
  });
  content.querySelectorAll('[data-print-exclude], svg[aria-hidden="true"]').forEach(node => node.remove());
  const printTitle = content.querySelector('[data-print-title]');
  if (printTitle) {
    const heading = document.createElement('h1');
    heading.textContent = printTitle.textContent;
    printTitle.replaceWith(heading);
  }
  content.querySelectorAll('table').forEach(table => {
    if (mode === 'all' || (completed && table.querySelector('[data-worksheet-field] [data-entered]'))) {
      table.querySelectorAll<HTMLElement>('[data-worksheet-field]').forEach(cell => { cell.hidden = false; });
      table.querySelectorAll<HTMLTableCellElement>('[data-worksheet-guidance] td').forEach(cell => { cell.colSpan = 4; });
    }
  });
  content.querySelectorAll('.pp-table-head').forEach(node => node.classList.remove('sr-only'));
  if (!completed) content.querySelectorAll('[data-result], [data-repeat-value]').forEach(node => node.remove());
  content.querySelectorAll<HTMLElement>('[data-blank-template]').forEach(node => {
    if (completed && node.parentElement?.querySelector('[data-repeat-value]')) node.remove();
    else node.hidden = false;
  });
  if (mode !== 'all') content.querySelectorAll('[data-inactive], [data-print-all]').forEach(node => node.remove());
  else {
    content.querySelectorAll('[data-print-not-all]').forEach(node => node.remove());
    content.querySelectorAll<HTMLElement>('[data-print-all]').forEach(node => { node.hidden = false; });
  }
  [...content.querySelectorAll<HTMLElement>('[data-print-if-filled]')].reverse().forEach(node => {
    if (!node.querySelector('[data-entered]')) { node.remove(); return; }
    node.querySelectorAll('.pp-field').forEach(field => { if (!field.querySelector('[data-entered]')) field.remove(); });
    if (node instanceof HTMLDetailsElement) node.open = true;
  });
  content.querySelectorAll<HTMLElement>('[data-inactive], [data-folded], [data-print-only]').forEach(node => { node.hidden = false; });
  content.querySelectorAll<HTMLDetailsElement>('details[data-print-expand]').forEach(node => { node.open = true; });
  if (mode === 'day') {
    content.querySelectorAll('[data-section]').forEach(node => {
      if (node.getAttribute('data-section') !== 'packing' && !node.hasAttribute('data-quick')) node.remove();
    });
    content.querySelectorAll('[data-long-intro]').forEach(node => node.remove());
  }
  if (mode === 'quick') content.classList.add('print-quick-review');
  content.querySelectorAll<HTMLElement>('[data-section-number]').forEach((node, i) => { node.textContent = mode === 'day' ? '' : `${i + 1}. `; });
  content.querySelectorAll('a').forEach(link => {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    const url = new URL(href, 'https://dperyan.com').href;
    link.href = url;
    const address = document.createElement('span');
    address.className = 'print-url';
    address.textContent = ` (${url})`;
    link.append(address);
  });
  const sheet = content.querySelector('[data-print-edition]');
  if (sheet) sheet.textContent = `${editionLabel} · ${mode === 'all' ? 'Instructor Reference: All Pathways' : edition} · Revision ${REVISION}`;
  return content;
}

const styles = `
  @page { size: letter portrait; margin: .6in .65in .65in;
    @bottom-left { content: "DPERyan.com | Applicant preparation"; font: 9pt Arial; }
    @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 9pt Arial; }
  }
  body { margin: 0; color: black; background: white; font: 10.5pt/1.4 Arial, sans-serif; overflow-wrap: anywhere; }
  h1,h2,h3,h4,h5,summary { break-after: avoid; margin: .12in 0 .06in; line-height: 1.2; }
  h1 { font: bold 22pt Georgia; } h2 { font: bold 16pt Georgia; } h3,h4,h5 { font-size: 11.5pt; }
  p { margin: .045in 0 .07in; } p, li { widows: 2; orphans: 2; }
  [data-section] { border-top: 1px solid #111; margin-top: .2in; padding-top: .06in; }
  .pp-checks { list-style: none; padding-left: 0; } .pp-checks li { margin-bottom: .1in; }
  .pp-entry, .pp-checks > li { break-inside: avoid; }
  details[data-endorsement] { break-inside: avoid; }
  .pp-endorsement-heading { margin-top: 0; }
  .pp-entry { border: 1px solid #777; padding: .08in; margin: .07in 0; }
  .pp-field { display: inline-block; width: 46%; margin: .035in 3% .035in 0; vertical-align: top; }
  .print-field-value { display: block; white-space: pre-wrap; font-size: 10pt; }
  .print-status { font-weight: bold; margin-right: .07in; }
  .pp-checks .print-status { display: inline-block; }
  .print-quick-review [data-section] { margin-top: .1in; }
  .print-quick-review .pp-checks { margin: .045in 0; }
  .print-quick-review .pp-checks li { margin-bottom: .04in; }
  .pp-table { border-collapse: collapse; width: 100%; table-layout: auto; margin: .08in 0; }
  .pp-table-head { display: table-header-group; }
  .pp-table tr { break-inside: avoid; }
  .pp-table td, .pp-table th { border-bottom: .5pt solid #999; padding: .055in .06in; vertical-align: top; text-align: left; }
  .pp-table tbody th { font-weight: normal; }
  .pp-table td .pp-field { display: block; width: auto; margin: 0 0 .045in; }
  .pp-table td .pp-field span:first-child { font-size: 9pt; }
  .pp-table .print-status { white-space: nowrap; }
  .pp-table .print-compact-value { display: inline; }
  .pp-table .sr-only { display: none; }
  .pp-callout, .pp-endorsement { border-left: 1.5pt solid #000; padding: .04in .1in; }
  [data-print-edition] { border-block: .5pt solid #777; padding-block: .06in; }
  .print-url { font-size: 9pt; overflow-wrap: anywhere; }
  a { color: black; }
  [hidden] { display: none !important; }
`;

export function openPrint(content: HTMLElement, title: string) {
  const frame = document.createElement('iframe');
  frame.title = 'Printable preparation guide';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;left:-2000px;top:0;width:8.5in;height:11in;border:0';
  document.querySelector('iframe[data-preparation-print]')?.remove();
  frame.dataset.preparationPrint = '';
  document.body.append(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); throw Error('Print not available'); }
  doc.documentElement.lang = 'en-US';
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent = styles;
  doc.head.append(style);
  doc.body.append(doc.importNode(content, true));
  const focused = document.activeElement;
  win.addEventListener('afterprint', () => { frame.remove(); if (focused instanceof HTMLElement) focused.focus(); }, { once: true });
  try { win.focus(); win.print(); } catch (error) { frame.remove(); throw error; }
}

// Text-based, locally generated PDF for file sharing. The browser-print edition
// retains the richer worksheet layout; both consume the same prepared document.
function pdfText(value: string) {
  const supplementary = '€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ';
  return Array.from(value.normalize('NFC'), character => {
    if (character === '→') return '->';
    if (character === '−') return '-';
    if (/[\\()]/.test(character)) return `\\${character}`;
    const direct = character.charCodeAt(0);
    if (direct >= 32 && direct <= 126) return character;
    const offset = supplementary.indexOf(character);
    const code = direct >= 160 && direct <= 255 ? direct : offset >= 0 ? 128 + offset : 0;
    // The browser print workflow preserves Unicode that the standard PDF fonts
    // cannot encode. Do not silently replace an applicant's entered text.
    if (!code) throw Error('Use browser print to preserve these characters');
    return `\\${code.toString(8).padStart(3, '0')}`;
  }).join('');
}
function textBlocks(root: HTMLElement) {
  const blocks: { text: string; level: number; tableRow?: boolean; group?: HTMLElement }[] = [];
  let carry = '';
  const push = (level = 0, group?: HTMLElement) => {
    if (carry.trim()) blocks.push({ text: carry.replace(/[ \t]+/g, ' ').trim(), level, group });
    carry = '';
  };
  function visit(node: Node, currentGroup?: HTMLElement) {
    if (node.nodeType === Node.TEXT_NODE) { carry += node.textContent ?? ''; return; }
    if (!(node instanceof HTMLElement) || node.hidden || node.classList.contains('sr-only')) return;
    if (node instanceof HTMLTableRowElement && !node.hasAttribute('data-worksheet-guidance')) {
      push(0, currentGroup);
      const cells = [...node.cells].filter(cell => !cell.hidden).map(cell => cell.innerText.replace(/\s+/g, ' ').trim());
      blocks.push({ text: cells.join('  |  '), level: 0, tableRow: true });
      return;
    }
    const title = /^H[1-6]$/.test(node.tagName) ? Number(node.tagName[1]) : node.tagName === 'SUMMARY' ? 4 : 0;
    const block = /^(SECTION|ARTICLE|HEADER|DIV|P|LI|UL|OL|H[1-6]|SUMMARY)$/.test(node.tagName) || node.classList.contains('print-field-value');
    if (block || node.hasAttribute('data-endorsement')) push(0, currentGroup);
    const group = node.hasAttribute('data-endorsement') || node.matches('.pp-checks > li') ? node : currentGroup;
    [...node.childNodes].forEach(child => visit(child, group));
    if (block) push(title, group);
    else if (node.classList.contains('print-status')) carry += ' ';
  }
  visit(root);
  push();
  return blocks;
}

export function makeGuidePdf(content: HTMLElement, filename: string) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const pages: string[] = [''];
  let y = 747;
  const nextPage = () => { pages.push(''); y = 747; };
  const write = (line: string, size: number, bold: boolean, x = 45) => {
    pages[pages.length - 1] += `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfText(line)}) Tj ET\n`;
  };
  const layout = textBlocks(content).map(({ text, level, tableRow, group }) => {
    const size = level === 1 ? 18 : level === 2 ? 14 : level ? 11.5 : 10.5;
    const leading = size * 1.35;
    if (ctx) ctx.font = `${level ? 'bold ' : ''}${size}px Arial`;
    const measure = (line: string) => ctx?.measureText(line).width ?? line.length * size * 0.55;
    const lines: string[] = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        if (line && measure(`${line} ${word}`) > 515) { lines.push(line); line = ''; }
        if (measure(word) > 515) {
          for (const char of word) {
            if (measure(line + char) > 515) { lines.push(line); line = ''; }
            line += char;
          }
        } else line += (line ? ' ' : '') + word;
      }
      lines.push(line);
    }
    const spacing = level ? 4 : 3;
    return { lines, level, leading, size, tableRow, spacing, group, height: lines.length * leading + spacing };
  });
  for (let i = 0; i < layout.length; i++) {
    const { level, lines, size, leading, tableRow, spacing, height, group } = layout[i];
    let keep = level || tableRow ? height : leading * Math.min(2, lines.length);
    if (level && layout[i + 1]) keep += layout[i + 1].leading * Math.min(2, layout[i + 1].lines.length);
    if (group && group !== layout[i - 1]?.group) {
      let contiguous = height;
      for (let next = i + 1; layout[next]?.group === group; next++) contiguous += layout[next].height;
      if (contiguous <= 693) keep = Math.max(keep, contiguous);
    }
    if (y < 747 && y - Math.min(keep, 693) < 54) nextPage();
    for (const line of lines) {
      if (y < 54) nextPage();
      write(line, size, level > 0);
      y -= leading;
    }
    y -= spacing;
  }
  const objects = ['', '<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids: string[] = [];
  pages.forEach((page, i) => {
    const id = objects.length;
    kids.push(`${id} 0 R`);
    const stream = page + `BT /F1 9 Tf 45 32 Td (DPERyan.com | Applicant preparation) Tj ET\nBT /F1 9 Tf 476 32 Td (Page ${i + 1} of ${pages.length}) Tj ET\n`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id + 1} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  });
  objects[2] = `<< /Type /Pages /Count ${pages.length} /Kids [${kids.join(' ')}] >>`;
  let output = '%PDF-1.4\n';
  const xref = ['0000000000 65535 f \n'];
  objects.slice(1).forEach((object, i) => {
    xref.push(`${String(output.length).padStart(10, '0')} 00000 n \n`);
    output += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const start = output.length;
  output += `xref\n0 ${objects.length}\n${xref.join('')}trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new File([output], filename, { type: 'application/pdf' });
}

export async function shareGuide(file: File) {
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ title: 'Checkride Preparation Guide', files: [file] }); return 'Shared through the app you selected.'; }
    catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return 'Sharing canceled.'; }
  }
  downloadFile(file, file.name);
  return 'PDF downloaded. Attach it to an email or message yourself using the app of your choice.';
}
