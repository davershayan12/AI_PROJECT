import React, { useCallback, useLayoutEffect, useMemo, useRef, useState, ViewTransition, startTransition } from 'react'
import { Bot, ExternalLink, FileSearch, FileText, Fingerprint, LoaderCircle, ShieldCheck } from 'lucide-react'

function findMark(body, annotation) {
  if (!body || !annotation) return null
  const attribute = annotation.type === 'ai' ? 'data-paper-ai-ids' : 'data-paper-source-ids'
  return [...body.querySelectorAll(`mark[${attribute}]`)].find((mark) =>
    (mark.getAttribute(attribute) || '').split(' ').includes(annotation.id)
  ) || null
}

function makeHighlightedText(text, sourceFlags, aiPassages, selectedAnnotation, onSelect) {
  if (!text) return null
  const ranges = []

  sourceFlags.forEach((flag, index) => {
    const passage = String(flag.text || '').trim()
    const start = passage ? text.indexOf(passage) : -1
    if (start >= 0) ranges.push({ start, end: start + passage.length, source: { ...flag, id: `source-${flag.chunk_index}-${index}` }, ai: [] })
  })

  aiPassages.forEach((passage, index) => {
    const start = Number(passage.start)
    const end = Number(passage.end)
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= text.length) {
      ranges.push({ start, end, source: null, ai: [{ ...passage, id: `ai-${index}` }] })
    }
  })

  ranges.sort((a, b) => a.start - b.start || a.end - b.end)
  const combined = []
  ranges.forEach((range) => {
    const previous = combined[combined.length - 1]
    if (previous && range.start < previous.end) {
      previous.end = Math.max(previous.end, range.end)
      if (range.source) previous.sources.push(range.source)
      previous.ais.push(...range.ai)
    } else {
      combined.push({ start: range.start, end: range.end, sources: range.source ? [range.source] : [], ais: [...range.ai] })
    }
  })

  const parts = []
  let cursor = 0
  combined.forEach((range, index) => {
    if (range.start > cursor) parts.push(text.slice(cursor, range.start))
    const selected = (selectedAnnotation?.type === 'ai' && range.ais.some((item) => item.id === selectedAnnotation.id)) ||
      (selectedAnnotation?.type === 'source' && range.sources.some((item) => item.id === selectedAnnotation.id))
    const level = range.ais.some((item) => item.level === 'high') ? 'high' : 'moderate'
    const reason = range.ais[0]?.reason
    const classes = ['paper-mark']
    if (range.sources.length) classes.push('paper-mark-source')
    if (range.ais.length) classes.push(`paper-mark-ai-${level}`)
    if (selected) classes.push('selected')

    const annotation = range.ais[0]
      ? { type: 'ai', id: range.ais[0].id }
      : { type: 'source', id: range.sources[0]?.id }
    const label = [reason, range.sources.length ? 'Possible source match.' : ''].filter(Boolean).join(' ')
    parts.push(
      <mark
        key={`annotation-${index}`}
        data-paper-ai-ids={range.ais.map((item) => item.id).join(' ')}
        data-paper-source-ids={range.sources.map((item) => item.id).join(' ')}
        role="button"
        tabIndex={0}
        aria-label={label || 'Annotated passage'}
        title={label}
        onClick={() => onSelect(annotation)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onSelect(annotation)
          }
        }}
        className={classes.join(' ')}
      >
        {text.slice(range.start, range.end)}
      </mark>
    )
    cursor = range.end
  })
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}

function usableSourceUrl(source) {
  const raw = String(source?.pdf_url || source?.url || '').trim()
  if (!raw) return ''
  const normalized = /^https?:\/\//i.test(raw) ? raw : raw.startsWith('doi:') ? `https://doi.org/${raw.slice(4)}` : raw.startsWith('10.') ? `https://doi.org/${raw}` : ''
  try {
    const parsed = new URL(normalized)
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : ''
  } catch {
    return ''
  }
}

function arrowTriangle(tip, control) {
  const dx = tip.x - control.x
  const dy = tip.y - control.y
  const length = Math.max(1, Math.hypot(dx, dy))
  const ux = dx / length
  const uy = dy / length
  const size = 8
  const halfWidth = 4
  const baseX = tip.x - ux * size
  const baseY = tip.y - uy * size
  const leftX = baseX - uy * halfWidth
  const leftY = baseY + ux * halfWidth
  const rightX = baseX + uy * halfWidth
  const rightY = baseY - ux * halfWidth
  return `M ${tip.x} ${tip.y} L ${leftX} ${leftY} L ${rightX} ${rightY} Z`
}

export default function PaperReview({ report, paperText, fileName, isScanning }) {
  const [activeTab, setActiveTab] = useState('Findings')
  const [selectedAnnotation, setSelectedAnnotation] = useState(null)
  const [zoom, setZoom] = useState(100)
  const [connector, setConnector] = useState(null)
  const bodyRef = useRef(null)
  const flags = report?.flagged_chunks || []
  const ai = report?.ai_indicator
  const aiPassages = ai?.highlights || []
  const selectedSource = selectedAnnotation?.type === 'source'
    ? flags.find((flag, index) => `source-${flag.chunk_index}-${index}` === selectedAnnotation.id)
    : null
  const selectedAi = selectedAnnotation?.type === 'ai'
    ? aiPassages.find((passage, index) => `ai-${index}` === selectedAnnotation.id)
    : null

  const updateConnector = useCallback(() => {
    requestAnimationFrame(() => {
      const body = bodyRef.current
      const mark = findMark(body, selectedAnnotation)
      const row = [...(body?.querySelectorAll('[data-finding-id]') || [])].find((item) => item.dataset.findingId === selectedAnnotation?.id)
      const canvas = body?.querySelector('.paper-doc-canvas')
      const list = body?.querySelector('.paper-finding-list')
      if (!body || !mark || !row || !canvas || !list || activeTab !== 'Findings') {
        setConnector((current) => current ? null : current)
        return
      }

      const bodyRect = body.getBoundingClientRect()
      const markRect = mark.getBoundingClientRect()
      const rowRect = row.getBoundingClientRect()
      const canvasRect = canvas.getBoundingClientRect()
      const listRect = list.getBoundingClientRect()
      const outside = (rect, clip) => rect.bottom <= clip.top || rect.top >= clip.bottom || rect.right <= clip.left || rect.left >= clip.right
      if (outside(markRect, canvasRect) || outside(rowRect, listRect)) {
        setConnector((current) => current ? null : current)
        return
      }

      const isSideBySide = listRect.left >= canvasRect.right - 2
      const start = isSideBySide
        ? { x: markRect.right - bodyRect.left, y: markRect.top + markRect.height / 2 - bodyRect.top }
        : { x: markRect.left + markRect.width / 2 - bodyRect.left, y: markRect.bottom - bodyRect.top }
      const end = isSideBySide
        ? { x: rowRect.left - bodyRect.left - 7, y: rowRect.top + rowRect.height / 2 - bodyRect.top }
        : { x: rowRect.left + rowRect.width / 2 - bodyRect.left, y: rowRect.top - bodyRect.top - 7 }

      let path
      let tipControl
      if (isSideBySide) {
        const direction = Math.sign(end.x - start.x) || 1
        const bend = Math.min(110, Math.abs(end.x - start.x) * 0.42)
        const c1 = { x: start.x + direction * bend, y: start.y }
        const c2 = { x: end.x - direction * bend, y: end.y }
        path = `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`
        tipControl = c2
      } else {
        const direction = Math.sign(end.y - start.y) || 1
        const bend = Math.min(100, Math.abs(end.y - start.y) * 0.42)
        const c1 = { x: start.x, y: start.y + direction * bend }
        const c2 = { x: end.x, y: end.y - direction * bend }
        path = `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`
        tipControl = c2
      }

      const next = {
        width: bodyRect.width,
        height: bodyRect.height,
        path,
        triangle: arrowTriangle(end, tipControl),
        start,
        tone: selectedAnnotation.type,
        id: selectedAnnotation.id,
      }
      setConnector((current) => current && current.id === next.id && current.width === next.width && current.height === next.height && current.path === next.path ? current : next)
    })
  }, [activeTab, selectedAnnotation])

  const selectAnnotation = useCallback((annotation) => {
    setActiveTab('Findings')
    setSelectedAnnotation(annotation)
    requestAnimationFrame(() => {
      const body = bodyRef.current
      const targetMark = findMark(body, annotation)
      const row = [...(body?.querySelectorAll('[data-finding-id]') || [])].find((item) => item.dataset.findingId === annotation.id)
      const scrollWithin = (container, target) => {
        if (!container || !target) return
        const containerRect = container.getBoundingClientRect()
        const targetRect = target.getBoundingClientRect()
        const offset = targetRect.top - containerRect.top - container.clientHeight * 0.38 + targetRect.height / 2
        container.scrollTo({ top: container.scrollTop + offset, behavior: 'smooth' })
      }
      scrollWithin(body?.querySelector('.paper-doc-canvas'), targetMark)
      scrollWithin(body?.querySelector('.paper-finding-list'), row)
    })
  }, [])

  useLayoutEffect(() => {
    updateConnector()
    const body = bodyRef.current
    if (!body) return undefined
    const canvas = body.querySelector('.paper-doc-canvas')
    const list = body.querySelector('.paper-finding-list')
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateConnector) : null
    ;[body, canvas, body.querySelector('.paper-document'), body.querySelector('.paper-inspector'), list].filter(Boolean).forEach((element) => observer?.observe(element))
    canvas?.addEventListener('scroll', updateConnector, { passive: true })
    list?.addEventListener('scroll', updateConnector, { passive: true })
    window.addEventListener('resize', updateConnector)
    return () => {
      observer?.disconnect()
      canvas?.removeEventListener('scroll', updateConnector)
      list?.removeEventListener('scroll', updateConnector)
      window.removeEventListener('resize', updateConnector)
    }
  }, [updateConnector, activeTab, zoom, paperText, flags.length, aiPassages.length])

  const highlighted = useMemo(
    () => makeHighlightedText(paperText || '', flags, aiPassages, selectedAnnotation, selectAnnotation),
    [paperText, flags, aiPassages, selectedAnnotation, selectAnnotation]
  )

  // Tab switches run inside a transition so the inspector cross-fades instead of jumping.
  const switchTab = (tab) => { if (tab !== activeTab) startTransition(() => setActiveTab(tab)) }

  return <section className="paper-review" aria-label="Paper review panel">
    <div className="paper-review-toolbar">
      <div className="paper-breadcrumb"><FileText size={14} /><span>DOCUMENTS</span><i>/</i><b>{fileName || 'RESEARCH_PAPER'}</b></div>
      <div className="paper-toolbar-actions">
        <div className="paper-zoom"><button type="button" onClick={() => setZoom((value) => Math.max(80, value - 10))} aria-label="Zoom out">−</button><span>{zoom}%</span><button type="button" onClick={() => setZoom((value) => Math.min(130, value + 10))} aria-label="Zoom in">+</button></div>
        <span className={`paper-check-state ${isScanning ? 'scanning' : report ? 'complete' : ''}`}>{isScanning ? <><LoaderCircle size={13} /> Checking…</> : report ? <><ShieldCheck size={13} /> Checked</> : 'Check paper'}</span>
      </div>
    </div>
    {isScanning && <div className="paper-progress"><span /></div>}

    <div className="paper-review-body" ref={bodyRef}>
      <div className="paper-doc-canvas">
        <article className="paper-document" style={{ '--paper-zoom': zoom / 100 }}>
          <p className="paper-journal">RESEARCHRADAR · EXTRACTED TEXT PREVIEW</p>
          <div className="paper-rule" />
          {paperText ? <>
            <h2>{fileName || 'Research paper'}</h2>
            <p className="paper-doc-meta">Text extracted from your document. Page layout and formatting are not reproduced.</p>
            <p className="paper-doc-copy">{highlighted}</p>
          </> : <div className="paper-empty"><FileSearch size={24} /><b>Your paper preview appears here</b><span>Upload a document and run a check to inspect flagged passages.</span></div>}
        </article>
      </div>

      <aside className="paper-inspector">
        <div className="paper-tabs" role="tablist" aria-label="Review details">{['Findings', 'Sources', 'Report'].map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => switchTab(tab)}>{tab}</button>)}</div>
        <ViewTransition key={activeTab} enter="ws-vt-panel-in" exit="ws-vt-panel-out" default="none">
        {!report && <div className="paper-inspector-empty">{isScanning ? <><LoaderCircle className="animate-spin" size={18} /><b>Checking your paper</b><span>Similarity and AI signals will appear here when the analysis finishes.</span></> : <><Fingerprint size={20} /><b>No findings yet</b><span>Run a check to inspect similarity matches and the document-level AI signal.</span></>}</div>}

        {report && activeTab === 'Findings' && <div className="paper-finding-list">
          <div className="paper-status-banner"><ShieldCheck size={16} /><span>{flags.length} source match{flags.length === 1 ? '' : 'es'} found · document-level AI signal: {ai?.label || 'Unavailable'}</span></div>
          {ai && <div className="paper-ai-signal">
            <Bot size={15} />
            <div>
              <b>AI writing signal · {Math.round((ai.score || 0) * 100)}%</b>
              <small>Method: {ai.model_used || 'unknown'}{ai.fallback_reason ? ` (fallback from ${ai.requested_model || 'selected model'}; detector did not run)` : ''}. {ai.disclaimer}</small>
              <small>High passages are red (70%+); moderate passages are amber (40–69%). These are model scores, not proof.</small>
              {ai.consensus?.available_models?.length > 0 && <small>Model scores: {ai.consensus.available_models.map((item) => `${item.model.replace('desklib-', '')} ${Math.round(item.score * 100)}%`).join(' · ')}{ai.consensus.disagreement > 0 ? ` · disagreement ${Math.round(ai.consensus.disagreement * 100)} points` : ''}.</small>}
            </div>
          </div>}

          {aiPassages.length > 0 && <div className="paper-ai-findings">
            <b className="paper-section-label">AI-SIGNAL PASSAGES · CLICK TO TRACE</b>
            {aiPassages.map((passage, index) => {
              const id = `ai-${index}`
              const excerpt = String(paperText || '').slice(passage.start, passage.end).replace(/\s+/g, ' ').trim()
              return <button key={id} data-finding-id={id} type="button" onClick={() => selectAnnotation({ type: 'ai', id })} className={`paper-ai-finding-row ${passage.level || 'moderate'} ${selectedAnnotation?.id === id ? 'active' : ''}`}>
                <span className="paper-ai-finding-score">{Math.round((passage.score || 0) * 100)}%</span>
                <span><b>{passage.level === 'high' ? 'High AI signal' : 'Moderate AI signal'}</b><small>{excerpt.slice(0, 120)}{excerpt.length > 120 ? '…' : ''}</small></span>
              </button>
            })}
          </div>}
          {ai && aiPassages.length === 0 && <div className="paper-empty-row">{ai.model_used === 'fast' ? 'The fast heuristic only scores the whole document, so it cannot highlight individual passages.' : 'No passage reached the 40% highlight threshold. The document score is averaged across all analyzed passages.'}</div>}

          {flags.length === 0 && <div className="paper-empty-row">No passages crossed the source-matching threshold.</div>}
          {flags.map((flag, index) => {
            const id = `source-${flag.chunk_index}-${index}`
            const sourceUrl = usableSourceUrl(flag.source)
            return <div role="group" data-finding-id={id} key={id} className={`paper-finding-row ${selectedAnnotation?.id === id ? 'active' : ''}`}>
              <button type="button" onClick={() => selectAnnotation({ type: 'source', id })} className="paper-finding-select">
                <span className="paper-source-icon"><FileSearch size={14} /></span>
                <span className="paper-finding-copy"><b>Possible source match · {Math.round((flag.score || 0) * 100)}%</b><small>{flag.source?.title || 'Reference source'} · {flag.match_type || 'similar'}</small></span>
              </button>
              {sourceUrl ? <a className="paper-finding-link" href={sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${flag.source?.title || 'matched source'}`}><ExternalLink size={13} /></a> : <span className="paper-finding-link-unavailable" title="No working source URL is available"><ExternalLink size={13} /></span>}
            </div>
          })}
        </div>}

        {report && activeTab === 'Sources' && <div className="paper-source-list">{report.sources?.length ? report.sources.map((source, index) => { const sourceUrl = usableSourceUrl(source); return <article key={`${source.title}-${index}`}><b>{source.title}</b><small>{source.source || 'Reference source'}</small>{sourceUrl ? <a href={sourceUrl} target="_blank" rel="noopener noreferrer">Open source <ExternalLink size={12} /></a> : <small>Source URL unavailable</small>}</article> }) : <div className="paper-empty-row">No matching sources were recorded.</div>}</div>}

        {report && activeTab === 'Report' && <div className="paper-report-summary"><span>OVERALL SIMILARITY</span><strong>{report.overall_similarity}%</strong><small>{report.total_chunks_checked} document passages compared</small><div><span>AI writing signal</span><b>{ai?.label || 'Unavailable'} · {Math.round((ai?.score || 0) * 100)}%</b></div><p>AI passage scores describe model signals, not a verified authorship percentage. Similarity matching checks retrieved paper abstracts and open metadata; it cannot search every book, journal, or paid database.</p></div>}

        {selectedSource && activeTab === 'Findings' && <div className="paper-source-detail"><span className="paper-detail-kicker">SELECTED SOURCE MATCH</span><b>{selectedSource.source?.title || 'Reference source'}</b><p>{selectedSource.reference_excerpt || 'A matching reference passage is unavailable.'}</p>{usableSourceUrl(selectedSource.source) ? <a href={usableSourceUrl(selectedSource.source)} target="_blank" rel="noopener noreferrer">View possible source <ExternalLink size={12} /></a> : <small>Source URL unavailable</small>}</div>}
        {selectedAi && activeTab === 'Findings' && <div className={`paper-ai-detail ${selectedAi.level || 'moderate'}`}><span className="paper-detail-kicker">WHY THIS PASSAGE IS HIGHLIGHTED</span><b>{selectedAi.level === 'high' ? 'High AI signal' : 'Moderate AI signal'} · {Math.round((selectedAi.score || 0) * 100)}%</b><p>{selectedAi.reason}</p><small>The classifier provides a score for the passage; it does not explain individual words or prove who wrote them.</small></div>}
        </ViewTransition>
      </aside>

      {connector && <svg className={`paper-connector-layer ${connector.tone === 'ai' ? 'ai' : 'source'}`} viewBox={`0 0 ${connector.width} ${connector.height}`} preserveAspectRatio="none" aria-hidden="true">
        <path key={`${connector.id}-${connector.path}`} pathLength="1" className="paper-connector-path" d={connector.path} />
        <circle className="paper-connector-origin" cx={connector.start.x} cy={connector.start.y} r="3" />
        <path className="paper-connector-tip" d={connector.triangle} />
      </svg>}
    </div>
  </section>
}
