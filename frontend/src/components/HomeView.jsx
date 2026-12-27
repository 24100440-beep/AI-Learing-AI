import React, { useEffect, useRef, useState } from 'react'
import {
  GraduationCap,
  Search,
  LayoutGrid,
  List,
  Settings,
  Plus,
  Sparkles,
  ArrowUpDown,
  MoreVertical,
  FileText,
  BookOpen,
  Download,
  Pencil,
  Trash2,
  ChevronRight,
  Bookmark,
  FolderOpen,
  Loader2,
  AlertCircle,
  Check,
  Users,
} from 'lucide-react'
import {
  formatBytes,
  formatNumber,
  formatShortDate,
  getUserInitials,
} from '../utils/format'

const SORT_LABELS = {
  newest: 'Mới nhất',
  oldest: 'Cũ nhất',
  name: 'Tên A → Z',
  size: 'Dung lượng',
}

function getDocTileStyle(fileType) {
  if (fileType === 'pdf') return 'tile-rose'
  if (fileType === 'docx') return 'tile-blue'
  return 'tile-amber'
}

import Quiz from './Quiz'

export default function HomeView({
  config,
  activeUserId,
  currentUser,
  documents,
  stats,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  sortBy,
  onSortChange,
  loading,
  error,
  onOpenDoc,
  onOpenUpload,
  onOpenRename,
  onDownload,
  onDelete,
  onOpenSettings,
  onSwitchDemoUser,
}) {
  const [viewMode, setViewMode] = useState('list')
  const [openMenuId, setOpenMenuId] = useState(null)
  const [sortMenuOpen, setSortMenuOpen] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const searchInputRef = useRef(null)

  // Phím tắt "/" để focus ô tìm kiếm (như trên mockup)
  useEffect(() => {
    function handleKeyDown(e) {
      const tag = e.target?.tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
      if (e.key === 'Escape') {
        setOpenMenuId(null)
        setSortMenuOpen(false)
        setAvatarOpen(false)
      }
    }
    function handleDocClick() {
      setOpenMenuId(null)
      setSortMenuOpen(false)
      setAvatarOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleDocClick)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleDocClick)
    }
  }, [])

  const summarizedDocs = documents.filter((d) => d.has_summary)
  const displayName =
    currentUser?.full_name ||
    config.demoUsers?.find((u) => u.id === activeUserId)?.fullName ||
    'AI User'
  const initials = getUserInitials(displayName)

  const navItems = [
    { key: 'all', label: 'Tất cả', icon: null },
    { key: 'pdf', label: 'PDF', icon: FolderOpen },
    { key: 'docx', label: 'DOCX', icon: BookOpen },
    { key: 'txt', label: 'TXT', icon: Bookmark },
  ]

  return (
    <div className="app-shell">
      {/* Top Navigation (matching Image 1) */}
      <header className="top-nav">
        <div className="nav-left">
          <button
            type="button"
            className="brand-btn"
            onClick={() => {
              onTypeFilterChange('all')
              onSearchChange('')
            }}
          >
            <span className="brand-square">
              <GraduationCap size={19} />
            </span>
            <span className="brand-word">Ai</span>
          </button>

          <nav className="nav-links" aria-label="Bộ lọc tài liệu">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`nav-pill ${typeFilter === item.key ? 'nav-pill-active' : ''}`}
                  onClick={() => onTypeFilterChange(item.key)}
                >
                  {Icon ? <Icon size={14} /> : null}
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="nav-right">
          <Quiz key={activeUserId} activeUserId={activeUserId} documents={documents} />
          <div className="nav-search">
            <Search size={15} />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Tìm kiếm tài liệu"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            <span className="kbd-hint">/</span>
          </div>

          <div className="view-toggle" role="group" aria-label="Kiểu hiển thị">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'grid' ? 'view-toggle-active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Dạng lưới"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'list' ? 'view-toggle-active' : ''}`}
              onClick={() => setViewMode('list')}
              title="Dạng danh sách"
            >
              <List size={15} />
            </button>
          </div>

          <button
            type="button"
            className="nav-icon-btn"
            onClick={onOpenSettings}
            title={config.geminiConfigured ? 'Cài đặt · Đã cấu hình API key Gemini' : 'Cài đặt · Chưa có GEMINI_API_KEY'}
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
                setOpenMenuId(null)
                setSortMenuOpen(false)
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

      {/* Main Content */}
      <main className="home-container">
        {/* Section 1: Tài liệu gần đây */}
        <section className="home-section">
          <div className="section-header">
            <div className="section-title-group">
              <h1 className="section-title">Tài liệu gần đây</h1>
              <div className="sort-wrap" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => {
                    setSortMenuOpen((prev) => !prev)
                    setOpenMenuId(null)
                    setAvatarOpen(false)
                  }}
                  title="Sắp xếp danh sách"
                >
                  <ArrowUpDown size={15} />
                  <span>{SORT_LABELS[sortBy] || 'Mới nhất'}</span>
                </button>
                {sortMenuOpen && (
                  <div className="popover-menu popover-menu-compact" style={{ left: 0, right: 'auto' }}>
                    {Object.entries(SORT_LABELS).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`popover-item ${sortBy === key ? 'popover-item-active' : ''}`}
                        onClick={() => {
                          onSortChange(key)
                          setSortMenuOpen(false)
                        }}
                      >
                        <span style={{ flex: 1 }}>{label}</span>
                        {sortBy === key && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="btn-new-wrap">
              <Sparkles size={13} className="btn-sparkle btn-sparkle-1" />
              <Sparkles size={10} className="btn-sparkle btn-sparkle-2" />
              <button type="button" className="btn-lavender" onClick={onOpenUpload}>
                <Plus size={16} />
                <span>Tài liệu mới</span>
              </button>
            </div>
          </div>

          <div className="home-stats-strip">
            <span>
              <strong>{formatNumber(stats.totalDocuments)}</strong> tài liệu
            </span>
            <span>·</span>
            <span>
              <strong>{formatNumber(stats.summarizedCount)}</strong> đã tóm tắt AI
            </span>
            <span>·</span>
            <span>
              <strong>{formatNumber(stats.totalWords)}</strong> từ đã trích xuất
            </span>
            <span>·</span>
            <span>
              <strong>{formatBytes(stats.totalSize)}</strong> đã lưu
            </span>
          </div>

          {error && (
            <div className="inline-alert alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="center-state">
              <Loader2 size={24} className="spin text-lavender" />
              <span>Đang tải danh sách tài liệu...</span>
            </div>
          ) : documents.length === 0 ? (
            <div className="empty-dark">
              <span className="icon-tile tile-purple" style={{ width: 48, height: 48 }}>
                <FileText size={22} />
              </span>
              <h3>{search || typeFilter !== 'all' ? 'Không tìm thấy tài liệu phù hợp' : 'Chưa có tài liệu nào'}</h3>
              <p>
                {search || typeFilter !== 'all'
                  ? 'Hãy thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc Tất cả.'
                  : 'Tải lên tệp PDF, DOCX hoặc TXT đầu tiên để đọc trực tiếp và học tập cùng Gemini AI.'}
              </p>
              <button type="button" className="btn-lavender" onClick={onOpenUpload}>
                <Plus size={15} />
                Tải tài liệu đầu tiên
              </button>
            </div>
          ) : viewMode === 'list' ? (
            <div className="doc-table">
              <div className="doc-table-head">
                <span>Tiêu đề</span>
                <span>Nguồn / Cỡ</span>
                <span className="hide-md">Ngày tạo</span>
                <span className="hide-md">Trạng thái</span>
                <span />
              </div>

              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="doc-table-row"
                  onClick={() => onOpenDoc(doc.id)}
                >
                  <div className="doc-row-main">
                    <span className={`icon-tile ${getDocTileStyle(doc.file_type)}`}>
                      <FileText size={17} />
                    </span>
                    <div className="doc-row-title-wrap">
                      <p className="doc-row-title">{doc.title}</p>
                      <p className="doc-row-sub">
                        {doc.original_name} · {formatNumber(doc.word_count)} từ
                      </p>
                    </div>
                  </div>

                  <span className="doc-row-cell">
                    {doc.file_type.toUpperCase()} · {formatBytes(doc.file_size)}
                  </span>

                  <span className="doc-row-cell hide-md">{formatShortDate(doc.created_at)}</span>

                  <span className={`doc-row-role hide-md ${doc.has_summary ? 'role-summarized' : ''}`}>
                    {doc.has_summary ? (
                      <>
                        <Sparkles size={13} />
                        <span>Đã tóm tắt</span>
                      </>
                    ) : (
                      <span>Chủ sở hữu</span>
                    )}
                  </span>

                  <div className="menu-cell" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setOpenMenuId((prev) => (prev === doc.id ? null : doc.id))
                        setSortMenuOpen(false)
                        setAvatarOpen(false)
                      }}
                      title="Tùy chọn"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {openMenuId === doc.id && (
                      <div className="popover-menu popover-menu-compact">
                        <button
                          type="button"
                          className="popover-item"
                          onClick={() => {
                            setOpenMenuId(null)
                            onOpenDoc(doc.id)
                          }}
                        >
                          <BookOpen size={14} />
                          Mở &amp; học AI
                        </button>
                        <button
                          type="button"
                          className="popover-item"
                          onClick={() => {
                            setOpenMenuId(null)
                            onOpenRename(doc)
                          }}
                        >
                          <Pencil size={14} />
                          Đổi tiêu đề
                        </button>
                        <button
                          type="button"
                          className="popover-item"
                          onClick={() => {
                            setOpenMenuId(null)
                            onDownload(doc)
                          }}
                        >
                          <Download size={14} />
                          Tải tệp gốc
                        </button>
                        <div className="popover-sep" />
                        <button
                          type="button"
                          className="popover-item popover-item-danger"
                          onClick={() => {
                            setOpenMenuId(null)
                            onDelete(doc)
                          }}
                        >
                          <Trash2 size={14} />
                          Xóa tài liệu
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="doc-grid">
              {documents.map((doc) => (
                <article
                  key={doc.id}
                  className="doc-grid-card"
                  onClick={() => onOpenDoc(doc.id)}
                >
                  <div className="doc-grid-top">
                    <span className={`icon-tile ${getDocTileStyle(doc.file_type)}`}>
                      <FileText size={18} />
                    </span>
                    <div className="menu-cell" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => {
                          setOpenMenuId((prev) => (prev === doc.id ? null : doc.id))
                        }}
                      >
                        <MoreVertical size={16} />
                      </button>
                      {openMenuId === doc.id && (
                        <div className="popover-menu popover-menu-compact">
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setOpenMenuId(null)
                              onOpenRename(doc)
                            }}
                          >
                            <Pencil size={14} />
                            Đổi tiêu đề
                          </button>
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setOpenMenuId(null)
                              onDownload(doc)
                            }}
                          >
                            <Download size={14} />
                            Tải tệp gốc
                          </button>
                          <div className="popover-sep" />
                          <button
                            type="button"
                            className="popover-item popover-item-danger"
                            onClick={() => {
                              setOpenMenuId(null)
                              onDelete(doc)
                            }}
                          >
                            <Trash2 size={14} />
                            Xóa tài liệu
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <h3 className="doc-grid-title">{doc.title}</h3>
                  <div className="doc-grid-meta">
                    <span>{doc.file_type.toUpperCase()}</span>
                    <span>·</span>
                    <span>{formatBytes(doc.file_size)}</span>
                    <span>·</span>
                    <span>{formatNumber(doc.word_count)} từ</span>
                  </div>

                  <div className="doc-grid-footer">
                    <span>{formatShortDate(doc.created_at)}</span>
                    <span className={doc.has_summary ? 'role-summarized' : ''}>
                      {doc.has_summary ? 'Đã tóm tắt AI' : 'Chưa tóm tắt'}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Đã tóm tắt AI (mirrors bottom section of Image 1 with REAL DB data) */}
        {summarizedDocs.length > 0 && !loading && (
          <section className="home-section">
            <div className="section-header">
              <h2 className="section-title">Đã tóm tắt với AI</h2>
              <button
                type="button"
                className="link-btn"
                onClick={() => onOpenDoc(summarizedDocs[0].id)}
              >
                <span>Mở gần nhất</span>
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="doc-table">
              <div className="doc-table-head">
                <span>Tiêu đề</span>
                <span>Trích yếu</span>
                <span className="hide-md">Cập nhật</span>
                <span className="hide-md">Vai trò</span>
                <span />
              </div>

              {summarizedDocs.slice(0, 5).map((doc) => (
                <div
                  key={`sum-${doc.id}`}
                  className="doc-table-row"
                  onClick={() => onOpenDoc(doc.id)}
                >
                  <div className="doc-row-main">
                    <span className="icon-tile tile-purple">
                      <Sparkles size={16} />
                    </span>
                    <div className="doc-row-title-wrap">
                      <p className="doc-row-title">{doc.title}</p>
                      <p className="doc-row-sub">
                        {doc.summary_preview ? `${doc.summary_preview.replace(/\n+/g, ' ').slice(0, 90)}…` : doc.original_name}
                      </p>
                    </div>
                  </div>
                  <span className="doc-row-cell">{formatNumber(doc.word_count)} từ</span>
                  <span className="doc-row-cell hide-md">
                    {formatShortDate(doc.summary_updated_at || doc.created_at)}
                  </span>
                  <span className="doc-row-role hide-md role-summarized">
                    <Sparkles size={13} />
                    <span>Đã tóm tắt</span>
                  </span>
                  <div className="menu-cell">
                    <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
