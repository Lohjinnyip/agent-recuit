import PDFDocument from 'pdfkit';

// ATS-friendly PDFs: real selectable text, standard fonts, one column, standard headings,
// no tables, images or text boxes - so parsers read it top to bottom like a person would.

const MARGIN = 50;
const INK = '#111111';
const MUTED = '#555555';
const RULE = '#cccccc';

const SKILL_LABELS = {
  videoAndMotion: 'Video & motion',
  aiTools: 'AI visual tools',
  designAnd3D: 'Design, photo & 3D',
  webAndVibeCoding: 'AI-assisted web',
  tools: 'Software',
};

const month = (v) =>
  /^\d{4}-\d{2}$/.test(v) ? new Date(`${v}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : v;
const host = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function toBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function newDoc(title, author) {
  return new PDFDocument({ size: 'A4', margin: MARGIN, info: { Title: title, Author: author } });
}

function heading(doc, text) {
  doc.moveDown(0.9);
  if (doc.y + 70 > doc.page.height - MARGIN) doc.addPage(); // keep heading with its first entry
  doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(text.toUpperCase(), { characterSpacing: 0.8 });
  const y = doc.y + 2;
  doc.moveTo(MARGIN, y).lineTo(doc.page.width - MARGIN, y).lineWidth(0.5).strokeColor(RULE).stroke();
  doc.moveDown(0.5);
}

// Title on the left, date/link right-aligned on the same line.
function row(doc, left, right, keepWith = 0) {
  // Don't strand a title at the bottom of a page: keep it with `keepWith` points of content.
  if (doc.y + 14 + keepWith > doc.page.height - MARGIN) doc.addPage();
  const width = doc.page.width - MARGIN * 2;
  const y = doc.y;
  doc.font('Helvetica').fontSize(9).fillColor(MUTED);
  const rightWidth = right ? doc.widthOfString(right) : 0;
  if (right) doc.text(right, MARGIN, y, { width, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK).text(left, MARGIN, y, { width: width - rightWidth - 12 });
}

function body(doc, text, opts = {}) {
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(text, { lineGap: 1.5, ...opts });
}

export async function resumePdf(r) {
  const doc = newDoc(`${r.name} - Resume`, r.name);

  doc.font('Helvetica-Bold').fontSize(22).fillColor(INK).text(r.name);
  doc.font('Helvetica').fontSize(11).fillColor(MUTED).text(r.headline);
  doc.moveDown(0.3);
  const links = Object.values(r.links || {}).map(host);
  doc.fontSize(9).text([r.location, r.email, r.phone, ...links].filter(Boolean).join('  |  '), { lineGap: 2 });

  heading(doc, 'Summary');
  body(doc, r.summary);

  heading(doc, 'Skills');
  for (const [group, items] of Object.entries(r.skills)) {
    if (!items.length) continue;
    doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(`${SKILL_LABELS[group] || group}: `, { continued: true, lineGap: 1.5 });
    doc.font('Helvetica').text(items.join(', '));
  }

  heading(doc, 'Selected Projects');
  r.projects.forEach((p, i) => {
    if (i) doc.moveDown(0.45);
    row(doc, p.name, p.url ? host(p.url) : '', 40);
    body(doc, p.description);
    if (p.tech?.length) doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(p.tech.join(' · '));
  });

  heading(doc, 'Experience');
  r.experience.forEach((e, i) => {
    if (i) doc.moveDown(0.45);
    row(doc, `${e.role}, ${e.company}`, `${month(e.start)} – ${month(e.end)}`, 30);
    doc.font('Helvetica').fontSize(10).fillColor(INK);
    doc.list(e.bullets, { bulletRadius: 1.4, textIndent: 10, bulletIndent: 2, lineGap: 1.5 });
  });

  heading(doc, 'Education');
  r.education.forEach((e) => row(doc, `${e.degree}, ${e.school}`, month(e.end)));

  if (r.languages?.length) {
    heading(doc, 'Languages');
    body(doc, r.languages.join(', '));
  }

  return toBuffer(doc);
}

export async function coverLetterPdf(letter, profile) {
  const doc = newDoc(`${profile.name} - Cover letter`, profile.name);

  doc.font('Helvetica-Bold').fontSize(16).fillColor(INK).text(profile.name);
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text([profile.location, profile.email, profile.phone, profile.links?.portfolio && host(profile.links.portfolio)].filter(Boolean).join('  |  '));
  doc.moveDown(1.5);
  doc.fontSize(10).fillColor(MUTED).text(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
  doc.moveDown(1);
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK).text(letter.subject);
  doc.moveDown(1);
  body(doc, letter.greeting);
  for (const p of letter.paragraphs) {
    doc.moveDown(0.7);
    body(doc, p, { align: 'left', lineGap: 2.5 });
  }
  doc.moveDown(1);
  body(doc, letter.closing);
  body(doc, profile.name);

  return toBuffer(doc);
}
