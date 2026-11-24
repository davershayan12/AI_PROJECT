import React, { useMemo, useState } from 'react'
import { AlertTriangle, Bot, ExternalLink, FileSearch, FileText, Fingerprint, LoaderCircle, ShieldCheck } from 'lucide-react'

function markedText(text, flags, selectedId) {
  if (!text) return null
  const ranges = flags.map((flag, index) => {
    const passage = String(flag.text || '').trim()
    const start = passage ? text.indexOf(passage) : -1
    return start < 0 ? null : { start, end: start + passage.length, flag, id: `${flag.chunk_index}-${index}` }
  }).filter(Boolean).sort((a, b) => a.start - b.start)
  const segments = []
  let cursor = 0
  ranges.forEach((range) => {
    if (range.start < cursor) return
    if (range.start > cursor) segments.push(text.slice(cursor, range.start))
    segments.push(<mark key={range.id} className={selectedId === range.id ? 'paper-mark selected' : 'paper-mark'}>{text.slice(range.start, range.end)}</mark>)
    cursor = range.end
  })
  if (cursor < text.length) segments.push(text.slice(cursor))
  return segments
}

export default function PaperReview({ report, paperText, fileName, isScanning }) {
  const [activeTab, setActiveTab] = useState('Findings')
  const [selectedId, setSelectedId] = useState(null)
  const [zoom, setZoom] = useState(100)
  const flags = report?.flagged_chunks || []
  const selected = flags.find((flag, index) => `${flag.chunk_index}-${index}` === selectedId)
  const highlighted = useMemo(() => markedText(paperText || '', flags, selectedId), [paperText, flags, selectedId])
  const ai = report?.ai_indicator

  return <section className="paper-review" aria-label="Paper review panel">
    <div className="paper-review-toolbar"><div className="paper-breadcrumb"><FileText size={14} /><span>DOCUMENTS</span><i>/</i><b>{fileName || 'RESEARCH_PAPER'}</b></div><div className="paper-toolbar-actions"><div className="paper-zoom"><button type="button" onClick={() => setZoom((value) => Math.max(80, value - 10))} aria-label="Zoom out">−</button><span>{zoom}%</span><button type="button" onClick={() => setZoom((value) => Math.min(130, value + 10))} aria-label="Zoom in">+</button></div><span className={`paper-check-state ${isScanning ? 'scanning' : report ? 'complete' : ''}`}>{isScanning ? <><LoaderCircle size={13} /> Checking…</> : report ? <><ShieldCheck size={13} /> Checked</> : 'Check paper'}</span></div></div>
    {isScanning && <div className="paper-progress"><span /></div>}
    <div className="paper-review-body">
      <div className="paper-canvas">
        <article className="paper-document" style={{ '--paper-zoom': zoom / 100 }}>
          <p className="paper-journal">RESEARCHRADAR · EXTRACTED TEXT PREVIEW</p>
          <div className="paper-rule" />
          {paperText ? <>
            <h2>{fileName || 'Research paper'}</h2>
            <p className="paper-doc-meta">Text extracted from your document. Page layout and formatting are not reproduced.</p>
            {highlighted && <p className="paper-doc-copy">{highlighted}</p>}
          </> : <div className="paper-empty"><FileSearch size={24} /><b>Your paper preview appears here</b><span>Upload a document and run a check to inspect flagged passages.</span></div>}
          {isScanning && <div className="paper-scan-line" aria-hidden="true" />}
        </article>
      </div>
      <aside className="paper-inspector">
        <div className="paper-tabs" role="tablist" aria-label="Review details">{['Findings', 'Sources', 'Report'].map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)}>{tab}</button>)}</div>
        {!report && <div className="paper-inspector-empty">{isScanning ? <><LoaderCircle className="animate-spin" size={18} /><b>Checking your paper</b><span>Similarity and AI signals will appear here when the analysis finishes.</span></> : <><Fingerprint size={20} /><b>No findings yet</b><span>Run a check to inspect similarity matches and the document-level AI signal.</span></>}</div>}
        {report && activeTab === 'Findings' && <div className="paper-finding-list">
          <div className="paper-status-banner"><ShieldCheck size={16} /><span>{flags.length} source match{flags.length === 1 ? '' : 'es'} found · document-level AI signal: {ai?.label || 'Unavailable'}</span></div>
          {flags.length === 0 && <div className="paper-empty-row">No passages crossed the source-matching threshold.</div>}
          {flags.map((flag, index) => { const id = `${flag.chunk_index}-${index}`; return <button type="button" key={id} onClick={() => setSelectedId(id)} className={`paper-finding-row ${selectedId === id ? 'active' : ''}`}><span className="paper-source-icon"><FileSearch size={14} /></span><span className="paper-finding-copy"><b>Possible source match · {Math.round((flag.score || 0) * 100)}%</b><small>{flag.source?.title || 'Reference source'} · {flag.match_type || 'similar'}</small></span><ExternalLink size={13} /></button> })}
          {ai && <div className="paper-ai-signal"><Bot size={15} /><div><b>AI writing signal · {Math.round((ai.score || 0) * 100)}%</b><small>{ai.disclaimer}</small></div></div>}
        </div>}
        {report && activeTab === 'Sources' && <div className="paper-source-list">{report.sources?.length ? report.sources.map((source, index) => <article key={`${source.title}-${index}`}><b>{source.title}</b><small>{source.source || 'Reference source'}</small>{source.url && <a href={source.url} target="_blank" rel="noreferrer">Open source <ExternalLink size={12} /></a>}</article>) : <div className="paper-empty-row">No matching sources were recorded.</div>}</div>}
        {report && activeTab === 'Report' && <div className="paper-report-summary"><span>OVERALL SIMILARITY</span><strong>{report.overall_similarity}%</strong><small>{report.total_chunks_checked} document passages compared</small><div><span>AI writing signal</span><b>{ai?.label || 'Unavailable'} · {Math.round((ai?.score || 0) * 100)}%</b></div><p>Similarity and AI detection are review signals, not proof of plagiarism or authorship.</p></div>}
        {selected && activeTab === 'Findings' && <div className="paper-source-detail"><span className="paper-detail-kicker">SELECTED SOURCE MATCH</span><b>{selected.source?.title || 'Reference source'}</b><p>{selected.reference_excerpt || 'A matching reference passage is unavailable.'}</p>{selected.source?.url && <a href={selected.source.url} target="_blank" rel="noreferrer">View possible source <ExternalLink size={12} /></a>}</div>}
      </aside>
    </div>
  </section>
}
