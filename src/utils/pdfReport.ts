import { jsPDF } from 'jspdf';
import type { AnalysisResult, VisualisationKey } from '../types/analysis';
import {
  formatFileSize,
  formatInteger,
  formatNumber,
  formatPercentage,
  formatTimestamp,
} from './formatters';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 15;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 16;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const COLORS = {
  forest: [15, 46, 34] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  ink: [26, 36, 32] as [number, number, number],
  secondary: [70, 84, 78] as [number, number, number],
  muted: [106, 120, 114] as [number, number, number],
  border: [216, 224, 220] as [number, number, number],
  rowAlt: [246, 249, 247] as [number, number, number],
  headerBg: [236, 243, 239] as [number, number, number],
  warnBg: [254, 249, 235] as [number, number, number],
  warnBorder: [217, 179, 92] as [number, number, number],
  warnText: [120, 74, 14] as [number, number, number],
};

function sanitizeFilenameForPdf(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const trimmed = base.slice(0, 48) || 'retinal_image';
  const dateTag = new Date().toISOString().slice(0, 10);
  return `RETINOVA_Report_${trimmed}_${dateTag}.pdf`;
}

function getRegionRgbColor(value: number, minVal: number, maxVal: number): [number, number, number] {
  const range = maxVal - minVal;
  const t = range > 0.001 ? Math.max(0, Math.min(1, (value - minVal) / range)) : 0.5;
  // Calibrated dark-forest -> emerald -> pale-mint luminance ramp
  const r = Math.round(15 + t * (215 - 15));
  const g = Math.round(46 + t * (240 - 46));
  const b = Math.round(34 + t * (228 - 34));
  return [r, g, b];
}

export function generateAnalysisPdfReport(result: AnalysisResult): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  let y = MARGIN_TOP;

  const addNewPage = () => {
    doc.addPage();
    y = MARGIN_TOP + 4;
    // Running subtle top header on continuation pages
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.forest);
    doc.text('RETINOVA', MARGIN_X, 11);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `Retinal Image Analysis Report  ·  ${truncateText(doc, result.imageInfo.filename, 115)}`,
      MARGIN_X + 20,
      11
    );
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, 13.5, PAGE_W - MARGIN_X, 13.5);
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > PAGE_H - MARGIN_BOTTOM) {
      addNewPage();
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(subtitle ? 15 : 11);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...COLORS.forest);
    doc.text(title, MARGIN_X, y);
    y += 1.8;
    doc.setDrawColor(...COLORS.emerald);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_X, y, MARGIN_X + 24, y);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X + 24, y, PAGE_W - MARGIN_X, y);
    y += 4.2;

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.muted);
      const wrapped = doc.splitTextToSize(subtitle, CONTENT_W);
      doc.text(wrapped, MARGIN_X, y);
      y += wrapped.length * 3.6 + 1.5;
    }
  };

  const drawTable = (
    headers: string[],
    rows: string[][],
    colWidths: number[],
    alignments?: Array<'left' | 'right' | 'center'>
  ) => {
    const headerH = 7;
    const rowLineH = 3.8;
    const padX = 2.5;
    const padY = 1.9;

    const drawHeaderRow = () => {
      doc.setFillColor(...COLORS.headerBg);
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.2);
      doc.rect(MARGIN_X, y, CONTENT_W, headerH, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.forest);

      let cx = MARGIN_X;
      headers.forEach((h, idx) => {
        const w = colWidths[idx];
        const align = alignments?.[idx] ?? 'left';
        const tx =
          align === 'right' ? cx + w - padX : align === 'center' ? cx + w / 2 : cx + padX;
        doc.text(h, tx, y + 4.7, { align });
        cx += w;
      });
      y += headerH;
    };

    ensureSpace(headerH + 8);
    drawHeaderRow();

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    rows.forEach((row, rIdx) => {
      const wrappedCells = row.map((cell, cIdx) => {
        const maxW = Math.max(8, colWidths[cIdx] - padX * 2);
        return doc.splitTextToSize(cell, maxW) as string[];
      });
      const maxLines = Math.max(...wrappedCells.map((lines) => lines.length), 1);
      const rowH = maxLines * rowLineH + padY * 2;

      if (y + rowH > PAGE_H - MARGIN_BOTTOM) {
        addNewPage();
        drawHeaderRow();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
      }

      if (rIdx % 2 === 1) {
        doc.setFillColor(...COLORS.rowAlt);
        doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');
      }
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.18);
      doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'S');

      let cx = MARGIN_X;
      wrappedCells.forEach((lines, cIdx) => {
        const w = colWidths[cIdx];
        const align = alignments?.[cIdx] ?? 'left';
        const tx =
          align === 'right' ? cx + w - padX : align === 'center' ? cx + w / 2 : cx + padX;
        doc.setTextColor(...(cIdx === 0 ? COLORS.ink : COLORS.secondary));
        lines.forEach((line, lIdx) => {
          doc.text(line, tx, y + padY + 3 + lIdx * rowLineH, { align });
        });
        cx += w;
      });

      y += rowH;
    });

    y += 5;
  };

  // =========================================================================
  // PAGE 1 — HEADER BANNER
  // =========================================================================
  doc.setFillColor(...COLORS.forest);
  doc.rect(0, 0, PAGE_W, 34, 'F');
  doc.setFillColor(...COLORS.emerald);
  doc.rect(0, 34, PAGE_W, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('RETINOVA', MARGIN_X, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(207, 232, 220);
  doc.text('Retinal Image Analysis Platform  ·  Quantitative Image-Processing Report', MARGIN_X, 23.5);

  doc.setFontSize(8);
  doc.setTextColor(186, 214, 200);
  const generatedDate = formatTimestamp(new Date().toISOString());
  doc.text(`Generated: ${generatedDate}`, PAGE_W - MARGIN_X, 15.5, { align: 'right' });
  doc.text(`Analysed: ${formatTimestamp(result.analysedAt)}`, PAGE_W - MARGIN_X, 20.5, {
    align: 'right',
  });
  doc.text(`Local Browser Execution (${result.processingDurationMs} ms)`, PAGE_W - MARGIN_X, 25.5, {
    align: 'right',
  });

  y = 43;

  // Notice strip at top
  doc.setFillColor(...COLORS.warnBg);
  doc.setDrawColor(...COLORS.warnBorder);
  doc.setLineWidth(0.3);
  const noticeText =
    'NON-DIAGNOSTIC RESEARCH REPORT: All values below are computed strictly through classical pixel-level image processing (HTML5 Canvas). RETINOVA does not use AI/ML and does not diagnose diabetic retinopathy or any ocular condition.';
  const noticeLines = doc.splitTextToSize(noticeText, CONTENT_W - 8) as string[];
  const noticeH = noticeLines.length * 3.7 + 4.5;
  doc.rect(MARGIN_X, y, CONTENT_W, noticeH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.warnText);
  doc.text(noticeLines, MARGIN_X + 4, y + 4.5);
  y += noticeH + 7;

  // =========================================================================
  // 1. IMAGE INFORMATION
  // =========================================================================
  drawSectionHeading('1. Image Information');
  const info = result.imageInfo;
  drawTable(
    ['Property', 'Value', 'Property', 'Value'],
    [
      [
        'Filename',
        info.filename,
        'File Size',
        formatFileSize(info.fileSizeBytes),
      ],
      [
        'Original Dimensions',
        `${info.originalWidth} × ${info.originalHeight} px`,
        'Analysis Dimensions',
        `${info.analysisWidth} × ${info.analysisHeight} px`,
      ],
      [
        'Aspect Ratio',
        info.aspectRatioLabel,
        'Analysed Pixels',
        formatInteger(info.totalAnalysisPixels),
      ],
      [
        'Colour Format',
        info.colourFormat,
        'Non-Black Pixels',
        formatPercentage(result.validation.nonZeroPixelRatio * 100, 2),
      ],
    ],
    [38, 52, 38, 52],
    ['left', 'left', 'left', 'left']
  );

  // =========================================================================
  // 2. SUMMARY IMAGE PROCESSING MEASUREMENTS
  // =========================================================================
  drawSectionHeading(
    '2. Image Characteristics Summary',
    'Primary scalar measurements calculated directly from the normalised 8-bit pixel arrays.'
  );
  drawTable(
    ['Measurement', 'Value', 'Unit / Scale', 'Interpretation Note'],
    [
      [
        'Mean Brightness',
        formatNumber(result.brightness.mean, 2),
        '0–255 (BT.601)',
        'Average grayscale luminance across all analysed pixels.',
      ],
      [
        'Contrast (Std Dev)',
        formatNumber(result.contrast.stdDev, 2),
        '0–127.5 SD',
        'Root-mean-square dispersion of grayscale intensity.',
      ],
      [
        'Intensity Range',
        result.contrast.intensityRange !== null ? `${result.contrast.intensityRange}` : 'Unavailable',
        '0–255 levels',
        `Max (${result.brightness.max ?? '–'}) minus Min (${result.brightness.min ?? '–'}) grayscale value.`,
      ],
      [
        'P5–P95 Spread',
        result.contrast.interPercentileRange !== null
          ? `${result.contrast.interPercentileRange}`
          : 'Unavailable',
        '0–255 levels',
        `Central 90% luminance range (P5: ${result.contrast.p5 ?? '–'}, P95: ${result.contrast.p95 ?? '–'}).`,
      ],
      [
        'Sharpness (Laplacian Var.)',
        formatNumber(result.sharpness.laplacianVariance, 2),
        'rel. units²',
        'Relative focus indicator from 4-neighbour Laplacian. Not clinical.',
      ],
      [
        'Mean Abs. Laplacian',
        formatNumber(result.sharpness.meanAbsoluteLaplacian, 2),
        'rel. units',
        'Average absolute second-derivative edge response.',
      ],
      [
        'Dark Pixels (< 50)',
        formatPercentage(result.brightness.darkPixelPercentage, 2),
        '% of pixels',
        `${formatInteger(result.brightness.darkPixelCount)} pixels below luminance 50.`,
      ],
      [
        'Bright Pixels (> 205)',
        formatPercentage(result.brightness.brightPixelPercentage, 2),
        '% of pixels',
        `${formatInteger(result.brightness.brightPixelCount)} pixels above luminance 205.`,
      ],
      [
        'Mean Sobel Edge Mag.',
        formatNumber(result.meanEdgeMagnitude, 2),
        'gradient mag.',
        'Average 3×3 Sobel edge gradient on smoothed green channel.',
      ],
      [
        'Exploratory Vessel Area',
        formatPercentage(result.vesselCoverageEstimatePct, 2),
        '% active field',
        'Exploratory thresholded residual ratio. Not clinically validated.',
      ],
    ],
    [44, 24, 26, 86],
    ['left', 'right', 'left', 'left']
  );

  // =========================================================================
  // 3. RGB & GRAYSCALE CHANNEL STATISTICS
  // =========================================================================
  drawSectionHeading('3. Colour & Grayscale Channel Statistics');
  drawTable(
    ['Channel', 'Mean', 'Std Dev', 'Median', 'Min', 'Max', 'Range'],
    [
      [
        'Red (R)',
        formatNumber(result.colour.red.mean, 2),
        formatNumber(result.colour.red.stdDev, 2),
        formatNumber(result.colour.red.median, 0),
        formatNumber(result.colour.red.min, 0),
        formatNumber(result.colour.red.max, 0),
        result.colour.red.max !== null && result.colour.red.min !== null
          ? `${result.colour.red.max - result.colour.red.min}`
          : '–',
      ],
      [
        'Green (G)',
        formatNumber(result.colour.green.mean, 2),
        formatNumber(result.colour.green.stdDev, 2),
        formatNumber(result.colour.green.median, 0),
        formatNumber(result.colour.green.min, 0),
        formatNumber(result.colour.green.max, 0),
        result.colour.green.max !== null && result.colour.green.min !== null
          ? `${result.colour.green.max - result.colour.green.min}`
          : '–',
      ],
      [
        'Blue (B)',
        formatNumber(result.colour.blue.mean, 2),
        formatNumber(result.colour.blue.stdDev, 2),
        formatNumber(result.colour.blue.median, 0),
        formatNumber(result.colour.blue.min, 0),
        formatNumber(result.colour.blue.max, 0),
        result.colour.blue.max !== null && result.colour.blue.min !== null
          ? `${result.colour.blue.max - result.colour.blue.min}`
          : '–',
      ],
      [
        'Grayscale (BT.601)',
        formatNumber(result.colour.grayscale.mean, 2),
        formatNumber(result.colour.grayscale.stdDev, 2),
        formatNumber(result.colour.grayscale.median, 0),
        formatNumber(result.colour.grayscale.min, 0),
        formatNumber(result.colour.grayscale.max, 0),
        result.colour.grayscale.max !== null && result.colour.grayscale.min !== null
          ? `${result.colour.grayscale.max - result.colour.grayscale.min}`
          : '–',
      ],
    ],
    [42, 23, 23, 23, 23, 23, 23],
    ['left', 'right', 'right', 'right', 'right', 'right', 'right']
  );

  // =========================================================================
  // 4. BRIGHTNESS DISTRIBUTION
  // =========================================================================
  drawSectionHeading('4. Brightness Range Distribution');
  drawTable(
    ['Brightness Category', 'Luminance Range', 'Pixel Count', 'Share (%)'],
    result.brightness.bands.map((b) => [
      b.label,
      b.range,
      formatInteger(b.count),
      formatPercentage(b.percentage, 2),
    ]),
    [55, 40, 45, 40],
    ['left', 'center', 'right', 'right']
  );

  // =========================================================================
  // 5. 3x3 REGIONAL BRIGHTNESS ANALYSIS (Heatmap + Table)
  // =========================================================================
  ensureSpace(88);
  drawSectionHeading(
    '5. Spatial Region Brightness Analysis (3×3 Grid)',
    'The normalised image is partitioned into 9 non-overlapping regions covering all pixels exactly once.'
  );

  if (result.regions.length === 9) {
    const vals = result.regions.map((r) => r.meanBrightness);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);

    const gridSize = 54; // 54x54 mm visual heatmap on left
    const cellSize = gridSize / 3;
    const gridStartY = y;

    result.regions.forEach((region) => {
      const cx = MARGIN_X + region.col * cellSize;
      const cy = gridStartY + region.row * cellSize;
      const [cr, cg, cb] = getRegionRgbColor(region.meanBrightness, minVal, maxVal);
      doc.setFillColor(cr, cg, cb);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.6);
      doc.rect(cx, cy, cellSize, cellSize, 'FD');

      const isLightCell = cr * 0.299 + cg * 0.587 + cb * 0.114 > 140;
      doc.setTextColor(isLightCell ? 20 : 255, isLightCell ? 36 : 255, isLightCell ? 28 : 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(region.shortLabel, cx + cellSize / 2, cy + 6.5, { align: 'center' });
      doc.setFontSize(8.5);
      doc.text(region.meanBrightness.toFixed(1), cx + cellSize / 2, cy + 12.2, { align: 'center' });
    });

    // Legend under heatmap
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `Min: ${minVal.toFixed(1)}   ·   Max: ${maxVal.toFixed(1)}`,
      MARGIN_X + gridSize / 2,
      gridStartY + gridSize + 4.5,
      { align: 'center' }
    );

    // Compact table on the right of heatmap
    const tableX = MARGIN_X + gridSize + 6;
    const tableW = CONTENT_W - gridSize - 6;
    const rCols = [31, 20, 18, 30, 21];
    const rHeaders = ['Region', 'Mean Lum.', 'Std Dev', 'Mean RGB', 'Pixels'];
    let ty = gridStartY;

    doc.setFillColor(...COLORS.headerBg);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.rect(tableX, ty, tableW, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.forest);

    let rcx = tableX;
    rHeaders.forEach((h, i) => {
      const align = i === 0 ? 'left' : 'right';
      const tx = align === 'right' ? rcx + rCols[i] - 1.8 : rcx + 1.8;
      doc.text(h, tx, ty + 4.2, { align });
      rcx += rCols[i];
    });
    ty += 6.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    const rRowH = 5.3;
    result.regions.forEach((reg, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(...COLORS.rowAlt);
        doc.rect(tableX, ty, tableW, rRowH, 'F');
      }
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.15);
      doc.rect(tableX, ty, tableW, rRowH, 'S');

      const cells = [
        reg.label,
        reg.meanBrightness.toFixed(2),
        reg.stdDevBrightness.toFixed(2),
        `${Math.round(reg.meanRed)}/${Math.round(reg.meanGreen)}/${Math.round(reg.meanBlue)}`,
        formatInteger(reg.pixelCount),
      ];
      let ccx = tableX;
      cells.forEach((c, i) => {
        const align = i === 0 ? 'left' : 'right';
        const tx = align === 'right' ? ccx + rCols[i] - 1.8 : ccx + 1.8;
        doc.setTextColor(...(i === 0 ? COLORS.ink : COLORS.secondary));
        doc.text(c, tx, ty + 3.7, { align });
        ccx += rCols[i];
      });
      ty += rRowH;
    });

    y = Math.max(gridStartY + gridSize + 10, ty + 6);
  }

  // =========================================================================
  // 6. PROCESSING VISUALISATIONS (2×3 Grid)
  // =========================================================================
  const visKeys: VisualisationKey[] = [
    'original',
    'enhanced',
    'grayscale',
    'greenChannel',
    'vesselEnhancement',
    'edgeDetection',
  ];

  // Put visualisations on a fresh clean page if less than 130mm remains
  if (y + 125 > PAGE_H - MARGIN_BOTTOM) {
    addNewPage();
  }

  drawSectionHeading(
    '6. Image Processing Visualisations',
    'All six visualisations were generated locally from the uploaded image pixel buffer. Vessel enhancement is exploratory only.'
  );

  const cols = 2;
  const gapX = 6;
  const gapY = 7;
  const cardW = (CONTENT_W - gapX) / cols;
  const maxImgH = 48;
  const captionH = 12;
  const cardH = maxImgH + captionH;

  visKeys.forEach((key, idx) => {
    const col = idx % cols;
    if (col === 0) {
      ensureSpace(cardH + gapY);
    }
    const vis = result.visualisations[key];
    const cx = MARGIN_X + col * (cardW + gapX);
    const cy = y;

    // Outer frame
    doc.setFillColor(248, 250, 249);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.22);
    doc.rect(cx, cy, cardW, cardH, 'FD');

    // Image box preserving aspect ratio
    const pad = 2;
    const boxW = cardW - pad * 2;
    const boxH = maxImgH - pad * 2;
    const aspect = result.imageInfo.analysisWidth / Math.max(1, result.imageInfo.analysisHeight);
    let drawW = boxW;
    let drawH = drawW / aspect;
    if (drawH > boxH) {
      drawH = boxH;
      drawW = drawH * aspect;
    }
    const imgX = cx + pad + (boxW - drawW) / 2;
    const imgY = cy + pad + (boxH - drawH) / 2;

    doc.setFillColor(12, 18, 15);
    doc.rect(cx + pad, cy + pad, boxW, boxH, 'F');
    try {
      if (vis.dataUrl) {
        doc.addImage(vis.dataUrl, 'PNG', imgX, imgY, drawW, drawH, undefined, 'FAST');
      }
    } catch {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(220, 220, 220);
      doc.text('Image preview unavailable', cx + cardW / 2, cy + maxImgH / 2, { align: 'center' });
    }

    // Caption area
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.forest);
    doc.text(truncateText(doc, vis.title, cardW - 5), cx + 2.5, cy + maxImgH + 4.3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...COLORS.muted);
    const shortNote = vis.isExploratory
      ? 'Exploratory visualisation — not clinically validated segmentation.'
      : truncateText(doc, vis.description, cardW - 5);
    doc.text(shortNote, cx + 2.5, cy + maxImgH + 8.5);

    if (col === cols - 1 || idx === visKeys.length - 1) {
      y += cardH + gapY;
    }
  });

  // =========================================================================
  // 7. PROCESSING METHODOLOGY
  // =========================================================================
  drawSectionHeading('7. Image-Processing Methodology');
  const methodologySteps = [
    ['Stage 1', 'Image Validation', 'Checks MIME type, file extension, non-zero size, resolution bounds, and non-black pixel presence.'],
    ['Stage 2', 'Normalisation', 'Resizes images exceeding 640 px on the longest axis while preserving aspect ratio; extracts 8-bit RGBA buffers.'],
    ['Stage 3', 'Colour Analysis', 'Separates R, G, B, and BT.601 grayscale arrays; builds exact 256-bin histograms and per-channel descriptive statistics.'],
    ['Stage 4', 'Brightness Analysis', 'Evaluates luminance mean/min/max, 5 brightness bands, and percentages of dark (< 50) and bright (> 205) pixels.'],
    ['Stage 5', 'Contrast Analysis', 'Computes global RMS standard deviation, full intensity range, Michelson contrast, and 5th–95th percentile spread.'],
    ['Stage 6', 'Sharpness Analysis', 'Applies a discrete 4-neighbour 2D Laplacian kernel to interior grayscale pixels; reports Laplacian variance.'],
    ['Stage 7', 'Vessel & Edge Views', 'Generates 2–98% stretched RGB, green channel, local background-subtracted exploratory vessel map, and 3×3 Sobel edges.'],
    ['Stage 8', 'Regional Grid', 'Partitions pixels into a 3×3 matrix covering 100% of pixels to compute regional brightness and RGB averages.'],
  ];
  drawTable(['Stage', 'Step', 'Method Summary'], methodologySteps, [18, 36, 126], ['left', 'left', 'left']);

  // =========================================================================
  // 8. SCIENTIFIC LIMITATIONS & NON-DIAGNOSTIC DISCLAIMER
  // =========================================================================
  ensureSpace(34);
  drawSectionHeading('8. Non-Diagnostic Disclaimer & Scientific Limitations');
  const disclaimerParas = [
    'RETINOVA is an academic, client-side quantitative image-processing tool developed for research demonstration. It does NOT employ artificial intelligence, deep learning, convolutional neural networks, or pretrained clinical models.',
    'This report does NOT provide a medical diagnosis, diabetic retinopathy severity grade, disease probability, risk score, or clinical recommendation. Pixel brightness, contrast, histogram spread, and Laplacian sharpness are basic optical/numerical properties that cannot establish or rule out retinal pathology.',
    'The vessel-enhancement output is strictly an exploratory image-processing visualisation produced via local background subtraction and adaptive thresholding. It is not a clinically validated retinal vessel segmentation. Illumination artefacts, circular camera borders, compression noise, and resolution differences can significantly influence all measured values.',
  ];

  doc.setFillColor(...COLORS.warnBg);
  doc.setDrawColor(...COLORS.warnBorder);
  doc.setLineWidth(0.3);

  const wrappedBlocks = disclaimerParas.map(
    (p) => doc.splitTextToSize(p, CONTENT_W - 8) as string[]
  );
  const totalLines = wrappedBlocks.reduce((acc, b) => acc + b.length, 0);
  const boxH = totalLines * 3.6 + (wrappedBlocks.length - 1) * 2.2 + 7;
  ensureSpace(boxH + 4);
  doc.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

  let dy = y + 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.warnText);
  wrappedBlocks.forEach((lines) => {
    doc.text(lines, MARGIN_X + 4, dy);
    dy += lines.length * 3.6 + 2.2;
  });
  y += boxH + 4;

  // =========================================================================
  // FOOTERS ON EVERY PAGE
  // =========================================================================
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, PAGE_H - 11.5, PAGE_W - MARGIN_X, PAGE_H - 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      'RETINOVA · Processed locally in browser · Not for clinical diagnosis',
      MARGIN_X,
      PAGE_H - 7.5
    );
    doc.text(`Page ${p} of ${pageCount}`, PAGE_W - MARGIN_X, PAGE_H - 7.5, { align: 'right' });
  }

  const outFilename = sanitizeFilenameForPdf(result.imageInfo.filename);
  doc.save(outFilename);
  return outFilename;
}

function truncateText(doc: jsPDF, text: string, maxWidthMm: number): string {
  if (doc.getTextWidth(text) <= maxWidthMm) return text;
  let truncated = text;
  while (truncated.length > 3 && doc.getTextWidth(`${truncated}…`) > maxWidthMm) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}
