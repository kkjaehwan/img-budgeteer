// run with: node generate-images.js
// install: npm install sharp
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const inputRoot = path.resolve(__dirname, 'source');
const outputBase = path.resolve(__dirname, 'public/images');

// Base max size per output, used as a cap for large sizes
const MAX_FILE_SIZE = 716800; // 700KB

// Format-specific minimum qualities (tuned for visual quality vs. size)
const MIN_QUALITY_JPEG = 50;
const MIN_QUALITY_WEBP = 45;
const MIN_QUALITY_AVIF = 35;
const MIN_PNG_COLORS = 8;

// PNG도 JPG로 저장할지 여부
const convertPngToJpeg = true;

const sizes = [
  { suffix: 'xxs', width: 160 },
  { suffix: 'tiny', width: 320 },
  { suffix: 'thumb', width: 480 },
  { suffix: 'sm', width: 640 },
  { suffix: 'md', width: 960 },
  { suffix: 'lg', width: 1280 },
  { suffix: 'xl', width: 1920 },
  { suffix: '2xl', width: 2880 },
];

const supportedExt = /\.(jpg|jpeg|png)$/i;

// Per-size budget (bytes); larger sizes get larger budgets but capped
function calcSizeBudget(width) {
  if (width <= 320) return 120 * 1024;      // ~120KB
  if (width <= 480) return 180 * 1024;      // ~180KB
  if (width <= 640) return 250 * 1024;      // ~250KB
  if (width <= 960) return 380 * 1024;      // ~380KB
  if (width <= 1280) return 520 * 1024;     // ~520KB
  if (width <= 1920) return Math.min(700 * 1024, MAX_FILE_SIZE); // ~700KB
  return Math.min(900 * 1024, MAX_FILE_SIZE); // 2xl and above (cap at global)
}

async function compressWithSizeLimit(inputPath, outputPath, format, width, opts = {}) {
  const {
    allowAdaptiveResize = true,
    minWidth = Math.max(320, Math.floor(width * 0.7)),
  } = opts;

  let targetWidth = width;
  let quality = 85;
  let compressionLevel = 6;
  let buffer;
  let size = Infinity;
  let colors = 256;
  const budget = calcSizeBudget(width);

  const minQ = format === 'jpeg' ? MIN_QUALITY_JPEG
             : format === 'webp' ? MIN_QUALITY_WEBP
             : format === 'avif' ? MIN_QUALITY_AVIF
             : undefined; // png handled via colors

  while ((minQ !== undefined && quality >= minQ) || (format === 'png' && colors >= MIN_PNG_COLORS)) {
    const pipeline = sharp(inputPath)
      .rotate()
      .resize({ width: targetWidth, fit: 'inside', withoutEnlargement: true });

    buffer =
      format === 'webp'
        ? await pipeline.webp({ quality, effort: 4 }).toBuffer()
        : format === 'avif'
        ? await pipeline.avif({ quality, effort: 4, chromaSubsampling: '4:2:0' }).toBuffer()
        : format === 'jpeg'
        ? await pipeline.jpeg({ quality, mozjpeg: true, progressive: true, chromaSubsampling: '4:2:0' }).toBuffer()
        : await pipeline
            .png({
              compressionLevel,
              palette: true,
              colors,
              effort: 6,
              adaptiveFiltering: false,
            })
            .toBuffer();

    size = buffer.length;

    if (size <= budget) {
      fs.writeFileSync(outputPath, buffer);
      return {
        success: true,
        finalQuality: format === 'png' ? `C${colors}` : quality,
        finalSize: size,
        finalWidth: targetWidth,
        budget,
      };
    }

    // Step compression parameters first
    if (format === 'png') {
      if (colors > MIN_PNG_COLORS) {
        colors = Math.max(MIN_PNG_COLORS, Math.floor(colors / 2));
        compressionLevel = Math.min(compressionLevel + 1, 9);
        continue;
      }
    } else {
      if (quality > (minQ ?? 0)) {
        quality = Math.max(minQ ?? 0, quality - 5);
        continue;
      }
    }

    // If still over budget and allowed, reduce width adaptively and reset quality/colors
    if (allowAdaptiveResize && targetWidth > minWidth) {
      const nextWidth = Math.max(minWidth, Math.floor(targetWidth * 0.85));
      if (nextWidth < targetWidth) {
        targetWidth = nextWidth;
        quality = 85; // reset to try better quality at smaller width
        colors = 256;
        compressionLevel = 6;
        continue;
      }
    }
    // No more room to reduce
    break;
  }

  // Write best-effort output even if over budget
  if (buffer) fs.writeFileSync(outputPath, buffer);
  return {
    success: false,
    finalQuality: format === 'png' ? `C${colors}` : quality,
    finalSize: size,
    finalWidth: targetWidth,
    budget,
  };
}

async function processImage(fullPath, outputDir, name) {
  const ext = path.extname(fullPath).toLowerCase();
  const isPng = ext === '.png';
  const saveAsJpeg = !isPng || convertPngToJpeg;

  for (const { suffix, width } of sizes) {
    // PNG 그대로 둘 경우 가장 큰 사이즈는 스킵
    if (isPng && !convertPngToJpeg && (suffix === 'xl' || suffix === '2xl')) {
      console.log(`Skipping ${suffix} PNG for ${name}`);
      continue;
    }

    console.log(`Processing ${name}.${suffix} (${width}px)`);

    const baseOutput = path.join(outputDir, `${name}.${suffix}`);

    const webpResult = await compressWithSizeLimit(
      fullPath,
      `${baseOutput}.webp`,
      'webp',
      width
    );

    const avifResult = await compressWithSizeLimit(
      fullPath,
      `${baseOutput}.avif`,
      'avif',
      width
    );

    const originalFormat = saveAsJpeg ? 'jpeg' : 'png';
    const originalExt = saveAsJpeg ? 'jpg' : 'png';

    const originalResult = await compressWithSizeLimit(
      fullPath,
      `${baseOutput}.${originalExt}`,
      originalFormat,
      width
    );

    const lines = [
      `${name}.${suffix} · target ${width}px`,
      `   ${saveAsJpeg ? 'JPG' : 'PNG'}: ${(originalResult.finalSize / 1024).toFixed(1)}KB (Q${originalResult.finalQuality}, ${originalResult.finalWidth}px)` +
        (originalResult.success ? '' : '  LIMIT EXCEEDED'),
      `   WebP: ${(webpResult.finalSize / 1024).toFixed(1)}KB (Q${webpResult.finalQuality}, ${webpResult.finalWidth}px)` +
        (webpResult.success ? '' : '  LIMIT EXCEEDED'),
      `   AVIF: ${(avifResult.finalSize / 1024).toFixed(1)}KB (Q${avifResult.finalQuality}, ${avifResult.finalWidth}px)` +
        (avifResult.success ? '' : '  LIMIT EXCEEDED'),
    ];
    console.log(lines.join('\n'));
  }
}

(async () => {
  const subDirs = fs
    .readdirSync(inputRoot, { withFileTypes: true })
    .filter((dirent) => dirent.isDirectory())
    .map((dirent) => dirent.name);

  for (const dir of subDirs) {
    console.log(`Processing folder: ${dir}`);
    const inputPath = path.join(inputRoot, dir);
    const outputDir = path.join(outputBase, dir);
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    const files = fs.readdirSync(inputPath).filter((f) => supportedExt.test(f));

    for (const file of files) {
      const fullPath = path.join(inputPath, file);
      const name = path.parse(file).name;

      try {
        await processImage(fullPath, outputDir, name);
      } catch (err) {
        console.error(`Failed to process ${file}:`, err.message);
      }
    }
  }

  console.log('\nAll images processed into /public/images/[source-subfolders]');
})();

