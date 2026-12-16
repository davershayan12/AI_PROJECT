import React, { useEffect, useState, ViewTransition, startTransition } from 'react'
import { Activity, Database, BookOpen, ShieldAlert, MessageSquare, Settings, FileText, Trash2, House, Search, ArrowUpRight, LayoutDashboard, Sparkles } from 'lucide-react'
import RelatedPapers from './components/RelatedPapers'
import PlagiarismChecker from './components/PlagiarismChecker'
import ChatPapers from './components/ChatPapers'
import SettingsView from './components/SettingsView'
import CinematicLanding from './components/CinematicLanding'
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

  // Every screen change runs inside a View Transition so panels cross-fade instead of popping.
  const go = (tab) => {
    if (tab === activeTab) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    startTransition(() => setActiveTab(tab))
  }

  // Each view opens at the top; without this the previous reading position leaks across tabs.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [activeTab])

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

  const currentTab = tabs.find((tab) => tab.id === activeTab)

  return (
    <div className={activeTab === 'home' ? 'flex min-h-dvh flex-col bg-[#1F1D1F] text-[#EEEFF2] selection:bg-[#D3D5DB] selection:text-[#1F1D1F]' : 'ws-root'}>
      {activeTab === 'home' ? <CinematicLanding /> : (
        <div className="ws-shell rr-native">
          <aside className="ws-sidebar">
            <button type="button" className="ws-brand" onClick={() => go('home')}>
              <span className="ws-brand__mark"><Activity size={15} aria-hidden="true" /></span>
              <span>ResearchRadar</span>
            </button>

            <nav aria-label="Research tools" className="ws-nav">
              <p className="ws-nav__label">Workspace</p>
              {tabs.filter(({ id }) => id !== 'home').map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" className="ws-nav__item" onClick={() => go(id)} aria-current={activeTab === id ? 'page' : undefined}>
                  <Icon size={15} aria-hidden="true" />{label}
                </button>
              ))}
            </nav>

            <div className="ws-docs">
              <p className="ws-nav__label">Your documents</p>
              {sharedDoc ? (
                <div className="ws-doc">
                  <FileText size={13} aria-hidden="true" />
                  <span title={sharedDoc.filename || sharedDoc.title}>{sharedDoc.filename || sharedDoc.title}</span>
                  <button type="button" onClick={() => setSharedDoc(null)} aria-label="Clear active paper"><Trash2 size={12} /></button>
                </div>
              ) : (
                <button type="button" className="ws-doc-add" onClick={() => go('related')}><FileText size={13} aria-hidden="true" />Add a paper</button>
              )}
            </div>

            <button type="button" className="ws-sidebar__foot" onClick={() => go('settings')}>
              <span className="ws-dot" aria-hidden="true" />Local workspace<ArrowUpRight size={12} aria-hidden="true" />
            </button>
          </aside>

          <div className="ws-main">
            <header className="ws-topbar">
              <div className="ws-crumb"><span>{currentTab?.id === 'overview' ? 'ResearchRadar' : 'Workspace'}</span><b>{currentTab?.label}</b></div>
              <div className="flex items-center gap-2">
                {activeTab === 'overview' && (
                  <label className="ws-search"><Search size={13} aria-hidden="true" /><input aria-label="Search your research" placeholder="Search your research" /></label>
                )}
                {activeTab !== 'settings' && (
                  <button type="button" className="ws-btn ws-btn--ghost" onClick={() => go('settings')}>
                    <span className="ws-dot" aria-hidden="true" />System status
                  </button>
                )}
              </div>
            </header>

            {sharedDoc && (
              <div className="ws-paperbar">
                <FileText size={13} aria-hidden="true" />
                <span>Active paper <b>{sharedDoc.filename || sharedDoc.title}</b></span>
                <small>{sharedDoc.chunk_count} chunks indexed</small>
              </div>
            )}

            <main className="ws-content">
              <ViewTransition key={activeTab} enter="ws-vt-in" exit="ws-vt-out" default="none">
                <div className="ws-page">
                  {activeTab === 'overview' && <WorkspaceOverview onLaunch={go} sharedDoc={sharedDoc} />}
                  {activeTab === 'related' && <RelatedPapers sharedDoc={sharedDoc} setSharedDoc={setSharedDoc} />}
                  {activeTab === 'plagiarism' && <PlagiarismChecker sharedDoc={sharedDoc} setSharedDoc={setSharedDoc} />}
                  {activeTab === 'improve' && <Improve sharedDoc={sharedDoc} onLaunch={go} />}
                  {activeTab === 'chat' && <ChatPapers sharedDoc={sharedDoc} />}
                  {activeTab === 'settings' && <SettingsView />}
                </div>
              </ViewTransition>
            </main>

            <footer className="ws-footer">
              <span>ResearchRadar · Local-first research workspace</span>
              <span><Database size={12} aria-hidden="true" />ChromaDB · arXiv · OpenAlex</span>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}
