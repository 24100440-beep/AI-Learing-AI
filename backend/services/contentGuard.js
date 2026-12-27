const {
  MAX_AI_INPUT_CHARS,
  MAX_EXPLAIN_CONTEXT_CHARS,
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  MAX_QA_CHUNKS,
} = require('../config/constants');

const STOP_WORDS = new Set([
  'là', 'và', 'của', 'cho', 'các', 'những', 'một', 'này', 'kia', 'đó', 'trong', 'với', 'được',
  'khi', 'nào', 'như', 'thế', 'tại', 'sao', 'gì', 'ai', 'ở', 'từ', 'đến', 'có', 'không', 'thì',
  'mà', 'bởi', 'vì', 'nên', 'đã', 'đang', 'sẽ', 'về', 'theo', 'hay', 'hoặc', 'nhưng', 'rất',
  'hơn', 'nhất', 'cũng', 'lại', 'ra', 'vào', 'lên', 'xuống', 'đi', 'để', 'tôi', 'bạn', 'mình',
  'em', 'anh', 'chị', 'tài', 'liệu', 'nội', 'dung', 'the', 'and', 'for', 'are', 'but', 'not',
  'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out', 'what', 'with', 'that', 'this', 'from',
  'how', 'why', 'where', 'when', 'which', 'who', 'have', 'has', 'had', 'will', 'would', 'about',
]);

/**
 * Bỏ dấu tiếng Việt và chuyển chữ thường để so khớp từ khóa tốt hơn khi hỏi đáp.
 */
function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Che giấu thông tin nhạy cảm (PII & bí mật kỹ thuật) trước khi gửi văn bản sang Gemini API.
 * Giúp bảo vệ dữ liệu người dùng khi tải lên tài liệu học tập hoặc báo cáo có chứa thông tin cá nhân.
 */
function maskSensitiveData(input) {
  let text = String(input || '');
  let maskedCount = 0;
  const maskedTypes = new Set();

  const rules = [
    {
      type: 'email',
      regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      replacement: '[EMAIL_ĐÃ_ẨN]',
    },
    {
      type: 'api_key',
      regex: /\b(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{16,}|ghp_[0-9A-Za-z]{20,})\b/g,
      replacement: '[MÃ_BÍ_MẬT_ĐÃ_ẨN]',
    },
    {
      type: 'bearer_token',
      regex: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/gi,
      replacement: 'Bearer [TOKEN_ĐÃ_ẨN]',
    },
    {
      type: 'card_number',
      regex: /\b(?:\d{4}[ -]){3}\d{4}\b/g,
      replacement: '[SỐ_THẺ_ĐÃ_ẨN]',
    },
    {
      type: 'phone',
      // Số điện thoại VN (+84/0 + 9 chữ số)
      regex: /(?<!\d)(?:\+84|0)(?:[\s.-]?[35789])(?:[\s.-]?\d){8}(?!\d)/g,
      replacement: '[SĐT_ĐÃ_ẨN]',
    },
    {
      type: 'national_id',
      // CCCD/CMND chỉ che khi đứng gần từ khóa để tránh che nhầm số liệu học thuật
      regex: /((?:cccd|cmnd|căn\s*cước|chứng\s*minh\s*nhân\s*dân|số\s*định\s*danh|passport|hộ\s*chiếu)\s*[:#-]?\s*)(\d{9,12})/gi,
      replacement: '$1[SỐ_ĐỊNH_DANH_ĐÃ_ẨN]',
    },
  ];

  for (const rule of rules) {
    text = text.replace(rule.regex, (...args) => {
      maskedCount += 1;
      maskedTypes.add(rule.type);
      if (rule.type === 'national_id') {
        return `${args[1]}[SỐ_ĐỊNH_DANH_ĐÃ_ẨN]`;
      }
      return rule.replacement;
    });
  }

  return {
    sanitizedText: text,
    maskedCount,
    maskedTypes: Array.from(maskedTypes),
  };
}

/**
 * Giới hạn độ dài văn bản gửi đến AI, ưu tiên cắt ở ranh giới đoạn/câu thay vì cắt ngang từ.
 */
function limitContent(rawText, maxChars = MAX_AI_INPUT_CHARS) {
  const text = String(rawText || '').trim();
  const totalChars = text.length;

  if (totalChars <= maxChars) {
    return {
      text,
      wasTruncated: false,
      totalChars,
      sentChars: totalChars,
    };
  }

  let cutIndex = text.lastIndexOf('\n\n', maxChars);
  if (cutIndex < maxChars * 0.7) {
    cutIndex = text.lastIndexOf('. ', maxChars);
  }
  if (cutIndex < maxChars * 0.7) {
    cutIndex = text.lastIndexOf(' ', maxChars);
  }
  if (cutIndex <= 0) {
    cutIndex = maxChars;
  }

  const trimmed = text.slice(0, cutIndex).trim();
  return {
    text: trimmed,
    wasTruncated: true,
    totalChars,
    sentChars: trimmed.length,
  };
}

/**
 * Chia tài liệu thành các đoạn có chồng lấp (overlapping chunks) phục vụ tìm kiếm ngữ cảnh Hỏi đáp.
 */
function chunkDocument(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) {
    return [{ index: 0, text: cleaned }];
  }

  const chunks = [];
  let start = 0;
  let index = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const paragraphBreak = cleaned.lastIndexOf('\n', end);
      if (paragraphBreak > start + chunkSize * 0.6) {
        end = paragraphBreak;
      } else {
        const spaceBreak = cleaned.lastIndexOf(' ', end);
        if (spaceBreak > start + chunkSize * 0.6) {
          end = spaceBreak;
        }
      }
    }

    const slice = cleaned.slice(start, end).trim();
    if (slice) {
      chunks.push({ index, text: slice });
      index += 1;
    }

    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }

  return chunks;
}

/**
 * Chọn các đoạn liên quan nhất đến câu hỏi (mini-RAG theo điểm từ khóa có dấu & không dấu).
 * Giúp AI trả lời chính xác cả với tài liệu dài mà vẫn nằm trong giới hạn MAX_AI_INPUT_CHARS.
 */
function selectRelevantChunks(documentText, question, maxChars = MAX_AI_INPUT_CHARS) {
  const fullText = String(documentText || '').trim();
  const totalChars = fullText.length;

  // Nếu tài liệu nhỏ hơn giới hạn thì gửi thẳng toàn bộ
  if (totalChars <= maxChars) {
    return {
      contextText: fullText,
      selectedChunksCount: 1,
      totalChunksCount: 1,
      wasTruncated: false,
      totalChars,
      sentChars: totalChars,
    };
  }

  const chunks = chunkDocument(fullText, CHUNK_SIZE, CHUNK_OVERLAP);
  const rawTokens = normalizeText(question)
    .split(' ')
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
  const uniqueTokens = Array.from(new Set(rawTokens));

  const scored = chunks.map((chunk) => {
    const normalizedChunk = normalizeText(chunk.text);
    let score = 0;

    for (const token of uniqueTokens) {
      const occurrences = normalizedChunk.split(token).length - 1;
      if (occurrences > 0) {
        // Cộng điểm cho khớp từ khóa, có giảm dần để tránh 1 từ lặp nhiều lấn át các từ khác
        score += Math.min(occurrences, 4) * (token.length >= 4 ? 2 : 1);
      }
    }

    return { ...chunk, score };
  });

  // Ưu tiên đoạn có điểm cao nhất; nếu câu hỏi chung chung không khớp từ khóa thì lấy các đoạn đầu
  const hasMatches = scored.some((c) => c.score > 0);
  const candidates = hasMatches
    ? [...scored].sort((a, b) => b.score - a.score || a.index - b.index)
    : scored;

  const picked = [];
  let usedChars = 0;

  for (const chunk of candidates) {
    if (picked.length >= MAX_QA_CHUNKS) break;
    const extraCost = chunk.text.length + 25;
    if (usedChars + extraCost > maxChars && picked.length > 0) continue;
    picked.push(chunk);
    usedChars += extraCost;
  }

  // Sắp xếp lại theo đúng thứ tự xuất hiện trong tài liệu gốc cho dễ hiểu
  picked.sort((a, b) => a.index - b.index);

  const contextText = picked
    .map((c, idx) => `[Đoạn ${c.index + 1}]:\n${c.text}${idx < picked.length - 1 ? '\n' : ''}`)
    .join('\n');

  const safeLimited = limitContent(contextText, maxChars);

  return {
    contextText: safeLimited.text,
    selectedChunksCount: picked.length,
    totalChunksCount: chunks.length,
    wasTruncated: true,
    totalChars,
    sentChars: safeLimited.sentChars,
  };
}

/**
 * Lấy một cửa sổ ngữ cảnh nhỏ xung quanh đoạn người dùng muốn giải thích
 * (không gửi toàn bộ tài liệu để tiết kiệm token và bảo vệ dữ liệu).
 */
function extractContextWindow(documentText, selectedText, maxContextChars = MAX_EXPLAIN_CONTEXT_CHARS) {
  const fullText = String(documentText || '');
  const snippet = String(selectedText || '').trim();
  if (!fullText || !snippet) {
    return { contextText: '', wasTruncated: false };
  }

  const lowerFull = fullText.toLowerCase();
  const lowerSnippet = snippet.toLowerCase();
  const foundAt = lowerFull.indexOf(lowerSnippet);

  if (foundAt === -1) {
    // Nếu người dùng nhập một khái niệm không nằm nguyên văn, tìm vài dòng chứa từ đầu tiên
    const words = normalizeText(snippet).split(' ').filter((w) => w.length >= 3);
    if (words.length === 0) {
      return { contextText: '', wasTruncated: false };
    }
    const paragraphs = fullText.split(/\n{2,}/);
    const matching = paragraphs.filter((p) =>
      words.some((w) => normalizeText(p).includes(w))
    );
    const joined = matching.slice(0, 3).join('\n\n');
    const limited = limitContent(joined, maxContextChars);
    return { contextText: limited.text, wasTruncated: limited.wasTruncated };
  }

  const halfPadding = Math.floor(Math.max(0, maxContextChars - snippet.length) / 2);
  const start = Math.max(0, foundAt - halfPadding);
  const end = Math.min(fullText.length, foundAt + snippet.length + halfPadding);
  const windowText = fullText.slice(start, end).trim();

  return {
    contextText: windowText,
    wasTruncated: start > 0 || end < fullText.length,
  };
}

module.exports = {
  normalizeText,
  maskSensitiveData,
  limitContent,
  chunkDocument,
  selectRelevantChunks,
  extractContextWindow,
};
