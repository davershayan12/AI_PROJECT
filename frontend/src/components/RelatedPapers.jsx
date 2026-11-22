import React, { useState } from 'react'
import { Upload, FileText, Search, ExternalLink, Sparkles, AlertCircle, CheckCircle2, RefreshCw, BookOpen } from 'lucide-react'

export default function RelatedPapers() {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState('')
  const [error, setError] = useState(null)
  const [uploadResult, setUploadResult] = useState(null)
  const [papers, setPapers] = useState([])
  const [searching, setSearching] = useState(false)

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
    setLoadingStep('Uploading and parsing document...')
    setError(null)
    setPapers([])
    setUploadResult(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      setLoadingStep('Extracting text & generating embeddings...')
      const res = await fetch('/api/papers/upload', {
        method: 'POST',
        body: formData
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.detail || `Upload failed (HTTP ${res.status})`)
      }

      setLoadingStep('Asking Qwen LLM for search queries...')
      const data = await res.json()
      setUploadResult(data)
      setLoading(false)

      // Automatically fetch related papers
      fetchRelated(data.doc_id, data.queries)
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
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Hero / Upload Box */}
      <div className="rounded-xl bg-surface border border-brand p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 size-48 rounded-full bg-accent/10 blur-3xl pointer-events-none" />

        <div className="flex items-center gap-3 mb-4">
          <div className="size-10 rounded-lg bg-base border border-brand flex items-center justify-center text-accent">
            <BookOpen className="size-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-text-main">Related Paper Finder</h2>
            <p className="text-xs text-accent-soft">Upload your research paper (PDF, DOCX, TXT) to discover relevant academic literature.</p>
          </div>
        </div>

        <form onSubmit={handleUpload} className="space-y-6 mt-6">
          <div className="border-2 border-dashed border-brand/60 rounded-xl p-8 text-center bg-base/50 hover:border-accent transition-colors relative">
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="flex flex-col items-center gap-3 pointer-events-none">
              <div className="size-12 rounded-full bg-surface border border-brand flex items-center justify-center text-accent">
                <Upload className="size-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-text-main">
                  {file ? file.name : 'Drag & drop your paper here, or click to browse'}
                </p>
                <p className="text-xs text-accent-soft mt-1">Supports PDF, DOCX, and TXT up to 10MB</p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!file || loading}
            className="w-full py-3 px-4 rounded-lg bg-accent text-base font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-accent/20"
          >
            {loading ? (
              <>
                <RefreshCw className="size-4 animate-spin" />
                <span>{loadingStep}</span>
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                <span>Upload & Find Related Papers</span>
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

      {/* Analysis Details */}
      {uploadResult && (
        <div className="rounded-xl bg-surface border border-brand p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-brand/30 pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-400" />
              <h3 className="font-semibold text-text-main">Document Analyzed Successfully</h3>
            </div>
            <span className="text-xs bg-base px-3 py-1 rounded border border-brand text-accent-soft">
              {uploadResult.chunk_count} Chunks Indexed
            </span>
          </div>

          <div>
            <p className="text-xs text-accent-soft uppercase tracking-wider mb-1">Inferred Title / Topic</p>
            <p className="text-lg font-medium text-text-main">{uploadResult.title}</p>
          </div>

          <div>
            <p className="text-xs text-accent-soft uppercase tracking-wider mb-2">Generated Academic Search Queries (via Qwen)</p>
            <div className="flex flex-wrap gap-2">
              {uploadResult.queries.map((q, idx) => (
                <span key={idx} className="text-xs bg-base px-3 py-1.5 rounded-lg border border-brand/60 text-text-main font-mono">
                  {q}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Results Section */}
      {(searching || papers.length > 0) && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-text-main flex items-center gap-2">
              <Search className="size-5 text-accent" />
              <span>Related Academic Papers ({papers.length})</span>
            </h3>
            {searching && (
              <div className="flex items-center gap-2 text-xs text-accent-soft">
                <RefreshCw className="size-4 animate-spin text-accent" />
                <span>Querying arXiv & OpenAlex and ranking by similarity...</span>
              </div>
            )}
          </div>

          <div className="grid gap-4">
            {papers.map((paper, idx) => (
              <div key={idx} className="rounded-xl bg-surface border border-brand/60 p-6 shadow-lg hover:border-brand transition-colors space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-block text-xs font-mono bg-base px-2.5 py-0.5 rounded border border-brand text-accent-soft mb-2">
                      {paper.source} • {paper.year}
                    </span>
                    <h4 className="text-base font-semibold text-text-main leading-snug">{paper.title}</h4>
                    <p className="text-xs text-accent-soft mt-1">
                      {paper.authors && paper.authors.length > 0 ? paper.authors.join(', ') : 'Unknown Authors'}
                    </p>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="text-xs font-bold bg-accent/20 text-accent px-3 py-1 rounded-full border border-accent/40">
                      {Math.round(paper.similarity_score * 100)}% Match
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
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                    >
                      <span>View Paper</span>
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
