import React, { useState, useEffect } from 'react'
import { Upload, FileText, Search, ExternalLink, Sparkles, AlertCircle, CheckCircle2, RefreshCw, BookOpen, Layers, Zap } from 'lucide-react'

export default function RelatedPapers({ sharedDoc, setSharedDoc }) {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState('')
  const [error, setError] = useState(null)
  const [uploadResult, setUploadResult] = useState(sharedDoc || null)
  const [papers, setPapers] = useState([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (sharedDoc && !uploadResult) {
      setUploadResult(sharedDoc)
      fetchRelated(sharedDoc.doc_id, sharedDoc.queries)
    }
  }, [sharedDoc])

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

        const docObj = {
          doc_id: 'sample_' + Date.now(),
          filename: sample.name + '.pdf',
          title: sample.name,
          queries: sample.queries,
          chunk_count: 14
        }
        setUploadResult(docObj)
        if (setSharedDoc) setSharedDoc(docObj)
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
      if (setSharedDoc) setSharedDoc(data)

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
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Hero Upload & Sample Box */}
      <section data-scroll-reveal className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <div className="mb-7 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-accent">
              <BookOpen className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-accent">Literature discovery</p>
              <h2 className="text-2xl font-bold text-text-main">Find related research</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-accent-soft">Upload a paper to find related work from arXiv and OpenAlex, ranked by relevance to your document.</p>
            </div>
          </div>

          {/* Sample Loaders */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <span className="text-sm font-medium text-accent-soft flex items-center gap-1.5">
              <Zap className="size-4" aria-hidden="true" />
              Try a sample
            </span>
            <div className="flex flex-wrap gap-2">
              {samplePapers.map((sp, idx) => (
                <button
                  key={idx}
                  onClick={() => loadSample(sp)}
                  disabled={loading}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  Sample {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={handleUpload} className="space-y-6">
          <div className="group relative cursor-pointer rounded-xl border border-dashed border-slate-600 bg-slate-950 px-5 py-9 text-center hover:border-accent focus-within:border-accent">
            <input
              type="file"
              aria-label="Choose a research paper"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 z-10 size-full cursor-pointer opacity-0"
            />
            <div className="pointer-events-none flex flex-col items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-xl bg-slate-800 text-accent">
                <Upload className="size-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-base font-semibold text-text-main">
                  {file ? file.name : sharedDoc ? `Active Document: ${sharedDoc.filename || sharedDoc.title}` : 'Drag & drop your research paper here, or click to browse'}
                </p>
                <p className="mt-1 text-sm text-accent-soft">PDF, DOCX or TXT · up to 15 MB</p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!file || loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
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
      </section>

      {/* Analysis Details Card */}
      {uploadResult && (
        <section data-scroll-reveal className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-300">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-text-main">Paper ready to use</h3>
                <p className="text-sm text-accent-soft">This document is indexed for paper search, similarity checks, and chat.</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-1.5 text-sm font-medium tabular-nums text-slate-200">
              <Layers className="size-3.5 text-accent" />
              {uploadResult.chunk_count} text chunks
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-5 md:col-span-1">
              <p className="text-sm font-medium text-accent-soft">Paper topic</p>
              <p className="text-base font-semibold leading-snug text-text-main">{uploadResult.title}</p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-5 md:col-span-2">
              <p className="text-sm font-medium text-accent-soft">Search terms</p>
              <div className="flex flex-wrap gap-2">
                {uploadResult.queries.map((q, idx) => (
                  <span key={idx} className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-200">
                    {q}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Results Section */}
      {(searching || papers.length > 0) && (
        <section data-scroll-reveal className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-slate-800 text-accent">
                <Search className="size-5" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-semibold text-text-main">
                Related papers <span className="text-base font-normal tabular-nums text-accent-soft">({papers.length})</span>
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
              <article data-scroll-reveal style={{ '--scroll-delay': `${Math.min(idx, 4) * 55}ms` }} key={idx} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium tabular-nums text-accent">
                        {paper.source} • {paper.year}
                      </span>
                      {paper.authors && paper.authors.length > 0 && (
                        <span className="text-xs text-accent-soft font-medium">
                          {paper.authors.join(', ')}
                        </span>
                      )}
                    </div>
                    <h4 className="text-lg font-semibold leading-snug text-text-main">{paper.title}</h4>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-start">
                    <span className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold tabular-nums text-accent">
                      {Math.round((paper.similarity_score || 0) * 100)}% relevance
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
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
                    >
                      <span>Access Full Paper</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {uploadResult && !searching && papers.length === 0 && !error && (
        <section data-scroll-reveal role="status" className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h3 className="text-base font-semibold text-text-main">No related papers found</h3>
          <p className="mt-2 text-sm text-accent-soft">Try one of the sample searches or choose a different paper above.</p>
        </section>
      )}
    </div>
  )
}
