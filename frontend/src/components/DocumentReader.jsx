import React, { useMemo, useState } from 'react'
import { Search, Sparkles, Minus, Plus, X } from 'lucide-react'
import { formatNumber } from '../utils/format'

function highlightMatches(text, query) {
  if (!query || !query.trim()) return text
  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = String(text).split(regex)
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={`m-${idx}`} className="reader-highlight-dark">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

export default function DocumentReader({ document, onSendSelectionToExplain }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [fontSize, setFontSize] = useState(14.5)
  const [selectedSnippet, setSelectedSnippet] = useState('')

  const extractedText = document?.extracted_text || ''

  const matchCount = useMemo(() => {
    const q = searchTerm.trim()
    if (!q || !extractedText) return 0
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const matches = extractedText.match(new RegExp(escaped, 'gi'))
    return matches ? matches.length : 0
  }, [searchTerm, extractedText])

  function handleSelectionChange() {
    const sel = window.getSelection()?.toString()?.trim() || ''
    if (sel.length >= 2 && sel.length <= 2000) {
      setSelectedSnippet(sel)
    } else if (!sel) {
      setSelectedSnippet('')
    }
  }

  return (
    <div className="reader-panel-dark">
      <div className="reader-toolbar-dark">
        <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
          {formatNumber(document.word_count)} từ · {formatNumber(document.char_count)} ký tự
          {document.page_count ? ` · ${document.page_count} trang` : ''}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="reader-search-dark">
            <Search size={13} />
            <input
              type="text"
              placeholder="Tìm trong tài liệu..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <>
                <span className="match-badge">{matchCount}</span>
                <button
                  type="button"
                  className="icon-btn-tiny"
                  onClick={() => setSearchTerm('')}
                  title="Xóa từ khóa"
                >
                  <X size={12} />
                </button>
              </>
            )}
          </div>

          <div className="font-ctrl-dark">
            <button
              type="button"
              className="icon-btn-tiny"
              onClick={() => setFontSize((s) => Math.max(12, s - 1))}
              title="Thu nhỏ chữ"
            >
              <Minus size={13} />
            </button>
            <span>{fontSize}px</span>
            <button
              type="button"
              className="icon-btn-tiny"
              onClick={() => setFontSize((s) => Math.min(22, s + 1))}
              title="Phóng to chữ"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>
      </div>

      {selectedSnippet ? (
        <div className="selection-bar-dark">
          <span>
            Đã chọn: &ldquo;{selectedSnippet.slice(0, 75)}
            {selectedSnippet.length > 75 ? '…' : ''}&rdquo;
          </span>
          <button
            type="button"
            className="btn-lavender"
            style={{ padding: '5px 12px', fontSize: '12px' }}
            onClick={() => {
              onSendSelectionToExplain(selectedSnippet)
              setSelectedSnippet('')
              window.getSelection()?.removeAllRanges()
            }}
          >
            <Sparkles size={13} />
            Giải thích bằng AI
          </button>
        </div>
      ) : (
        <div className="reader-tip-dark">
          Bôi đen bất kỳ đoạn văn hoặc khái niệm nào bên dưới để gửi nhanh sang AI giải thích.
        </div>
      )}

      <div
        className="reader-scroll-dark"
        style={{ fontSize: `${fontSize}px` }}
        onMouseUp={handleSelectionChange}
        onKeyUp={handleSelectionChange}
      >
        {extractedText ? (
          <pre className="reader-text-dark">{highlightMatches(extractedText, searchTerm)}</pre>
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>Tài liệu chưa có nội dung văn bản.</p>
        )}
      </div>
    </div>
  )
}
