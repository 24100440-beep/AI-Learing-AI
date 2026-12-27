import React, { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import HomeView from './components/HomeView'
import WorkspaceView from './components/WorkspaceView'
import {
  UploadModal,
  RenameModal,
  ExplainModal,
  SettingsModal,
  HistoryDetailModal,
} from './components/Modals'
import {
  fetchConfig,
  listDocuments,
  uploadDocument,
  getDocumentDetail,
  renameDocument,
  deleteDocument,
  downloadDocument,
  summarizeDocumentApi,
  explainConceptApi,
  askQuestionApi,
  deleteHistoryLogApi,
} from './services/documentApi'

export default function App() {
  const [config, setConfig] = useState({
    supportedExtensions: ['.pdf', '.docx', '.txt'],
    maxFileSizeMb: 50,
    maxAiInputChars: 18000,
    geminiConfigured: false,
    geminiModel: 'gemini-3.5-flash-lite',
    jwtConfigured: false,
    demoAuthEnabled: false,
    demoUsers: [],
  })

  const [activeUserId, setActiveUserId] = useState(() => {
    const saved = Number(localStorage.getItem('demo_user_id'))
    return Number.isInteger(saved) && saved > 0 ? saved : 1
  })
  const [currentUser, setCurrentUser] = useState(null)

  // Dashboard list state
  const [documents, setDocuments] = useState([])
  const [allDocuments, setAllDocuments] = useState([])
  const [stats, setStats] = useState({
    totalDocuments: 0,
    totalWords: 0,
    totalSize: 0,
    summarizedCount: 0,
  })
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState('')
  const [uploading, setUploading] = useState(false)

  // Workspace detail state
  const [selectedDocId, setSelectedDocId] = useState(null)
  const [selectedDoc, setSelectedDoc] = useState(null)
  const [docHistory, setDocHistory] = useState([])
  const [centerMode, setCenterMode] = useState('chat')
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState('')

  // Modals state
  const [uploadOpen, setUploadOpen] = useState(false)
  const [renameTarget, setRenameTarget] = useState(null)
  const [explainModal, setExplainModal] = useState({ open: false, text: '' })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyItem, setHistoryItem] = useState(null)

  // Toast
  const [toast, setToast] = useState(null)
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    fetchConfig()
      .then((cfg) => setConfig(cfg))
      .catch(() => {
        showToast('Không thể kết nối backend. Hãy chắc chắn server Express đang chạy.', 'error')
      })
  }, [showToast])

  const refreshDocuments = useCallback(async () => {
    setLoadingList(true)
    setListError('')
    try {
      const data = await listDocuments({
        activeUserId,
        search,
        type: typeFilter,
        sort: sortBy,
      })
      const rows = data.documents || []
      setDocuments(rows)
      if (!search.trim() && typeFilter === 'all') {
        setAllDocuments(rows)
      }
      setStats(data.stats || { totalDocuments: 0, totalWords: 0, totalSize: 0, summarizedCount: 0 })
      setCurrentUser(data.user || null)
    } catch (err) {
      setListError(err.message || 'Không thể tải danh sách tài liệu.')
    } finally {
      setLoadingList(false)
    }
  }, [activeUserId, search, typeFilter, sortBy])

  // Load unfiltered document list for Workspace left sidebar
  const refreshAllDocuments = useCallback(async () => {
    try {
      const data = await listDocuments({ activeUserId, sort: 'newest' })
      setAllDocuments(data.documents || [])
    } catch {
      // Handled by main list fetch
    }
  }, [activeUserId])

  useEffect(() => {
    const timer = setTimeout(() => {
      refreshDocuments()
    }, search ? 220 : 0)
    return () => clearTimeout(timer)
  }, [refreshDocuments, search])

  const openDocument = useCallback(
    async (docId) => {
      setSelectedDocId(docId)
      setCenterMode('chat')
      setLoadingDetail(true)
      setDetailError('')
      try {
        const data = await getDocumentDetail({ activeUserId, id: docId })
        setSelectedDoc(data.document)
        setDocHistory(data.history || [])
        refreshAllDocuments()
      } catch (err) {
        setDetailError(err.message || 'Không thể mở tài liệu.')
        setSelectedDoc(null)
        setDocHistory([])
      } finally {
        setLoadingDetail(false)
      }
    },
    [activeUserId, refreshAllDocuments]
  )

  function handleBackHome() {
    setSelectedDocId(null)
    setSelectedDoc(null)
    setDocHistory([])
    setDetailError('')
    refreshDocuments()
  }

  function handleSwitchDemoUser(newUserId) {
    setActiveUserId(newUserId)
    localStorage.setItem('demo_user_id', String(newUserId))
    setSelectedDocId(null)
    setSelectedDoc(null)
    setDocHistory([])
    showToast('Đã chuyển tài khoản demo. Dữ liệu đã được lọc theo quyền truy cập.')
  }

  async function handleUpload(file, title) {
    setUploading(true)
    try {
      const res = await uploadDocument({ activeUserId, file, title })
      showToast(res.message || 'Tải lên tài liệu thành công!')
      await refreshDocuments()
      await refreshAllDocuments()
      // Nếu đang ở trong workspace, mở ngay tài liệu vừa tải lên
      if (selectedDocId && res.document?.id) {
        await openDocument(res.document.id)
      }
    } finally {
      setUploading(false)
    }
  }

  async function handleRename(id, title) {
    try {
      await renameDocument({ activeUserId, id, title })
      setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, title } : d)))
      setAllDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, title } : d)))
      if (selectedDoc?.id === id) {
        setSelectedDoc((prev) => ({ ...prev, title }))
      }
      showToast('Đã cập nhật tiêu đề tài liệu.')
    } catch (err) {
      showToast(err.message || 'Không thể đổi tiêu đề.', 'error')
      throw err
    }
  }

  async function handleDownload(doc) {
    try {
      await downloadDocument({
        activeUserId,
        id: doc.id,
        filename: doc.original_name,
      })
    } catch (err) {
      showToast(err.message || 'Không thể tải tệp gốc.', 'error')
    }
  }

  async function handleDelete(doc) {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa tài liệu "${doc.title}"?\nTệp gốc và lịch sử AI liên quan cũng sẽ bị xóa.`
    )
    if (!confirmed) return

    try {
      await deleteDocument({ activeUserId, id: doc.id })
      showToast('Đã xóa tài liệu.')
      if (selectedDocId === doc.id) {
        handleBackHome()
      } else {
        await refreshDocuments()
        await refreshAllDocuments()
      }
    } catch (err) {
      showToast(err.message || 'Không thể xóa tài liệu.', 'error')
    }
  }

  async function handleSummarize(level) {
    const res = await summarizeDocumentApi({ activeUserId, id: selectedDoc.id, level })
    setSelectedDoc((prev) => ({
      ...prev,
      summary_text: res.summary,
      summary_level: res.level,
      summary_updated_at: res.createdAt,
    }))
    const labelMap = {
      short: 'Tóm tắt ngắn gọn',
      bullets: 'Tóm tắt gạch đầu dòng',
      detailed: 'Tóm tắt chi tiết',
    }
    setDocHistory((prev) => [
      {
        id: res.id,
        interaction_type: 'summary',
        prompt_input: labelMap[level] || 'Tóm tắt tài liệu',
        ai_response: res.summary,
        was_truncated: res.wasTruncated,
        source_chars_sent: res.sourceCharsSent,
        masked_count: res.maskedCount,
        model_name: res.model,
        created_at: res.createdAt,
      },
      ...prev,
    ])
    showToast('Đã tạo bản tóm tắt bằng Gemini AI!')
    return res
  }

  async function handleExplain(selectedText, mode) {
    const res = await explainConceptApi({
      activeUserId,
      id: selectedDoc.id,
      selectedText,
      mode,
    })
    setDocHistory((prev) => [
      {
        id: res.id,
        interaction_type: 'explain',
        prompt_input: res.selectedText,
        ai_response: res.explanation,
        was_truncated: res.wasTruncated,
        source_chars_sent: res.sourceCharsSent,
        masked_count: res.maskedCount,
        model_name: res.model,
        created_at: res.createdAt,
      },
      ...prev,
    ])
    setCenterMode('chat')
    showToast('Đã giải thích nội dung bằng AI!')
    return res
  }

  async function handleAskQuestion(question) {
    const res = await askQuestionApi({
      activeUserId,
      id: selectedDoc.id,
      question,
    })
    setDocHistory((prev) => [
      {
        id: res.id,
        interaction_type: 'qa',
        prompt_input: res.question,
        ai_response: res.answer,
        was_truncated: res.wasTruncated,
        source_chars_sent: res.sourceCharsSent,
        masked_count: res.maskedCount,
        model_name: res.model,
        created_at: res.createdAt,
      },
      ...prev,
    ])
    return res
  }

  async function handleDeleteHistoryLog(logId) {
    try {
      await deleteHistoryLogApi({ activeUserId, id: selectedDoc.id, logId })
      setDocHistory((prev) => prev.filter((item) => item.id !== logId))
      showToast('Đã xóa mục lịch sử.')
    } catch (err) {
      showToast(err.message || 'Không thể xóa mục lịch sử.', 'error')
    }
  }

  return (
    <>
      {!selectedDocId ? (
        <HomeView
          config={config}
          activeUserId={activeUserId}
          currentUser={currentUser}
          documents={documents}
          stats={stats}
          search={search}
          onSearchChange={setSearch}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
          loading={loadingList}
          error={listError}
          onOpenDoc={openDocument}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenRename={(doc) => setRenameTarget(doc)}
          onDownload={handleDownload}
          onDelete={handleDelete}
          onOpenSettings={() => setSettingsOpen(true)}
          onSwitchDemoUser={handleSwitchDemoUser}
        />
      ) : (
        <WorkspaceView
          config={config}
          activeUserId={activeUserId}
          currentUser={currentUser}
          allDocuments={allDocuments.length > 0 ? allDocuments : documents}
          document={selectedDoc}
          history={docHistory}
          centerMode={centerMode}
          onCenterModeChange={setCenterMode}
          loadingDetail={loadingDetail}
          detailError={detailError}
          onBackHome={handleBackHome}
          onSelectDoc={openDocument}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenExplainModal={(text) => setExplainModal({ open: true, text: text || '' })}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHistoryItem={(item) => setHistoryItem(item)}
          onDownload={handleDownload}
          onSummarize={handleSummarize}
          onAskQuestion={handleAskQuestion}
          onDeleteHistoryLog={handleDeleteHistoryLog}
          onSwitchDemoUser={handleSwitchDemoUser}
        />
      )}

      {/* Shared Modals */}
      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        maxFileSizeMb={config.maxFileSizeMb}
        supportedExtensions={config.supportedExtensions}
        uploading={uploading}
        onUpload={handleUpload}
      />

      {renameTarget && (
        <RenameModal
          key={renameTarget.id}
          doc={renameTarget}
          onClose={() => setRenameTarget(null)}
          onRename={handleRename}
        />
      )}

      {explainModal.open && (
        <ExplainModal
          key={explainModal.text}
          open={explainModal.open}
          initialText={explainModal.text}
          onClose={() => setExplainModal({ open: false, text: '' })}
          onExplain={handleExplain}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={config}
      />

      <HistoryDetailModal
        item={historyItem}
        onClose={() => setHistoryItem(null)}
        onDelete={handleDeleteHistoryLog}
      />

      {/* Toast */}
      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          {toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{toast.message}</span>
          <button type="button" className="icon-btn-tiny" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}
    </>
  )
}
