/**
 * Exports a rendered SVG chart inside a container element as a crisp 2x PNG image,
 * resolving all CSS custom properties (var(--primary), var(--chart-*), etc.)
 * and drawing a clean title + subtitle header matching the active light/dark theme.
 */

const SVG_STYLE_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
  'color',
] as const;

function inlineComputedSvgStyles(source: Element, target: Element): void {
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
  const srcChildren = source.children;
  const tgtChildren = target.children;
  for (let i = 0; i < srcChildren.length && i < tgtChildren.length; i++) {
    inlineComputedSvgStyles(srcChildren[i], tgtChildren[i]);
  }
}

function sanitizeFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'report-chart'
  );
}

export async function downloadChartAsPng(options: {
  container: HTMLElement | null;
  title: string;
  subtitle?: string;
}): Promise<void> {
  const { container, title, subtitle } = options;
  if (!container) {
    throw new Error('Chart container is not ready.');
  }

  const svgEl = container.querySelector('svg');
  if (!svgEl) {
    throw new Error('No chart graphic is available to export.');
  }

  const rect = svgEl.getBoundingClientRect();
  const width = Math.max(320, Math.round(rect.width || Number(svgEl.getAttribute('width')) || 640));
  const height = Math.max(180, Math.round(rect.height || Number(svgEl.getAttribute('height')) || 260));

  const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
  inlineComputedSvgStyles(svgEl, clonedSvg);
  clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clonedSvg.setAttribute('width', String(width));
  clonedSvg.setAttribute('height', String(height));
  if (!clonedSvg.getAttribute('viewBox')) {
    clonedSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  const rootStyle = window.getComputedStyle(document.documentElement);
  const cardEl = container.closest('[data-report-card="true"]') || container;
  const cardComputed = window.getComputedStyle(cardEl);
  const bgColor =
    cardComputed.backgroundColor && cardComputed.backgroundColor !== 'rgba(0, 0, 0, 0)'
      ? cardComputed.backgroundColor
      : rootStyle.getPropertyValue('--card').trim() || '#ffffff';
  const fgColor =
    cardComputed.color || rootStyle.getPropertyValue('--foreground').trim() || '#111827';
  const mutedColor =
    rootStyle.getPropertyValue('--muted-foreground').trim() || '#6b7280';

  const svgString = new XMLSerializer().serializeToString(clonedSvg);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to render chart SVG.'));
      image.src = svgUrl;
    });

    const scale = 2;
    const padX = 24;
    const headerHeight = subtitle ? 56 : 40;
    const padBottom = 20;
    const canvasWidth = width + padX * 2;
    const canvasHeight = height + headerHeight + padBottom;

    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth * scale;
    canvas.height = canvasHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    ctx.scale(scale, scale);

    // Background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Title
    ctx.fillStyle = fgColor;
    ctx.font = '700 15px Inter, system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(title, padX, 18, canvasWidth - padX * 2);

    // Subtitle
    if (subtitle) {
      ctx.fillStyle = mutedColor;
      ctx.font = '500 11px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle, padX, 39, canvasWidth - padX * 2);
    }

    // Chart SVG
    ctx.drawImage(img, padX, headerHeight, width, height);

    const pngBlob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!pngBlob) {
      throw new Error('Failed to encode PNG image.');
    }

    const downloadUrl = URL.createObjectURL(pngBlob);
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = `${sanitizeFileName(title)}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(downloadUrl);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
