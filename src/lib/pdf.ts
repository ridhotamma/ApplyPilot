import { jsPDF } from 'jspdf';
import type { CvVersion, Profile } from './types';

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 16;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM = PAGE_HEIGHT - 16;

const INK = [24, 32, 44] as const;
const MUTED = [100, 110, 125] as const;

export interface PdfResult {
  blob: Blob;
  base64: string;
  fileName: string;
}

function safePart(value: string, fallback: string): string {
  const cleaned = value
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function cvFileName(
  profile: Profile,
  company: string,
  role: string,
): string {
  return `${safePart(profile.fullName, 'Candidate')}_CV_${safePart(
    company,
    'Company',
  )}_${safePart(role, 'Role')}.pdf`;
}

export function coverLetterFileName(
  profile: Profile,
  company: string,
  role: string,
): string {
  return `${safePart(profile.fullName, 'Candidate')}_CoverLetter_${safePart(
    company,
    'Company',
  )}_${safePart(role, 'Role')}.pdf`;
}

class Layout {
  doc: jsPDF;
  y = MARGIN;

  constructor(title: string, author: string) {
    this.doc = new jsPDF({
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    this.doc.setProperties({
      title,
      author,
      creator: 'ApplyPilot',
      subject: title,
    });
    this.doc.setFont('helvetica', 'normal');
    this.doc.setTextColor(...INK);
  }

  ensure(height: number): void {
    if (this.y + height <= BOTTOM) return;
    this.doc.addPage();
    this.y = MARGIN;
  }

  lineHeight(fontSize: number): number {
    return fontSize * 0.3528 * 1.34;
  }

  text(
    value: string,
    options: {
      size?: number;
      bold?: boolean;
      color?: readonly [number, number, number];
      x?: number;
      gap?: number;
      width?: number;
      align?: 'left' | 'right';
    } = {},
  ): void {
    const size = options.size ?? 9.4;
    const bold = options.bold ?? false;
    const x = options.x ?? MARGIN;
    const width = options.width ?? CONTENT_WIDTH;
    const gap = options.gap ?? 0;

    this.doc.setFont('helvetica', bold ? 'bold' : 'normal');
    this.doc.setFontSize(size);
    this.doc.setTextColor(...(options.color ?? INK));

    const lines = this.doc.splitTextToSize(value, width) as string[];
    const lh = this.lineHeight(size);
    for (const line of lines) {
      this.ensure(lh);
      if (options.align === 'right') {
        this.doc.text(line, x + width, this.y, { align: 'right' });
      } else {
        this.doc.text(line, x, this.y);
      }
      this.y += lh;
    }
    this.y += gap;
  }

  section(title: string): void {
    this.ensure(12);
    this.y += 3.4;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(...MUTED);
    this.doc.text(title.toUpperCase(), MARGIN, this.y);
    this.doc.setDrawColor(205, 211, 220);
    this.doc.setLineWidth(0.25);
    this.doc.line(MARGIN, this.y + 1.6, PAGE_WIDTH - MARGIN, this.y + 1.6);
    this.y += 5.6;
  }

  bullet(value: string, size = 9.2): void {
    const lh = this.lineHeight(size);
    const bulletX = MARGIN;
    const textX = MARGIN + 4;
    const width = CONTENT_WIDTH - 4;
    const lines = this.doc.splitTextToSize(value, width) as string[];
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(size);
    this.doc.setTextColor(...INK);

    lines.forEach((line, index) => {
      this.ensure(lh);
      if (index === 0) this.doc.text('•', bulletX, this.y);
      this.doc.text(line, textX, this.y);
      this.y += lh;
    });
  }

  footer(label: string): void {
    const total = this.doc.getNumberOfPages();
    for (let page = 1; page <= total; page++) {
      this.doc.setPage(page);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(...MUTED);
      this.doc.text(label, MARGIN, PAGE_HEIGHT - 9);
      this.doc.text(
        `${page} / ${total}`,
        PAGE_WIDTH - MARGIN,
        PAGE_HEIGHT - 9,
        { align: 'right' },
      );
    }
  }
}

function header(layout: Layout, profile: Profile, headline: string): void {
  layout.text(profile.fullName || 'Your Name', { size: 21, bold: true, gap: 1 });
  if (headline) {
    layout.text(headline, { size: 10.4, color: MUTED, gap: 1.4 });
  }

  const contact = [
    profile.email,
    profile.phone,
    profile.location,
    profile.links.linkedin,
    profile.links.portfolio,
  ]
    .filter((value) => Boolean(value && value.trim()))
    .join('  ·  ');

  if (contact) {
    layout.text(contact, { size: 8.2, color: MUTED, gap: 2.6 });
  }
  layout.doc.setDrawColor(24, 32, 44);
  layout.doc.setLineWidth(0.6);
  layout.doc.line(MARGIN, layout.y, PAGE_WIDTH - MARGIN, layout.y);
  layout.y += 7;
}

export function buildCvPdf(profile: Profile, version: CvVersion, job: {
  company: string;
  title: string;
}): PdfResult {
  const layout = new Layout(
    `${profile.fullName} — CV`,
    profile.fullName,
  );
  header(layout, profile, version.headline || profile.headline);

  layout.section('Summary');
  layout.text(version.summary, { size: 9.4, gap: 1 });

  const skills =
    version.skills.length > 0 ? version.skills : profile.skills.slice(0, 16);
  if (skills.length > 0) {
    layout.section('Skills');
    layout.text(skills.join('  ·  '), { size: 9.2, gap: 1 });
  }

  layout.section('Experience');
  const versionById = new Map(
    version.experience.map((item) => [item.id, item.bullets]),
  );

  for (const exp of profile.experience) {
    const bullets =
      versionById.get(exp.id) && versionById.get(exp.id)!.length > 0
        ? versionById.get(exp.id)!
        : exp.bullets;

    layout.ensure(12);
    layout.text(exp.title, { size: 10.2, bold: true });
    const dates = `${exp.start} – ${exp.end}`;
    layout.doc.setFont('helvetica', 'normal');
    layout.doc.setFontSize(8.4);
    layout.doc.setTextColor(...MUTED);
    layout.doc.text(dates, PAGE_WIDTH - MARGIN, layout.y - layout.lineHeight(10.2), {
      align: 'right',
    });

    const companyLine = [exp.company, exp.location].filter(Boolean).join(' · ');
    if (companyLine) {
      layout.text(companyLine, { size: 9, color: MUTED, gap: 0.4 });
    }

    for (const bullet of bullets) {
      layout.bullet(bullet);
    }
    layout.y += 2.2;
  }

  if (profile.projects.length > 0) {
    layout.section('Projects');
    for (const project of profile.projects.slice(0, 3)) {
      layout.text(project.name, { size: 9.8, bold: true });
      const meta = [project.tech.join(', '), project.link]
        .filter(Boolean)
        .join(' · ');
      if (meta) layout.text(meta, { size: 8.2, color: MUTED });
      if (project.description) {
        layout.text(project.description, { size: 9.1 });
      }
      for (const bullet of project.bullets.slice(0, 3)) {
        layout.bullet(bullet, 8.9);
      }
      layout.y += 1.4;
    }
  }

  if (profile.education.length > 0) {
    layout.section('Education');
    for (const edu of profile.education) {
      layout.text(edu.degree || edu.school, { size: 9.8, bold: true });
      const line = [edu.school, edu.field].filter(Boolean).join(' · ');
      if (line) {
        layout.text(line, { size: 8.5, color: MUTED });
      }
      if (edu.start || edu.end) {
        layout.text(`${edu.start ?? ''} – ${edu.end ?? ''}`, {
          size: 8.4,
          color: MUTED,
        });
      }
      if (edu.notes) layout.text(edu.notes, { size: 8.6, color: MUTED });
      layout.y += 1;
    }
  }

  if (profile.certifications.length > 0) {
    layout.section('Certifications');
    for (const cert of profile.certifications) {
      const line = [cert.name, cert.issuer, cert.year].filter(Boolean).join(' · ');
      layout.bullet(line, 8.9);
    }
  }

  if (profile.languages.length > 0) {
    layout.section('Languages');
    layout.text(
      profile.languages
        .map((language) =>
          [language.name, language.level].filter(Boolean).join(' — '),
        )
        .join('  ·  '),
      { size: 9, gap: 1 },
    );
  }

  layout.footer(`${profile.fullName || 'CV'} — Curriculum Vitae`);

  const fileName = cvFileName(profile, job.company, job.title);
  return toResult(layout.doc, fileName);
}

export function buildCoverLetterPdf(
  profile: Profile,
  version: CvVersion,
  job: { company: string; title: string },
): PdfResult {
  const layout = new Layout(
    `${profile.fullName} — Cover Letter`,
    profile.fullName,
  );
  header(layout, profile, version.headline || profile.headline);

  const date = new Date().toLocaleDateString(
    version.language === 'id' ? 'id-ID' : 'en-GB',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );
  layout.text(date, { size: 8.8, color: MUTED, gap: 3 });

  layout.text(`Re: ${job.title} — ${job.company}`, {
    size: 9.6,
    bold: true,
    gap: 4,
  });

  layout.text(version.coverLetter.greeting, { size: 10, gap: 3.2 });
  for (const paragraph of version.coverLetter.paragraphs) {
    layout.text(paragraph, { size: 10, gap: 3.2 });
  }
  layout.text(version.coverLetter.closing, { size: 10, gap: 1 });

  layout.footer(`${profile.fullName || 'Cover Letter'} — Cover Letter`);

  const fileName = coverLetterFileName(profile, job.company, job.title);
  return toResult(layout.doc, fileName);
}

function toResult(doc: jsPDF, fileName: string): PdfResult {
  const buffer = doc.output('arraybuffer');
  const blob = new Blob([buffer], { type: 'application/pdf' });
  return {
    blob,
    base64: arrayBufferToBase64(buffer),
    fileName,
  };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x2000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function downloadPdf(result: PdfResult): void {
  const url = URL.createObjectURL(result.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = result.fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function openPdf(result: PdfResult): void {
  const url = URL.createObjectURL(result.blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
