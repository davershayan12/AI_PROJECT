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
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="rounded-xl bg-surface border border-brand p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 size-48 rounded-full bg-accent/10 blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between border-b border-brand/40 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-base border border-brand flex items-center justify-center text-accent">
              <Settings className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-text-main">System Settings & Status</h2>
              <p className="text-xs text-accent-soft">Local-first configuration and vector store metrics</p>
            </div>
          </div>
          <button
            onClick={fetchConfig}
            className="p-2 rounded-lg bg-base border border-brand text-accent hover:border-accent transition-colors cursor-pointer"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-accent-soft">
            <RefreshCw className="size-6 animate-spin mx-auto mb-2 text-accent" />
            Loading system status...
          </div>
        ) : config ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* LLM Config */}
            <div className="p-6 rounded-xl bg-base border border-brand/60 space-y-3">
              <div className="flex items-center gap-2 text-accent font-semibold text-sm">
                <Cpu className="size-4" />
                <span>Local LLM (Ollama)</span>
              </div>
              <div className="space-y-1 text-xs text-accent-soft font-mono">
                <p>Model: <span className="text-text-main">{config.llm_model}</span></p>
                <p>Endpoint: <span className="text-text-main">{config.ollama_base_url}</span></p>
                <p>Thinking Mode: <span className="text-emerald-400">Disabled (Speed optimized)</span></p>
              </div>
            </div>

            {/* Embeddings & Vector DB */}
            <div className="p-6 rounded-xl bg-base border border-brand/60 space-y-3">
              <div className="flex items-center gap-2 text-accent font-semibold text-sm">
                <Database className="size-4" />
                <span>Embeddings & Vector Store</span>
              </div>
              <div className="space-y-1 text-xs text-accent-soft font-mono">
                <p>Embedder: <span className="text-text-main">{config.embedding_model}</span></p>
                <p>Vector DB: <span className="text-text-main">ChromaDB (Persistent)</span></p>
                <p>Indexed User Chunks: <span className="text-text-main">{config.user_docs_count}</span></p>
                <p>Reference Chunks: <span className="text-text-main">{config.reference_docs_count}</span></p>
              </div>
            </div>

            {/* Hardware & Mode */}
            <div className="md:col-span-2 p-6 rounded-xl bg-base border border-brand/60 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-6 text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold text-text-main">100% Free & Open-Source</p>
                  <p className="text-xs text-accent-soft">No cloud APIs, no telemetry, runs entirely offline on laptop CPU.</p>
                </div>
              </div>
              <span className="text-xs font-mono bg-surface px-3 py-1 rounded border border-brand text-accent-soft">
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
