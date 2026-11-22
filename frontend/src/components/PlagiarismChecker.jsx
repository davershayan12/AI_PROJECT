import React, { useState } from 'react'
import { ShieldAlert, AlertTriangle, CheckCircle, ExternalLink, RefreshCw, FileText, Sparkles, AlertCircle, Upload, CheckCircle2, Search, Zap } from 'lucide-react'

export default function PlagiarismChecker() {
  const [file, setFile] = useState(null)
  const [text, setText] = useState('')
  const [queriesStr, setQueriesStr] = useState('artificial intelligence, machine learning, transformer models')
  const [docId, setDocId] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)
  const [uploadedInfo, setUploadedInfo] = useState(null)

  const sampleTexts = [
    {
      name: "Sample 1: AI Research Passage",
      text: "Recent advancements in large language models and transformer architectures have revolutionized natural language processing. Self-attention mechanisms enable models to capture long-range dependencies efficiently across token sequences. However, concerns regarding factual accuracy, data privacy, and academic plagiarism necessitate robust verification tools.",
      queries: "transformer architectures, natural language processing"
    },
    {
      name: "Sample 2: RAG Systems Passage",
      text: "Retrieval-Augmented Generation (RAG) combines parametric memory of neural networks with non-parametric vector databases like ChromaDB. This hybrid approach significantly reduces hallucination rates in generative models and grounds responses in verified reference literature.",
      queries: "retrieval augmented generation, vector databases"
    }
  ]

  const loadSampleText = (sample) => {
    setText(sample.text)
    setQueriesStr(sample.queries)
    setDocId('')
    setFile(null)
    setUploadedInfo(null)
    setError(null)
    setReport(null)
  }

  const handleFileChange = async (e) => {
    if (e.target.files && e.target.files[0]) {
      const uploadedFile = e.target.files[0]
      setFile(uploadedFile)
      setError(null)
      setUploading(true)

      const formData = new FormData()
      formData.append('file', uploadedFile)

      try {
        const res = await fetch('/api/papers/upload', {
          method: 'POST',
          body: formData
        })

        if (!res.ok) {
          const errData = await res.json()
          throw new Error(errData.detail || 'Failed to process document')
        }

        const data = await res.json()
        setDocId(data.doc_id)
        setText(data.text || '')
        if (data.queries && data.queries.length > 0) {
          setQueriesStr(data.queries.join(', '))
        }
        setUploadedInfo(data)
      } catch (err) {
        setError(err.message || 'Failed to extract text from document')
      } finally {
        setUploading(false)
      }
    }
  }

  const handleCheck = async (e) => {
    e.preventDefault()
    if (!text.trim() && !docId) {
      setError('Please enter document text or upload a document to check.')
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
          doc_id: docId || undefined,
          text: text.trim() ? text : undefined,
          queries: queries.length > 0 ? queries : ['academic research', 'machine learning']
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
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      {/* Input Box */}
      <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 md:p-10 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
        <div className="absolute -top-32 -right-32 size-72 rounded-full bg-accent/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 size-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-accent shadow-inner ring-1 ring-accent/20">
              <ShieldAlert className="size-7" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-text-main">Plagiarism & Similarity Checker</h2>
              <p className="text-sm text-accent-soft mt-0.5">Verify document text against academic reference literature and analyze AI-written probability signals.</p>
            </div>
          </div>

          {/* Sample Loaders */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <span className="text-[11px] font-bold text-accent-soft uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="size-3.5 text-amber-400" />
              Quick Samples:
            </span>
            <div className="flex flex-wrap gap-2">
              {sampleTexts.map((st, idx) => (
                <button
                  key={idx}
                  onClick={() => loadSampleText(st)}
                  disabled={loading || uploading}
                  className="text-xs font-semibold bg-slate-950/80 hover:bg-slate-800 text-accent px-3 py-1.5 rounded-xl border border-slate-700/85 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  {st.name.split(':')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={handleCheck} className="space-y-6">
          {/* File Upload Dropzone */}
          <div className="border-2 border-dashed border-slate-700/80 hover:border-accent/80 rounded-2xl p-8 text-center bg-slate-950/50 backdrop-blur-sm transition-all relative group cursor-pointer shadow-inner">
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            <div className="flex flex-col items-center gap-3.5 pointer-events-none">
              <div className="size-16 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-xl">
                <Upload className="size-7" />
              </div>
              <div>
                <p className="text-base font-bold text-text-main">
                  {uploading ? 'Extracting document text & indexing...' : file ? `Loaded File: ${file.name}` : 'Upload Document (PDF, DOCX, TXT) for comprehensive check'}
                </p>
                <p className="text-xs text-accent-soft mt-1">Or paste text directly in the box below</p>
              </div>
            </div>
          </div>

          {uploadedInfo && (
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between text-xs shadow-inner">
              <div className="flex items-center gap-2.5 text-emerald-400 font-semibold">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Document successfully parsed ({uploadedInfo.chunk_count} chunks indexed, topic: "{uploadedInfo.title}")</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-accent-soft uppercase tracking-wider mb-2">
              Search Queries (Comma-separated for fetching reference corpus)
            </label>
            <input
              type="text"
              value={queriesStr}
              onChange={(e) => setQueriesStr(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-sm text-text-main focus:outline-none focus:border-accent transition-colors shadow-inner font-mono"
              placeholder="e.g. transformer models, quantum computing"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-accent-soft uppercase tracking-wider mb-2">
              Document Text / Abstract / Content to Check
            </label>
            <textarea
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-text-main focus:outline-none focus:border-accent font-sans leading-relaxed transition-colors shadow-inner"
              placeholder="Paste your paper abstract, introduction, or text passages here..."
            />
          </div>

          <button
            type="submit"
            disabled={loading || uploading || (!text.trim() && !docId)}
            className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-accent to-sky-400 text-slate-950 font-extrabold hover:opacity-95 transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer shadow-xl shadow-accent/25 text-sm"
          >
            {loading ? (
              <>
                <RefreshCw className="size-5 animate-spin" />
                <span>Fetching corpus, checking exact & paraphrase similarity...</span>
              </>
            ) : (
              <>
                <Sparkles className="size-5" />
                <span>Run Comprehensive Similarity & Plagiarism Report</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-6 p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 flex items-center gap-3">
            <AlertCircle className="size-5 text-red-400 shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}
      </div>

      {/* Report Section */}
      {report && (
        <div className="space-y-8 animate-fade-in">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Similarity Score Card */}
            <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl flex items-center justify-between backdrop-blur-xl">
              <div>
                <p className="text-xs font-bold text-accent-soft uppercase tracking-wider mb-1">Overall Similarity Score</p>
                <p className="text-4xl font-extrabold text-text-main">{report.overall_similarity}%</p>
                <p className="text-xs text-accent-soft mt-1.5 font-medium">Checked {report.total_chunks_checked} document chunks against reference corpus</p>
              </div>
              <div className={`size-24 rounded-2xl border-4 flex items-center justify-center text-2xl font-extrabold shadow-inner ${
                report.overall_similarity > 40 ? 'border-accent text-accent bg-accent/10' : 'border-emerald-400 text-emerald-400 bg-emerald-400/10'
              }`}>
                {report.overall_similarity}%
              </div>
            </div>

            {/* AI Indicator Card */}
            <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl space-y-3 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-accent-soft uppercase tracking-wider">AI-Written Signal Analysis</p>
                <span className={`text-xs px-3.5 py-1.5 rounded-full font-extrabold shadow-sm ${
                  report.ai_indicator.label === 'High' ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-emerald-400/20 text-emerald-400 border border-emerald-400/40'
                }`}>
                  {report.ai_indicator.label} Probability ({Math.round(report.ai_indicator.score * 100)}%)
                </span>
              </div>
              <p className="text-xs text-accent-soft italic leading-relaxed pt-2">
                {report.ai_indicator.disclaimer}
              </p>
            </div>
          </div>

          {/* Flagged Passages & Sources */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Flagged Chunks */}
            <div className="lg:col-span-2 rounded-3xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl space-y-6 backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <h3 className="text-lg font-bold text-text-main flex items-center gap-3">
                  <FileText className="size-5 text-accent" />
                  <span>Flagged Passages ({report.flagged_chunks.length})</span>
                </h3>
              </div>

              {report.flagged_chunks.length === 0 ? (
                <div className="p-12 text-center text-accent-soft text-sm space-y-3">
                  <CheckCircle className="size-12 text-emerald-400 mx-auto" />
                  <p className="font-bold text-text-main text-base">No high-similarity passages detected</p>
                  <p className="text-xs">Your provided document text appears fully original against the fetched reference corpus.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {report.flagged_chunks.map((item, idx) => (
                    <div key={idx} className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-inner">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className={`text-xs px-3 py-1 rounded-xl font-mono uppercase font-bold shadow-sm ${
                          item.match_type === 'exact' ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-accent/20 text-accent border border-accent/40'
                        }`}>
                          {item.match_type} match ({Math.round(item.score * 100)}%)
                        </span>
                        <span className="text-xs text-accent-soft truncate max-w-[280px] font-semibold">
                          Source: {item.source?.title}
                        </span>
                      </div>
                      <p className="text-xs text-text-main font-mono bg-slate-900 p-4 rounded-xl border border-slate-800 leading-relaxed shadow-sm">
                        "{item.text}"
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sources Sidebar */}
            <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl space-y-6 h-fit backdrop-blur-xl">
              <h3 className="text-lg font-bold text-text-main border-b border-slate-800 pb-4">
                Matched Sources ({report.sources.length})
              </h3>

              {report.sources.length === 0 ? (
                <p className="text-xs text-accent-soft">No matching reference sources recorded.</p>
              ) : (
                <div className="space-y-4">
                  {report.sources.map((src, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 shadow-inner">
                      <p className="text-xs font-bold text-text-main leading-snug">{src.title}</p>
                      {src.url && (
                        <div className="pt-1">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-accent hover:underline"
                          >
                            <span>Reference Link</span>
                            <ExternalLink className="size-3.5" />
                          </a>
                        </div>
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
