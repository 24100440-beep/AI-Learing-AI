const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/documents'

let cachedConfig = null
let configPromise = null

/**
 * Tạo headers xác thực:
 * - Chỉ gửi JWT (`Authorization: Bearer <token>`) khi backend thực sự đã cấu hình `JWT_SECRET`
 *   (tránh gửi nhầm `localStorage.token` cũ còn sót từ dự án khác trên cùng localhost).
 * - Khi ở chế độ demo độc lập (`jwtConfigured === false`), luôn dùng `x-user-id`.
 */
async function buildAuthHeaders(activeUserId) {
  const headers = {}
  const cfg = cachedConfig || (await fetchConfig().catch(() => null))
  const token = localStorage.getItem('token')

  if (cfg?.jwtConfigured && token) {
    headers.Authorization = `Bearer ${token}`
  } else if (activeUserId) {
    headers['x-user-id'] = String(activeUserId)
  }
  return headers
}

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')
  const payload = isJson ? await response.json() : null

  if (!response.ok) {
    const fallback = response.status === 502 && !isJson
      ? 'Không nhận được phản hồi từ máy chủ ứng dụng (502). Hãy kiểm tra backend rồi thử lại.'
      : `Yêu cầu thất bại (${response.status})`
    const error = new Error(payload?.error || fallback)
    error.status = response.status
    error.payload = payload
    throw error
  }

  return payload
}

export async function fetchConfig() {
  if (cachedConfig) return cachedConfig
  if (!configPromise) {
    configPromise = fetch(`${API_BASE}/meta/config`)
      .then((res) => parseResponse(res))
      .then((data) => {
        cachedConfig = data
        return data
      })
      .catch((err) => {
        configPromise = null
        throw err
      })
  }
  return configPromise
}

export async function listDocuments({ activeUserId, search = '', type = '', sort = 'newest' }) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (type && type !== 'all') params.set('type', type)
  if (sort) params.set('sort', sort)

  const query = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${API_BASE}${query}`, {
    headers: await buildAuthHeaders(activeUserId),
  })
  return parseResponse(res)
}

export async function uploadDocument({ activeUserId, file, title }) {
  const formData = new FormData()
  formData.append('file', file)
  if (title && title.trim()) {
    formData.append('title', title.trim())
  }

  const res = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    headers: await buildAuthHeaders(activeUserId),
    body: formData,
  })
  return parseResponse(res)
}

export async function getDocumentDetail({ activeUserId, id }) {
  const res = await fetch(`${API_BASE}/${id}`, {
    headers: await buildAuthHeaders(activeUserId),
  })
  return parseResponse(res)
}

export async function renameDocument({ activeUserId, id, title }) {
  const authHeaders = await buildAuthHeaders(activeUserId)
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'PATCH',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  })
  return parseResponse(res)
}

export async function deleteDocument({ activeUserId, id }) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
    headers: await buildAuthHeaders(activeUserId),
  })
  return parseResponse(res)
}

export async function downloadDocument({ activeUserId, id, filename }) {
  const res = await fetch(`${API_BASE}/${id}/download`, {
    headers: await buildAuthHeaders(activeUserId),
  })
  if (!res.ok) {
    await parseResponse(res)
    return
  }

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename || `document-${id}`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function summarizeDocumentApi({ activeUserId, id, level }) {
  const authHeaders = await buildAuthHeaders(activeUserId)
  const res = await fetch(`${API_BASE}/${id}/summarize`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ level }),
  })
  return parseResponse(res)
}

export async function explainConceptApi({ activeUserId, id, selectedText, mode }) {
  const authHeaders = await buildAuthHeaders(activeUserId)
  const res = await fetch(`${API_BASE}/${id}/explain`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ selectedText, mode }),
  })
  return parseResponse(res)
}

export async function askQuestionApi({ activeUserId, id, question }) {
  const authHeaders = await buildAuthHeaders(activeUserId)
  const res = await fetch(`${API_BASE}/${id}/qa`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question }),
  })
  return parseResponse(res)
}

export async function deleteHistoryLogApi({ activeUserId, id, logId }) {
  const res = await fetch(`${API_BASE}/${id}/history/${logId}`, {
    method: 'DELETE',
    headers: await buildAuthHeaders(activeUserId),
  })
  return parseResponse(res)
}

export async function quizApi(activeUserId, suffix = '', body, method = body ? 'POST' : 'GET') {
  return parseResponse(await fetch(`${API_BASE}/quizzes${suffix}`, {
    method,
    headers: { ...await buildAuthHeaders(activeUserId), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }))
}
