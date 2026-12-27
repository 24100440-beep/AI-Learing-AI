import { useRef, useState } from 'react'
import { ListChecks, ArrowUpRight } from 'lucide-react'
import { quizApi } from '../services/documentApi'
import './Quiz.css'

const levels = { basic: 'Cơ bản', medium: 'Trung bình', advanced: 'Nâng cao' }

export default function Quiz({ activeUserId, id, documents = [], workspace }) {
  const [source, setSource] = useState(String(id ?? ''))
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState('medium')
  const [stats, setStats] = useState(null)
  const dialog = useRef(null)
  const [count, setCount] = useState(5)
  const [quiz, setQuiz] = useState(null)
  const [answers, setAnswers] = useState([])
  const [history, setHistory] = useState([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const graded = quiz?.score != null

  async function request(label, path, body) {
    setBusy(label)
    setError('')
    try {
      const data = await quizApi(activeUserId, path, body)
      setQuiz(data)
      setAnswers(data.answers ?? Array(data.questions.length).fill(null))
      dialog.current?.scrollTo(0, 0)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function showMenu(deleteId) {
    if (deleteId && !window.confirm('Xóa đề và kết quả của bài này?')) return
    setQuiz(null)
    setError('')
    setBusy('Đang tải kết quả…')
    dialog.current?.scrollTo(0, 0)
    try {
      if (deleteId) await quizApi(activeUserId, '/' + deleteId, undefined, 'DELETE')
      const [rows, totals] = await Promise.all([quizApi(activeUserId), quizApi(activeUserId, '/stats')])
      setHistory(rows)
      setStats(totals)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  return <>
    <button type="button" className={workspace ? 'tool-tile tile-purple' : 'btn-outline-pill'} style={{ gridColumn: '1 / -1' }} disabled={workspace && !id}
      onClick={() => {
        dialog.current.showModal()
        if (!quiz && !busy) showMenu()
      }}>
      <ListChecks size={18} />
      {workspace && <ArrowUpRight size={14} className="tool-tile-arrow" />}
      Trắc nghiệm
    </button>
    <dialog ref={dialog} className="quiz" aria-label="Trắc nghiệm">
      <header>
        <strong>{graded ? `Đúng ${quiz.score}/${answers.length} câu` : 'Trắc nghiệm AI'}</strong>
        {quiz && <button disabled={!!busy} className="btn-outline-pill" onClick={() => showMenu()}>Kho đề</button>}
        <button className="btn-outline-pill" onClick={() => dialog.current.close()}>Đóng</button>
      </header>
      {!quiz ? <>
        <label>Nguồn câu hỏi
          <select value={source} onChange={e => setSource(e.target.value)}>
            <option value="">Theo chủ đề</option>
            {id && !documents.some(d => d.id === id) && <option value={id}>Tài liệu hiện tại</option>}
            {documents.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
        </label>
        {!source && <input aria-label="Chủ đề" placeholder="Ví dụ: Quang hợp ở thực vật" maxLength={200}
          value={topic} onChange={e => setTopic(e.target.value)} />}
        <label>Độ khó
          <select value={difficulty} onChange={e => setDifficulty(e.target.value)}>
            {Object.entries(levels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <p>Chọn số câu hỏi</p>
        <div className="quiz-actions">
          {[3, 5, 10].map(n => <button key={n} className="btn-outline-pill"
            aria-pressed={count === n} disabled={!!busy} onClick={() => setCount(n)}>{n} câu</button>)}
          <button className="btn-outline-pill" disabled={!!busy || (!source && topic.trim().length < 2)}
            onClick={() => request('Gemini đang tạo câu hỏi…', '', {
              count, difficulty, ...(source ? { documentId: Number(source) } : { topic }),
            })}>Tạo đề</button>
        </div>
        <h3>Kho đề và tiến độ</h3>
        {stats && <p>Đã nộp {stats.completed}/{stats.total} bài
          {Number(stats.answered) > 0 && ` · Đúng ${stats.correct}/${stats.answered} câu (${Math.round(100 * stats.correct / stats.answered)}%)`}</p>}
        {history.map(row => <div className="quiz-row" key={row.id}>
          <b>{row.title}</b>
          <div>{new Date(row.submitted_at || row.created_at).toLocaleString('vi-VN')} · {levels[row.difficulty]} · {row.score == null ? `${row.total} câu` : `Đúng ${row.score}/${row.total}`}</div>
          <button disabled={!!busy} className="btn-outline-pill" onClick={() => request('Đang mở…', '/' + row.id)}>
            {row.score == null ? 'Làm bài' : 'Xem lại'}</button>
          <button disabled={!!busy} className="btn-outline-pill" onClick={() => showMenu(row.id)}>Xóa</button>
        </div>)}
      </> : <>
        {quiz.truncated && <p>Đề chỉ dựa trên phần đầu tài liệu do giới hạn độ dài.</p>}
        {quiz.questions.map((q, i) => <fieldset key={i} disabled={graded || !!busy}>
          <legend>{i + 1}. {q.question}</legend>
          {q.options.map((option, j) => <label key={j}>
            <input type="radio" name={'answer-' + i} checked={answers[i] === j}
              onChange={() => setAnswers(answers.with(i, j))} />
            {'ABCD'[j]}. {option}
          </label>)}
          {graded && <p><b>{answers[i] === q.correct ? 'Đúng' : 'Sai'} · Đáp án {'ABCD'[q.correct]}</b> — {q.explanation}</p>}
        </fieldset>)}
        {graded ? <button className="btn-outline-pill" onClick={() => showMenu()}>Xem lịch sử và tạo đề mới</button> :
          <button className="btn-outline-pill" disabled={!!busy || answers.includes(null)}
            onClick={() => request('Đang chấm bài…', '/' + quiz.id + '/submit', { answers })}>
            Nộp bài ({answers.filter(a => a !== null).length}/{answers.length})
          </button>}
      </>}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  </>
}
