/**
 * Generates and directly downloads a multi-page A4 landscape PDF file using jsPDF + jspdf-autotable.
 * - Page 1 (when chart exists): Outlet Header + Summary + High-res Chart PNG
 * - Page 2 (or Page 1 if table-only): Outlet Header + Styled Data Table
 * No print preview popup, no browser URL headers.
 */

const SVG_STYLE_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
  'color',
] as const;

function inlineSvgStyles(source: Element, target: Element): void {
  const computed = window.getComputedStyle(source);
  if (target instanceof SVGElement) {
    for (const prop of SVG_STYLE_PROPS) {
      const val = computed.getPropertyValue(prop);
      if (val && val !== 'none' && val !== 'normal' && val !== 'auto') {
        target.style.setProperty(prop, val);
      } else if (prop === 'fill' && val === 'none') {
        target.style.setProperty('fill', 'none');
      } else if (prop === 'stroke' && val === 'none') {
        target.style.setProperty('stroke', 'none');
      }
    }
  }
  for (let i = 0; i < source.children.length && i < target.children.length; i++) {
    inlineSvgStyles(source.children[i], target.children[i]);
  }
}

async function captureSvgAsPng(
  container?: HTMLElement | null
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!container) return null;
  const svgEl = container.querySelector('svg');
  if (!svgEl) return null;
  const rect = svgEl.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;

  const cloned = svgEl.cloneNode(true) as SVGSVGElement;
  inlineSvgStyles(svgEl, cloned);
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('width', String(Math.round(rect.width)));
  cloned.setAttribute('height', String(Math.round(rect.height)));
  if (!cloned.getAttribute('viewBox')) {
    cloned.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
  }

  const xml = new XMLSerializer().serializeToString(cloned);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize chart SVG for PDF.'));
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(rect.width * scale);
    canvas.height = Math.round(rect.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, rect.width, rect.height);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: rect.width,
      height: rect.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** jsPDF's built-in Helvetica font does not include the ₹ glyph; normalize to Rs. for crisp text. */
function pdfSafeText(val: unknown): string {
  return String(val ?? '').replace(/₹\s*/g, 'Rs. ');
}

function sanitizeFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'report'
  );
}

export async function exportReportToPdf(options: {
  title: string;
  outletName?: string;
  subtitle?: string;
  columns: string[];
  rows: Array<Array<string | number | null | undefined>>;
  summary?: string[];
  chartContainer?: HTMLElement | null;
}): Promise<void> {
  const { title, outletName, subtitle, columns, rows, summary, chartContainer } = options;
  const [{ jsPDF }, { default: autoTable }, chartImg] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    captureSvgAsPng(chartContainer),
  ]);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const resolvedOutlet = pdfSafeText((outletName || '').trim() || 'DeskFloow Property');
  const generatedAt = new Date().toLocaleString();

  const drawHeader = (sectionLabel?: string): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(79, 70, 229);
    doc.text(
      `${resolvedOutlet.toUpperCase()}${sectionLabel ? `  •  ${sectionLabel.toUpperCase()}` : ''}`,
      margin,
      14
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(title), margin, 21);

    let nextY = 26;
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(pdfSafeText(subtitle), margin, nextY);
      nextY += 5;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`DeskFloow PMS\nGenerated: ${generatedAt}`, pageWidth - margin, 14, { align: 'right' });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(margin, nextY + 1, pageWidth - margin, nextY + 1);
    return nextY + 6;
  };

  let startY = drawHeader(chartImg ? 'Chart View' : undefined);

  if (summary && summary.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    const summaryText = summary.map(pdfSafeText).join('   |   ');
    const wrapped = doc.splitTextToSize(summaryText, pageWidth - margin * 2);
    doc.text(wrapped, margin, startY);
    startY += wrapped.length * 4.5 + 4;
  }

  if (chartImg) {
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - startY - 16;
    const ratio = Math.min(maxW / chartImg.width, maxH / chartImg.height);
    const drawW = chartImg.width * ratio;
    const drawH = chartImg.height * ratio;
    const drawX = margin + (maxW - drawW) / 2;

    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, startY, maxW, drawH + 6, 2, 2, 'S');
    doc.addImage(chartImg.dataUrl, 'PNG', drawX, startY + 3, drawW, drawH);

    // Page 2: Data Table
    doc.addPage();
    startY = drawHeader('Data Table');
  }

  autoTable(doc, {
    startY,
    head: [columns.map(pdfSafeText)],
    body:
      rows.length > 0
        ? rows.map(r => r.map(pdfSafeText))
        : [[{ content: 'No rows available', colSpan: Math.max(1, columns.length), styles: { halign: 'center' } }]],
    margin: { left: margin, right: margin, bottom: 14 },
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didDrawPage: data => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${resolvedOutlet} — Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - margin,
        pageHeight - 6,
        { align: 'right' }
      );
    },
  });

  doc.save(`${sanitizeFileName(title)}.pdf`);
}
