const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const {
  UPLOAD_DIR,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  ALLOWED_EXTENSIONS,
  EXTENSION_TO_TYPE,
  ALLOWED_MIME_TYPES,
} = require('../config/constants');

// Đảm bảo thư mục uploads luôn tồn tại trước khi Multer ghi tệp
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/**
 * Multer (busboy) đôi khi giải mã tên file UTF-8 tiếng Việt theo latin1.
 * Hàm này khôi phục tên gốc đúng tiếng Việt nếu cần.
 */
function decodeOriginalName(rawName) {
  if (!rawName) return 'tai-lieu';
  try {
    // Nếu có ký tự lỗi mojibake kiểu "Ã" / "áº" thì chuyển latin1 -> utf8
    const converted = Buffer.from(rawName, 'latin1').toString('utf8');
    if (converted.includes('\uFFFD')) return rawName;
    return converted;
  } catch (_err) {
    return rawName;
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.includes(ext) ? ext : '';
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
    cb(null, uniqueName);
  },
});

function fileFilter(_req, file, cb) {
  const originalName = decodeOriginalName(file.originalname);
  const ext = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    const err = new Error(
      `Định dạng tệp "${ext || 'không xác định'}" không được hỗ trợ. Chỉ chấp nhận PDF, DOCX và TXT.`
    );
    err.statusCode = 400;
    return cb(err, false);
  }

  const fileType = EXTENSION_TO_TYPE[ext];
  const allowedMimes = ALLOWED_MIME_TYPES[fileType] || [];
  const incomingMime = String(file.mimetype || '').toLowerCase();

  if (incomingMime && !allowedMimes.includes(incomingMime)) {
    const err = new Error(
      `Loại nội dung (MIME: ${incomingMime}) không khớp với định dạng tệp ${fileType.toUpperCase()}.`
    );
    err.statusCode = 400;
    return cb(err, false);
  }

  file.decodedOriginalName = path.basename(originalName);
  file.detectedFileType = fileType;
  return cb(null, true);
}

const uploadSingleDocument = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single('file');

/**
 * Kiểm tra chữ ký byte đầu tiên (magic bytes) để chống giả mạo đuôi tệp.
 */
async function validateFileSignature(filePath, fileType) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(4096);
    const { bytesRead } = await handle.read(buffer, 0, 4096, 0);

    if (bytesRead === 0) {
      throw Object.assign(new Error('Tệp tải lên đang rỗng (0 byte).'), { statusCode: 400 });
    }

    const head = buffer.subarray(0, bytesRead);

    if (fileType === 'pdf') {
      const signature = head.subarray(0, 5).toString('ascii');
      if (signature !== '%PDF-') {
        throw Object.assign(new Error('Tệp không phải định dạng PDF hợp lệ.'), { statusCode: 400 });
      }
      return;
    }

    if (fileType === 'docx') {
      // File DOCX thực chất là gói ZIP (chữ ký PK\x03\x04)
      const isZip =
        head.length >= 4 &&
        head[0] === 0x50 &&
        head[1] === 0x4b &&
        head[2] === 0x03 &&
        head[3] === 0x04;
      if (!isZip) {
        throw Object.assign(new Error('Tệp không phải định dạng DOCX hợp lệ.'), { statusCode: 400 });
      }
      return;
    }

    if (fileType === 'txt') {
      // Chặn file nhị phân giả danh .txt (chứa byte NUL)
      if (head.includes(0x00)) {
        throw Object.assign(new Error('Tệp TXT chứa dữ liệu nhị phân không hợp lệ.'), {
          statusCode: 400,
        });
      }
    }
  } finally {
    await handle.close();
  }
}

/**
 * Xóa file an toàn trên ổ đĩa (chống lỗi path traversal).
 */
async function safeRemoveFile(filePath) {
  if (!filePath) return;
  try {
    const resolvedUploadDir = path.resolve(UPLOAD_DIR);
    const resolvedTarget = path.resolve(filePath);
    if (
      resolvedTarget !== resolvedUploadDir &&
      resolvedTarget.startsWith(resolvedUploadDir + path.sep)
    ) {
      await fs.promises.unlink(resolvedTarget);
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Không thể xóa tệp tạm:', err.message);
    }
  }
}

function getFileSizeErrorMessage() {
  return `Dung lượng tệp vượt quá giới hạn cho phép (tối đa ${MAX_FILE_SIZE_MB} MB).`;
}

module.exports = {
  uploadSingleDocument,
  validateFileSignature,
  safeRemoveFile,
  decodeOriginalName,
  getFileSizeErrorMessage,
};
