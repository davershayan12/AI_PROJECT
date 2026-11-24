import React from 'react'
import {
  Activity, ArrowRight, BookOpen, Check, ChevronDown, FileSearch, FileText,
  Fingerprint, Layers3, MessageSquareText, Search, ShieldCheck, Sparkles, Upload,
} from 'lucide-react'

const features = [
  { title: 'Find related research', description: 'Discover relevant work from arXiv and OpenAlex based on the paper you are reading.', icon: BookOpen, action: 'Explore papers', tab: 'related' },
  { title: 'Review text similarity', description: 'Inspect matching passages and sources to decide what deserves a closer look.', icon: Fingerprint, action: 'Check a document', tab: 'plagiarism' },
  { title: 'Chat with your paper', description: 'Ask focused questions and get answers grounded in retrieved document passages.', icon: MessageSquareText, action: 'Open document chat', tab: 'chat' },
  { title: 'Keep inference local', description: 'Use your configured Ollama model for document chat from your own machine.', icon: Activity, action: 'View system status', tab: 'settings' },
]

const sources = [
  ['arXiv', 'Research discovery', 'ar'], ['OpenAlex', 'Scholarly metadata', 'O'],
  ['Ollama', 'Local model runtime', '◉'], ['ChromaDB', 'Document retrieval', 'C'],
  ['PDF', 'Paper format', 'P'], ['DOCX', 'Document format', 'D'],
  ['TXT', 'Plain text format', 'T'], ['Local files', 'Your research folder', '↗'],
]

const faq = [
  ['What does ResearchRadar help me do?', 'Find related academic literature, review text similarity, and ask questions about papers in one workspace.'],
  ['Where does paper discovery search?', 'Related paper discovery uses arXiv and OpenAlex. The results depend on the paper topics and the sources available for your query.'],
  ['Does document chat use a local model?', 'Yes. Chat uses your configured Ollama model. Ollama and the ResearchRadar backend must be running for local chat to respond.'],
  ['Which document formats can I upload?', 'ResearchRadar accepts PDF, DOCX, and TXT. The upload form shows the current size limit.'],
  ['Does a similarity result prove plagiarism?', 'No. Similarity is a review aid that surfaces passages and sources to examine. It is not a plagiarism verdict.'],
]

function DashboardPreview({ onLaunch }) {
  return (
    <div className="rr-dashboard" aria-label="ResearchRadar dashboard preview">
      <aside className="rr-dashboard-sidebar">
        <div className="rr-dashboard-brand"><span><Activity size={17} /></span><b>ResearchRadar</b></div>
        <p className="rr-dashboard-label">WORKSPACE</p>
        {[[Layers3, 'Overview', 'overview', true], [BookOpen, 'Find papers', 'related'], [Fingerprint, 'Similarity', 'plagiarism'], [MessageSquareText, 'Document chat', 'chat']].map(([Icon, name, tab, active]) => <button type="button" onClick={() => onLaunch(tab)} className={`rr-side-link ${active ? 'active' : ''}`} key={name}><Icon size={15} />{name}</button>)}
        <p className="rr-dashboard-label rr-side-bottom">YOUR DOCUMENTS</p>
        <button type="button" onClick={() => onLaunch('related')} className="rr-paper-side"><FileText size={14} /><span>EJ1172284.pdf</span></button>
        <div className="rr-local-label"><span /> Local workspace</div>
      </aside>
      <div className="rr-dashboard-main">
        <div className="rr-dashboard-top"><span><Search size={14} /> Search your research</span><small>EXAMPLE WORKSPACE</small></div>
        <div className="rr-welcome"><div><p className="rr-eyebrow">YOUR RESEARCH DESK</p><h2>Good research starts with a better question.</h2><p>Find the connections. Follow the evidence. Keep your work moving.</p></div><div className="rr-date-chip">Research workspace</div></div>
        <div className="rr-tool-cards">{[[BookOpen, 'Related papers', 'Discover literature', 'related'], [Fingerprint, 'Similarity review', 'Inspect source passages', 'plagiarism'], [MessageSquareText, 'Document chat', 'Ask with context', 'chat']].map(([Icon, title, desc, tab], i) => <button type="button" onClick={() => onLaunch(tab)} className={i === 0 ? 'rr-tool-card selected' : 'rr-tool-card'} key={title}><Icon size={16} /><span>{String(i + 1).padStart(2, '0')}</span><b>{title}</b><small>{desc}</small></button>)}</div>
        <div className="rr-paper-preview"><div className="rr-paper-preview-head"><div><small>EXAMPLE DOCUMENT</small><b>EJ1172284.pdf</b><span>Choose a tool to explore this paper</span></div><span className="rr-preview-badge"><FileText size={12} /> Preview</span></div><div className="rr-chart-bars" aria-hidden="true">{[34, 52, 42, 67, 48, 78, 55, 72, 61, 89, 57, 76, 49, 65, 82, 59, 94, 69, 52, 75, 63, 86, 57, 72].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div><div className="rr-chart-caption"><span>Research topics</span><span>Illustrative preview</span></div></div>
      </div>
    </div>
  )
}

function FeatureVisual({ index }) {
  if (index === 0) return <div className="rr-feature-visual rr-analytics-visual"><div className="rr-mini-head"><span>RELATED LITERATURE</span><strong>View example results <ArrowRight size={13} /></strong></div><div className="rr-paper-row"><span>01</span><p><b>Retrieval-Augmented Generation for NLP</b><small>arXiv · semantic relevance</small></p><BookOpen size={15} /></div><div className="rr-paper-row"><span>02</span><p><b>Dense Passage Retrieval for Open-Domain QA</b><small>OpenAlex · related methods</small></p><BookOpen size={15} /></div><div className="rr-paper-row"><span>03</span><p><b>Language Models as Knowledge Bases?</b><small>arXiv · related topic</small></p><BookOpen size={15} /></div><div className="rr-bars">{[34, 48, 40, 71, 56, 83, 66, 90, 54, 76, 61, 84, 49, 68, 79, 59, 88, 67, 48, 73, 57, 92, 65, 81].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div><div className="rr-mini-foot">EXAMPLE VIEW · RANKED AROUND YOUR PAPER’S TOPICS</div></div>
  if (index === 1) return <div className="rr-feature-visual"><div className="rr-visual-title"><span><ShieldCheck size={15} /></span><b>Passage review</b><small>Sample</small></div><div className="rr-highlight-copy">Retrieval augmented methods combine <mark>language models with external document collections</mark> to support more grounded answers.</div><div className="rr-source-row"><span><FileSearch size={14} /></span><p><b>Possible related passage</b><small>Open the source and compare the context</small></p><ArrowRight size={14} /></div><p className="rr-visual-note">A similarity signal is a starting point for review, not a verdict.</p></div>
  if (index === 2) return <div className="rr-feature-visual"><div className="rr-visual-title"><span><MessageSquareText size={15} /></span><b>Ask your active paper</b><small className="rr-live-dot" /></div><div className="rr-chat-bubble user">What question does this paper investigate?</div><div className="rr-chat-bubble assistant"><small><Sparkles size={12} /> RESEARCHRADAR</small><p>It examines how language models can draw on retrieved documents while generating an answer.</p><span><FileSearch size={11} /> Source · page 2</span></div><div className="rr-chat-input">Ask about this paper… <ArrowRight size={13} /></div></div>
  return <div className="rr-feature-visual rr-model-visual"><div className="rr-model-orbit"><span>OLLAMA</span></div><div><b>Your model, on your machine.</b><small>Connect to your configured local Ollama model for document chat.</small></div><div className="rr-model-status"><span /> LOCAL INFERENCE · CONFIGURED IN SETTINGS</div></div>
}

function FeatureCard({ feature, index, onLaunch }) {
  const Icon = feature.icon
  return <article className={`rr-feature-card rr-feature-card-${index + 1}`}><div className="rr-feature-card-copy"><div className="rr-feature-title"><span><Icon size={18} /></span><h3>{feature.title}</h3></div><p>{feature.description}</p><button type="button" onClick={() => onLaunch(feature.tab)}>{feature.action}<ArrowRight size={15} /></button></div><FeatureVisual index={index} /></article>
}

function IntegrationCard({ source }) {
  const [name, caption, monogram] = source
  return <div className="rr-integration-card"><span className="rr-integration-mark">{monogram === '↗' ? <Upload size={18} /> : monogram}</span><b>{name}</b><small>{caption}</small></div>
}

function PricingCard({ item, onLaunch }) {
  const Icon = item.icon
  return <article className={`rr-workflow-card ${item.dark ? 'dark' : ''}`}>
    {item.dark && <div className="rr-workflow-photo" aria-hidden="true" />}
    <div className="rr-workflow-content"><span className="rr-workflow-icon"><Icon size={18} /></span><h3>{item.title}</h3><p>{item.description}</p><ul>{item.bullets.map((bullet) => <li key={bullet}><Check size={14} />{bullet}</li>)}</ul></div>
    <button type="button" onClick={() => onLaunch(item.tab)}>{item.action}<ArrowRight size={15} /></button>
  </article>
}

export default function LandingPage({ onLaunch }) {
  const workflowCards = [
    { title: 'Discover', description: 'Start from a paper and find relevant work around its ideas.', bullets: ['Search arXiv and OpenAlex', 'Review ranked related papers', 'Keep the source in view'], icon: BookOpen, action: 'Find related papers', tab: 'related' },
    { title: 'Review', description: 'Look closely at text overlaps and trace them to their sources.', bullets: ['Check uploaded documents', 'Inspect matching passages', 'Use results as a review aid'], icon: Fingerprint, action: 'Check similarity', tab: 'plagiarism' },
    { title: 'Understand', description: 'Explore a paper with questions grounded in its retrieved passages.', bullets: ['Chat with your document', 'Follow supporting sources', 'Use your configured Ollama model'], icon: MessageSquareText, action: 'Open document chat', tab: 'chat', dark: true },
  ]

  return <div className="rr-landing">
    <section className="rr-hero" id="top">
      <video className="rr-hero-video" autoPlay muted loop playsInline aria-hidden="true"><source src="https://cdn.jiro.build/Kelo/Hero%202%20Video.mp4" type="video/mp4" /></video>
      <div className="rr-hero-overlay" />
      <div className="rr-nav-shell"><nav className="rr-nav" aria-label="Main navigation"><a href="#top" className="rr-logo"><span><Activity size={16} /></span>ResearchRadar</a><div className="rr-nav-links">{[['Features', '#features'], ['Sources', '#integrations'], ['Workflow', '#workflow'], ['FAQ', '#faq']].map(([label, href]) => <a key={label} href={href}>{label}</a>)}</div><button type="button" onClick={() => onLaunch('overview')}>Open workspace <ArrowRight size={15} /></button></nav></div>
      <div className="rr-hero-content"><span className="rr-hero-kicker"><i /> A CLEARER WAY TO WORK WITH RESEARCH</span><h1>Let your research<br />reach the <em>next level.</em></h1><p>Find the papers, passages, and perspectives that move your work forward.</p><button type="button" onClick={() => onLaunch('overview')}>Explore ResearchRadar <ArrowRight size={16} /></button><small>Your papers · your sources · your local model</small><div className="rr-preview-wrap"><DashboardPreview onLaunch={onLaunch} /></div></div>
    </section>

    <section className="rr-features" id="features"><div className="rr-container"><div className="rr-section-heading"><h2>Research tools, brought<br />into one workspace.</h2><p>From the first search to the last question, keep your research moving with a focused set of tools.</p></div><div className="rr-feature-grid">{features.map((feature, index) => <FeatureCard key={feature.title} feature={feature} index={index} onLaunch={onLaunch} />)}</div></div></section>

    <section className="rr-integrations" id="integrations"><div className="rr-container"><div className="rr-integrations-heading"><div><h2>Works with your research toolkit.</h2><p>Connect your papers with familiar literature sources and the local tools that support your workflow.</p></div><button type="button" onClick={() => onLaunch('settings')}>Check system status <ArrowRight size={15} /></button></div><div className="rr-integration-grid">{sources.map((source) => <IntegrationCard key={source[0]} source={source} />)}</div></div></section>

    <section className="rr-metrics"><div className="rr-metrics-photo" /><div className="rr-container rr-metrics-inner"><div className="rr-metrics-heading"><h2>Real tools.<br />Clear next steps.</h2><p>A compact workspace built around the parts of academic research you repeat every day.</p></div><div className="rr-metric-panel">{[['03', 'Research workflows'], ['02', 'Paper discovery sources'], ['03', 'Supported document formats'], ['LOCAL', 'Model inference with Ollama']].map(([value, label], i) => <div className="rr-metric" key={label}><div className="rr-metric-head"><span>{String(i + 1).padStart(3, '0')}</span><span className="rr-metric-spark">{[35, 52, 66, 84].slice(0, i + 1).map((height, j) => <i key={j} style={{ height: `${height}%` }} />)}</span></div><strong>{value}</strong><small>{label}</small></div>)}</div></div></section>

    <section className="rr-workflow" id="workflow"><div className="rr-container"><header><h2>One workspace for<br />smarter research.</h2><p>Choose a starting point. Your paper and its context can follow you across the workflow.</p></header><div className="rr-workflow-grid">{workflowCards.map((item) => <PricingCard key={item.title} item={item} onLaunch={onLaunch} />)}</div></div></section>

    <section className="rr-faq" id="faq"><div className="rr-faq-backdrop" /><div className="rr-faq-content"><header><h2>Curious about<br />something?</h2><p>Simple answers to help you get more from your research workspace.</p></header><div className="rr-faq-glass">{faq.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={16} /></summary><p>{answer}</p></details>)}</div></div></section>

    <footer className="rr-footer"><div className="rr-footer-top"><div><h2>Keep your research<br />moving forward.</h2><p>Three focused tools for the work behind your next idea.</p></div><button type="button" onClick={() => onLaunch('overview')}>Open your workspace <ArrowRight size={16} /></button></div><div className="rr-footer-main"><div><a href="#top" className="rr-logo"><span><Activity size={16} /></span>ResearchRadar</a><p>Local-first tools for academic research.</p></div><div><b>Explore</b><a href="#features">Features</a><a href="#integrations">Sources & tools</a><a href="#workflow">Workflow</a></div><div><b>Research tools</b><button type="button" onClick={() => onLaunch('related')}>Find related papers</button><button type="button" onClick={() => onLaunch('plagiarism')}>Similarity check</button><button type="button" onClick={() => onLaunch('chat')}>Document chat</button></div><div><b>System</b><button type="button" onClick={() => onLaunch('settings')}>Settings & status</button><span>PDF · DOCX · TXT</span><span>arXiv · OpenAlex · Ollama</span></div></div><div className="rr-footer-bottom"><span>© 2026 ResearchRadar</span><span>Built for thoughtful research.</span></div></footer>
  </div>
}
