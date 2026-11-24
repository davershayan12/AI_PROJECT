import React, { useState } from 'react'
import { Activity, Database, BookOpen, ShieldAlert, MessageSquare, Settings, FileText, Trash2, House } from 'lucide-react'
import RelatedPapers from './components/RelatedPapers'
import PlagiarismChecker from './components/PlagiarismChecker'
import ChatPapers from './components/ChatPapers'
import SettingsView from './components/SettingsView'
import LandingPage from './components/LandingPage'

const tabs = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'related', label: 'Find papers', icon: BookOpen },
  { id: 'plagiarism', label: 'Similarity check', icon: ShieldAlert },
  { id: 'chat', label: 'Document chat', icon: MessageSquare },
  { id: 'settings', label: 'System status', icon: Settings },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('home')
  const [sharedDoc, setSharedDoc] = useState(null)

  return (
    <div className={`${activeTab === 'home' ? 'min-h-dvh bg-base text-text-main flex flex-col' : 'workspace-shell min-h-dvh flex flex-col text-white'} selection:bg-accent selection:text-slate-950`}>
      {activeTab !== 'home' && <video className="workspace-bg-video" autoPlay muted loop playsInline aria-hidden="true"><source src="https://cdn.jiro.build/Kelo/Hero%202%20Video.mp4" type="video/mp4" /></video>}
      {activeTab !== 'home' && <header className="border-b border-slate-800 bg-base px-4 py-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-accent flex items-center justify-center text-slate-950">
              <Activity className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-balance leading-tight">ResearchRadar</h1>
              <p className="text-sm text-accent-soft text-pretty">Research tools for your papers</p>
            </div>
          </div>

          <nav aria-label="Research tools" className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 p-1">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={activeTab === id ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  activeTab === id
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>}

      {sharedDoc && (
        <div className="border-b border-slate-800 bg-slate-900/70 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex min-w-0 items-center gap-2 text-slate-300">
              <FileText className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate">Active paper: <strong className="text-white">{sharedDoc.filename || sharedDoc.title}</strong></span>
              <span className="hidden text-accent-soft sm:inline">{sharedDoc.chunk_count} text chunks indexed</span>
            </div>
            <button
              type="button"
              onClick={() => setSharedDoc(null)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Clear paper
            </button>
          </div>
        </div>
      )}

      {activeTab === 'home' ? <LandingPage onLaunch={setActiveTab} /> : <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 md:py-10">
        {activeTab === 'related' && <RelatedPapers sharedDoc={sharedDoc} setSharedDoc={setSharedDoc} />}
        {activeTab === 'plagiarism' && <PlagiarismChecker sharedDoc={sharedDoc} setSharedDoc={setSharedDoc} />}
        {activeTab === 'chat' && <ChatPapers sharedDoc={sharedDoc} />}
        {activeTab === 'settings' && <SettingsView />}
      </main>}

      {activeTab !== 'home' && <footer className="border-t border-slate-800 px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 text-sm text-accent-soft sm:flex-row sm:items-center sm:justify-between">
          <span>ResearchRadar · Local-first research workspace</span>
          <span className="inline-flex items-center gap-2"><Database className="size-4 text-accent" aria-hidden="true" /> ChromaDB · arXiv · OpenAlex</span>
        </div>
      </footer>}
    </div>
  )
}
