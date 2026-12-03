const { createCanvas } = require('@napi-rs/canvas');
const { createWorker } = require('tesseract.js');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
const os = require('os');

class ReceiptOcrError extends Error {
  constructor(message, statusCode = 422) {
    super(message);
    this.statusCode = statusCode;
  }
}

function findReceiptTotal(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const preferredTotal = /\b(?:grand\s*total|total\s*(?:amount|due|payable)|amount\s*(?:due|payable)|net\s*(?:total|payable)|balance\s*due|payable\s*amount)\b/i;
  const genericTotal = /\btotal\b/i;
  const ignoredTotal = /\b(?:sub\s*total|tax\s*total|items?\s*total|discount\s*total)\b/i;
  const amountPattern = /(?:\b(?:rs|pkr)\.?\s*|₨\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)/gi;

  function amountsOnLine(line) {
    return [...line.matchAll(amountPattern)]
      .map((match) => Math.round(Number(match[1].replaceAll(',', '')) * 100))
      .filter((amount) => Number.isSafeInteger(amount) && amount > 0);
  }

  function candidatesFor(pattern) {
    const candidates = [];
    lines.forEach((line, index) => {
      if (!pattern.test(line) || ignoredTotal.test(line)) return;
      const currentLineAmounts = amountsOnLine(line);
      if (currentLineAmounts.length) {
        candidates.push(...currentLineAmounts);
      } else if (lines[index + 1]) {
        candidates.push(...amountsOnLine(lines[index + 1]));
      }
    });
    return [...new Set(candidates)];
  }

  const preferredTotals = candidatesFor(preferredTotal);
  const recognizedTotals = preferredTotals.length ? preferredTotals : candidatesFor(genericTotal);
  if (recognizedTotals.length !== 1) {
    throw new ReceiptOcrError(
      recognizedTotals.length
        ? 'The receipt has more than one possible total. Upload a clearer receipt.'
        : 'Could not read a total from the receipt. Upload a clearer receipt.'
    );
  }
  return recognizedTotals[0] / 100;
}

async function recognizeImage(worker, image) {
  const result = await worker.recognize(image);
  return result.data.text;
}

async function recognizePdf(worker, buffer) {
  let document;
  let loadingTask;
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const standardFontDataUrl = pathToFileURL(
      path.join(path.dirname(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')), '..', '..', 'standard_fonts') + path.sep
    ).href;
    loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      standardFontDataUrl
    });
    document = await loadingTask.promise;
  } catch (error) {
    throw new ReceiptOcrError('Could not read this PDF receipt. Upload a valid PDF.', 400);
  }

  try {
    if (document.numPages > 10) {
      throw new ReceiptOcrError('PDF receipts must contain 10 pages or fewer.', 400);
    }

    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const embeddedText = textContent.items
        .map((item) => `${item.str}${item.hasEOL ? '\n' : ' '}`)
        .join('');
      try {
        findReceiptTotal(embeddedText);
        pages.push(embeddedText);
        continue;
      } catch (error) {
        if (!(error instanceof ReceiptOcrError)) throw error;
      }

      const viewport = page.getViewport({ scale: 2 });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      pages.push(`${embeddedText}\n${await recognizeImage(worker, canvas.toBuffer('image/png'))}`);
    }
    return pages.join('\n');
  } finally {
    await loadingTask.destroy();
  }
}

exports.findReceiptTotal = findReceiptTotal;
exports.ReceiptOcrError = ReceiptOcrError;

exports.extractReceiptTotal = async (file) => {
  let worker;
  try {
    const cachePath = path.join(os.tmpdir(), 'expense-claim-portal-tesseract');
    await fs.promises.mkdir(cachePath, { recursive: true });
    worker = await createWorker('eng', 1, { cachePath, logger: () => {} });
    const text = file.mimetype === 'application/pdf'
      ? await recognizePdf(worker, file.buffer)
      : await recognizeImage(worker, file.buffer);
    return findReceiptTotal(text);
  } catch (error) {
    if (error instanceof ReceiptOcrError) throw error;
    console.error('Receipt OCR failed:', error);
    throw new ReceiptOcrError('Receipt OCR is temporarily unavailable. Please try again later.', 503);
  } finally {
    if (worker) await worker.terminate();
  }
};
