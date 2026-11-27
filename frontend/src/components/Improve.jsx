import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Activity, AlertCircle, ArrowDownToLine, Check, ChevronDown, Clock3, FileText, LoaderCircle, Play, RotateCcw, Sparkles } from 'lucide-react'

const STAGES = [
  ['structure', 'Read sections'],
  ['language', 'Check language'],
  ['citations', 'Check citations'],
  ['review', 'Review with Qwen'],
  ['rewrite', 'Edit paragraphs'],
]

function draftParts(text, rewrites) {
  const applied = rewrites
    .filter((item) => item.after && !/^\s*(?:okay[,!]?)?\s*(?:the user|user wants|the task|the paragraph|the text|we are given|we need to|we should|we must|we can|i need to|i should|i will|i can|i have to|i'll|let me|looking at|first[,!]?|hmm[,!]?|given (?:the|a|this) (?:paragraph|text)|here(?:'s| is) (?:the|an?)|as an ai|to clarify|in this response)\b/i.test(item.after.slice(0, 240)) && Number.isInteger(item.start) && Number.isInteger(item.end) && item.end > item.start)
    .sort((a, b) => a.start - b.start)
  const parts = []
  let offset = 0
  for (const item of applied) {
    if (item.start < offset || item.start > text.length) continue
    if (item.start > offset) parts.push({ key: `source-${offset}`, text: text.slice(offset, item.start), changed: false, start: offset, end: item.start })
    parts.push({ key: item.id, text: item.after, changed: true, streaming: item.status === 'editing', start: item.start, end: item.end })
    offset = item.end
  }
  if (offset < text.length) parts.push({ key: `source-${offset}`, text: text.slice(offset), changed: false, start: offset, end: text.length })
  return parts
}

function LiveText({ text }) {
  const anchorsRef = useRef(null)
  const lastPositions = useRef(new Map())
  const fractions = [0.13, 0.38, 0.63, 0.88]
  let offset = 0

  useLayoutEffect(() => {
    const root = anchorsRef.current
    if (!root) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    root.querySelectorAll('.improve-cursor-anchor').forEach((anchor) => {
      const pointer = anchor.querySelector('.improve-cursor-pointer')
      if (!pointer) return
      const rect = pointer.getBoundingClientRect()
      const previous = lastPositions.current.get(anchor.dataset.cursorIndex)
      if (previous && !reducedMotion) {
        const dx = previous.x - rect.left
        const dy = previous.y - rect.top
        if (Math.abs(dx) + Math.abs(dy) > 3) {
          pointer.getAnimations().forEach((animation) => animation.cancel())
          pointer.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
            { duration: 190, easing: 'cubic-bezier(.2,.75,.25,1)' },
          )
        }
      }
      lastPositions.current.set(anchor.dataset.cursorIndex, { x: rect.left, y: rect.top })
    })
  }, [text])

  return <>
    <span ref={anchorsRef} className="improve-live-text">
    {fractions.map((fraction, index) => {
      let end = Math.floor(text.length * fraction)
      if (index < fractions.length - 1) {
        const nextSpace = text.indexOf(' ', end)
        if (nextSpace > end && nextSpace - end < 30) end = nextSpace + 1
      } else {
        end = text.length
      }
      end = Math.max(offset, Math.min(text.length, end))
      const chunk = text.slice(offset, end)
      offset = end
      return <React.Fragment key={index}>{chunk}<span className={`improve-cursor-anchor cursor-${index + 1}`} data-cursor-index={index} aria-hidden="true"><svg className="improve-cursor-pointer" viewBox="0 0 20 25" focusable="false"><path d="M2 1.5v18l5-4.8 3.2 7.1 3.1-1.4-3.1-7.1 7-.1L2 1.5Z" /></svg><span className="improve-cursor-tag">Qwen</span></span></React.Fragment>
    })}
    {text.slice(offset)}
    </span>
  </>
}

function reportMarkdown(result, filename) {
  const lines = [`# Qwen paper review`, '', `Document: ${filename}`, `Overall score: ${result.overall_score}/10`, '', '> Qwen edits are in a separate draft. The source document remains unchanged.', '', '## Section scores']
  result.sections.forEach((section) => lines.push(`- **${section.name}:** ${section.score}/10`))
  lines.push('', '## Review notes')
  result.issues.forEach((issue) => lines.push(`- **${issue.category}:** ${issue.message}`))
  lines.push('', '## Qwen edits')
  result.rewrites.forEach((item) => lines.push(`### ${item.section_name}`, '', 'Before:', item.before, '', 'Edited:', item.after || item.error || 'No edit was applied.', ''))
  return lines.join('\n')
}

export default function Improve({ sharedDoc, onLaunch }) {
  const sourceText = sharedDoc?.text || ''
  const filename = sharedDoc?.filename || sharedDoc?.title || 'Research paper'
  const [jobId, setJobId] = useState(null)
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')
  const [activeIssue, setActiveIssue] = useState(null)
  const [acceptedEdits, setAcceptedEdits] = useState({})
  const result = job?.result
  const rewrites = result?.rewrites || job?.rewrites || []
  const running = Boolean(job && !['completed', 'failed'].includes(job.status))
  const displayedRewrites = rewrites.map((item) => ({
    ...item,
    after: Object.prototype.hasOwnProperty.call(acceptedEdits, item.id) ? acceptedEdits[item.id] : item.after,
  }))
  const draft = useMemo(() => draftParts(sourceText, displayedRewrites), [sourceText, rewrites, acceptedEdits])
  const draftText = useMemo(() => draft.map((part) => part.text).join(''), [draft])
  const appliedCount = displayedRewrites.filter((item) => item.status === 'applied' && item.after && item.after !== item.before).length
  const events = job?.events || []
  const latestEvent = events.at(-1)
  const issueList = result?.issues || []

  useEffect(() => {
    setJobId(null)
    setJob(null)
    setError('')
    setActiveIssue(null)
    setAcceptedEdits({})
  }, [sourceText, filename])

  useEffect(() => {
    if (!jobId) return undefined
    let cancelled = false
    let timer
    const poll = async () => {
      try {
        const response = await fetch(`/api/improve/${jobId}`)
        const data = await response.json()
        if (response.status === 404) {
          setJob((current) => ({
            ...(current || {}),
            status: 'failed',
            stage: 'error',
            message: 'This saved improvement job is unavailable. Select Improve paper to start a new run.',
          }))
          setJobId(null)
          return
        }
        if (!response.ok) throw new Error(data.detail || 'Could not read Qwen progress.')
        if (cancelled) return
        setJob(data)
        if (!['completed', 'failed'].includes(data.status)) timer = window.setTimeout(poll, 650)
      } catch (pollError) {
        if (!cancelled) {
          setError(pollError.message)
          timer = window.setTimeout(poll, 1800)
        }
      }
    }
    timer = window.setTimeout(poll, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [jobId])

  const startEdits = async () => {
    if (!sourceText.trim() || running) return
    setError('')
    setJob(null)
    setActiveIssue(null)
    try {
      const response = await fetch('/api/improve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sourceText, filename }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not start Qwen.')
      setJobId(data.job_id)
      setJob({ ...data, rewrites: [], events: [{ stage: 'queued', message: data.message, progress: 0 }] })
    } catch (startError) {
      setError(startError.message || 'Could not reach the backend.')
    }
  }

  const downloadDocx = async () => {
    try {
      const response = await fetch('/api/improve/export-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: draftText, filename: `${filename.replace(/\.[^.]+$/, '')}-improved.docx` }),
      })
      if (!response.ok) throw new Error('Could not create the DOCX file.')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `${filename.replace(/\.[^.]+$/, '')}-improved.docx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (exportError) {
      setError(exportError.message || 'Could not download the Qwen-edited DOCX.')
    }
  }

  const acceptEdit = (item) => setAcceptedEdits((current) => ({ ...current, [item.id]: item.after }))
  const rejectEdit = (item) => setAcceptedEdits((current) => ({ ...current, [item.id]: item.before }))

  const downloadReport = () => {
    const blob = new Blob([reportMarkdown(result, filename)], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${filename.replace(/\.[^.]+$/, '')}-review.md`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const jumpToIssue = (issue) => {
    setActiveIssue(issue.id)
    requestAnimationFrame(() => {
      const root = document.querySelector('.improve-document-content')
      const el = [...(root?.querySelectorAll('[data-source-start]') || [])].find((node) => Number(node.dataset.sourceStart) <= issue.start && Number(node.dataset.sourceEnd) >= issue.start)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const finishedStages = new Set(events.filter((event) => event.stage !== job?.stage).map((event) => event.stage))
  const lastEdit = rewrites.find((item) => item.status === 'editing')

  return <section className="improve-page" data-scroll-reveal>
    <header className="improve-heading" data-scroll-reveal>
      <div className="improve-title-block">
        <span className="improve-eyebrow"><Sparkles size={13} /> QWEN PAPER EDITOR</span>
        <h1>Improve your paper</h1>
      </div>
      <div className="improve-heading-actions">
        {result && <button className="improve-secondary" type="button" onClick={downloadReport}><ArrowDownToLine size={15} /> Report</button>}
        {result && <button className="improve-primary" type="button" onClick={downloadDocx} aria-label="Download the improved paper as a DOCX"><ArrowDownToLine size={15} /> Download DOCX</button>}
        {sharedDoc && sourceText.trim() && <button className={result ? 'improve-secondary' : 'improve-primary'} type="button" disabled={running} onClick={startEdits}>{running ? <><LoaderCircle size={15} className="improve-spin" /> Editing…</> : result ? <><Sparkles size={14} /> Run again</> : <><Play size={14} /> Improve paper</>}</button>}
      </div>
    </header>

    {!sharedDoc && <div className="improve-empty-state"><span className="improve-empty-icon"><FileText size={22} /></span><div><b>No active paper</b><p>Open a paper to edit it with Qwen.</p></div><button className="improve-primary" type="button" onClick={() => onLaunch?.('related')}>Open paper</button></div>}
    {sharedDoc && !sourceText.trim() && <div className="improve-error"><AlertCircle size={16} />This paper has no extracted text. Open another document or upload a text-readable PDF.</div>}

    {sharedDoc && sourceText.trim() && <>
      {error && <div className="improve-inline-error"><AlertCircle size={16} />{error}</div>}
      {job?.status === 'failed' && <div className="improve-inline-error"><AlertCircle size={16} />{job.message}</div>}
      <section className="improve-live-card" data-scroll-reveal aria-live="polite" aria-label="Qwen editing progress">
        <div className="improve-live-head"><div><span className="improve-eyebrow"><Activity size={13} /> {running ? 'QWEN IS EDITING' : result ? 'EDIT COMPLETE' : 'READY'}</span><b>{running ? (lastEdit ? `Editing ${lastEdit.section_name}` : latestEvent?.message || 'Reviewing your paper') : result ? `${appliedCount} paragraph${appliedCount === 1 ? '' : 's'} updated` : `Original paper · ${sourceText.trim().split(/\s+/).length.toLocaleString()} words`}</b></div>{running && <strong>{job.progress || 0}%</strong>}{result?.overall_score != null && <strong>{result.overall_score}<small>/10</small></strong>}</div>
        {running && <div className="improve-progress" role="progressbar" aria-valuenow={job.progress || 0} aria-valuemin="0" aria-valuemax="100"><span style={{ transform: `scaleX(${(job.progress || 0) / 100})` }} /></div>}
        {running && <div className="improve-stage-strip">{STAGES.map(([id, label]) => {
          const current = job?.stage === id
          const complete = finishedStages.has(id)
          return <span key={id} className={`${current ? 'current' : ''} ${complete ? 'complete' : ''}`}>{complete ? <Check size={12} /> : current ? <LoaderCircle size={12} className="improve-spin" /> : <Clock3 size={12} />}{label}</span>
        })}</div>}
        {result && <small className="improve-source-note">Your source paper stays unchanged. Download DOCX contains the edited draft.</small>}
      </section>

      <section className="improve-paper-shell" data-scroll-reveal aria-label="Research paper editor">
        <div className="improve-paper-toolbar"><div className="improve-paper-identity"><FileText size={16} /><div><b>{filename}</b><span>{result ? 'Edited draft · source preserved' : 'Research paper · local preview'}</span></div></div><div className={`improve-document-state ${running ? 'editing' : result ? 'complete' : ''}`}>{running ? <><i className="improve-live-dot" /> Editing live</> : result ? <><Check size={13} /> Ready</> : 'Original'}</div></div>
        <article className="improve-paper-document">
          <header className="improve-paper-document-head"><small>RESEARCH PAPER</small><span>{filename}</span></header>
          <div className="improve-document-content">
            <p className="improve-paper-content">{draft.map((part) => {
              const selected = issueList.some((issue) => issue.id === activeIssue && issue.start < part.end && issue.end > part.start)
              return <span key={part.key} data-source-start={part.start} data-source-end={part.end} className={`${part.changed ? `improve-live-change ${part.streaming ? 'streaming' : 'applied'}` : ''} ${selected ? 'improve-issue-focus' : ''}`}>{part.streaming ? <LiveText text={part.text} /> : part.text}</span>
            })}</p>
            {running && rewrites.length === 0 && <div className="improve-paper-skeleton"><span /><span /><span /></div>}
          </div>
          <footer className="improve-paper-foot"><span>{sourceText.trim().split(/\s+/).length.toLocaleString()} words</span><span>{running ? 'Qwen paragraph edits appear here as they stream' : 'AI edits are review aids; check technical claims before use'}</span></footer>
        </article>
      </section>

      {result && <details data-scroll-reveal className="improve-review-details">
        <summary><span><b>Review details</b><small>{result.sections.length} sections · {issueList.length} notes · score {result.overall_score}/10</small></span><ChevronDown size={16} /></summary>
        <div className="improve-review-content">
          <section><h2>Section scores</h2>{result.sections.map((section) => <div className="improve-detail-row" key={section.id}><span>{section.name}</span><b>{section.score}/10</b></div>)}<p className="improve-tool-status">LanguageTool: {result.language_tool_status.join('; ')} · Readability: {result.readability[0]?.method || 'unavailable'} · Citations: {result.citation_summary.in_text_citations} in text / {result.citation_summary.reference_entries} references</p></section>
          <section><h2>Review notes</h2>{issueList.length ? issueList.map((issue) => <button key={issue.id} type="button" onClick={() => jumpToIssue(issue)} className={`improve-issue ${activeIssue === issue.id ? 'active' : ''}`}><span>{issue.category}</span><b>{issue.message}</b></button>) : <p className="improve-tool-status">No review notes.</p>}</section>
        </div>
      </details>}
      {result && rewrites.some((item) => item.status === 'applied' && item.after) && <section data-scroll-reveal className="improve-edit-review" aria-label="Review Qwen edits">
        <div className="improve-edit-review-heading"><div><b>Review paragraph edits</b><small>Accept changes into this downloaded draft, or reject them.</small></div></div>
        {displayedRewrites.filter((item) => item.status === 'applied' && item.after).map((item) => {
          const accepted = Object.prototype.hasOwnProperty.call(acceptedEdits, item.id) && acceptedEdits[item.id] !== item.before
          const rejected = item.after === item.before
          return <article data-scroll-reveal key={item.id} className="improve-edit-card">
            <div className="improve-edit-card-heading"><b>{item.section_name}</b><span>{accepted ? 'Accepted' : rejected ? 'Rejected' : 'Suggested edit'}</span></div>
            <div className="improve-edit-diff"><div><small>BEFORE</small><p>{item.before}</p></div><div><small>{rejected ? 'ORIGINAL KEPT' : 'QWEN EDIT'}</small><p>{item.after}</p></div></div>
            <div className="improve-edit-actions"><button className="improve-secondary" type="button" onClick={() => rejectEdit(item)}><RotateCcw size={14} /> Reject</button><button className="improve-primary" type="button" disabled={accepted} onClick={() => acceptEdit(item)}><Check size={14} /> {accepted ? 'Accepted' : 'Accept edit'}</button></div>
          </article>
        })}
      </section>}
    </>}
  </section>
}
