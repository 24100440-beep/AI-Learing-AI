import React, { useState } from 'react'
import { X, Sparkles, Loader2, AlertCircle, ShieldCheck, Copy, Check, Trash2 } from 'lucide-react'
import UploadDropzone from './UploadDropzone'
import MarkdownView from './MarkdownView'
import {
  EXPLAIN_MODE_LABELS,
  INTERACTION_TYPE_LABELS,
  formatDateTime,
  formatNumber,
} from '../utils/format'

function ModalShell({ title, onClose, large = false, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-card ${large ? 'modal-card-lg' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} title="Đóng">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export function UploadModal({
  open,
  onClose,
  maxFileSizeMb,
  supportedExtensions,
  uploading,
  onUpload,
}) {
  if (!open) return null
  return (
    <ModalShell title="Thêm tài liệu mới" onClose={onClose}>
      <UploadDropzone
        maxFileSizeMb={maxFileSizeMb}
        supportedExtensions={supportedExtensions}
        uploading={uploading}
        onUpload={async (file, title) => {
          await onUpload(file, title)
          onClose()
        }}
      />
    </ModalShell>
  )
}

export function RenameModal({ doc, onClose, onRename }) {
  const [value, setValue] = useState(doc?.title || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!doc) return null

  async function handleSubmit(e) {
    e.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) {
      setError('Tiêu đề không được để trống.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onRename(doc.id, trimmed)
      onClose()
    } catch (err) {
      setError(err.message || 'Không thể đổi tiêu đề.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalShell title="Đổi tiêu đề tài liệu" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <input
          type="text"
          className="dark-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={200}
          autoFocus
        />
        {error && (
          <div className="inline-alert alert-error">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn-outline-pill" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-lavender" disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : null}
            Lưu tiêu đề
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

export function ExplainModal({ open, initialText = '', onClose, onExplain }) {
  const [text, setText] = useState(initialText)
  const [mode, setMode] = useState('simple')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  async function handleSubmit(e) {
    e.preventDefault()
    const trimmed = text.trim()
    if (trimmed.length < 2) {
      setError('Hãy nhập ít nhất 2 ký tự hoặc đoạn văn cần giải thích.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await onExplain(trimmed, mode)
      onClose()
    } catch (err) {
      setError(err.message || 'Không thể giải thích lúc này.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <ModalShell title="Giải thích khái niệm / đoạn văn" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <label className="field-label" htmlFor="modal-explain-text">
          Nội dung cần giải thích
        </label>
        <textarea
          id="modal-explain-text"
          className="dark-textarea"
          rows={4}
          placeholder="Nhập thuật ngữ, công thức hoặc dán đoạn văn khó hiểu..."
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          disabled={loading}
          autoFocus
        />

        <div className="seg-dark">
          {Object.entries(EXPLAIN_MODE_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`seg-dark-btn ${mode === key ? 'seg-dark-active' : ''}`}
              onClick={() => setMode(key)}
              disabled={loading}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="inline-alert alert-error">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        <button type="submit" className="btn-lavender btn-lavender-block" disabled={loading}>
          {loading ? (
            <>
              <Loader2 size={16} className="spin" />
              Đang giải thích bằng AI...
            </>
          ) : (
            <>
              <Sparkles size={16} />
              Giải thích ngay
            </>
          )}
        </button>
      </form>
    </ModalShell>
  )
}

export function SettingsModal({ open, onClose, config }) {
  if (!open) return null
  return (
    <ModalShell title="Cấu hình hệ thống" onClose={onClose}>
      <div className="settings-row">
        <span>Trạng thái Gemini AI</span>
        <strong className={config.geminiConfigured ? 'badge-ok' : 'badge-warn'}>
          {config.geminiConfigured ? 'Sẵn sàng' : 'Chưa cấu hình API key'}
        </strong>
      </div>
      <div className="settings-row">
        <span>Model AI mặc định</span>
        <strong>{config.geminiModel}</strong>
      </div>
      <div className="settings-row">
        <span>Định dạng hỗ trợ</span>
        <strong>PDF, DOCX, TXT</strong>
      </div>
      <div className="settings-row">
        <span>Dung lượng tệp tối đa</span>
        <strong>{config.maxFileSizeMb} MB</strong>
      </div>
      <div className="settings-row">
        <span>Giới hạn nội dung gửi AI</span>
        <strong>{formatNumber(config.maxAiInputChars)} ký tự</strong>
      </div>
      <div className="settings-row">
        <span>Chế độ xác thực</span>
        <strong>{config.jwtConfigured ? 'JWT Bearer' : 'Demo (tài khoản A / B)'}</strong>
      </div>
      {!config.geminiConfigured && (
        <div className="inline-alert alert-warn">
          <AlertCircle size={16} />
          <span>
            Hãy điền <code>GEMINI_API_KEY</code> vào file <code>.env</code> và khởi động lại backend để bật tính năng AI.
          </span>
        </div>
      )}
    </ModalShell>
  )
}

export function HistoryDetailModal({ item, onClose, onDelete }) {
  const [copied, setCopied] = useState(false)
  if (!item) return null

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(item.ai_response)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <ModalShell
      title={`${INTERACTION_TYPE_LABELS[item.interaction_type] || 'Kết quả AI'} · ${formatDateTime(item.created_at)}`}
      onClose={onClose}
      large
    >
      <div
        style={{
          padding: '10px 14px',
          background: '#121319',
          borderLeft: '3px solid var(--lavender)',
          borderRadius: '0 10px 10px 0',
          fontSize: '13px',
          color: 'var(--text-secondary)',
        }}
      >
        {item.prompt_input}
      </div>

      <MarkdownView content={item.ai_response} />

      <div className="msg-ai-sources">
        {item.source_chars_sent > 0 && (
          <span className="source-chip">
            Đã gửi {formatNumber(item.source_chars_sent)} ký tự
          </span>
        )}
        {item.was_truncated && (
          <span className="source-chip source-chip-warn">Đã giới hạn / chọn đoạn liên quan</span>
        )}
        {item.masked_count > 0 && (
          <span className="source-chip source-chip-safe">
            <ShieldCheck size={12} />
            Đã ẩn {item.masked_count} dữ liệu nhạy cảm
          </span>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '6px' }}>
        <button
          type="button"
          className="btn-ghost-dark"
          style={{ color: 'var(--danger)' }}
          onClick={() => {
            onDelete(item.id)
            onClose()
          }}
        >
          <Trash2 size={14} />
          Xóa mục này
        </button>

        <button type="button" className="btn-outline-pill" onClick={handleCopy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Đã sao chép' : 'Sao chép'}
        </button>
      </div>
    </ModalShell>
  )
}
