import React, { Suspense } from 'react'
import GooeyPreloader from './GooeyPreloader'
import {
  Activity, ArrowRight, BookOpen, Check, ChevronDown, FileSearch, FileText,
  Fingerprint, MessageSquareText, ShieldCheck, Sparkles, Upload,
} from 'lucide-react'

const PaperMergeScene = React.lazy(() => import('./PaperMergeScene'))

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

function FeatureVisual({ index }) {
  if (index === 0) return <div className="rr-feature-visual rr-analytics-visual"><div className="rr-mini-head"><span>RELATED LITERATURE</span><strong>View example results <ArrowRight size={13} /></strong></div><div className="rr-paper-row"><span>01</span><p><b>Retrieval-Augmented Generation for NLP</b><small>arXiv · semantic relevance</small></p><BookOpen size={15} /></div><div className="rr-paper-row"><span>02</span><p><b>Dense Passage Retrieval for Open-Domain QA</b><small>OpenAlex · related methods</small></p><BookOpen size={15} /></div><div className="rr-paper-row"><span>03</span><p><b>Language Models as Knowledge Bases?</b><small>arXiv · related topic</small></p><BookOpen size={15} /></div><div className="rr-bars">{[34, 48, 40, 71, 56, 83, 66, 90, 54, 76, 61, 84, 49, 68, 79, 59, 88, 67, 48, 73, 57, 92, 65, 81].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div><div className="rr-mini-foot">EXAMPLE VIEW · RANKED AROUND YOUR PAPER’S TOPICS</div></div>
  if (index === 1) return <div className="rr-feature-visual"><div className="rr-visual-title"><span><ShieldCheck size={15} /></span><b>Passage review</b><small>Sample</small></div><div className="rr-highlight-copy">Retrieval augmented methods combine <mark>language models with external document collections</mark> to support more grounded answers.</div><div className="rr-source-row"><span><FileSearch size={14} /></span><p><b>Possible related passage</b><small>Open the source and compare the context</small></p><ArrowRight size={14} /></div><p className="rr-visual-note">A similarity signal is a starting point for review, not a verdict.</p></div>
  if (index === 2) return <div className="rr-feature-visual"><div className="rr-visual-title"><span><MessageSquareText size={15} /></span><b>Ask your active paper</b><small className="rr-live-dot" /></div><div className="rr-chat-bubble user">What question does this paper investigate?</div><div className="rr-chat-bubble assistant"><small><Sparkles size={12} /> RESEARCHRADAR</small><p>It examines how language models can draw on retrieved documents while generating an answer.</p><span><FileSearch size={11} /> Source · page 2</span></div><div className="rr-chat-input">Ask about this paper… <ArrowRight size={13} /></div></div>
  return <div className="rr-feature-visual rr-model-visual"><div className="rr-model-orbit"><span>OLLAMA</span></div><div><b>Your model, on your machine.</b><small>Connect to your configured local Ollama model for document chat.</small></div><div className="rr-model-status"><span /> LOCAL INFERENCE · CONFIGURED IN SETTINGS</div></div>
}

function FeatureCard({ feature, index, onLaunch }) {
  const Icon = feature.icon
  return <article data-scroll-reveal style={{ '--scroll-delay': `${index * 70}ms` }} className={`rr-feature-card rr-feature-card-${index + 1}`}><div className="rr-feature-card-copy"><div className="rr-feature-title"><span><Icon size={18} /></span><h3>{feature.title}</h3></div><p>{feature.description}</p><button type="button" onClick={() => onLaunch(feature.tab)}>{feature.action}<ArrowRight size={15} /></button></div><FeatureVisual index={index} /></article>
}

function IntegrationCard({ source }) {
  const [name, caption, monogram] = source
  return <div data-scroll-reveal style={{ '--scroll-delay': `${(sources.findIndex((source) => source[0] === name) % 4) * 55}ms` }} className="rr-integration-card"><span className="rr-integration-mark">{monogram === '↗' ? <Upload size={18} /> : monogram}</span><b>{name}</b><small>{caption}</small></div>
}

function PricingCard({ item, onLaunch }) {
  const Icon = item.icon
  return <article data-scroll-reveal className={`rr-workflow-card ${item.dark ? 'dark' : ''}`}>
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
    <GooeyPreloader />
    <Suspense fallback={<div className="scroll-space"><div className="paper-scroll-fixed paper-scroll-loading"><span>Preparing the paper scene…</span></div></div>}>
      <PaperMergeScene>
        <section className="rr-hero" id="top">
          <div className="rr-nav-shell"><nav className="rr-nav" aria-label="Main navigation"><a href="#top" className="rr-logo"><span><Activity size={16} /></span>ResearchRadar</a><div className="rr-nav-links">{[['Paper process', '#paper-workflow'], ['Features', '#features'], ['Sources', '#integrations'], ['Workflow', '#workflow'], ['FAQ', '#faq']].map(([label, href]) => <a key={label} href={href}>{label}</a>)}</div><button type="button" onClick={() => onLaunch('overview')}>Open workspace <ArrowRight size={15} /></button></nav></div>
          <div className="rr-hero-content"><span className="rr-hero-kicker"><i /> A CLEARER WAY TO WORK WITH RESEARCH</span><h1>Let your research<br />reach the <em>next level.</em></h1><p>Find the papers, passages, and perspectives that move your work forward.</p><button type="button" onClick={() => onLaunch('overview')}>Explore ResearchRadar <ArrowRight size={16} /></button><small>Your papers · your sources · your local model</small></div>
        </section>
      </PaperMergeScene>
    </Suspense>

    <section className="rr-features" id="features" data-scroll-reveal><div className="rr-container"><div className="rr-feature-grid">{features.map((feature, index) => <FeatureCard key={feature.title} feature={feature} index={index} onLaunch={onLaunch} />)}</div></div></section>

    <section className="rr-integrations" id="integrations" data-scroll-reveal><div className="rr-container"><div className="rr-integrations-heading" data-scroll-reveal><div><h2>Works with your research toolkit.</h2><p>Connect your papers with familiar literature sources and the local tools that support your workflow.</p></div><button type="button" onClick={() => onLaunch('settings')}>Check system status <ArrowRight size={15} /></button></div><div className="rr-integration-grid">{sources.map((source) => <IntegrationCard key={source[0]} source={source} />)}</div></div></section>

    <section className="rr-metrics" data-scroll-reveal><div className="rr-metrics-photo" /><div className="rr-container rr-metrics-inner"><div className="rr-metrics-heading" data-scroll-reveal><h2>Real tools.<br />Clear next steps.</h2><p>A compact workspace built around the parts of academic research you repeat every day.</p></div><div className="rr-metric-panel" data-scroll-reveal>{[['03', 'Research workflows'], ['02', 'Paper discovery sources'], ['03', 'Supported document formats'], ['LOCAL', 'Model inference with Ollama']].map(([value, label], i) => <div data-scroll-reveal style={{ '--scroll-delay': `${i * 65}ms` }} className="rr-metric" key={label}><div className="rr-metric-head"><span>{String(i + 1).padStart(3, '0')}</span><span className="rr-metric-spark">{[35, 52, 66, 84].slice(0, i + 1).map((height, j) => <i key={j} style={{ height: `${height}%` }} />)}</span></div><strong>{value}</strong><small>{label}</small></div>)}</div></div></section>

    <section className="rr-workflow" id="workflow" data-scroll-reveal><div className="rr-container"><header data-scroll-reveal><h2>One workspace for<br />smarter research.</h2><p>Choose a starting point. Your paper and its context can follow you across the workflow.</p></header><div className="rr-workflow-grid">{workflowCards.map((item) => <PricingCard key={item.title} item={item} onLaunch={onLaunch} />)}</div></div></section>

    <section className="rr-faq" id="faq" data-scroll-reveal><div className="rr-faq-backdrop" /><div className="rr-faq-content"><header data-scroll-reveal><h2>Curious about<br />something?</h2><p>Simple answers to help you get more from your research workspace.</p></header><div className="rr-faq-glass" data-scroll-reveal>{faq.map(([question, answer], index) => <details data-scroll-reveal style={{ '--scroll-delay': `${index * 45}ms` }} key={question}><summary>{question}<ChevronDown size={16} /></summary><p>{answer}</p></details>)}</div></div></section>

    <footer className="rr-footer"><div className="rr-footer-top" data-scroll-reveal><div><h2>Keep your research<br />moving forward.</h2><p>Three focused tools for the work behind your next idea.</p></div><button type="button" onClick={() => onLaunch('overview')}>Open your workspace <ArrowRight size={16} /></button></div><div className="rr-footer-main" data-scroll-reveal><div><a href="#top" className="rr-logo"><span><Activity size={16} /></span>ResearchRadar</a><p>Local-first tools for academic research.</p></div><div><b>Explore</b><a href="#features">Features</a><a href="#integrations">Sources & tools</a><a href="#workflow">Workflow</a></div><div><b>Research tools</b><button type="button" onClick={() => onLaunch('related')}>Find related papers</button><button type="button" onClick={() => onLaunch('plagiarism')}>Similarity check</button><button type="button" onClick={() => onLaunch('chat')}>Document chat</button></div><div><b>System</b><button type="button" onClick={() => onLaunch('settings')}>Settings & status</button><span>PDF · DOCX · TXT</span><span>arXiv · OpenAlex · Ollama</span></div></div><div className="rr-footer-bottom" data-scroll-reveal><span>© 2026 ResearchRadar</span><span>Built for thoughtful research.</span></div></footer>
  </div>
}
