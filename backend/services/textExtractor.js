const fs = require('fs');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { MIN_EXTRACTED_TEXT_CHARS } = require('../config/constants');

/**
 * Làm sạch văn bản sau khi trích xuất để dễ đọc trên UI và tiết kiệm token khi gửi AI.
 */
function cleanExtractedText(rawText) {
  return String(rawText || '')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function countWords(text) {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Trích xuất văn bản từ tệp PDF, DOCX hoặc TXT.
 */
async function extractTextFromFile(filePath, fileType) {
  let rawText = '';
  let pageCount = null;

  try {
    if (fileType === 'pdf') {
      const buffer = await fs.promises.readFile(filePath);
      const result = await pdfParse(buffer);
      rawText = result.text || '';
      pageCount = Number.isInteger(result.numpages) ? result.numpages : null;
    } else if (fileType === 'docx') {
      const result = await mammoth.extractRawText({ path: filePath });
      rawText = result.value || '';
    } else if (fileType === 'txt') {
      rawText = await fs.promises.readFile(filePath, 'utf8');
    } else {
      throw Object.assign(new Error(`Không hỗ trợ trích xuất định dạng: ${fileType}`), {
        statusCode: 400,
      });
    }
  } catch (err) {
    if (err.statusCode) throw err;
    throw Object.assign(
      new Error(
        `Không thể đọc nội dung từ tệp ${String(fileType).toUpperCase()}. Tệp có thể bị hỏng hoặc có mật khẩu bảo vệ.`
      ),
      { statusCode: 422 }
    );
  }

  const text = cleanExtractedText(rawText);

  if (text.length < MIN_EXTRACTED_TEXT_CHARS) {
    const hint =
      fileType === 'pdf'
        ? ' Lưu ý: PDF dạng ảnh scan chưa được hỗ trợ OCR.'
        : '';
    throw Object.assign(
      new Error(
        `Tài liệu không có đủ văn bản để xử lý (tối thiểu ${MIN_EXTRACTED_TEXT_CHARS} ký tự).${hint}`
      ),
      { statusCode: 422 }
    );
  }

  return {
    text,
    charCount: text.length,
    wordCount: countWords(text),
    pageCount,
  };
}

module.exports = {
  extractTextFromFile,
  cleanExtractedText,
  countWords,
};
