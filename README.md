# docx-to-full-text

Small Node.js utility: extract all text from a `.docx` (Word) file and append OCR text from embedded raster images (PNG, JPEG, and so on). The original document is never modified.

## Requirements

- [Node.js](https://nodejs.org/) 18 or newer

## Setup

```bash
npm install
```

## Usage

```bash
node convert.mjs path/to/document.docx
```

Writes `path/to/document_full_text.txt` next to the source file.

Optional second argument for the output path:

```bash
node convert.mjs path/to/document.docx path/to/output.txt
```

## Notes

- Body text uses [Mammoth](https://github.com/mwilliamson/mammoth.js).
- Images use [Tesseract.js](https://github.com/naptha/tesseract.js) (English). Vector formats such as WMF are skipped with a short note in the output.

## License

MIT
