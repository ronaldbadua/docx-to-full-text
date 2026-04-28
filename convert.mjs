/**
 * Converts .docx to a .txt file: all body text (Mammoth) + OCR text from embedded raster images.
 * The source .docx is read-only and is never modified.
 */
import fs from "fs";
import path from "path";
import JSZip from "jszip";
import mammoth from "mammoth";
import { createWorker } from "tesseract.js";

const OCR_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp", ".tif", ".tiff"]);

async function ocrBuffer(worker, buf, label) {
  try {
    const r = await worker.recognize(buf);
    return (r?.data?.text || "").trim();
  } catch (e) {
    return `[OCR failed for ${label}: ${e.message}]`;
  }
}

async function main() {
  const src = process.argv[2];
  if (!src) {
    console.error("Usage: node convert.mjs <input.docx> [output.txt]");
    process.exit(1);
  }
  const outPath =
    process.argv[3] || src.replace(/\.docx$/i, "_full_text.txt");

  if (!fs.existsSync(src)) {
    console.error("Source file not found:", src);
    process.exit(1);
  }

  const { value: bodyText, messages } = await mammoth.extractRawText({
    path: src,
  });

  const zip = await JSZip.loadAsync(fs.readFileSync(src));
  const mediaPaths = [];
  zip.forEach((relPath, entry) => {
    if (!entry.dir && relPath.startsWith("word/media/")) {
      mediaPaths.push(relPath);
    }
  });
  mediaPaths.sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
  );

  const worker = await createWorker("eng");
  const ocrBlocks = [];

  for (const rel of mediaPaths) {
    const base = path.basename(rel);
    const ext = path.extname(rel).toLowerCase();
    ocrBlocks.push(`\n\n---------- OCR: ${base} ----------\n`);
    if (!OCR_EXT.has(ext)) {
      ocrBlocks.push(
        `[Skipped — not a raster image OCR can read: ${ext}]\n`
      );
      continue;
    }
    const file = zip.file(rel);
    if (!file) {
      ocrBlocks.push("[File missing in archive]\n");
      continue;
    }
    const buf = await file.async("nodebuffer");
    const t = await ocrBuffer(worker, buf, base);
    ocrBlocks.push(t || "[no text detected]\n");
  }

  await worker.terminate();

  const warn =
    messages && messages.length
      ? "\n\n[Word conversion notes]\n" +
        messages.map((m) => `${m.type}: ${m.message}`).join("\n") +
        "\n"
      : "";

  const header = `Converted from: ${path.basename(src)}
Full path: ${path.resolve(src)}
Generated: ${new Date().toISOString()}

========== BODY TEXT (from Word) ==========

`;

  const mid = `

========== TEXT FROM PHOTOS / SCREENSHOTS (OCR) ==========`;

  const out =
    header +
    (bodyText || "").trim() +
    warn +
    mid +
    ocrBlocks.join("") +
    "\n";

  fs.writeFileSync(outPath, out, "utf8");
  console.log("Wrote:", outPath);
  console.log("Output size:", fs.statSync(outPath).size, "bytes");
  console.log("Media files:", mediaPaths.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
