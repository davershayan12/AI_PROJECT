import React, { useState } from 'react'
import { ShieldAlert, AlertTriangle, CheckCircle, ExternalLink, RefreshCw, FileText, Sparkles, AlertCircle } from 'lucide-react'

export default function PlagiarismChecker() {
  const [text, setText] = useState('')
  const [queriesStr, setQueriesStr] = useState('artificial intelligence, machine learning')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)

  const handleCheck = async (e) => {
    e.preventDefault()
    if (!text.trim()) {
      setError('Please enter document text to check.')
      return
    }

    setLoading(true)
    setError(null)
    setReport(null)

    const queries = queriesStr.split(',').map(q => q.trim()).filter(Boolean)

    try {
      const res = await fetch('/api/plagiarism/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doc_id: 'doc-user-' + Date.now(),
          text,
          queries: queries.length > 0 ? queries : ['academic research']
        })
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.detail || `Check failed (HTTP ${res.status})`)
      }

      const data = await res.json()
      setReport(data)
    } catch (err) {
      setError(err.message || 'Failed to complete plagiarism check')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Input Box */}
      <div className="rounded-xl bg-surface border border-brand p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 size-48 rounded-full bg-accent/10 blur-3xl pointer-events-none" />

        <div className="flex items-center gap-3 mb-4">
          <div className="size-10 rounded-lg bg-base border border-brand flex items-center justify-center text-accent">
            <ShieldAlert className="size-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-text-main">Plagiarism & Similarity Checker</h2>
            <p className="text-xs text-accent-soft">Paste document text below to verify similarity against academic reference literature and check AI-written probability signals.</p>
          </div>
        </div>

        <form onSubmit={handleCheck} className="space-y-6 mt-6">
          <div>
            <label className="block text-xs font-medium text-accent-soft uppercase tracking-wider mb-2">
              Search Queries (Comma separated, used to fetch reference corpus)
            </label>
            <input
              type="text"
              value={queriesStr}
              onChange={(e) => setQueriesStr(e.target.value)}
              className="w-full bg-base border border-brand/60 rounded-lg p-3 text-sm text-text-main focus:outline-none focus:border-accent"
              placeholder="e.g. transformer models, quantum computing"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-accent-soft uppercase tracking-wider mb-2">
              Document Text / Abstract
            </label>
            <textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full bg-base border border-brand/60 rounded-lg p-4 text-sm text-text-main focus:outline-none focus:border-accent font-sans leading-relaxed"
              placeholder="Paste your paper abstract, introduction, or paragraphs here..."
            />
          </div>

          <button
            type="submit"
            disabled={loading || !text.trim()}
            className="w-full py-3 px-4 rounded-lg bg-accent text-base font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-accent/20"
          >
            {loading ? (
              <>
                <RefreshCw className="size-4 animate-spin" />
                <span>Checking corpus & computing similarity...</span>
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                <span>Run Similarity & Plagiarism Report</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-4 rounded-lg bg-base border border-brand text-accent-soft flex items-center gap-3">
            <AlertCircle className="size-5 text-accent shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}
      </div>

      {/* Report Section */}
      {report && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Similarity Score Card */}
            <div className="rounded-xl bg-surface border border-brand p-6 shadow-xl flex items-center justify-between">
              <div>
                <p className="text-xs text-accent-soft uppercase tracking-wider mb-1">Overall Similarity</p>
                <p className="text-3xl font-bold text-text-main">{report.overall_similarity}%</p>
                <p className="text-xs text-accent-soft mt-1">Checked {report.total_chunks_checked} document chunks</p>
              </div>
              <div className={`size-16 rounded-full border-4 flex items-center justify-center text-lg font-bold ${
                report.overall_similarity > 40 ? 'border-accent text-accent bg-accent/10' : 'border-emerald-400 text-emerald-400 bg-emerald-400/10'
              }`}>
                {report.overall_similarity}%
              </div>
            </div>

            {/* AI Indicator Card */}
            <div className="rounded-xl bg-surface border border-brand p-6 shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs text-accent-soft uppercase tracking-wider">AI-Written Signal</p>
                <span className={`text-xs px-2.5 py-0.5 rounded font-medium ${
                  report.ai_indicator.label === 'High' ? 'bg-accent/20 text-accent border border-accent/40' : 'bg-emerald-400/20 text-emerald-400 border border-emerald-400/40'
                }`}>
                  {report.ai_indicator.label} Probability ({Math.round(report.ai_indicator.score * 100)}%)
                </span>
              </div>
              <p className="text-xs text-accent-soft italic leading-relaxed pt-1">
                {report.ai_indicator.disclaimer}
              </p>
            </div>
          </div>

          {/* Flagged Passages & Sources */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Flagged Chunks */}
            <div className="lg:col-span-2 rounded-xl bg-surface border border-brand p-6 shadow-xl space-y-4">
              <h3 className="text-base font-bold text-text-main flex items-center gap-2 border-b border-brand/30 pb-3">
                <FileText className="size-5 text-accent" />
                <span>Flagged Passages ({report.flagged_chunks.length})</span>
              </h3>

              {report.flagged_chunks.length === 0 ? (
                <div className="p-8 text-center text-accent-soft text-sm">
                  <CheckCircle className="size-8 text-emerald-400 mx-auto mb-2" />
                  No high-similarity passages detected. Your text appears original against the reference corpus.
                </div>
              ) : (
                <div className="space-y-4">
                  {report.flagged_chunks.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-lg bg-base border border-brand/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className={`text-xs px-2.5 py-0.5 rounded font-mono uppercase ${
                          item.match_type === 'exact' ? 'bg-accent text-base font-bold' : 'bg-surface text-accent-soft border border-brand'
                        }`}>
                          {item.match_type} match ({Math.round(item.score * 100)}%)
                        </span>
                        <span className="text-xs text-accent-soft truncate max-w-[200px]">
                          Source: {item.source?.title}
                        </span>
                      </div>
                      <p className="text-xs text-text-main font-mono bg-surface p-3 rounded border border-brand/40">
                        "{item.text}"
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sources Sidebar */}
            <div className="rounded-xl bg-surface border border-brand p-6 shadow-xl space-y-4">
              <h3 className="text-base font-bold text-text-main border-b border-brand/30 pb-3">
                Matched Sources ({report.sources.length})
              </h3>

              {report.sources.length === 0 ? (
                <p className="text-xs text-accent-soft">No reference sources matched.</p>
              ) : (
                <div className="space-y-3">
                  {report.sources.map((src, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-base border border-brand/50 space-y-1">
                      <p className="text-xs font-semibold text-text-main leading-snug">{src.title}</p>
                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-accent hover:underline pt-1"
                        >
                          <span>Reference Link</span>
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
