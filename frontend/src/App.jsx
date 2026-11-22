import React, { useState } from 'react'
import { Activity, Database, Cpu, BookOpen, ShieldAlert, MessageSquare, Settings } from 'lucide-react'
import RelatedPapers from './components/RelatedPapers'
import PlagiarismChecker from './components/PlagiarismChecker'
import ChatPapers from './components/ChatPapers'
import SettingsView from './components/SettingsView'

export default function App() {
  const [activeTab, setActiveTab] = useState('related')

  return (
    <div className="min-h-dvh bg-base text-text-main flex flex-col justify-between p-6 md:p-12">
      {/* Header */}
      <header className="max-w-5xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between border-b border-brand/40 pb-4 mb-8 gap-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-surface border border-brand flex items-center justify-center text-accent shadow-lg">
            <Activity className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-text-main">ResearchRadar</h1>
            <p className="text-xs text-accent-soft">Phase 1, 2, 3 & 4 — Complete Academic Intelligence Suite</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 bg-surface p-1.5 rounded-xl border border-brand/60 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('related')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              activeTab === 'related' ? 'bg-accent text-base font-semibold shadow-md' : 'text-accent-soft hover:text-text-main'
            }`}
          >
            <BookOpen className="size-4" />
            <span>Related Papers</span>
          </button>
          <button
            onClick={() => setActiveTab('plagiarism')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              activeTab === 'plagiarism' ? 'bg-accent text-base font-semibold shadow-md' : 'text-accent-soft hover:text-text-main'
            }`}
          >
            <ShieldAlert className="size-4" />
            <span>Plagiarism Check</span>
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              activeTab === 'chat' ? 'bg-accent text-base font-semibold shadow-md' : 'text-accent-soft hover:text-text-main'
            }`}
          >
            <MessageSquare className="size-4" />
            <span>Chat & Q&A</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              activeTab === 'settings' ? 'bg-accent text-base font-semibold shadow-md' : 'text-accent-soft hover:text-text-main'
            }`}
          >
            <Settings className="size-4" />
            <span>Settings</span>
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs bg-surface px-3 py-1.5 rounded-full border border-brand/50 text-accent-soft">
          <Cpu className="size-3.5 text-accent" />
          <span>Local CPU Mode</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto w-full flex-grow">
        {activeTab === 'related' && <RelatedPapers />}
        {activeTab === 'plagiarism' && <PlagiarismChecker />}
        {activeTab === 'chat' && <ChatPapers />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto w-full text-center text-xs text-accent-soft border-t border-brand/30 pt-6 mt-12 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p>100% Open Source • Local-First • CPU Laptop Friendly</p>
        <div className="flex items-center gap-2">
          <Database className="size-3.5 text-accent" />
          <span>Qwen3:4b + MiniLM + ChromaDB + arXiv / OpenAlex</span>
        </div>
      </footer>
    </div>
  )
}
