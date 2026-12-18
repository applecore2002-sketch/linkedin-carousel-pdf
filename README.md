# linkedin-carousel-pdf

**Zero-dependency JavaScript carousel PDF generator.** Render crisp LinkedIn & Instagram carousel slides with Canvas 2D, then pack them into a valid multi-page `%PDF-1.4` binary using native JPEG `/DCTDecode` streams — no jsPDF, no pdf-lib, zero npm dependencies.

> ### Free Live Web Studio (zero signup): **<https://uselocafact.com/carousel>**
> Paste your post or bullet points, pick an editorial theme, and export a LinkedIn-ready 1080×1350 PDF directly in your browser.

Companion pages:
- LinkedIn Carousel PDF Maker: <https://uselocafact.com/linkedin-carousel-maker>
- Instagram Carousel Maker (4:5 & 1:1): <https://uselocafact.com/instagram-carousel-maker>

---

## Features

- **Canvas 2D slide renderer** — pixel-measured word wrapping, safe margins, page counters, author handle
- **Hand-rolled multi-page PDF writer** — valid `%PDF-1.4` with `/DCTDecode` image XObjects and byte-accurate `xref` table
- **1080×1350 (4:5 LinkedIn/IG portrait)** and **1080×1080 (square)** output
- **Smart auto-pagination** — manual `---` dividers or automatic Cover + Body + CTA splitting
- **Zero npm dependencies** — single ES module (`carousel-engine.js`), works in browser and Node.js 18+

---

## Quick start

```bash
git clone https://github.com/applecore2002-sketch/linkedin-carousel-pdf.git
cd linkedin-carousel-pdf
```

```js
import {
  CAROUSEL_THEMES,
  parseTextToSlides,
  renderSlideToCanvas,
  buildCarouselPdfUint8Array,
} from './carousel-engine.js';

const rawText = `How we cut deploy time by 70%
Notes from shipping without heavy build pipelines
---
1. Cache immutable assets
- Hash filenames once
- Serve directly from edge CDN
---
Follow for weekly engineering breakdowns.`;

const slides = parseTextToSlides(rawText);
const config = {
  themeId: CAROUSEL_THEMES[0].id,
  aspect: 'portrait', // 'portrait' (1080x1350) | 'square' (1080x1080)
  authorName: 'Alex Rivera',
  authorHandle: '@alexbuilds',
  showPageNumbers: true,
  showWatermark: false,
};

const jpegDataUrls = slides.map((slide, i) => {
  const canvas = document.createElement('canvas');
  renderSlideToCanvas(canvas, slide, i, slides.length, config);
  return canvas.toDataURL('image/jpeg', 0.92);
});

const pdfBytes = buildCarouselPdfUint8Array(jpegDataUrls, 540, 675);
const blob = new Blob([pdfBytes], { type: 'application/pdf' });
```

---

## Exported API (`carousel-engine.js`)

| Export | Purpose |
| --- | --- |
| `CAROUSEL_THEMES` | 6 editorial themes (2 free, 4 pro) |
| `parseTextToSlides(rawText, opts)` | Splits by `---` or auto-paginates raw text into Cover + Body + CTA slides |
| `renderSlideToCanvas(canvas, slide, index, total, config)` | Renders 1080×1350 or 1080×1080 slide on Canvas 2D |
| `dataUrlToUint8Array(dataUrl)` | Converts a base64 `data:` URL into raw `Uint8Array` bytes |
| `buildCarouselPdfUint8Array(jpegDataUrls, widthPt, heightPt)` | Packs JPEG frames into a valid multi-page `%PDF-1.4` binary |

---

## Hosted Web Studio

Prefer a ready-to-use visual studio with live thumbnails and instant export?

**<https://uselocafact.com/carousel>**

- **Free**: Zero signup, up to 4 slides PDF export with subtle watermark
- **Creator Lifetime Pass**: **$19 one-time** (removes watermark, unlocks all 6 themes & unlimited slides)
- **Agency Brand Kit**: **$29 / month**

---

## License

MIT — see [LICENSE](./LICENSE).
