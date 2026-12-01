import React from 'react'
import { BookOpen, ArrowRight, FileText, Fingerprint, MessageSquareText, Upload } from 'lucide-react'

const actions = [
  { tab: 'related', icon: BookOpen, title: 'Related papers', detail: 'Discover literature from arXiv and OpenAlex' },
  { tab: 'plagiarism', icon: Fingerprint, title: 'Similarity review', detail: 'Inspect source passages and AI signals' },
  { tab: 'chat', icon: MessageSquareText, title: 'Document chat', detail: 'Ask questions grounded in the document' },
]

const bars = [22, 37, 31, 52, 42, 63, 51, 73, 59, 48, 68, 81, 55, 71, 46, 65, 87, 59, 77, 54, 70, 91, 62, 80]

export default function WorkspaceOverview({ onLaunch, sharedDoc }) {
  const paperName = sharedDoc?.filename || sharedDoc?.title || 'EJ1172284.pdf'
  const primary = sharedDoc ? 'chat' : 'related'

  return (
    <div className="ws-overview">
      <header className="ws-hero" data-scroll-reveal>
        <p className="ws-eyebrow">Your research desk</p>
        <h1 className="ws-title">Read closely, check honestly,<br /><em>revise with evidence.</em></h1>
        <p className="ws-lede">One document in the middle: find the literature around it, trace every borrowed sentence, tighten the writing, and ask questions that stay grounded in the text.</p>
        <div className="ws-hero__actions">
          <button type="button" className="ws-btn ws-btn--primary ws-btn--lg" onClick={() => onLaunch(primary)}>
            {sharedDoc ? 'Open document chat' : 'Find related papers'}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
          <button type="button" className="ws-btn ws-btn--ghost ws-btn--lg" onClick={() => onLaunch('related')}>
            <Upload size={14} aria-hidden="true" />
            {sharedDoc ? 'Use another paper' : 'Upload a paper'}
          </button>
        </div>
      </header>

      <section className="ws-section" data-scroll-reveal>
        <div className="ws-section-head"><h2>Tools</h2><span>Runs on this machine</span></div>
        <div className="ws-rows">
          {actions.map(({ tab, icon: Icon, title, detail }) => (
            <button key={tab} type="button" className="ws-row" onClick={() => onLaunch(tab)}>
              <span className="ws-row__icon"><Icon size={15} aria-hidden="true" /></span>
              <span className="ws-row__text"><b>{title}</b><span>{detail}</span></span>
              <ArrowRight size={15} className="ws-row__go" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section className="ws-section" data-scroll-reveal>
        <div className="ws-section-head"><h2>{sharedDoc ? 'Active document' : 'Example document'}</h2><span>{sharedDoc ? 'Indexed for every tool' : 'Preview only'}</span></div>
        <div className="ws-docpanel">
          <div className="ws-docpanel__main">
            <p className="ws-docpanel__name"><FileText size={15} aria-hidden="true" />{paperName}</p>
            <p className="ws-docpanel__meta">
              {sharedDoc ? `${sharedDoc.chunk_count || 0} text chunks indexed for search, similarity and chat.` : 'An example paper so you can look around before uploading your own.'}
            </p>
            <div className="ws-docpanel__chips">
              <span className="ws-chip">{sharedDoc ? 'indexed' : 'sample'}</span>
              <span className="ws-chip">{sharedDoc ? 'chat ready' : 'not uploaded'}</span>
            </div>
            <button type="button" className="ws-btn" onClick={() => onLaunch(sharedDoc ? 'chat' : 'related')}>
              {sharedDoc ? 'Open document chat' : 'Upload a paper'}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="ws-docpanel__aside">
            <span className="ws-figure-label">Topic spread</span>
            <div className="ws-bars" aria-hidden="true">{bars.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>
            <p className="ws-figure-note">{sharedDoc ? 'Extracted from the indexed document.' : 'Illustrative preview — no document loaded yet.'}</p>
          </div>
        </div>
      </section>
    </div>
  )
}
