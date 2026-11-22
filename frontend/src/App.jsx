import React, { useState } from 'react'
import { Activity, Database, Cpu, BookOpen, ShieldAlert, MessageSquare, Settings, Sparkles, Globe, Award } from 'lucide-react'
import RelatedPapers from './components/RelatedPapers'
import PlagiarismChecker from './components/PlagiarismChecker'
import ChatPapers from './components/ChatPapers'
import SettingsView from './components/SettingsView'

export default function App() {
  const [activeTab, setActiveTab] = useState('related')

  return (
    <div className="min-h-screen bg-base text-text-main flex flex-col justify-between selection:bg-accent selection:text-slate-950">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 backdrop-blur-2xl bg-[#070b14]/85 border-b border-slate-800 px-6 py-4 shadow-2xl">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-2xl bg-gradient-to-tr from-accent via-indigo-500 to-purple-600 flex items-center justify-center text-slate-950 shadow-xl shadow-accent/25 ring-2 ring-accent/30">
              <Activity className="size-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                  ResearchRadar Pro
                </h1>
                <span className="text-[10px] uppercase tracking-wider bg-accent/15 text-accent font-bold px-2.5 py-0.5 rounded-full border border-accent/30 shadow-sm">
                  Academic Intelligence Suite
                </span>
              </div>
              <p className="text-xs text-accent-soft font-medium">Literature Discovery, Plagiarism Verification & Grounded RAG Q&A</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-2 bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800 shadow-2xl overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveTab('related')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'related'
                  ? 'bg-gradient-to-r from-accent to-sky-400 text-slate-950 shadow-lg shadow-accent/25 scale-[1.02]'
                  : 'text-accent-soft hover:text-text-main hover:bg-slate-800/60'
              }`}
            >
              <BookOpen className="size-4" />
              <span>Related Papers</span>
            </button>
            <button
              onClick={() => setActiveTab('plagiarism')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'plagiarism'
                  ? 'bg-gradient-to-r from-accent to-sky-400 text-slate-950 shadow-lg shadow-accent/25 scale-[1.02]'
                  : 'text-accent-soft hover:text-text-main hover:bg-slate-800/60'
              }`}
            >
              <ShieldAlert className="size-4" />
              <span>Plagiarism & AI Check</span>
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'chat'
                  ? 'bg-gradient-to-r from-accent to-sky-400 text-slate-950 shadow-lg shadow-accent/25 scale-[1.02]'
                  : 'text-accent-soft hover:text-text-main hover:bg-slate-800/60'
              }`}
            >
              <MessageSquare className="size-4" />
              <span>RAG Chat Q&A</span>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'settings'
                  ? 'bg-gradient-to-r from-accent to-sky-400 text-slate-950 shadow-lg shadow-accent/25 scale-[1.02]'
                  : 'text-accent-soft hover:text-text-main hover:bg-slate-800/60'
              }`}
            >
              <Settings className="size-4" />
              <span>Settings & Status</span>
            </button>
          </nav>

          <div className="hidden xl:flex items-center gap-2.5 text-xs bg-slate-900/80 px-4 py-2.5 rounded-xl border border-slate-800 text-accent-soft shadow-inner">
            <Cpu className="size-4 text-accent animate-pulse" />
            <span className="font-mono">Local Qwen3:4b + MiniLM</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full flex-grow p-6 md:p-10">
        {activeTab === 'related' && <RelatedPapers />}
        {activeTab === 'plagiarism' && <PlagiarismChecker />}
        {activeTab === 'chat' && <ChatPapers />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Professional Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/60 backdrop-blur-xl py-8 px-6 mt-16">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-accent-soft">
          <div className="flex items-center gap-2.5">
            <Globe className="size-4 text-accent" />
            <span className="font-semibold text-slate-300">ResearchRadar Pro • 100% Local-First Academic Intelligence Suite</span>
          </div>
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5 font-medium">
              <Database className="size-3.5 text-accent" />
              ChromaDB Vector Store
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="size-3.5 text-accent" />
              arXiv & OpenAlex Integrated
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
