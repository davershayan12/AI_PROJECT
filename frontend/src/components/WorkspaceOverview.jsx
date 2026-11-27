import React from 'react'
import { BookOpen, ArrowRight, FileText, Fingerprint, MessageSquareText } from 'lucide-react'

const actions = [
  { tab: 'related', icon: BookOpen, title: 'Related papers', detail: 'Discover literature' },
  { tab: 'plagiarism', icon: Fingerprint, title: 'Similarity review', detail: 'Inspect source passages' },
  { tab: 'chat', icon: MessageSquareText, title: 'Document chat', detail: 'Ask with context' },
]

const bars = [22, 37, 31, 52, 42, 63, 51, 73, 59, 48, 68, 81, 55, 71, 46, 65, 87, 59, 77, 54, 70, 91, 62, 80]

export default function WorkspaceOverview({ onLaunch, sharedDoc }) {
  const paperName = sharedDoc?.filename || sharedDoc?.title || 'EJ1172284.pdf'

  return <div className="workspace-overview">
    <section className="workspace-welcome" data-scroll-reveal>
      <div><p>YOUR RESEARCH DESK</p><h1>Good research starts with a better question.</h1><span>Find the connections. Follow the evidence. Keep your work moving.</span></div>
      <button type="button" onClick={() => onLaunch('related')}>Research workspace <ArrowRight size={13} /></button>
    </section>
    <div className="workspace-action-grid">
      {actions.map(({ tab, icon: Icon, title, detail }, index) => <button data-scroll-reveal style={{ '--scroll-delay': `${index * 70}ms` }} type="button" key={tab} onClick={() => onLaunch(tab)} className={`workspace-action-card ${index === 0 ? 'selected' : ''}`}>
        <span className="workspace-action-icon"><Icon size={16} /></span><small>{String(index + 1).padStart(2, '0')}</small><b>{title}</b><span>{detail}</span>
      </button>)}
    </div>
    <button data-scroll-reveal type="button" className="workspace-paper-overview" onClick={() => onLaunch(sharedDoc ? 'chat' : 'related')}>
      <div className="workspace-paper-overview-top"><div><small>{sharedDoc ? 'ACTIVE DOCUMENT' : 'EXAMPLE DOCUMENT'}</small><b>{paperName}</b><span>{sharedDoc ? `${sharedDoc.chunk_count || 0} text chunks indexed · Open a research tool` : 'Choose a tool to explore this paper'}</span></div><span className="workspace-preview-pill"><FileText size={12} />{sharedDoc ? 'Open paper' : 'Preview'}</span></div>
      <div className="workspace-topic-bars" aria-hidden="true">{bars.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>
      <div className="workspace-chart-caption"><span>Research topics</span><span>{sharedDoc ? 'Document indexed' : 'Illustrative preview'}</span></div>
    </button>
  </div>
}
