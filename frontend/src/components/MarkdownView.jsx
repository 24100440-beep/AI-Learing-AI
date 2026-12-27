import React from 'react'

/**
 * Hiển thị nội dung Markdown do AI trả về bằng React elements an toàn
 * (KHÔNG dùng dangerouslySetInnerHTML để phòng chống XSS).
 */
function renderInline(text, keyPrefix) {
  const parts = []
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g
  let lastIndex = 0
  let match

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-b-${match.index}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={`${keyPrefix}-c-${match.index}`} className="md-inline-code">
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={`${keyPrefix}-i-${match.index}`}>{token.slice(1, -1)}</em>)
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts
}

export default function MarkdownView({ content }) {
  if (!content) return null

  const lines = String(content).replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const rawLine = lines[i]
    const trimmed = rawLine.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Code block ```...```
    if (trimmed.startsWith('```')) {
      const codeLines = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      i += 1
      blocks.push(
        <pre key={`code-${i}`} className="md-code-block">
          <code>{codeLines.join('\n')}</code>
        </pre>
      )
      continue
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const headingText = renderInline(headingMatch[2], `h-${i}`)
      if (level === 1) blocks.push(<h3 key={`h-${i}`} className="md-h1">{headingText}</h3>)
      else if (level === 2) blocks.push(<h4 key={`h-${i}`} className="md-h2">{headingText}</h4>)
      else blocks.push(<h5 key={`h-${i}`} className="md-h3">{headingText}</h5>)
      i += 1
      continue
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*•]\s+/, '')
        items.push(<li key={`ul-li-${i}`}>{renderInline(itemText, `ul-${i}`)}</li>)
        i += 1
      }
      blocks.push(<ul key={`ul-${i}`} className="md-list">{items}</ul>)
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, '')
        items.push(<li key={`ol-li-${i}`}>{renderInline(itemText, `ol-${i}`)}</li>)
        i += 1
      }
      blocks.push(<ol key={`ol-${i}`} className="md-list md-ol">{items}</ol>)
      continue
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      blocks.push(
        <blockquote key={`bq-${i}`} className="md-quote">
          {renderInline(quoteLines.join(' '), `bq-${i}`)}
        </blockquote>
      )
      continue
    }

    // Normal paragraph
    const paraLines = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|[-*•]\s+|\d+\.\s+|```|>)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim())
      i += 1
    }
    blocks.push(
      <p key={`p-${i}`} className="md-p">
        {renderInline(paraLines.join(' '), `p-${i}`)}
      </p>
    )
  }

  return <div className="markdown-view">{blocks}</div>
}
