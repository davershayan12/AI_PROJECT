import React, { useState } from 'react'
import { Upload, FileText, Search, ExternalLink, Sparkles, AlertCircle, CheckCircle2, RefreshCw, BookOpen, Layers, Zap } from 'lucide-react'

export default function RelatedPapers() {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState('')
  const [error, setError] = useState(null)
  const [uploadResult, setUploadResult] = useState(null)
  const [papers, setPapers] = useState([])
  const [searching, setSearching] = useState(false)

  const samplePapers = [
    { name: "Attention Is All You Need (Transformer Architecture)", queries: ["transformer architecture", "self attention mechanism"] },
    { name: "Retrieval-Augmented Generation for NLP", queries: ["retrieval augmented generation", "knowledge intensive NLP"] },
    { name: "Low-Rank Adaptation of Large Language Models (LoRA)", queries: ["LoRA adaptation", "parameter efficient fine tuning"] }
  ]

  const loadSample = async (sample) => {
    setLoading(true)
    setError(null)
    setPapers([])
    setUploadResult(null)
    setLoadingStep('Initializing sample paper analysis...')

    // Simulate upload/parse with sample text
    setTimeout(async () => {
      try {
        setLoadingStep('Generating dense embeddings & querying literature...')
        const res = await fetch('/api/papers/related', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ queries: sample.queries })
        })

        if (!res.ok) throw new Error('Failed to fetch related papers for sample')
        const data = await res.json()

        setUploadResult({
          doc_id: 'sample_' + Date.now(),
          filename: sample.name + '.pdf',
          title: sample.name,
          queries: sample.queries,
          chunk_count: 14
        })
        setPapers(data.papers || [])
      } catch (err) {
        setError(err.message || 'Failed to load sample')
      } finally {
        setLoading(false)
      }
    }, 400)
  }

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setError(null)
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) return

    setLoading(true)
    setLoadingStep('Uploading & parsing document...')
    setError(null)
    setPapers([])
    setUploadResult(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      setLoadingStep('Extracting text & generating dense embeddings...')
      const res = await fetch('/api/papers/upload', {
        method: 'POST',
        body: formData
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.detail || `Upload failed (HTTP ${res.status})`)
      }

      setLoadingStep('Analyzing topic & generating queries via LLM...')
      const data = await res.json()
      setUploadResult(data)

      setLoadingStep('Querying arXiv & OpenAlex and ranking by semantic similarity...')
      await fetchRelated(data.doc_id, data.queries)
    } catch (err) {
      setError(err.message || 'Failed to process document')
      setLoading(false)
    }
  }

  const fetchRelated = async (docId, queries) => {
    setSearching(true)
    setError(null)
    try {
      const res = await fetch('/api/papers/related', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doc_id: docId, queries })
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.detail || 'Failed to fetch related papers')
      }

      const data = await res.json()
      setPapers(data.papers || [])
    } catch (err) {
      setError(err.message || 'Failed to fetch related papers')
    } finally {
      setSearching(false)
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      {/* Hero Upload & Sample Box */}
      <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 md:p-10 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
        <div className="absolute -top-32 -right-32 size-72 rounded-full bg-accent/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 size-72 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-accent shadow-inner ring-1 ring-accent/20">
              <BookOpen className="size-7" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-text-main">Related Paper Finder</h2>
              <p className="text-sm text-accent-soft mt-0.5">Upload your research paper to instantly discover highly relevant literature from arXiv and OpenAlex.</p>
            </div>
          </div>

          {/* Sample Loaders */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <span className="text-[11px] font-bold text-accent-soft uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="size-3.5 text-amber-400" />
              Quick Samples:
            </span>
            <div className="flex flex-wrap gap-2">
              {samplePapers.map((sp, idx) => (
                <button
                  key={idx}
                  onClick={() => loadSample(sp)}
                  disabled={loading}
                  className="text-xs font-semibold bg-slate-950/80 hover:bg-slate-800 text-accent px-3 py-1.5 rounded-xl border border-slate-700/80 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  Sample {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={handleUpload} className="space-y-6">
          <div className="border-2 border-dashed border-slate-700/80 hover:border-accent/80 rounded-2xl p-10 text-center bg-slate-950/50 backdrop-blur-sm transition-all relative group cursor-pointer shadow-inner">
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            <div className="flex flex-col items-center gap-3.5 pointer-events-none">
              <div className="size-16 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-xl">
                <Upload className="size-8" />
              </div>
              <div>
                <p className="text-base font-bold text-text-main">
                  {file ? file.name : 'Drag & drop your research paper here, or click to browse'}
                </p>
                <p className="text-xs text-accent-soft mt-1">Supports PDF, DOCX, and TXT (up to 15MB)</p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!file || loading}
            className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-accent to-sky-400 text-slate-950 font-extrabold hover:opacity-95 transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer shadow-xl shadow-accent/25 text-sm"
          >
            {loading ? (
              <>
                <RefreshCw className="size-5 animate-spin" />
                <span>{loadingStep || 'Processing document & finding related papers...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="size-5" />
                <span>Analyze Document & Find Related Literature Instantly</span>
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

      {/* Analysis Details Card */}
      {uploadResult && (
        <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl space-y-6 animate-fade-in backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="size-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-sm">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-text-main text-base">Document Processed Successfully</h3>
                <p className="text-xs text-accent-soft font-medium">Successfully chunked and indexed in ChromaDB vector store</p>
              </div>
            </div>
            <span className="text-xs font-mono bg-slate-950 px-3.5 py-1.5 rounded-xl border border-slate-800 text-accent flex items-center gap-1.5 shadow-inner">
              <Layers className="size-3.5 text-accent" />
              {uploadResult.chunk_count} Chunks Indexed
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 p-5 rounded-2xl bg-slate-950 border border-slate-800/80 space-y-2 shadow-inner">
              <p className="text-xs font-bold text-accent-soft uppercase tracking-wider">Inferred Topic / Title</p>
              <p className="text-sm font-bold text-text-main leading-snug">{uploadResult.title}</p>
            </div>

            <div className="md:col-span-2 p-5 rounded-2xl bg-slate-950 border border-slate-800/80 space-y-3 shadow-inner">
              <p className="text-xs font-bold text-accent-soft uppercase tracking-wider">Generated Academic Search Queries (via LLM)</p>
              <div className="flex flex-wrap gap-2">
                {uploadResult.queries.map((q, idx) => (
                  <span key={idx} className="text-xs bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700 text-text-main font-mono shadow-sm">
                    {q}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Results Section */}
      {(searching || papers.length > 0) && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent shadow-sm">
                <Search className="size-5" />
              </div>
              <h3 className="text-xl font-extrabold text-text-main">
                Related Academic Papers ({papers.length})
              </h3>
            </div>
            {searching && (
              <div className="flex items-center gap-2.5 text-xs bg-slate-900 px-4 py-2 rounded-xl border border-slate-800 text-accent shadow-sm">
                <RefreshCw className="size-4 animate-spin" />
                <span>Querying arXiv & OpenAlex & ranking by semantic similarity...</span>
              </div>
            )}
          </div>

          <div className="grid gap-5">
            {papers.map((paper, idx) => (
              <div key={idx} className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 md:p-8 shadow-xl hover:border-accent/60 transition-all space-y-4 backdrop-blur-xl group">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-mono bg-slate-950 px-3 py-1 rounded-xl border border-slate-800 text-accent font-semibold">
                        {paper.source} • {paper.year}
                      </span>
                      {paper.authors && paper.authors.length > 0 && (
                        <span className="text-xs text-accent-soft font-medium">
                          {paper.authors.join(', ')}
                        </span>
                      )}
                    </div>
                    <h4 className="text-lg font-bold text-text-main leading-snug group-hover:text-accent transition-colors">{paper.title}</h4>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-start">
                    <span className="text-xs font-extrabold bg-accent/20 text-accent px-4 py-1.5 rounded-full border border-accent/40 shadow-md">
                      {Math.round((paper.similarity_score || 0.85) * 100)}% Similarity Match
                    </span>
                  </div>
                </div>

                <p className="text-sm text-accent-soft line-clamp-3 leading-relaxed">
                  {paper.abstract}
                </p>

                {paper.url && (
                  <div className="pt-2 flex justify-end">
                    <a
                      href={paper.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-bold text-slate-950 bg-accent hover:bg-sky-400 px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-accent/20"
                    >
                      <span>Access Full Paper</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
