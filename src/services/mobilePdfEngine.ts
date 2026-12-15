/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Motor Unificado de PDF Mobile Oficial (Formato Smartphone 9:16 — 116 x 206 mm)
 *
 * Garante que TODAS as 4 Bússolas (Pessoal, Amorosa, Profissional e Reconexão)
 * e o Mapa Natal sejam gerados no EXATO mesmo modelo visual mobile da Casa 6
 * para Download, WhatsApp e E-mail.
 *
 * Identidade Visual Casa 6 Mobile:
 * - Fundo Lua: #F4EFE6
 * - Cabeçalho e Destaques Noite: #282566
 * - Ouro Solar: #F0B55E / #B87314
 * - Névoa (Tríade): #E6E3F1
 * - Cartões brancos arredondados com borda #D5D8CC e barra lateral de destaque
 * - Caixa de Reflexão / Diário: #F7E6CD
 */

import type { jsPDF } from 'jspdf';

export type RGB = [number, number, number];

export const MOBILE_PDF_COLORS = {
  NOITE: [40, 37, 102] as RGB,         // #282566
  SOL: [240, 181, 94] as RGB,          // #F0B55E
  SOL_ESCURO: [184, 115, 20] as RGB,   // #B87314
  LUA: [244, 239, 230] as RGB,         // #F4EFE6
  NEVOA: [230, 227, 241] as RGB,       // #E6E3F1
  CREME_QUENTE: [247, 230, 205] as RGB,// #F7E6CD
  CARD_BORDER: [213, 216, 204] as RGB, // #D5D8CC
  TEXTO: [43, 39, 92] as RGB,          // #2B275C
  MUTED: [110, 103, 138] as RGB,       // #6E678A
  OLIVA: [125, 138, 112] as RGB,       // #7D8A70
  WHITE: [255, 255, 255] as RGB,
  GREEN_BG: [236, 253, 245] as RGB,
  GREEN_BORDER: [167, 243, 208] as RGB,
  GREEN_TEXT: [6, 95, 70] as RGB,
  AMBER_BG: [255, 247, 237] as RGB,
  AMBER_BORDER: [254, 215, 170] as RGB,
  AMBER_TEXT: [154, 52, 18] as RGB,
  ROSE_BG: [254, 242, 242] as RGB,
  ROSE_BORDER: [254, 202, 202] as RGB,
  ROSE_TEXT: [185, 28, 28] as RGB
};

export const MOBILE_PAGE_W = 116; // ~440px smartphone reading width
export const MOBILE_PAGE_H = 206; // 9:16 portrait mobile aspect ratio

export function cleanEditorialText(raw?: string): string {
  return (raw || '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanParagraphs(raw?: string): string[] {
  return (raw || '')
    .split(/\n+/)
    .map((line) => cleanEditorialText(line))
    .filter(Boolean);
}

export function slugifyPdfName(raw?: string): string {
  return (raw || 'Cliente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Falha ao converter PDF para Base64.'));
    reader.readAsDataURL(blob);
  });
}

export interface MobilePdfCardOptions {
  title: string;
  kicker?: string;
  paragraphs: string[];
  accent?: RGB;
  variant?: 'white' | 'tint' | 'warm' | 'green' | 'amber' | 'rose';
  italicBody?: boolean;
  fontSize?: number;
}

export interface MobilePdfOutput {
  file: File;
  blob: Blob;
  fileName: string;
  base64: string;
}

export class MobilePdfBuilder {
  public readonly doc: jsPDF;
  public readonly pageW = MOBILE_PAGE_W;
  public readonly pageH = MOBILE_PAGE_H;
  public readonly marginX = 6.5;
  public readonly contentW = MOBILE_PAGE_W - 13; // 103 mm
  public readonly maxY = MOBILE_PAGE_H - 12; // 194 mm
  public y = 0;
  public pageNumber = 1;

  private headerLabel: string;
  private clientShortName: string;
  private footerLeft: string;

  private constructor(
    doc: jsPDF,
    opts: { headerLabel: string; clientShortName: string; footerLeft?: string }
  ) {
    this.doc = doc;
    this.headerLabel = cleanEditorialText(opts.headerLabel);
    this.clientShortName = cleanEditorialText(opts.clientShortName);
    this.footerLeft = cleanEditorialText(opts.footerLeft || 'Casa 6 · Bianca Tofoli');
  }

  public static async create(opts: {
    headerLabel: string;
    clientShortName: string;
    footerLeft?: string;
  }): Promise<MobilePdfBuilder> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [MOBILE_PAGE_W, MOBILE_PAGE_H]
    });
    return new MobilePdfBuilder(doc, opts);
  }

  private drawPageBackgroundAndFooter() {
    this.doc.setFillColor(...MOBILE_PDF_COLORS.LUA);
    this.doc.rect(0, 0, this.pageW, this.pageH, 'F');

    this.doc.setDrawColor(...MOBILE_PDF_COLORS.CARD_BORDER);
    this.doc.setLineWidth(0.25);
    this.doc.line(this.marginX, this.pageH - 9, this.pageW - this.marginX, this.pageH - 9);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(7.2);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.MUTED);
    this.doc.text(this.footerLeft, this.marginX, this.pageH - 4.8);
    this.doc.text(`Pág. ${this.pageNumber}`, this.pageW - this.marginX, this.pageH - 4.8, {
      align: 'right'
    });
  }

  public drawCoverHeader(opts: {
    kicker?: string;
    title: string;
    subtitle?: string;
    clientName: string;
    triadeLine?: string;
    metaLine?: string;
  }) {
    this.drawPageBackgroundAndFooter();

    const kicker = cleanEditorialText(opts.kicker || 'CASA 6 · BIANCA TOFOLI');
    const title = cleanEditorialText(opts.title);
    const subtitle = opts.subtitle ? cleanEditorialText(opts.subtitle) : '';
    const clientName = cleanEditorialText(opts.clientName);
    const metaLine = opts.metaLine ? cleanEditorialText(opts.metaLine) : '';

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(16.5);
    const titleLines = this.doc.splitTextToSize(title, this.contentW - 4) as string[];

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.2);
    const subLines = subtitle ? (this.doc.splitTextToSize(subtitle, this.contentW - 6) as string[]) : [];

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(13);
    const nameLines = this.doc.splitTextToSize(clientName, this.contentW - 6) as string[];

    const headerH =
      14 +
      titleLines.length * 6.2 +
      (subLines.length > 0 ? subLines.length * 3.8 + 1.5 : 0) +
      nameLines.length * 5.2 +
      (metaLine ? 6.5 : 2) +
      5;

    // Cabeçalho Roxo Profundo Casa 6
    this.doc.setFillColor(...MOBILE_PDF_COLORS.NOITE);
    this.doc.rect(0, 0, this.pageW, headerH, 'F');

    // Filete Dourado Inferior
    this.doc.setFillColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.rect(0, headerH, this.pageW, 1.8, 'F');

    let cy = 9.5;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(7.6);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.text(kicker.toUpperCase(), this.pageW / 2, cy, { align: 'center' });
    cy += 7;

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(16.5);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.WHITE);
    this.doc.text(titleLines, this.pageW / 2, cy, { align: 'center' });
    cy += titleLines.length * 6.2;

    if (subLines.length > 0) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.2);
      this.doc.setTextColor(220, 215, 240);
      this.doc.text(subLines, this.pageW / 2, cy, { align: 'center' });
      cy += subLines.length * 3.8 + 2;
    } else {
      cy += 1;
    }

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(13);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.text(nameLines, this.pageW / 2, cy, { align: 'center' });
    cy += nameLines.length * 5.2;

    if (metaLine) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.6);
      this.doc.setTextColor(218, 214, 236);
      const mLines = this.doc.splitTextToSize(metaLine, this.contentW - 4) as string[];
      this.doc.text(mLines, this.pageW / 2, cy + 1, { align: 'center' });
    }

    this.y = headerH + 1.8;

    // Faixa Tríade / Subcabeçalho Névoa (#E6E3F1) idêntica à Bússola Mobile
    if (opts.triadeLine) {
      const triadeClean = cleanEditorialText(opts.triadeLine);
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.8);
      const tLines = this.doc.splitTextToSize(triadeClean, this.contentW - 4) as string[];
      const stripH = Math.max(9.5, tLines.length * 3.8 + 4.5);

      this.doc.setFillColor(...MOBILE_PDF_COLORS.NEVOA);
      this.doc.rect(0, this.y, this.pageW, stripH, 'F');
      this.doc.setDrawColor(...MOBILE_PDF_COLORS.CARD_BORDER);
      this.doc.setLineWidth(0.25);
      this.doc.line(0, this.y + stripH, this.pageW, this.y + stripH);

      this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
      this.doc.text(tLines, this.pageW / 2, this.y + 5.3, { align: 'center' });
      this.y += stripH + 4.5;
    } else {
      this.y += 5;
    }
  }

  public addContinuationPage(subtitle?: string) {
    this.doc.addPage([this.pageW, this.pageH], 'portrait');
    this.pageNumber += 1;
    this.drawPageBackgroundAndFooter();

    const barH = 15.5;
    this.doc.setFillColor(...MOBILE_PDF_COLORS.NOITE);
    this.doc.rect(0, 0, this.pageW, barH, 'F');
    this.doc.setFillColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.rect(0, barH, this.pageW, 1.1, 'F');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(6.8);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.text(this.headerLabel.toUpperCase(), this.marginX, 6.2);

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(10.5);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.WHITE);
    const leftTitle = subtitle ? cleanEditorialText(subtitle) : this.clientShortName;
    const clippedLeft = leftTitle.length > 42 ? `${leftTitle.slice(0, 41)}...` : leftTitle;
    this.doc.text(clippedLeft, this.marginX, 12.2);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(7.2);
    this.doc.setTextColor(220, 216, 238);
    const shortClient =
      this.clientShortName.length > 22 ? `${this.clientShortName.slice(0, 21)}...` : this.clientShortName;
    this.doc.text(shortClient, this.pageW - this.marginX, 12.2, { align: 'right' });

    this.y = barH + 5.5;
  }

  public ensureSpace(neededMm: number, nextPageSubtitle?: string) {
    if (this.y + neededMm > this.maxY) {
      this.addContinuationPage(nextPageSubtitle);
    }
  }

  public addSectionHeading(kicker: string, title: string, forceNewPage = false) {
    const cleanTitle = cleanEditorialText(title);
    const cleanKicker = cleanEditorialText(kicker);
    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(12.2);
    const tLines = this.doc.splitTextToSize(cleanTitle, this.contentW) as string[];
    const needed = 8 + tLines.length * 4.8 + 16;

    if (forceNewPage && this.y > 26) {
      this.addContinuationPage(cleanTitle);
    } else if (this.y + needed > this.maxY) {
      this.addContinuationPage(cleanTitle);
    }

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(7.2);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL_ESCURO);
    this.doc.text(cleanKicker.toUpperCase(), this.marginX, this.y + 3);

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(12.2);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
    this.doc.text(tLines, this.marginX, this.y + 8.5);

    const lineY = this.y + 8.5 + (tLines.length - 1) * 4.8 + 2.5;
    this.doc.setDrawColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.setLineWidth(0.6);
    this.doc.line(this.marginX, lineY, this.pageW - this.marginX, lineY);

    this.y = lineY + 4;
  }

  public addEpigraph(quote: string, author: string) {
    const cleanQ = `“${cleanEditorialText(quote)}”`;
    const cleanA = cleanEditorialText(author);
    this.doc.setFont('times', 'italic');
    this.doc.setFontSize(9.2);
    const qLines = this.doc.splitTextToSize(cleanQ, this.contentW - 6) as string[];
    const totalH = qLines.length * 4.2 + 7;

    this.ensureSpace(totalH + 2);

    this.doc.setFont('times', 'italic');
    this.doc.setFontSize(9.2);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
    this.doc.text(qLines, this.pageW - this.marginX, this.y + 3.5, { align: 'right' });

    const authorY = this.y + 3.5 + qLines.length * 4.2 + 0.5;
    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(8.2);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL_ESCURO);
    this.doc.text(cleanA, this.pageW - this.marginX, authorY, { align: 'right' });

    this.y = authorY + 4.5;
  }

  public addCard(opts: MobilePdfCardOptions) {
    const fontSize = opts.fontSize || 9.2;
    const lineH = fontSize * 0.48;
    const innerW = this.contentW - 10;

    this.doc.setFont(opts.italicBody ? 'times' : 'helvetica', opts.italicBody ? 'italic' : 'normal');
    this.doc.setFontSize(fontSize);

    const wrapped: string[] = [];
    opts.paragraphs.forEach((raw, idx) => {
      const cleaned = cleanEditorialText(raw);
      if (!cleaned) return;
      const lines = this.doc.splitTextToSize(cleaned, innerW) as string[];
      wrapped.push(...lines);
      if (idx < opts.paragraphs.length - 1 && !cleaned.startsWith('•')) {
        wrapped.push('');
      }
    });

    if (wrapped.length === 0) return;

    const paletteMap = {
      white: {
        bg: MOBILE_PDF_COLORS.WHITE,
        border: MOBILE_PDF_COLORS.CARD_BORDER,
        title: MOBILE_PDF_COLORS.SOL_ESCURO,
        text: MOBILE_PDF_COLORS.TEXTO,
        accent: opts.accent || MOBILE_PDF_COLORS.SOL
      },
      tint: {
        bg: MOBILE_PDF_COLORS.NEVOA,
        border: [204, 199, 224] as RGB,
        title: MOBILE_PDF_COLORS.NOITE,
        text: MOBILE_PDF_COLORS.NOITE,
        accent: opts.accent || MOBILE_PDF_COLORS.NOITE
      },
      warm: {
        bg: MOBILE_PDF_COLORS.CREME_QUENTE,
        border: [232, 206, 168] as RGB,
        title: MOBILE_PDF_COLORS.NOITE,
        text: MOBILE_PDF_COLORS.NOITE,
        accent: opts.accent || MOBILE_PDF_COLORS.SOL
      },
      green: {
        bg: MOBILE_PDF_COLORS.GREEN_BG,
        border: MOBILE_PDF_COLORS.GREEN_BORDER,
        title: MOBILE_PDF_COLORS.GREEN_TEXT,
        text: [6, 78, 59] as RGB,
        accent: [16, 185, 129] as RGB
      },
      amber: {
        bg: MOBILE_PDF_COLORS.AMBER_BG,
        border: MOBILE_PDF_COLORS.AMBER_BORDER,
        title: MOBILE_PDF_COLORS.AMBER_TEXT,
        text: [124, 45, 18] as RGB,
        accent: [245, 158, 11] as RGB
      },
      rose: {
        bg: MOBILE_PDF_COLORS.ROSE_BG,
        border: MOBILE_PDF_COLORS.ROSE_BORDER,
        title: MOBILE_PDF_COLORS.ROSE_TEXT,
        text: [136, 19, 55] as RGB,
        accent: [225, 29, 72] as RGB
      }
    };

    const style = paletteMap[opts.variant || 'white'];

    const titleBase = cleanEditorialText(opts.title);
    let cursor = 0;
    let isContinuation = false;

    while (cursor < wrapped.length) {
      const displayTitle = isContinuation ? `${titleBase} (Continuação)` : titleBase;
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.0);
      const titleLines = this.doc.splitTextToSize(displayTitle.toUpperCase(), innerW) as string[];
      const kickerExtra = opts.kicker && !isContinuation ? 4.2 : 0;
      const headerH = 5.5 + kickerExtra + titleLines.length * 3.8 + 2.5;
      const bottomPad = 4.5;

      let available = this.maxY - this.y;
      if (available < headerH + lineH * 2 + bottomPad) {
        this.addContinuationPage(titleBase);
        available = this.maxY - this.y;
      }

      const maxLinesHere = Math.max(1, Math.floor((available - headerH - bottomPad) / lineH));
      const chunk = wrapped.slice(cursor, cursor + maxLinesHere);
      // Trim trailing blank line inside a chunk
      while (chunk.length > 1 && chunk[chunk.length - 1] === '') {
        chunk.pop();
      }
      const cardH = Math.max(16, headerH + chunk.length * lineH + bottomPad);

      this.doc.setFillColor(...style.bg);
      this.doc.setDrawColor(...style.border);
      this.doc.setLineWidth(0.3);
      this.doc.roundedRect(this.marginX, this.y, this.contentW, cardH, 3.2, 3.2, 'FD');

      // Tarja lateral esquerda
      this.doc.setFillColor(...style.accent);
      this.doc.rect(this.marginX, this.y + 2.2, 1.5, cardH - 4.4, 'F');

      let ty = this.y + 5.8;
      if (opts.kicker && !isContinuation) {
        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(6.8);
        this.doc.setTextColor(...MOBILE_PDF_COLORS.MUTED);
        this.doc.text(cleanEditorialText(opts.kicker).toUpperCase(), this.marginX + 5.2, ty);
        ty += 4.2;
      }

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.0);
      this.doc.setTextColor(...style.title);
      this.doc.text(titleLines, this.marginX + 5.2, ty);
      ty += titleLines.length * 3.8 + 1.8;

      this.doc.setFont(opts.italicBody ? 'times' : 'helvetica', opts.italicBody ? 'italic' : 'normal');
      this.doc.setFontSize(fontSize);
      this.doc.setTextColor(...style.text);
      this.doc.text(chunk, this.marginX + 5.2, ty);

      this.y += cardH + 3.6;
      cursor += maxLinesHere;
      isContinuation = true;
    }
  }

  public addBadgeGrid(
    items: Array<{ label: string; value: string; sub?: string }>,
    cols: 2 | 3 = 2
  ) {
    if (items.length === 0) return;
    const gap = 2.8;
    const boxW = (this.contentW - gap * (cols - 1)) / cols;
    const rowH = items.some((i) => i.sub) ? 16 : 13.5;

    for (let i = 0; i < items.length; i += cols) {
      this.ensureSpace(rowH + 3);
      const rowItems = items.slice(i, i + cols);
      rowItems.forEach((item, colIdx) => {
        const bx = this.marginX + colIdx * (boxW + gap);
        this.doc.setFillColor(...MOBILE_PDF_COLORS.WHITE);
        this.doc.setDrawColor(...MOBILE_PDF_COLORS.CARD_BORDER);
        this.doc.setLineWidth(0.28);
        this.doc.roundedRect(bx, this.y, boxW, rowH, 2.8, 2.8, 'FD');

        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(6.6);
        this.doc.setTextColor(...MOBILE_PDF_COLORS.MUTED);
        this.doc.text(cleanEditorialText(item.label).toUpperCase(), bx + boxW / 2, this.y + 4.6, {
          align: 'center'
        });

        this.doc.setFont('times', 'bold');
        this.doc.setFontSize(10.2);
        this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
        this.doc.text(cleanEditorialText(item.value), bx + boxW / 2, this.y + 10, {
          align: 'center'
        });

        if (item.sub) {
          this.doc.setFont('helvetica', 'normal');
          this.doc.setFontSize(6.8);
          this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL_ESCURO);
          this.doc.text(cleanEditorialText(item.sub), bx + boxW / 2, this.y + 14.1, {
            align: 'center'
          });
        }
      });
      this.y += rowH + 2.6;
    }
    this.y += 1.2;
  }

  public addImageCard(opts: {
    title: string;
    subtitle?: string;
    imageDataUrl: string;
    imageSizeMm?: number;
    legend?: Array<{ label: string; color: RGB }>;
  }) {
    const imgSize = Math.min(opts.imageSizeMm || 88, this.contentW - 10);
    const hasLegend = Boolean(opts.legend && opts.legend.length > 0);
    const legendH = hasLegend ? 11 : 0;
    const cardH = 14 + imgSize + legendH + 4;

    this.ensureSpace(cardH + 3, opts.title);

    this.doc.setFillColor(...MOBILE_PDF_COLORS.WHITE);
    this.doc.setDrawColor(...MOBILE_PDF_COLORS.CARD_BORDER);
    this.doc.setLineWidth(0.3);
    this.doc.roundedRect(this.marginX, this.y, this.contentW, cardH, 3.5, 3.5, 'FD');

    this.doc.setFillColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.rect(this.marginX, this.y, this.contentW, 1.3, 'F');

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(11);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
    this.doc.text(cleanEditorialText(opts.title), this.pageW / 2, this.y + 7.2, { align: 'center' });

    if (opts.subtitle) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.2);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.MUTED);
      this.doc.text(cleanEditorialText(opts.subtitle), this.pageW / 2, this.y + 11.4, { align: 'center' });
    }

    const imgX = (this.pageW - imgSize) / 2;
    const imgY = this.y + 13.5;
    this.doc.addImage(opts.imageDataUrl, 'PNG', imgX, imgY, imgSize, imgSize, undefined, 'FAST');

    if (opts.legend && opts.legend.length > 0) {
      // 2 linhas de 3 itens para caber perfeitamente no mobile
      const perRow = 3;
      const colW = (this.contentW - 8) / perRow;
      opts.legend.forEach((lg, idx) => {
        const row = Math.floor(idx / perRow);
        const col = idx % perRow;
        const lx = this.marginX + 5 + col * colW;
        const ly = imgY + imgSize + 4.5 + row * 4.8;
        this.doc.setFillColor(...lg.color);
        this.doc.circle(lx + 1.2, ly - 1, 1.1, 'F');
        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(6.6);
        this.doc.setTextColor(...MOBILE_PDF_COLORS.TEXTO);
        this.doc.text(lg.label, lx + 3.4, ly);
      });
    }

    this.y += cardH + 3.8;
  }

  public addTableCard(opts: {
    title: string;
    headers: string[];
    colXOffsets: number[];
    rows: Array<{ cells: string[]; highlightLast?: 'red' | 'green' }>;
  }) {
    if (opts.rows.length === 0) return;

    const rowH = 5.4;
    const drawTableHeader = (isCont: boolean) => {
      this.doc.setFillColor(...MOBILE_PDF_COLORS.NOITE);
      this.doc.roundedRect(this.marginX, this.y, this.contentW, 7.2, 2, 2, 'F');

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.2);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL);
      this.doc.text(
        `${cleanEditorialText(opts.title).toUpperCase()}${isCont ? ' (CONT.)' : ''}`,
        this.marginX + 3,
        this.y + 4.8
      );
      this.y += 7.8;

      this.doc.setFillColor(...MOBILE_PDF_COLORS.NEVOA);
      this.doc.rect(this.marginX, this.y, this.contentW, 5.4, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(6.7);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
      opts.headers.forEach((h, i) => {
        this.doc.text(h.toUpperCase(), this.marginX + (opts.colXOffsets[i] || 0), this.y + 3.8);
      });
      this.y += 5.4;
    };

    this.ensureSpace(24, opts.title);
    drawTableHeader(false);

    opts.rows.forEach((row, idx) => {
      if (this.y + rowH > this.maxY) {
        this.addContinuationPage(opts.title);
        drawTableHeader(true);
      }

      if (idx % 2 === 0) {
        this.doc.setFillColor(...MOBILE_PDF_COLORS.WHITE);
      } else {
        this.doc.setFillColor(250, 248, 244);
      }
      this.doc.rect(this.marginX, this.y, this.contentW, rowH, 'F');
      this.doc.setDrawColor(235, 229, 220);
      this.doc.setLineWidth(0.18);
      this.doc.line(this.marginX, this.y + rowH, this.marginX + this.contentW, this.y + rowH);

      row.cells.forEach((cell, cIdx) => {
        const isFirst = cIdx === 0;
        const isLast = cIdx === row.cells.length - 1;
        this.doc.setFont('helvetica', isFirst ? 'bold' : 'normal');
        this.doc.setFontSize(7.3);
        if (isLast && row.highlightLast === 'red') {
          this.doc.setTextColor(...MOBILE_PDF_COLORS.ROSE_TEXT);
        } else if (isLast && row.highlightLast === 'green') {
          this.doc.setTextColor(...MOBILE_PDF_COLORS.GREEN_TEXT);
        } else if (isFirst) {
          this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
        } else {
          this.doc.setTextColor(...MOBILE_PDF_COLORS.TEXTO);
        }
        this.doc.text(cleanEditorialText(cell), this.marginX + (opts.colXOffsets[cIdx] || 0), this.y + 3.8);
      });

      this.y += rowH;
    });

    this.y += 4;
  }

  public addProgressBarsCard(opts: {
    title: string;
    items: Array<{ label: string; pct: number; color: RGB }>;
    footerNote?: string;
  }) {
    const barRowH = 8.2;
    const footerH = opts.footerNote ? 6 : 0;
    const cardH = 12 + opts.items.length * barRowH + footerH + 2;

    this.ensureSpace(cardH + 3, opts.title);

    this.doc.setFillColor(...MOBILE_PDF_COLORS.WHITE);
    this.doc.setDrawColor(...MOBILE_PDF_COLORS.CARD_BORDER);
    this.doc.setLineWidth(0.3);
    this.doc.roundedRect(this.marginX, this.y, this.contentW, cardH, 3.2, 3.2, 'FD');

    this.doc.setFillColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.rect(this.marginX, this.y + 2.2, 1.5, cardH - 4.4, 'F');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL_ESCURO);
    this.doc.text(cleanEditorialText(opts.title).toUpperCase(), this.marginX + 5.2, this.y + 6.5);

    let by = this.y + 11.5;
    const barX = this.marginX + 5.2;
    const barW = this.contentW - 10.4;

    opts.items.forEach((it) => {
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.6);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
      this.doc.text(cleanEditorialText(it.label), barX, by);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.MUTED);
      this.doc.text(`${Math.round(it.pct)}%`, barX + barW, by, { align: 'right' });

      this.doc.setFillColor(238, 234, 226);
      this.doc.roundedRect(barX, by + 1.4, barW, 2.6, 1.2, 1.2, 'F');
      this.doc.setFillColor(...it.color);
      const fillW = Math.max(2, (barW * Math.min(100, Math.max(0, it.pct))) / 100);
      this.doc.roundedRect(barX, by + 1.4, fillW, 2.6, 1.2, 1.2, 'F');

      by += barRowH;
    });

    if (opts.footerNote) {
      this.doc.setFont('helvetica', 'italic');
      this.doc.setFontSize(7.4);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.MUTED);
      this.doc.text(cleanEditorialText(opts.footerNote), barX, by + 2.5);
    }

    this.y += cardH + 3.6;
  }

  public addClosingBanner(opts: {
    kicker?: string;
    headline: string;
    body?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    signature?: string;
  }) {
    const innerW = this.contentW - 12;
    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(14);
    const headLines = this.doc.splitTextToSize(cleanEditorialText(opts.headline), innerW) as string[];

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.5);
    const bodyLines = opts.body ? (this.doc.splitTextToSize(cleanEditorialText(opts.body), innerW) as string[]) : [];

    const kickerH = opts.kicker ? 6 : 0;
    const headH = headLines.length * 5.8 + 2;
    const bodyH = bodyLines.length > 0 ? bodyLines.length * 4.1 + 3 : 0;
    const ctaH = opts.ctaLabel && opts.ctaUrl ? 12 : 0;
    const sigH = opts.signature ? 6.5 : 0;
    const bannerH = Math.max(24, 9 + kickerH + headH + bodyH + ctaH + sigH);

    this.ensureSpace(bannerH + 3, 'Encerramento');

    this.doc.setFillColor(...MOBILE_PDF_COLORS.NOITE);
    this.doc.roundedRect(this.marginX, this.y, this.contentW, bannerH, 4, 4, 'F');
    this.doc.setDrawColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.setLineWidth(0.5);
    this.doc.roundedRect(this.marginX + 1.3, this.y + 1.3, this.contentW - 2.6, bannerH - 2.6, 3.2, 3.2, 'S');

    let cy = this.y + 7.5;
    if (opts.kicker) {
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.4);
      this.doc.setTextColor(218, 214, 236);
      this.doc.text(cleanEditorialText(opts.kicker).toUpperCase(), this.pageW / 2, cy, { align: 'center' });
      cy += 6.2;
    }

    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(14);
    this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL);
    this.doc.text(headLines, this.pageW / 2, cy, { align: 'center' });
    cy += headLines.length * 5.8 + 1.5;

    if (bodyLines.length > 0) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(238, 236, 246);
      this.doc.text(bodyLines, this.pageW / 2, cy, { align: 'center' });
      cy += bodyLines.length * 4.1 + 3;
    }

    if (opts.ctaLabel && opts.ctaUrl) {
      const btnW = 64;
      const btnH = 8.5;
      const btnX = (this.pageW - btnW) / 2;
      this.doc.setFillColor(...MOBILE_PDF_COLORS.SOL);
      this.doc.roundedRect(btnX, cy, btnW, btnH, 4.2, 4.2, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.NOITE);
      this.doc.textWithLink(cleanEditorialText(opts.ctaLabel), this.pageW / 2, cy + 5.6, {
        align: 'center',
        url: opts.ctaUrl
      });
      cy += btnH + 4;
    }

    if (opts.signature) {
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.4);
      this.doc.setTextColor(...MOBILE_PDF_COLORS.SOL);
      this.doc.text(cleanEditorialText(opts.signature), this.pageW / 2, this.y + bannerH - 4.2, {
        align: 'center'
      });
    }

    this.y += bannerH + 4;
  }

  public async outputFile(fileName: string): Promise<MobilePdfOutput> {
    const blob = this.doc.output('blob');
    const file = new File([blob], fileName, { type: 'application/pdf' });
    const base64 = await blobToBase64(blob);
    return { file, blob, fileName, base64 };
  }
}
