import React, { useEffect, useState } from 'react'
import { Activity, Database, BookOpen, ShieldAlert, MessageSquare, Settings, FileText, Trash2, House, Search, ArrowUpRight, LayoutDashboard, Sparkles } from 'lucide-react'
import RelatedPapers from './components/RelatedPapers'
import PlagiarismChecker from './components/PlagiarismChecker'
import ChatPapers from './components/ChatPapers'
import SettingsView from './components/SettingsView'
import LandingPage from './components/LandingPage'
import WorkspaceOverview from './components/WorkspaceOverview'
import Improve from './components/Improve'

const tabs = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'related', label: 'Find papers', icon: BookOpen },
  { id: 'plagiarism', label: 'Similarity check', icon: ShieldAlert },
  { id: 'improve', label: 'Improve', icon: Sparkles },
  { id: 'chat', label: 'Document chat', icon: MessageSquare },
  { id: 'settings', label: 'System status', icon: Settings },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('home')
  const [sharedDoc, setSharedDoc] = useState(null)

  useEffect(() => {
    const root = document.documentElement
    root.classList.add('rr-scroll-motion-ready')
    const reveal = (scope = document) => {
      const candidates = [
        ...(scope.matches?.('[data-scroll-reveal]:not(.is-revealed)') ? [scope] : []),
        ...(scope.querySelectorAll?.('[data-scroll-reveal]:not(.is-revealed)') || []),
      ]
      candidates.forEach((element) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
        element.classList.add('is-revealed')
      } else observer.observe(element)
      })
    }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('is-revealed')
      observer.unobserve(entry.target)
    }), { threshold: 0.12, rootMargin: '0px 0px -36px 0px' })
    reveal()
    const mutations = new MutationObserver((entries) => entries.forEach((entry) => entry.addedNodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        reveal(node)
      }
    })))
    mutations.observe(document.body, { childList: true, subtree: true })
    return () => { observer.disconnect(); mutations.disconnect(); root.classList.remove('rr-scroll-motion-ready') }
  }, [activeTab])

  return (
    <div className={`${activeTab === 'home' ? 'min-h-dvh bg-base text-text-main flex flex-col' : 'workspace-shell min-h-dvh flex flex-col text-white'} selection:bg-accent selection:text-slate-950`}>
      {activeTab === 'home' ? <LandingPage onLaunch={setActiveTab} /> : (
        <div className="workspace-app">
          <aside className="workspace-sidebar">
            <button type="button" className="workspace-brand" onClick={() => setActiveTab('home')}><span><Activity size={17} /></span><b>ResearchRadar</b></button>
            <p className="workspace-nav-label">WORKSPACE</p>
            <nav aria-label="Research tools" className="workspace-nav">
              {tabs.filter(({ id }) => id !== 'home').map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => setActiveTab(id)} aria-current={activeTab === id ? 'page' : undefined}>
                  <Icon size={15} aria-hidden="true" />{label}
                </button>
              ))}
            </nav>
            <div className="workspace-documents"><p className="workspace-nav-label">YOUR DOCUMENTS</p>
              {sharedDoc ? <div className="workspace-document"><FileText size={14} /><span title={sharedDoc.filename || sharedDoc.title}>{sharedDoc.filename || sharedDoc.title}</span><button type="button" onClick={() => setSharedDoc(null)} aria-label="Clear active paper"><Trash2 size={13} /></button></div> : <button type="button" className="workspace-add-paper" onClick={() => setActiveTab('related')}><FileText size={14} />Add a paper</button>}
            </div>
            <button type="button" className="workspace-local" onClick={() => setActiveTab('settings')}><span />Local workspace <ArrowUpRight size={12} /></button>
          </aside>
          <div className="workspace-main">
            <header className="workspace-topbar">{activeTab === 'overview' ? <label className="workspace-search"><Search size={14} /><input aria-label="Search your research" placeholder="Search your research" /></label> : <div><span>RESEARCHRADAR / WORKSPACE</span><b>{tabs.find((tab) => tab.id === activeTab)?.label}</b></div>}<button type="button" onClick={() => setActiveTab('settings')}>{activeTab === 'overview' ? 'EXAMPLE WORKSPACE' : <><Search size={14} /> Local system <span className="workspace-live-dot" /></>}</button></header>
            {sharedDoc && <div className="workspace-active-paper"><FileText size={14} /><span>Active paper: <b>{sharedDoc.filename || sharedDoc.title}</b></span><small>{sharedDoc.chunk_count} text chunks indexed</small></div>}
            <main className="workspace-content" key={activeTab}>
              {activeTab === 'overview' && <WorkspaceOverview onLaunch={setActiveTab} sharedDoc={sharedDoc} />}
              {activeTab === 'related' && <RelatedPapers sharedDoc={sharedDoc} setSharedDoc={setSharedDoc} />}
              {activeTab === 'plagiarism' && <PlagiarismChecker sharedDoc={sharedDoc} setSharedDoc={setSharedDoc} />}
              {activeTab === 'improve' && <Improve sharedDoc={sharedDoc} onLaunch={setActiveTab} />}
              {activeTab === 'chat' && <ChatPapers sharedDoc={sharedDoc} />}
              {activeTab === 'settings' && <SettingsView />}
            </main>
            <footer className="workspace-footer"><span>ResearchRadar · Local-first research workspace</span><span><Database size={13} /> ChromaDB · arXiv · OpenAlex</span></footer>
          </div>
        </div>
      )}
    </div>
  )
}
