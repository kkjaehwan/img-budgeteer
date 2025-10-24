// run with: node generate-images.js
// install: npm install sharp
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const inputRoot = path.resolve(__dirname, 'source');
const outputBase = path.resolve(__dirname, 'public/images');
const MAX_FILE_SIZE = 716800; // 700KB
const MIN_QUALITY = 60;

const convertPngToJpeg = true; // ✅ 옵션: true일 경우 PNG도 JPG로 저장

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

async function compressWithSizeLimit(inputPath, outputPath, format, width) {
  let quality = 85;
  let compressionLevel = 6;
  let buffer;
  let size = Infinity;
  let colors = 256;

  while (quality >= MIN_QUALITY || (format === 'png' && colors >= 32)) {
    try {
      const pipeline = sharp(inputPath).rotate().resize(width);

      buffer =
        format === 'webp'
          ? await pipeline.webp({ quality }).toBuffer()
          : format === 'avif'
          ? await pipeline.avif({ quality }).toBuffer()
          : format === 'jpeg'
          ? await pipeline.jpeg({ quality }).toBuffer()
          : await pipeline
              .png({
                compressionLevel,
                palette: true,
                colors,
                effort: 5,
                adaptiveFiltering: false,
              })
              .toBuffer();

      size = buffer.length;

      if (size <= MAX_FILE_SIZE) {
        fs.writeFileSync(outputPath, buffer);
        return {
          success: true,
          finalQuality: format === 'png' ? `C${colors}` : quality,
          finalSize: size,
        };
      }

      if (format === 'png') {
        colors = colors > 32 ? Math.floor(colors / 2) : colors;
        compressionLevel = Math.min(compressionLevel + 1, 9);
      } else {
        quality -= 5;
      }
    } catch (err) {
      console.error(`❌ Compression failed (${format}, ${width}px):`, err.message);
      throw err;
    }
  }

  fs.writeFileSync(outputPath, buffer);
  return {
    success: false,
    finalQuality: format === 'png' ? `C${colors}` : quality + 5,
    finalSize: size,
  };
}

async function processImage(fullPath, outputDir, name) {
  const ext = path.extname(fullPath).toLowerCase();
  const isPng = ext === '.png';
  const saveAsJpeg = !isPng || convertPngToJpeg;

  for (const { suffix, width } of sizes) {
    // ✅ PNG이고 JPEG으로 변환하지 않을 경우 xl, 2xl 생략
    if (isPng && !convertPngToJpeg && (suffix === 'xl' || suffix === '2xl')) {
      console.log(`⚠️ Skipping ${suffix} PNG for ${name}`);
      continue;
    }

    console.log(`🔄 Processing ${name}.${suffix} (${width}px)`);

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

    console.log(
      `✅ ${name}.${suffix} → ${width}px\n` +
        `   ${saveAsJpeg ? 'JPG' : 'PNG'}: ${(originalResult.finalSize / 1024).toFixed(1)}KB (Q${originalResult.finalQuality}) ${
          originalResult.success ? '' : '⚠️ LIMIT EXCEEDED'
        }\n` +
        `   WebP: ${(webpResult.finalSize / 1024).toFixed(1)}KB (Q${webpResult.finalQuality}) ${
          webpResult.success ? '' : '⚠️ LIMIT EXCEEDED'
        }\n` +
        `   AVIF: ${(avifResult.finalSize / 1024).toFixed(1)}KB (Q${avifResult.finalQuality}) ${
          avifResult.success ? '' : '⚠️ LIMIT EXCEEDED'
        }`
    );
  }
}


(async () => {
  const subDirs = fs
    .readdirSync(inputRoot, { withFileTypes: true })
    .filter((dirent) => dirent.isDirectory())
    .map((dirent) => dirent.name);

  for (const dir of subDirs) {
    console.log(`📁 Processing folder: ${dir}`);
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
        console.error(`❌ Failed to process ${file}:`, err.message);
      }
    }
  }

  console.log('\n🎉 All images processed into /public/images/[source-subfolders]');
})();
