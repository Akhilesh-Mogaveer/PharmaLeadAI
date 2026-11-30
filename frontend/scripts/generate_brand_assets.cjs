const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const inputPath = path.join(__dirname, '../public/brand/pharmalead-orbit-logo-original.png');
const data = fs.readFileSync(inputPath);
const src = PNG.sync.read(data);

const width = src.width;
const height = src.height;

// Background vignette model
function getBg(x, y) {
  const dx = (x - 1086) / 1000;
  const dy = (y - 362) / 360;
  const dist2 = dx * dx + dy * dy;
  return {
    r: Math.max(4, 14 - dist2 * 6),
    g: Math.max(6, 19 - dist2 * 8),
    b: Math.max(25, 68 - dist2 * 22),
  };
}

function processAsset(minX, maxX, minY, maxY, mode = 'dark', keepTagline = true) {
  const pad = 12;
  const x0 = Math.max(0, minX - pad);
  const x1 = Math.min(width, maxX + pad);
  const y0 = Math.max(0, minY - pad);
  const y1 = Math.min(height, maxY + pad);

  const w = x1 - x0;
  const h = y1 - y0;

  const out = new PNG({ width: w, height: h });

  for (let y = 0; y < h; y++) {
    const srcY = y0 + y;
    for (let x = 0; x < w; x++) {
      const srcX = x0 + x;
      const srcIdx = (srcY * width + srcX) * 4;
      const dstIdx = (y * w + x) * 4;

      if (!keepTagline && srcY > 400 && srcX > 650) {
        out.data[dstIdx] = 0;
        out.data[dstIdx + 1] = 0;
        out.data[dstIdx + 2] = 0;
        out.data[dstIdx + 3] = 0;
        continue;
      }

      const r = src.data[srcIdx];
      const g = src.data[srcIdx + 1];
      const b = src.data[srcIdx + 2];

      const bg = getBg(srcX, srcY);

      // Distance from background
      const dr = Math.max(0, r - bg.r);
      const dg = Math.max(0, g - bg.g);
      const db = Math.max(0, b - bg.b);

      // Distinguish foreground elements from background halo:
      // White elements: high r, g, b
      const isWhite = (r > 120 && g > 120 && b > 120);
      // Cyan elements (AI, capsule bottom, orbit, bars): green & blue significantly higher than red
      const isCyan = (g > 80 && b > 80 && (g - r) > 30);
      // Capsule shading: silver/cyan tint
      const isCapsule = (srcX < 650 && (r > 100 || g > 100 || b > 120));

      // Calculate clean energy
      let energy = 0;
      if (isWhite) {
        energy = (r * 0.299 + g * 0.587 + b * 0.114) - 20;
      } else if (isCyan) {
        energy = Math.max(dg * 1.1, db * 0.9);
      } else if (isCapsule) {
        energy = Math.max(dr, Math.max(dg, db));
      } else {
        // Star glint rays
        if (Math.abs(srcX - 560) < 60 && Math.abs(srcY - 215) < 60) {
          if (r > 50 || g > 90 || b > 100) {
            energy = (g + b) / 2 - 30;
          }
        }
      }

      if (energy <= 15) {
        out.data[dstIdx] = 0;
        out.data[dstIdx + 1] = 0;
        out.data[dstIdx + 2] = 0;
        out.data[dstIdx + 3] = 0;
      } else {
        let alpha = Math.min(255, Math.round(((energy - 15) / 35) * 255));
        const a = alpha / 255;

        let fgR = Math.min(255, Math.max(0, Math.round((r - (1 - a) * bg.r) / a)));
        let fgG = Math.min(255, Math.max(0, Math.round((g - (1 - a) * bg.g) / a)));
        let fgB = Math.min(255, Math.max(0, Math.round((b - (1 - a) * bg.b) / a)));

        if (mode === 'dark') {
          out.data[dstIdx] = fgR;
          out.data[dstIdx + 1] = fgG;
          out.data[dstIdx + 2] = fgB;
          out.data[dstIdx + 3] = alpha;
        } else {
          // Light mode:
          // PharmaLead text: x from 650 to 1790, y < 400
          const isPharmaLead = (srcX >= 650 && srcX < 1790 && srcY < 400 && (fgR > 100 || isWhite));
          // Tagline text: y >= 400, x >= 700 && x <= 1920
          const isTagline = (srcY >= 400 && srcX >= 700 && srcX <= 1920 && fgR > 100);

          if (isPharmaLead) {
            // Dark navy #0B162C
            out.data[dstIdx] = 11;
            out.data[dstIdx + 1] = 22;
            out.data[dstIdx + 2] = 44;
            out.data[dstIdx + 3] = alpha;
          } else if (isTagline) {
            // Slate-600 #475569
            out.data[dstIdx] = 71;
            out.data[dstIdx + 1] = 85;
            out.data[dstIdx + 2] = 105;
            out.data[dstIdx + 3] = alpha;
          } else {
            // Capsule, orbit, cyan AI, star, flanking lines
            out.data[dstIdx] = fgR;
            out.data[dstIdx + 1] = fgG;
            out.data[dstIdx + 2] = fgB;
            out.data[dstIdx + 3] = alpha;
          }
        }
      }
    }
  }

  return out;
}

const outDir = path.join(__dirname, '../public/brand');

// 1. Full Dark (Transparent background)
const fullDark = processAsset(189, 1981, 171, 529, 'dark', true);
fs.writeFileSync(path.join(outDir, 'pharmalead-orbit-full-dark.png'), PNG.sync.write(fullDark));

// 2. Full Light (Transparent background)
const fullLight = processAsset(189, 1981, 171, 529, 'light', true);
fs.writeFileSync(path.join(outDir, 'pharmalead-orbit-full-light.png'), PNG.sync.write(fullLight));

// 3. Horizontal Dark (Navbar: Mark + PharmaLead AI, full height 171..529 so mark is intact, no tagline)
const horizDark = processAsset(189, 1981, 171, 529, 'dark', false);
fs.writeFileSync(path.join(outDir, 'pharmalead-orbit-horizontal-dark.png'), PNG.sync.write(horizDark));

// 4. Horizontal Light (Navbar: Mark + Navy PharmaLead + Cyan AI, no tagline)
const horizLight = processAsset(189, 1981, 171, 529, 'light', false);
fs.writeFileSync(path.join(outDir, 'pharmalead-orbit-horizontal-light.png'), PNG.sync.write(horizLight));

// 5. Mark only (Square-padded)
const markOnly = processAsset(189, 649, 171, 529, 'dark', true);
fs.writeFileSync(path.join(outDir, 'pharmalead-orbit-mark.png'), PNG.sync.write(markOnly));

// 6. Square Favicon (Transparent)
const sqSize = Math.max(markOnly.width, markOnly.height);
const sqFavicon = new PNG({ width: sqSize, height: sqSize });
const offX = Math.round((sqSize - markOnly.width) / 2);
const offY = Math.round((sqSize - markOnly.height) / 2);

for (let y = 0; y < markOnly.height; y++) {
  for (let x = 0; x < markOnly.width; x++) {
    const sIdx = (y * markOnly.width + x) * 4;
    const dIdx = ((y + offY) * sqSize + (x + offX)) * 4;
    sqFavicon.data[dIdx] = markOnly.data[sIdx];
    sqFavicon.data[dIdx + 1] = markOnly.data[sIdx + 1];
    sqFavicon.data[dIdx + 2] = markOnly.data[sIdx + 2];
    sqFavicon.data[dIdx + 3] = markOnly.data[sIdx + 3];
  }
}
fs.writeFileSync(path.join(outDir, 'favicon-orbit.png'), PNG.sync.write(sqFavicon));
fs.writeFileSync(path.join(__dirname, '../public/favicon.png'), PNG.sync.write(sqFavicon));

console.log('Successfully regenerated all pristine transparent brand assets!');
