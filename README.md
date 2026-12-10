# RETINOVA — Retinal Image Analysis Platform

This repository preserves the browser-only platform at the root and also includes the separately trained-model application in [`trained-app/`](./trained-app/README.md). The trained app includes its FastAPI backend, EfficientNet-B0 checkpoint, evaluation artifacts, dashboard, and Windows launch scripts; its dataset and local environment are intentionally not included.

RETINOVA is a client-side retinal fundus image processing and quantitative analysis platform built for academic research demonstration. All decoding, pixel manipulation, statistical calculations, interactive graphing, and PDF report generation run strictly inside the user's browser without any backend, database, cloud storage, or external API.

> **Important Non-Diagnostic Notice:** RETINOVA does **not** use artificial intelligence, machine learning, convolutional neural networks (CNNs), or pretrained clinical models. It does **not** diagnose diabetic retinopathy, grade disease severity, or provide clinical recommendations.

---

## Workflow

`Image Upload` → `8-Stage Local Processing` → `Quantitative Measurements & Visualisations` → `Interactive Graphs` → `PDF Report Export`

---

## Technology Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS
- **Charts & Visualisation:** Recharts
- **Icons:** Lucide React
- **PDF Export:** jsPDF
- **Browser APIs:** HTML5 Canvas (`2d`), File API, Blob, `URL.createObjectURL`

No backend server, Python service, database, authentication, or API keys are required.

---

## Installation & Startup

### Prerequisites
- Node.js (v18 or later recommended)
- npm

### Install Dependencies
```bash
npm install
```

### Start Development Server
```bash
npm run dev
```
The application runs locally on `http://localhost:3000`.

### Build for Production
```bash
npm run build
```

### Type Check
```bash
npm run lint
```

---

## Project Structure

```text
src/
  components/
    EmptyState.tsx            # Actionable empty states (no fabricated charts)
    MetricCard.tsx            # Quantitative measurement display card
    PipelineProgress.tsx      # Real-time 8-stage pipeline execution tracker
    RegionalHeatmap.tsx       # Interactive 3x3 spatial brightness heatmap
    Sidebar.tsx               # Forest-green navigation (4 sections)
    VisualisationViewer.tsx   # Output switcher, split comparison, zoom
  hooks/
    useRetinalAnalysis.ts     # Single-image session state & lifecycle hook
  layouts/
    AppLayout.tsx             # Responsive sidebar + workspace shell
  pages/
    ImageUploadPage.tsx       # Drag-and-drop upload, validation, preview
    ImageAnalysisPage.tsx     # Metadata, scalar metrics, 6 visualisations
    MeasurementsGraphsPage.tsx# 7 Recharts & heatmap analytics views
    ReportPage.tsx            # Report preview & PDF download
  styles/
    tokens.ts                 # Chart palette & pipeline configuration
  types/
    analysis.ts               # Structured TypeScript result definitions
  utils/
    formatters.ts             # Safe numeric, size, date formatting
    graphData.ts              # Dataset builders for Recharts
    imageLoader.ts            # Local File API & HTMLImageElement decoder
    imageProcessing.ts        # 8-stage HTML5 Canvas processing pipeline
    imageValidation.ts        # MIME, extension, size, resolution checks
    measurements.ts           # Pure pixel-array statistical calculations
    pdfReport.ts              # Multi-page programmatic jsPDF generator
```

---

## Image-Processing Methodology (8 Stages)

1. **Image Validation** — Validates file extension (`.jpg`, `.jpeg`, `.png`), MIME type, non-zero size, maximum size (25 MB), dimension limits, browser Canvas 2D support, and verifies that the image is not completely black or empty.
2. **Image Normalisation** — Resizes images whose longest side exceeds `640 px` while preserving aspect ratio for consistent cross-image analysis and safe canvas memory usage. Extracts raw 8-bit `RGBA` pixel buffers.
3. **Colour Analysis** — Separates `R`, `G`, `B`, and grayscale luminance (`0.299R + 0.587G + 0.114B`, ITU-R BT.601) arrays. Computes exact 256-bin histograms, mean, standard deviation, median, minimum, and maximum per channel.
4. **Brightness Analysis** — Evaluates luminance mean, min, max, 5 distribution ranges (`0–50`, `51–101`, `102–152`, `153–203`, `204–255`), percentage of dark pixels (`< 50`), and percentage of bright pixels (`> 205`).
5. **Contrast Analysis** — Calculates RMS grayscale standard deviation, full intensity range (`max - min`), Michelson contrast (`(max - min) / (max + min)`), 5th–95th inter-percentile spread, and absolute deviation from mean (`|I - μ|`) distribution.
6. **Sharpness Analysis** — Convolves interior grayscale pixels with a discrete 4-neighbour 2D Laplacian kernel (`[0, 1, 0; 1, -4, 1; 0, 1, 0]`) and computes both the variance of Laplacian and mean absolute Laplacian response.
7. **Exploratory Vessel & Edge Processing** — Produces six visualisations:
   - **Original (Normalised)**
   - **Contrast-Enhanced** (independent 2nd–98th percentile linear RGB stretching)
   - **Grayscale Luminance** (BT.601)
   - **Green-Channel Extraction** (monochrome 8-bit green channel, where haemoglobin absorption typically yields higher vessel contrast)
   - **Exploratory Vessel-Enhancement Visualisation** (3×3 Gaussian smoothing of green channel → fast integral-image local background estimation → dark-structure residual → adaptive mean + `1.15·σ` thresholding → 3×3 isolated speckle removal)
   - **Sobel Edge Detection** (3×3 horizontal and vertical gradient magnitude `√(Gx² + Gy²)`)
8. **Final Measurements & 3×3 Regional Analysis** — Partitions the normalised image into 9 non-overlapping regions covering 100% of pixels to compute regional mean luminance, standard deviation, and mean RGB averages.

---

## Measurement Explanations

| Measurement | Unit / Scale | Meaning |
| :--- | :--- | :--- |
| **Mean Brightness** | `0–255` | Average BT.601 grayscale intensity across all analysed pixels. |
| **Contrast (Std Dev)** | `0–127.5 SD` | Root-mean-square spread of pixel luminance around the mean. |
| **Intensity Range** | `0–255 levels` | Difference between maximum and minimum grayscale pixel values. |
| **P5–P95 Spread** | `0–255 levels` | Luminance span enclosing the central 90% of pixels (robust to outliers). |
| **Michelson Contrast** | `0–1 ratio` | Dimensionless ratio `(Imax - Imin) / (Imax + Imin)`. |
| **Sharpness (Laplacian Var.)** | `rel. units²` | Variance of discrete 2D Laplacian response; higher indicates stronger edges or high-frequency noise. |
| **Dark / Bright Pixel %** | `% of pixels` | Share of pixels below luminance `50` or above luminance `205`. |
| **Mean Sobel Edge Magnitude** | `gradient mag.` | Average 3×3 first-derivative edge strength on the smoothed green channel. |
| **Exploratory Vessel Area** | `% active field` | Non-border pixel share retained after adaptive thresholding and speckle cleanup. |

---

## Privacy & Session Scope

- Only **one image** is active at a time.
- Images exist only in browser memory (`URL.createObjectURL` and HTML Canvas) during the current session and are automatically revoked when replaced, removed, or when the tab closes.
- No patient identifiers, histories, databases, or external network transmissions are used.

---

## Scientific Limitations

1. **Not a diagnostic instrument:** Scalar optical metrics (brightness, contrast, sharpness, histogram shape) cannot detect, grade, or rule out diabetic retinopathy, glaucoma, macular degeneration, or any other ocular pathology.
2. **Exploratory vessel output:** The vessel-enhancement view is a classical local-thresholding demonstration, not a clinically validated retinal vessel segmentation. Dark borders, haemorrhages, optic disc margins, shadows, or sensor noise can appear in the output.
3. **Sensitivity to acquisition conditions:** Circular black camera borders strongly affect global dark-pixel percentage, mean brightness, and standard deviation. JPEG compression artefacts and sensor noise can artificially inflate Laplacian sharpness variance.
4. **Resolution normalisation:** Resizing very high-resolution images to `640 px` longest side preserves aspect ratio and ensures responsive browser performance, but reduces sensitivity to sub-pixel micro-textures.
