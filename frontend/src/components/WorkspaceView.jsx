import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  GraduationCap,
  ChevronDown,
  Download,
  Settings,
  Plus,
  Search,
  Check,
  FileText,
  Sparkles,
  BookOpen,
  MessageSquare,
  History,
  PenLine,
  ArrowUp,
  ArrowUpRight,
  Paperclip,
  MoreVertical,
  Copy,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Lightbulb,
  ListChecks,
  Layers,
  Map,
  Users,
  X,
} from 'lucide-react'
import DocumentReader from './DocumentReader'
import MarkdownView from './MarkdownView'
import {
  INTERACTION_TYPE_LABELS,
  formatBytes,
  formatNumber,
  formatRelativeTime,
  getUserInitials,
} from '../utils/format'

import Quiz from './Quiz'

function getSourceTileClass(fileType) {
  if (fileType === 'pdf') return 'tile-rose'
  if (fileType === 'docx') return 'tile-blue'
  return 'tile-amber'
}

function getLogTileClass(type) {
  if (type === 'summary') return 'tile-purple'
  if (type === 'explain') return 'tile-blue'
  return 'tile-emerald'
}

function getLogIcon(type) {
  if (type === 'summary') return FileText
  if (type === 'explain') return Lightbulb
  return MessageSquare
}

function CopyTextButton({ text }) {
  const [copied, setCopied] = useState(false)
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard API may be unavailable
    }
  }
  return (
    <button type="button" className="btn-ghost-dark" onClick={handleCopy} title="Sao chép">
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
    </button>
  )
}

export default function WorkspaceView({
  config,
  activeUserId,
  currentUser,
  allDocuments,
  document,
  history,
  centerMode,
  onCenterModeChange,
  loadingDetail,
  detailError,
  onBackHome,
  onSelectDoc,
  onOpenUpload,
  onOpenExplainModal,
  onOpenSettings,
  onOpenHistoryItem,
  onDownload,
  onSummarize,
  onAskQuestion,
  onDeleteHistoryLog,
  onSwitchDemoUser,
}) {
  const [sourceSearchOpen, setSourceSearchOpen] = useState(false)
  const [sourceQuery, setSourceQuery] = useState('')
  const [question, setQuestion] = useState('')
  const [busyAction, setBusyAction] = useState('') // '' | 'qa' | 'short' | 'bullets' | 'detailed' | 'quiz'
  const [actionError, setActionError] = useState('')
  const [docPickerOpen, setDocPickerOpen] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const chatEndRef = useRef(null)

  useEffect(() => {
    function handleOutside() {
      setDocPickerOpen(false)
      setAvatarOpen(false)
    }
    window.addEventListener('click', handleOutside)
    return () => window.removeEventListener('click', handleOutside)
  }, [])

  // Lọc danh sách tài liệu bên cột trái
  const filteredSources = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase()
    if (!q) return allDocuments
    return allDocuments.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.original_name.toLowerCase().includes(q)
    )
  }, [allDocuments, sourceQuery])

  // Lịch sử trò chuyện hiển thị theo thứ tự cũ -> mới ở cột giữa
  const timeline = useMemo(() => history.slice().reverse(), [history])

  useEffect(() => {
    if (centerMode === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [timeline.length, busyAction, centerMode])

  const displayName =
    currentUser?.full_name ||
    config.demoUsers?.find((u) => u.id === activeUserId)?.fullName ||
    'AI User'
  const initials = getUserInitials(displayName)

  async function runQa(qText, actionKey = 'qa') {
    const trimmed = String(qText || '').trim()
    if (trimmed.length < 3 || !document) return
    setActionError('')
    onCenterModeChange('chat')
    setBusyAction(actionKey)
    try {
      await onAskQuestion(trimmed)
      if (actionKey === 'qa') setQuestion('')
    } catch (err) {
      setActionError(err.message || 'Không thể gửi câu hỏi tới AI.')
    } finally {
      setBusyAction('')
    }
  }

  async function runSummary(level) {
    if (!document) return
    setActionError('')
    onCenterModeChange('chat')
    setBusyAction(level)
    try {
      await onSummarize(level)
    } catch (err) {
      setActionError(err.message || 'Không thể tóm tắt tài liệu.')
    } finally {
      setBusyAction('')
    }
  }

  const starterPrompts = [
    'Ý chính của tài liệu là gì?',
    'Các khái niệm quan trọng cần nhớ?',
    'Liệt kê các kết luận đáng chú ý nhất',
  ]

  const isBusy = Boolean(busyAction)

  return (
    <div className="app-shell">
      {/* Top Bar (matching Image 2) */}
      <header className="top-nav top-nav-workspace">
        <div className="nav-left" style={{ gap: '14px' }}>
          <button
            type="button"
            className="brand-btn"
            onClick={onBackHome}
            title="Quay về trang danh sách"
          >
            <span className="brand-square">
              <GraduationCap size={19} />
            </span>
          </button>

          <span className="nav-divider" />

          <div className="ws-title-trigger" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ws-title-btn"
              onClick={() => {
                setDocPickerOpen((prev) => !prev)
                setAvatarOpen(false)
              }}
            >
              <span>{document?.title || 'Đang tải tài liệu...'}</span>
              <ChevronDown size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            </button>

            {docPickerOpen && allDocuments.length > 0 && (
              <div className="popover-menu" style={{ left: 0, right: 'auto', width: 290 }}>
                <div className="popover-label">Chuyển nhanh tài liệu</div>
                <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                  {allDocuments.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`popover-item ${d.id === document?.id ? 'popover-item-active' : ''}`}
                      onClick={() => {
                        setDocPickerOpen(false)
                        if (d.id !== document?.id) onSelectDoc(d.id)
                      }}
                    >
                      <FileText size={14} />
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {d.title}
                      </span>
                      {d.id === document?.id && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="nav-right">
          {document && (
            <button
              type="button"
              className="btn-outline-pill"
              onClick={() => onDownload(document)}
              title="Tải tệp gốc"
            >
              <Download size={14} />
              <span>Tải gốc</span>
            </button>
          )}

          <button
            type="button"
            className="nav-icon-btn"
            onClick={onOpenSettings}
            title="Cấu hình hệ thống"
          >
            <Settings size={18} />
            <span className={`status-dot ${config.geminiConfigured ? 'status-dot-ok' : 'status-dot-warn'}`} />
          </button>

          <div className="avatar-wrap" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="avatar-btn"
              onClick={() => {
                setAvatarOpen((prev) => !prev)
                setDocPickerOpen(false)
              }}
              title={displayName}
            >
              {initials}
            </button>

            {avatarOpen && (
              <div className="popover-menu">
                <div className="popover-header">
                  <strong>{displayName}</strong>
                  <span>{currentUser?.email || 'Tài khoản cá nhân'}</span>
                </div>
                {config.demoAuthEnabled && config.demoUsers?.length > 0 && (
                  <>
                    <div className="popover-label">Chuyển tài khoản demo</div>
                    {config.demoUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className={`popover-item ${u.id === activeUserId ? 'popover-item-active' : ''}`}
                        onClick={() => {
                          onSwitchDemoUser(u.id)
                          setAvatarOpen(false)
                        }}
                      >
                        <Users size={14} />
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {u.fullName}
                        </span>
                        {u.id === activeUserId && <Check size={14} />}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 3-Column Workspace (matching Image 2) */}
      <div className="workspace-grid">
        {/* ========== LEFT PANEL: TÀI LIỆU ========== */}
        <aside className="ws-panel">
          <div className="ws-panel-header">
            <div className="ws-panel-title">
              <span>Tài liệu</span>
              <span className="count-badge">{allDocuments.length}</span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setSourceSearchOpen((prev) => !prev)
                setSourceQuery('')
              }}
              title="Tìm tài liệu"
            >
              {sourceSearchOpen ? <X size={16} /> : <Search size={16} />}
            </button>
          </div>

          <div className="ws-sources-body">
            <button
              type="button"
              className="btn-lavender btn-lavender-block"
              onClick={onOpenUpload}
            >
              <Plus size={16} />
              <span>Thêm tài liệu</span>
            </button>

            {sourceSearchOpen && (
              <div className="ws-source-search">
                <Search size={13} />
                <input
                  type="text"
                  placeholder="Lọc nhanh tài liệu..."
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  autoFocus
                />
              </div>
            )}

            <div className="ws-source-meta-row">
              <span>Đang mở 1/{allDocuments.length} tài liệu</span>
              <button
                type="button"
                className="link-btn"
                style={{ fontSize: '11.5px', padding: '2px 4px' }}
                onClick={onBackHome}
              >
                Tất cả
              </button>
            </div>

            <div className="ws-source-list">
              {filteredSources.map((src) => {
                const isActive = src.id === document?.id
                return (
                  <div
                    key={src.id}
                    className={`ws-source-item ${isActive ? 'ws-source-active' : ''}`}
                    onClick={() => onSelectDoc(src.id)}
                  >
                    <span className={`icon-tile icon-tile-sm ${getSourceTileClass(src.file_type)}`}>
                      <FileText size={15} />
                    </span>
                    <div className="ws-source-info">
                      <p className="ws-source-name" title={src.title}>
                        {src.title}
                      </p>
                      <p className="ws-source-sub">
                        {src.file_type.toUpperCase()} ·{' '}
                        {src.page_count ? `${src.page_count} trang` : formatBytes(src.file_size)}
                      </p>
                    </div>
                    <span className={`ws-check ${isActive ? 'ws-check-active' : ''}`}>
                      {isActive ? <Check size={11} /> : null}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </aside>

        {/* ========== CENTER PANEL: TRÒ CHUYỆN / NỘI DUNG GỐC ========== */}
        <section className="ws-panel">
          <div className="ws-panel-header" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="center-tabs">
              <button
                type="button"
                className={`center-tab ${centerMode === 'chat' ? 'center-tab-active' : ''}`}
                onClick={() => onCenterModeChange('chat')}
              >
                <MessageSquare size={14} />
                <span>Hỏi đáp tài liệu</span>
              </button>
              <button
                type="button"
                className={`center-tab ${centerMode === 'reader' ? 'center-tab-active' : ''}`}
                onClick={() => onCenterModeChange('reader')}
              >
                <BookOpen size={14} />
                <span>Nội dung gốc</span>
              </button>
            </div>

            <div className="ws-header-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  if (history[0]) onOpenHistoryItem(history[0])
                }}
                disabled={history.length === 0}
                title="Xem tương tác gần nhất"
              >
                <History size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onOpenExplainModal('')}
                disabled={!document}
                title="Giải thích khái niệm mới"
              >
                <PenLine size={16} />
              </button>
            </div>
          </div>

          {loadingDetail ? (
            <div className="center-state" style={{ flex: 1 }}>
              <Loader2 size={24} className="spin text-lavender" />
              <span>Đang tải nội dung tài liệu...</span>
            </div>
          ) : detailError ? (
            <div style={{ padding: '20px' }}>
              <div className="inline-alert alert-error">
                <AlertTriangle size={16} />
                <span>{detailError}</span>
              </div>
            </div>
          ) : !document ? null : centerMode === 'reader' ? (
            <DocumentReader
              document={document}
              onSendSelectionToExplain={(snippet) => onOpenExplainModal(snippet)}
            />
          ) : (
            <>
              <div className="chat-stream">
                {!config.geminiConfigured && (
                  <div className="inline-alert alert-warn">
                    <AlertTriangle size={16} />
                    <span>
                      Chưa cấu hình <code>GEMINI_API_KEY</code> trong <code>.env</code>. Hãy thêm API key rồi khởi động lại backend để trò chuyện với AI.
                    </span>
                  </div>
                )}

                {timeline.length === 0 ? (
                  <div className="chat-welcome">
                    <div className="ai-hero-badge">
                      <Sparkles size={22} />
                    </div>
                    <h3>Hỏi đáp &amp; học tập cùng AI</h3>
                    <p>
                      Mình chỉ trả lời bám sát nội dung của <strong>{document.title}</strong>. Bạn có thể bấm một công cụ bên phải hoặc đặt câu hỏi ngay bên dưới.
                    </p>
                  </div>
                ) : (
                  timeline.map((item) => (
                    <React.Fragment key={item.id}>
                      <div className="msg-user-wrap">
                        <div className="msg-user-bubble">
                          {item.interaction_type !== 'qa' && (
                            <span className="msg-user-tag">
                              {INTERACTION_TYPE_LABELS[item.interaction_type] || item.interaction_type}
                            </span>
                          )}
                          <div>{item.prompt_input}</div>
                        </div>
                      </div>

                      <div className="msg-ai-block">
                        <div className="msg-ai-head">
                          <span className="ai-mini-badge">
                            <Sparkles size={13} />
                          </span>
                          <span className="ai-mini-name">AI</span>
                          <span className="ai-mini-type">
                            · {INTERACTION_TYPE_LABELS[item.interaction_type] || 'Trả lời'} ·{' '}
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </div>

                        <MarkdownView content={item.ai_response} />

                        <div className="msg-ai-sources">
                          <span>Nguồn</span>
                          <button
                            type="button"
                            className="source-chip"
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={() => onCenterModeChange('reader')}
                            title="Mở nội dung gốc"
                          >
                            <FileText size={12} />
                            <span>
                              {document.original_name}
                              {document.page_count ? ` · ${document.page_count} tr.` : ''}
                            </span>
                          </button>

                          {item.source_chars_sent > 0 && (
                            <span className="source-chip">
                              {formatNumber(item.source_chars_sent)} ký tự
                            </span>
                          )}

                          {item.was_truncated && (
                            <span className="source-chip source-chip-warn">
                              <AlertTriangle size={11} />
                              Đã chọn lọc ngữ cảnh
                            </span>
                          )}

                          {item.masked_count > 0 && (
                            <span className="source-chip source-chip-safe">
                              <ShieldCheck size={11} />
                              Đã ẩn {item.masked_count} dữ liệu nhạy cảm
                            </span>
                          )}
                        </div>

                        <div className="msg-ai-actions">
                          <CopyTextButton text={item.ai_response} />
                          <button
                            type="button"
                            className="btn-ghost-dark"
                            onClick={() => onDeleteHistoryLog(item.id)}
                            title="Xóa mục này"
                          >
                            <Trash2 size={13} />
                            <span>Xóa</span>
                          </button>
                        </div>
                      </div>
                    </React.Fragment>
                  ))
                )}

                {isBusy && (
                  <div className="msg-loading">
                    <Loader2 size={16} className="spin text-lavender" />
                    <span>
                      {busyAction === 'qa' || busyAction === 'concepts'
                        ? 'AI đang tìm đoạn liên quan & trả lời...'
                        : 'Gemini AI đang phân tích & tóm tắt tài liệu...'}
                    </span>
                  </div>
                )}

                {actionError && (
                  <div className="inline-alert alert-error">
                    <AlertTriangle size={16} />
                    <span>{actionError}</span>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Bottom Composer */}
              <form
                className="composer-area"
                onSubmit={(e) => {
                  e.preventDefault()
                  runQa(question, 'qa')
                }}
              >
                <div className="starter-row">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="starter-pill"
                      onClick={() => runQa(prompt, 'qa')}
                      disabled={isBusy}
                    >
                      <ArrowUpRight size={13} />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>

                <div className="composer-box">
                  <textarea
                    className="composer-input"
                    rows={1}
                    placeholder="Hỏi AI về tài liệu của bạn..."
                    value={question}
                    maxLength={1000}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        runQa(question, 'qa')
                      }
                    }}
                    disabled={isBusy}
                  />

                  <div className="composer-bar">
                    <div className="composer-bar-left">
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 28, height: 28 }}
                        onClick={onOpenUpload}
                        title="Thêm tài liệu mới"
                      >
                        <Paperclip size={15} />
                      </button>
                      <span className="composer-doc-pill">
                        <FileText size={12} />
                        <span>1 tài liệu</span>
                      </span>
                    </div>

                    <button
                      type="submit"
                      className="composer-send"
                      disabled={isBusy || question.trim().length < 3}
                      title="Gửi câu hỏi"
                    >
                      {isBusy ? <Loader2 size={16} className="spin" /> : <ArrowUp size={17} />}
                    </button>
                  </div>
                </div>

                <p className="composer-disclaimer">
                  AI trả lời dựa trên tài liệu bạn tải lên (giới hạn {formatNumber(config.maxAiInputChars)} ký tự/lần, tự động ẩn dữ liệu nhạy cảm).
                </p>
              </form>
            </>
          )}
        </section>

        {/* ========== RIGHT PANEL: CÔNG CỤ & ĐÃ TẠO ========== */}
        <aside className="ws-panel">
          <div className="ws-panel-header">
            <div className="ws-panel-title">
              <span>Công cụ</span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenSettings}
              title="Cấu hình AI"
            >
              <MoreVertical size={16} />
            </button>
          </div>

          <div className="tools-body">
            {/* 2x3 Colored Tool Grid (matching Image 2!) */}
            <div className="tools-grid">
              <Quiz key={activeUserId + '-' + document?.id} id={document?.id} activeUserId={activeUserId} documents={allDocuments} workspace />
              <button
                type="button"
                className="tool-tile tile-purple"
                onClick={() => runSummary('bullets')}
                disabled={!document || isBusy}
              >
                <FileText size={18} />
                <ArrowUpRight size={14} className="tool-tile-arrow" />
                <span className="tool-tile-label">Tóm tắt</span>
              </button>

              <button
                type="button"
                className="tool-tile tile-emerald"
                onClick={() => runSummary('short')}
                disabled={!document || isBusy}
              >
                <Layers size={18} />
                <ArrowUpRight size={14} className="tool-tile-arrow" />
                <span className="tool-tile-label">Ngắn gọn</span>
              </button>

              <button
                type="button"
                className="tool-tile tile-amber"
                onClick={() => runSummary('detailed')}
                disabled={!document || isBusy}
              >
                <ListChecks size={18} />
                <ArrowUpRight size={14} className="tool-tile-arrow" />
                <span className="tool-tile-label">Chi tiết</span>
              </button>

              <button
                type="button"
                className="tool-tile tile-blue"
                onClick={() => onOpenExplainModal('')}
                disabled={!document}
              >
                <Lightbulb size={18} />
                <ArrowUpRight size={14} className="tool-tile-arrow" />
                <span className="tool-tile-label">Giải thích</span>
              </button>

              <button
                type="button"
                className="tool-tile tile-rose"
                onClick={() => onCenterModeChange('reader')}
                disabled={!document}
              >
                <BookOpen size={18} />
                <ArrowUpRight size={14} className="tool-tile-arrow" />
                <span className="tool-tile-label">Đọc tài liệu</span>
              </button>

              <button
                type="button"
                className="tool-tile tile-sage"
                onClick={() =>
                  runQa(
                    'Dựa vào tài liệu này, hãy liệt kê và giải thích ngắn gọn các khái niệm/thuật ngữ quan trọng nhất.',
                    'concepts'
                  )
                }
                disabled={!document || isBusy}
              >
                <Map size={18} />
                <ArrowUpRight size={14} className="tool-tile-arrow" />
                <span className="tool-tile-label">Khái niệm chính</span>
              </button>
            </div>

            {/* Đã tạo (Real DB history!) */}
            <div className="created-section">
              <div className="created-header">
                <h3>Đã tạo</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {history.length} mục
                </span>
              </div>

              {history.length === 0 ? (
                <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '8px 2px' }}>
                  Chưa có kết quả AI nào. Hãy bấm một công cụ phía trên để bắt đầu.
                </p>
              ) : (
                <div className="created-list">
                  {history.map((item) => {
                    const Icon = getLogIcon(item.interaction_type)
                    return (
                      <div
                        key={item.id}
                        className="created-item"
                        onClick={() => onOpenHistoryItem(item)}
                      >
                        <span className={`icon-tile icon-tile-sm ${getLogTileClass(item.interaction_type)}`}>
                          <Icon size={14} />
                        </span>
                        <div className="created-info">
                          <p className="created-title">{item.prompt_input}</p>
                          <p className="created-sub">
                            {INTERACTION_TYPE_LABELS[item.interaction_type] || 'AI'} ·{' '}
                            {formatRelativeTime(item.created_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="icon-btn-tiny"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteHistoryLog(item.id)
                          }}
                          title="Xóa mục này"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="tools-footer">
            <button
              type="button"
              className="btn-tools-bottom"
              onClick={() => onOpenExplainModal('')}
              disabled={!document}
            >
              <Sparkles size={15} />
              <span>Giải thích đoạn văn</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
