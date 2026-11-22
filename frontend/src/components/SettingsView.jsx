import React, { useState, useEffect } from 'react'
import { Settings, Cpu, Database, Server, RefreshCw, CheckCircle2, ShieldCheck } from 'lucide-react'

export default function SettingsView() {
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchConfig = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/settings')
      if (res.ok) {
        const data = await res.json()
        setConfig(data)
      }
    } catch (err) {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 md:p-10 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
        <div className="absolute -top-24 -right-24 size-56 rounded-full bg-accent/10 blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between border-b border-slate-800 pb-6 mb-8">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-accent shadow-inner">
              <Settings className="size-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-text-main">System Settings & Status</h2>
              <p className="text-xs text-accent-soft font-medium">Local-first configuration and vector store metrics</p>
            </div>
          </div>
          <button
            onClick={fetchConfig}
            className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-accent hover:border-accent transition-colors cursor-pointer shadow-sm"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading ? (
          <div className="p-16 text-center text-accent-soft">
            <RefreshCw className="size-7 animate-spin mx-auto mb-3 text-accent" />
            Loading system status...
          </div>
        ) : config ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* LLM Config */}
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-inner">
              <div className="flex items-center gap-2.5 text-accent font-bold text-sm">
                <Cpu className="size-4" />
                <span>Local LLM (Ollama)</span>
              </div>
              <div className="space-y-1.5 text-xs text-accent-soft font-mono">
                <p>Model: <span className="text-text-main font-semibold">{config.llm_model}</span></p>
                <p>Endpoint: <span className="text-text-main font-semibold">{config.ollama_base_url}</span></p>
                <p>Thinking Mode: <span className="text-emerald-400 font-bold">Enabled / Speed optimized</span></p>
              </div>
            </div>

            {/* Embeddings & Vector DB */}
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-inner">
              <div className="flex items-center gap-2.5 text-accent font-bold text-sm">
                <Database className="size-4" />
                <span>Embeddings & Vector Store</span>
              </div>
              <div className="space-y-1.5 text-xs text-accent-soft font-mono">
                <p>Embedder: <span className="text-text-main font-semibold">{config.embedding_model}</span></p>
                <p>Vector DB: <span className="text-text-main font-semibold">ChromaDB (Persistent)</span></p>
                <p>Indexed User Chunks: <span className="text-text-main font-semibold">{config.user_docs_count}</span></p>
                <p>Reference Chunks: <span className="text-text-main font-semibold">{config.reference_docs_count}</span></p>
              </div>
            </div>

            {/* Hardware & Mode */}
            <div className="md:col-span-2 p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-inner">
              <div className="flex items-center gap-3.5">
                <ShieldCheck className="size-7 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-sm font-extrabold text-text-main">100% Free & Open-Source Academic Suite</p>
                  <p className="text-xs text-accent-soft font-medium">No cloud APIs, no telemetry, runs entirely offline on local compute.</p>
                </div>
              </div>
              <span className="text-xs font-mono bg-slate-900 px-3.5 py-1.5 rounded-xl border border-slate-800 text-accent font-bold shadow-sm">
                {config.mode}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-center text-accent-soft">Failed to load system settings.</p>
        )}
      </div>
    </div>
  )
}
