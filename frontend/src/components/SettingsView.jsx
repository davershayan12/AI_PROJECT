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
    <div className="ws-page">
      <header className="ws-page-head">
        <div>
          <p className="ws-eyebrow">Local system</p>
          <h1 className="ws-title">System status</h1>
          <p className="ws-lede">The model, the index and the storage this workspace uses. Nothing is sent to a cloud service.</p>
        </div>
        <button type="button" onClick={fetchConfig} aria-label="Refresh system status" className="ws-btn">
          <RefreshCw size={14} className={loading ? 'ws-spin' : undefined} aria-hidden="true" />
          Refresh
        </button>
      </header>

      {loading ? (
        <div className="ws-grid-2" aria-hidden="true">
          <div className="ws-card ws-skeleton"><span /><span /><span /></div>
          <div className="ws-card ws-skeleton"><span /><span /><span /></div>
        </div>
      ) : config ? (
        <div className="ws-grid-2">
          <section className="ws-card" aria-label="Local LLM">
            <h2 className="ws-card__head"><Cpu size={14} aria-hidden="true" />Local LLM (Ollama)</h2>
            <dl className="ws-kv">
              <div className="ws-kv__row"><dt>Model</dt><dd>{config.llm_model}</dd></div>
              <div className="ws-kv__row"><dt>Endpoint</dt><dd>{config.ollama_base_url}</dd></div>
              <div className="ws-kv__row">
                <dt>Status</dt>
                <dd>
                  <span className={config.ollama_status === 'ready' ? 'ws-chip ws-chip--dot ws-chip--ok' : 'ws-chip ws-chip--dot ws-chip--warn'}>
                    {config.ollama_status === 'ready' ? 'Ready' : config.ollama_status === 'model_missing' ? 'Model not installed' : 'Offline'}
                  </span>
                </dd>
              </div>
              <div className="ws-kv__row"><dt>Thinking mode</dt><dd>Off</dd></div>
              {config.available_models?.length > 0 && (
                <div className="ws-kv__row"><dt>Installed</dt><dd>{config.available_models.join(', ')}</dd></div>
              )}
            </dl>
          </section>

          <section className="ws-card" aria-label="Embeddings and vector store">
            <h2 className="ws-card__head"><Database size={14} aria-hidden="true" />Embeddings & vector store</h2>
            <dl className="ws-kv">
              <div className="ws-kv__row"><dt>Model</dt><dd>{config.embedding_model}</dd></div>
              <div className="ws-kv__row"><dt>Store</dt><dd>ChromaDB</dd></div>
              <div className="ws-kv__row"><dt>Document chunks</dt><dd>{config.user_docs_count}</dd></div>
              <div className="ws-kv__row"><dt>Reference chunks</dt><dd>{config.reference_docs_count}</dd></div>
            </dl>
          </section>

          <section className="ws-local-first ws-card" aria-label="Privacy">
            <div className="ws-inline">
              <ShieldCheck size={16} aria-hidden="true" className="ws-local-first__icon" />
              <div>
                <p className="ws-local-first__title">Local-first by design</p>
                <p className="ws-hint">Document processing and chat use services installed on this computer.</p>
              </div>
            </div>
            <span className="ws-chip">{config.mode}</span>
          </section>
        </div>
      ) : (
        <div className="ws-empty" role="alert">
          <span className="ws-empty__icon"><Settings size={17} aria-hidden="true" /></span>
          <h3>Could not load system status</h3>
          <p>Start the backend on port 8000, then refresh.</p>
          <button type="button" onClick={fetchConfig} className="ws-btn">Try again</button>
        </div>
      )}
    </div>
  )
}
