import React, { useEffect, useMemo, useState } from 'react'
import { Activity, AlertCircle, ArrowDownToLine, Check, Clock3, FileText, LoaderCircle, Play, Sparkles } from 'lucide-react'

const STAGES = [
  ['structure', 'Read sections'],
  ['language', 'Check language'],
  ['citations', 'Check citations'],
  ['review', 'Review with Qwen'],
  ['rewrite', 'Apply paragraph edits'],
]

function draftParts(text, rewrites) {
  const applied = rewrites
    .filter((item) => item.after && !/^\s*(?:okay[,!]?\s*)?(?:the user|user wants|i need to|i should|i'll|let me|looking at|hmm[,!]?|here(?:'s| is) (?:the|an?)|as an ai|to clarify)\b/i.test(item.after.slice(0, 240)) && Number.isInteger(item.start) && Number.isInteger(item.end) && item.end > item.start)
    .sort((a, b) => a.start - b.start)
  const parts = []
  let offset = 0
  for (const item of applied) {
    if (item.start < offset || item.start > text.length) continue
    if (item.start > offset) parts.push({ key: `source-${offset}`, text: text.slice(offset, item.start), changed: false })
    parts.push({ key: item.id, text: item.after, changed: true, streaming: item.status === 'editing' })
    offset = item.end
  }
  if (offset < text.length) parts.push({ key: `source-${offset}`, text: text.slice(offset), changed: false })
  return parts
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
  const [filter, setFilter] = useState('All')
  const result = job?.result
  const rewrites = result?.rewrites || job?.rewrites || []
  const running = job && !['completed', 'failed'].includes(job.status)
  const draft = useMemo(() => draftParts(sourceText, rewrites), [sourceText, rewrites])
  const draftText = useMemo(() => draft.map((part) => part.text).join(''), [draft])
  const appliedCount = rewrites.filter((item) => item.status === 'applied' && item.after).length

  useEffect(() => {
    setJobId(null)
    setJob(null)
    setError('')
    setActiveIssue(null)
  }, [sourceText, filename])

  useEffect(() => {
    if (!jobId) return undefined
    let cancelled = false
    let timer
    const poll = async () => {
      try {
        const response = await fetch(`/api/improve/${jobId}`)
        const data = await response.json()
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
    if (!sourceText.trim()) return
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

  const issues = result?.issues || []
  const categories = useMemo(() => ['All', ...new Set(issues.map((issue) => issue.category))], [issues])
  const visibleIssues = issues.filter((issue) => filter === 'All' || issue.category === filter)
  const selectedIssue = issues.find((issue) => issue.id === activeIssue)

  const jumpToIssue = (issue) => {
    setActiveIssue(issue.id)
    requestAnimationFrame(() => {
      const el = [...document.querySelectorAll('[data-source-start]')].find((node) => Number(node.dataset.sourceStart) <= issue.start && Number(node.dataset.sourceEnd) >= issue.start)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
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
      link.click()
      URL.revokeObjectURL(url)
    } catch (exportError) {
      setError(exportError.message || 'Could not download the Qwen-edited DOCX.')
    }
  }

  const downloadReport = () => {
    const blob = new Blob([reportMarkdown(result, filename)], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${filename.replace(/\.[^.]+$/, '')}-review.md`
    link.click()
    URL.revokeObjectURL(url)
  }

  const events = job?.events || []
  const finishedStages = new Set(events.filter((event) => event.stage !== job?.stage).map((event) => event.stage))
  let sourceOffset = 0

  return <section className="improve-page">
    <header className="improve-heading">
      <div className="improve-title-block">
        <span className="improve-eyebrow"><Sparkles size={13} /> QWEN PAPER WORKSPACE</span>
        <h1>Improve your paper</h1>
        {sharedDoc ? <div className="improve-file-line"><FileText size={14} /><b>{filename}</b><span>{sourceText.trim() ? `${sourceText.trim().split(/\s+/).length.toLocaleString()} words` : 'Text extraction unavailable'}</span></div> : <p>Open a paper in the workspace to begin.</p>}
      </div>
      <div className="improve-heading-actions">
        {result && <button className="improve-secondary" type="button" onClick={downloadReport}><ArrowDownToLine size={14} /> Report</button>}
        {result && <button className="improve-secondary" type="button" onClick={startEdits}><Sparkles size={14} /> Run Qwen again</button>}
        {result && appliedCount > 0 && <button className="improve-primary" type="button" onClick={downloadDocx}><ArrowDownToLine size={14} /> Download edited DOCX</button>}
        {!result && sharedDoc && <button className="improve-primary" type="button" disabled={running || sourceText.trim().length < 30} onClick={startEdits}>{running ? <><LoaderCircle size={15} className="improve-spin" /> Qwen is working</> : <><Play size={14} /> Improve with Qwen</>}</button>}
      </div>
    </header>

    {!sharedDoc && <div className="improve-empty-state"><span className="improve-empty-icon"><FileText size={22} /></span><div><b>No active paper</b><p>Choose a paper from your workspace. Qwen will edit its text into a separate draft.</p></div><button className="improve-primary" type="button" onClick={() => onLaunch?.('related')}>Open a paper</button></div>}
    {sharedDoc && !sourceText.trim() && <div className="improve-error"><AlertCircle size={16} />This paper has no extracted text. Open another document or upload a text-readable PDF.</div>}

    {sharedDoc && sourceText.trim() && <>
      {error && <div className="improve-error"><AlertCircle size={16} />{error}</div>}
      <section className="improve-live-card" aria-live="polite">
        <div className="improve-live-head">
          <div><span className="improve-eyebrow"><Activity size={13} /> {running ? 'LIVE QWEN EDIT' : result ? 'QWEN EDIT COMPLETE' : 'EDIT SESSION'}</span><b>{job?.message || 'Ready to improve this paper'}</b></div>
          <strong>{job?.progress || 0}%</strong>
        </div>
        <div className="improve-progress"><span style={{ width: `${job?.progress || 0}%` }} /></div>
        <div className="improve-stage-grid">{STAGES.map(([id, label]) => {
          const current = job?.stage === id && running
          const complete = finishedStages.has(id) || (result && id !== 'rewrite') || (result && id === 'rewrite' && !running)
          return <div key={id} className={`improve-stage ${current ? 'current' : ''} ${complete ? 'complete' : ''}`}><span>{complete ? <Check size={12} /> : current ? <LoaderCircle size={12} className="improve-spin" /> : <Clock3 size={12} />}</span><b>{label}</b></div>
        })}</div>
        {(running || job?.status === 'failed') && <ol className="improve-event-feed">{events.slice(-4).reverse().map((event, index) => <li key={`${event.stage}-${event.time || index}`}><i className={index === 0 && running ? 'live' : ''} /><span>{event.message}</span><small>{event.progress}%</small></li>)}</ol>}
        {running && rewrites.length > 0 && <div className="improve-current-edit"><span className="improve-live-dot" /><b>Qwen is editing {rewrites.find((item) => item.status === 'editing')?.section_name || 'a paragraph'}</b><div>{rewrites.filter((item) => item.status === 'applied').length} paragraph{rewrites.filter((item) => item.status === 'applied').length === 1 ? '' : 's'} updated so far</div></div>}
        {result && <div className="improve-finished-note"><Check size={14} /><span>{appliedCount ? `${appliedCount} paragraph${appliedCount === 1 ? '' : 's'} edited by Qwen` : 'Qwen found no paragraph edits to apply'}. Your source paper is unchanged.</span></div>}
        {job?.status === 'failed' && <div className="improve-error"><AlertCircle size={15} />{job.message}</div>}
      </section>

      <section className="improve-draft-workspace">
        <div className="improve-draft-heading"><div><span className="improve-eyebrow">PAPER DIFF</span><h2>Qwen’s live draft</h2></div><span className="improve-draft-state">{running ? <><i className="improve-live-dot" /> Updating edited paragraphs</> : result ? `${appliedCount} edits` : 'Source preserved'}</span></div>
        <div className="improve-draft-columns">
          <article className="improve-text-pane"><header><span>ORIGINAL PAPER</span><b>{filename}</b></header><div className="improve-paper-text">{sourceText.split(/(?<=\n\n)/).map((paragraph, index) => {
            const start = sourceOffset
            sourceOffset += paragraph.length
            const isSelected = selectedIssue && selectedIssue.start < start + paragraph.length && selectedIssue.end > start
            return <p key={index} data-source-start={start} data-source-end={start + paragraph.length} className={isSelected ? 'improve-source-highlight' : ''}>{paragraph}</p>
          })}</div></article>
          <article className="improve-text-pane improve-output-pane"><header><span>QWEN-EDITED DRAFT</span><b>{running ? <><LoaderCircle size={12} className="improve-spin" /> Editing live</> : result ? 'Updated draft' : 'Ready'}</b></header><div className="improve-paper-text improve-output-text">{draft.map((part) => <span key={part.key} className={part.changed ? `improve-live-change ${part.streaming ? 'streaming' : 'applied'}` : ''}>{part.text}</span>)}</div></article>
        </div>
      </section>

      {result && <>
        <div className="improve-score-grid">
          <article className="improve-score-card main"><span>OVERALL REVIEW</span><strong>{result.overall_score}<small>/10</small></strong><p>{result.reviewer_status === 'available' ? 'Local section review completed' : 'Rule-based review only'}</p></article>
          <article className="improve-score-card"><span>SECTIONS</span><strong>{result.sections.length}</strong><p>Reviewed by section</p></article>
          <article className="improve-score-card"><span>REVIEW NOTES</span><strong>{issues.length}</strong><p>Language and citation flags</p></article>
          <article className="improve-score-card"><span>QWEN EDITS</span><strong>{appliedCount}</strong><p>Paragraphs changed</p></article>
        </div>

        <div className="improve-review-layout">
          <section className="improve-panel improve-sections-panel"><div className="improve-panel-head"><div><span className="improve-eyebrow">SECTION SCORES</span><h2>Paper review</h2></div><span className={`improve-status ${result.reviewer_status}`}>{result.reviewer_status === 'available' ? 'Qwen ready' : 'Rules only'}</span></div>
            <div className="improve-section-list">{result.sections.map((section) => <article key={section.id} className="improve-section-card"><div className="improve-section-top"><b>{section.name}</b><strong>{section.score}<small>/10</small></strong></div><div className="improve-score-track"><i style={{ width: `${section.score * 10}%` }} /></div><small>{section.word_count} words · {section.review_status === 'complete' ? `clarity ${section.clarity}/10 · logic ${section.logic}/10 · evidence ${section.evidence}/10` : 'Rule-based review'}</small></article>)}</div>
            <div className="improve-tool-status"><b>Local checks</b><span>LanguageTool: {result.language_tool_status.join('; ')}</span><span>Readability: {result.readability[0]?.method || 'unavailable'}</span><span>Citations: {result.citation_summary.in_text_citations} in-text · {result.citation_summary.reference_entries} references</span>{result.reviewer_errors.length > 0 && <span>Qwen status: {result.reviewer_errors[0]}</span>}</div>
          </section>
          <section className="improve-panel"><div className="improve-panel-head"><div><span className="improve-eyebrow">REVIEW NOTES</span><h2>Items checked</h2></div><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter review notes">{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
            <div className="improve-issue-list">{visibleIssues.length ? visibleIssues.map((issue) => <button key={issue.id} type="button" onClick={() => { setActiveIssue(issue.id); jumpToIssue(issue) }} className={`improve-issue ${activeIssue === issue.id ? 'active' : ''}`}><span className={`improve-severity ${issue.severity}`}>{issue.category}</span><b>{issue.message}</b></button>) : <div className="improve-empty">No review notes in this category.</div>}</div>
          </section>
        </div>
      </>}
    </>}
  </section>
}
