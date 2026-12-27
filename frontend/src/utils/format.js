export function formatBytes(bytes) {
  const num = Number(bytes) || 0
  if (num < 1024) return `${num} B`
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
  return `${(num / (1024 * 1024)).toFixed(2)} MB`
}

export function formatNumber(value) {
  return (Number(value) || 0).toLocaleString('vi-VN')
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '—'
  const day = date.getDate()
  const month = date.getMonth() + 1
  const year = date.getFullYear()
  return `${day} thg ${month}, ${year}`
}

export function formatRelativeTime(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '—'
  const diffMs = Date.now() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Vừa xong'
  if (diffMins < 60) return `${diffMins} phút trước`
  if (diffHours < 24 && date.getDate() === new Date().getDate()) return 'Hôm nay'
  if (diffDays === 1 || (diffHours >= 24 && diffHours < 48)) return 'Hôm qua'
  if (diffDays < 30) return `${diffDays} ngày trước`
  return formatShortDate(dateStr)
}

export function getUserInitials(fullName) {
  if (!fullName) return 'AI'
  const cleaned = fullName.replace(/\(.*?\)/g, '').trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export const FILE_TYPE_META = {
  pdf: { label: 'PDF', className: 'tile-rose' },
  docx: { label: 'DOCX', className: 'tile-blue' },
  txt: { label: 'TXT', className: 'tile-amber' },
}

export const SUMMARY_LEVEL_LABELS = {
  short: 'Ngắn gọn',
  bullets: 'Gạch đầu dòng',
  detailed: 'Chi tiết',
}

export const EXPLAIN_MODE_LABELS = {
  simple: 'Dễ hiểu',
  example: 'Kèm ví dụ',
  academic: 'Học thuật',
}

export const INTERACTION_TYPE_LABELS = {
  summary: 'Bản tóm tắt',
  explain: 'Giải thích',
  qa: 'Hỏi đáp',
}

export const MASKED_TYPE_LABELS = {
  email: 'email',
  phone: 'số điện thoại',
  national_id: 'số định danh',
  api_key: 'mã bí mật/API key',
  bearer_token: 'token xác thực',
  card_number: 'số thẻ',
}
