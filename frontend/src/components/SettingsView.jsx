import React, { useState, useEffect } from 'react'
import { Settings, Cpu, Database, RefreshCw, ShieldCheck } from 'lucide-react'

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
    <div className="mx-auto max-w-5xl">
      <section data-scroll-reveal className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-800 text-accent">
              <Settings className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-text-main">System status</h2>
              <p className="mt-1 text-sm text-accent-soft">Local model, index, and storage details</p>
            </div>
          </div>
          <button
            onClick={fetchConfig}
            aria-label="Refresh system status"
            className="flex size-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-8">
            <div className="h-4 w-40 rounded bg-slate-800" />
            <div className="h-4 w-64 rounded bg-slate-800" />
          </div>
        ) : config ? (
          <div data-scroll-reveal className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* LLM Config */}
            <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-text-main">
                <Cpu className="size-4 text-accent" aria-hidden="true" />
                <span>Local LLM (Ollama)</span>
              </div>
              <div className="space-y-2 text-sm text-accent-soft">
                <p>Model <span className="font-medium text-text-main">{config.llm_model}</span></p>
                <p>Endpoint <span className="font-medium text-text-main">{config.ollama_base_url}</span></p>
                <p>Status <span className={`font-semibold ${config.ollama_status === 'ready' ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {config.ollama_status === 'ready' ? 'Ready' : config.ollama_status === 'model_missing' ? 'Model not installed' : 'Ollama offline'}
                </span></p>
                <p>Thinking mode <span className="font-medium text-text-main">Off for faster responses</span></p>
                {config.available_models?.length > 0 && (
                  <p>Installed models <span className="font-medium text-text-main">{config.available_models.join(', ')}</span></p>
                )}
              </div>
            </div>

            {/* Embeddings & Vector DB */}
            <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-text-main">
                <Database className="size-4 text-accent" aria-hidden="true" />
                <span>Embeddings & Vector Store</span>
              </div>
              <div className="space-y-2 text-sm text-accent-soft">
                <p>Embeddings <span className="font-medium text-text-main">{config.embedding_model}</span></p>
                <p>Vector store <span className="font-medium text-text-main">ChromaDB</span></p>
                <p>User document chunks <span className="font-medium tabular-nums text-text-main">{config.user_docs_count}</span></p>
                <p>Reference chunks <span className="font-medium tabular-nums text-text-main">{config.reference_docs_count}</span></p>
              </div>
            </div>

            {/* Hardware & Mode */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-5 sm:flex-row sm:items-center md:col-span-2">
              <div className="flex items-center gap-3.5">
                <ShieldCheck className="size-6 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-text-main">Local-first research tools</p>
                  <p className="mt-1 text-sm text-accent-soft">Document processing and chat use services installed on this computer.</p>
                </div>
              </div>
              <span className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300">
                {config.mode}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-center text-accent-soft">Failed to load system settings.</p>
        )}
      </section>
    </div>
  )
}
