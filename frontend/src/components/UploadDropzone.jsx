import React, { useRef, useState } from 'react'
import { FileUp, FileText, Loader2, X, AlertCircle } from 'lucide-react'
import { formatBytes } from '../utils/format'

export default function UploadDropzone({
  maxFileSizeMb = 50,
  supportedExtensions = ['.pdf', '.docx', '.txt'],
  uploading,
  onUpload,
}) {
  const inputRef = useRef(null)
  const [selectedFile, setSelectedFile] = useState(null)
  const [title, setTitle] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState('')

  function validateAndPick(file) {
    setError('')
    if (!file) return

    const lowerName = file.name.toLowerCase()
    const validExt = supportedExtensions.some((ext) => lowerName.endsWith(ext))
    if (!validExt) {
      setError(`Chỉ hỗ trợ tệp ${supportedExtensions.map((e) => e.replace('.', '').toUpperCase()).join(', ')}.`)
      return
    }

    const maxBytes = maxFileSizeMb * 1024 * 1024
    if (file.size === 0) {
      setError('Tệp đang rỗng (0 byte).')
      return
    }
    if (file.size > maxBytes) {
      setError(`Dung lượng tệp vượt quá giới hạn tối đa ${maxFileSizeMb} MB.`)
      return
    }

    setSelectedFile(file)
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '')
      setTitle(cleanName)
    }
  }

  function handleDrop(e) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer?.files?.[0]
    validateAndPick(file)
  }

  function clearFile() {
    setSelectedFile(null)
    setTitle('')
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!selectedFile) {
      setError('Hãy chọn một tệp tài liệu trước khi tải lên.')
      return
    }
    setError('')
    try {
      await onUpload(selectedFile, title.trim())
      clearFile()
    } catch (err) {
      setError(err.message || 'Tải tệp lên thất bại.')
    }
  }

  return (
    <form className="upload-card" onSubmit={handleSubmit}>
      <div
        className={`dropzone ${isDragging ? 'dropzone-active' : ''} ${selectedFile ? 'dropzone-has-file' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={supportedExtensions.join(',')}
          className="hidden-input"
          onChange={(e) => validateAndPick(e.target.files?.[0])}
          disabled={uploading}
        />

        {!selectedFile ? (
          <>
            <div className="dropzone-icon">
              <FileUp size={24} />
            </div>
            <div>
              <p className="dropzone-title">
                Kéo &amp; thả tài liệu vào đây hoặc <span className="link-accent">chọn từ máy</span>
              </p>
              <p className="dropzone-hint">
                Hỗ trợ PDF, DOCX, TXT · Tối đa {maxFileSizeMb} MB
              </p>
            </div>
          </>
        ) : (
          <div className="selected-file-row" onClick={(e) => e.stopPropagation()}>
            <div className="selected-file-info">
              <FileText size={22} className="text-lavender" />
              <div style={{ minWidth: 0 }}>
                <p className="selected-file-name">{selectedFile.name}</p>
                <p className="selected-file-size">{formatBytes(selectedFile.size)}</p>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={clearFile}
              disabled={uploading}
              title="Bỏ chọn tệp"
            >
              <X size={18} />
            </button>
          </div>
        )}
      </div>

      {selectedFile && (
        <div className="upload-controls">
          <input
            type="text"
            className="dark-input"
            placeholder="Đặt tiêu đề tài liệu (không bắt buộc)..."
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            disabled={uploading}
          />
          <button type="submit" className="btn-lavender btn-lavender-block" disabled={uploading}>
            {uploading ? (
              <>
                <Loader2 size={16} className="spin" />
                Đang tải &amp; trích xuất...
              </>
            ) : (
              <>
                <FileUp size={16} />
                Tải lên tài liệu
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="inline-alert alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
    </form>
  )
}
