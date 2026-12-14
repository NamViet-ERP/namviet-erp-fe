export interface PrintVoucherSheetOptions {
  documentTitle?: string;
  pageSize?: string;
  pageMargin?: string;
}

/**
 * In phiếu chứng từ (PO / DNTT) qua iframe ẩn — tránh header/footer trình duyệt
 * (title "Mayzer" + URL trang chi tiết).
 * Ngày giờ vẫn có thể hiện nếu user bật "Headers and footers" trong hộp thoại In.
 */
export function printVoucherSheet(
  root: HTMLElement,
  options?: PrintVoucherSheetOptions,
): boolean {
  const documentTitle = options?.documentTitle ?? 'Voucher';
  const pageSize = options?.pageSize ?? 'A4';
  const pageMargin = options?.pageMargin ?? '10mm 12mm';

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('title', documentTitle);
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  });
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDoc = iframe.contentDocument;
  if (!frameWindow || !frameDoc) {
    iframe.remove();
    return false;
  }

  const cleanup = () => {
    iframe.remove();
  };
  frameWindow.addEventListener('afterprint', cleanup, { once: true });
  window.setTimeout(cleanup, 120_000);

  const headParts: string[] = [
    '<meta charset="utf-8" />',
    `<title>${escapeHtml(documentTitle)}</title>`,
  ];

  document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
    const href = (link as HTMLLinkElement).href;
    if (href) headParts.push(`<link rel="stylesheet" href="${escapeAttr(href)}" />`);
  });
  document.querySelectorAll('style').forEach(style => {
    headParts.push(`<style>${style.textContent ?? ''}</style>`);
  });

  headParts.push(`<style>
    :root {
      --po-navy: #0f2c59;
      --po-gold: #c89b3c;
      --po-border: #cbd5e1;
      --po-divider: #e2e8f0;
      --po-head-bg: #f1f5f9;
      --po-zebra: #f8fafc;
      --po-grand-bg: #eef2f7;
      --po-ink: #0f172a;
      --po-body: #1e293b;
      --po-muted: #475569;
      --po-subtle: #64748b;
      --po-sep: #94a3b8;
      --po-white: #ffffff;
      --md-on-surface: #0f172a;
      --md-on-surface-variant: #475569;
      --md-outline: #94a3b8;
      --md-surface-container-low: #f1f5f9;
      --md-surface-container-high: #ffffff;
      --nv-navy: #0f2c59;
      --nv-header-search-placeholder: #64748b;
    }
    *, *::before, *::after {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      box-sizing: border-box;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      color: #0f172a !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .po-voucher-print-sheet,
    .pur-dntt__preview-sheet {
      display: block !important;
      position: static !important;
      width: 100% !important;
      max-width: none !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      box-shadow: none !important;
      background: #fff !important;
      color: #0f172a !important;
    }
    .pur-dntt__preview-sheet .dntt05 {
      padding: 0 !important;
      width: 100% !important;
      max-width: none !important;
      background: #fff !important;
      color: #0f172a !important;
    }
    .no-print {
      display: none !important;
    }
    @page { size: ${escapeHtml(pageSize)}; margin: ${escapeHtml(pageMargin)}; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
    }
  </style>`);

  frameDoc.open();
  frameDoc.write(`<!DOCTYPE html><html lang="vi"><head>${headParts.join('')}</head><body>${root.outerHTML}</body></html>`);
  frameDoc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    frameWindow.focus();
    if (typeof frameWindow.print === 'function') {
      frameWindow.print();
    }
  };

  const images = Array.from(frameDoc.images);
  if (images.length === 0) {
    triggerPrint();
    return true;
  }

  let pending = images.length;
  const done = () => {
    pending -= 1;
    if (pending <= 0) triggerPrint();
  };
  for (const img of images) {
    if (img.complete) done();
    else {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  }
  window.setTimeout(triggerPrint, 3_000);

  return true;
}

export function printPoSheet(root: HTMLElement, documentTitle = 'Purchase Order'): boolean {
  return printVoucherSheet(root, {
    documentTitle,
    pageSize: 'A4',
    pageMargin: '10mm 12mm',
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replaceAll("'", '&#39;');
}
