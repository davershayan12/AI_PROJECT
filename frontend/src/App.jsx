import React, { useState, useEffect } from 'react'
import { Activity, CheckCircle2, AlertCircle, RefreshCw, Cpu, Database } from 'lucide-react'

export default function App() {
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const checkHealth = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/health')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setHealth(data)
    } catch (err) {
      setError(err.message || 'Failed to connect to backend')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkHealth()
  }, [])

  return (
    <div className="min-h-dvh bg-base text-text-main flex flex-col justify-between p-6 md:p-12">
      {/* Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between border-b border-brand/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-surface border border-brand flex items-center justify-center text-accent shadow-lg">
            <Activity className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-text-main">ResearchRadar</h1>
            <p className="text-xs text-accent-soft">Phase 0 Foundation & Setup</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs bg-surface px-3 py-1.5 rounded-full border border-brand/50 text-accent-soft">
          <Cpu className="size-3.5 text-accent" />
          <span>Local CPU Mode</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-xl mx-auto w-full my-auto py-12">
        <div className="rounded-xl bg-surface border border-brand p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle accent glow */}
          <div className="absolute -top-24 -right-24 size-48 rounded-full bg-accent/10 blur-3xl pointer-events-none" />

          <h2 className="text-2xl font-semibold mb-2 text-text-main">System Health</h2>
          <p className="text-sm text-accent-soft mb-8">
            Proving local FastAPI backend, Ollama LLM, and MiniLM embeddings connection.
          </p>

          <div className="rounded-lg bg-base border border-brand/60 p-6 flex flex-col items-center justify-center min-h-[140px] text-center mb-8">
            {loading && (
              <div className="flex flex-col items-center gap-3 text-accent-soft">
                <RefreshCw className="size-6 animate-spin text-accent" />
                <p className="text-sm">Connecting to backend...</p>
              </div>
            )}

            {!loading && error && (
              <div className="flex flex-col items-center gap-2 text-accent-soft">
                <AlertCircle className="size-8 text-accent" />
                <p className="font-medium text-text-main">Connection Error</p>
                <p className="text-xs text-accent-soft max-w-xs">{error}</p>
                <p className="text-xs text-brand mt-1">Make sure FastAPI is running on port 8000.</p>
              </div>
            )}

            {!loading && health && (
              <div className="flex flex-col items-center gap-2">
                <CheckCircle2 className="size-8 text-emerald-400" />
                <p className="text-lg font-medium text-text-main">Backend Online</p>
                <div className="inline-flex items-center gap-2 bg-surface px-3 py-1 rounded text-xs font-mono text-accent-soft border border-brand">
                  <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                  status: {health.status}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={checkHealth}
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg bg-accent text-base font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-accent/20"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Check Status Again</span>
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-accent-soft border-t border-brand/30 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p>100% Open Source • Local-First • CPU Laptop Friendly</p>
        <div className="flex items-center gap-2">
          <Database className="size-3.5 text-accent" />
          <span>Qwen3:4b + MiniLM + ChromaDB</span>
        </div>
      </footer>
    </div>
  )
}
