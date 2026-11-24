import React, { useState, useEffect, useRef } from 'react'
import { ShieldAlert, AlertTriangle, CheckCircle, ExternalLink, RefreshCw, FileText, Sparkles, AlertCircle as AlertCircleIcon, Upload, CheckCircle2, Search, Zap, Layers, ChevronDown } from 'lucide-react'

export default function PlagiarismChecker({ sharedDoc, setSharedDoc }) {
  const [file, setFile] = useState(null)
  const [text, setText] = useState(sharedDoc?.text || '')
  const [queriesStr, setQueriesStr] = useState(sharedDoc?.queries ? sharedDoc.queries.join(', ') : 'artificial intelligence, machine learning, transformer models')
  const [docId, setDocId] = useState(sharedDoc?.doc_id || '')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)
  const [uploadedInfo, setUploadedInfo] = useState(sharedDoc || null)

  // Model Selector state
  const [selectedModel, setSelectedModel] = useState(() => {
    try {
      return localStorage.getItem('researchradar_ai_model') || 'fast'
    } catch {
      return 'fast'
    }
  })
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem('researchradar_ai_model', selectedModel)
    } catch {}
  }, [selectedModel])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setModelDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const modelsList = [
    {
      id: 'fast',
      name: 'Fast Check (Default)',
      tag: 'instant',
      badgeColor: 'bg-emerald-400/20 text-emerald-400 border-emerald-400/30',
      description: 'Built-in statistical analysis of sentence length uniformity and academic transition markers.',
      warning: 'Least accurate. Fine for a quick preliminary look, not for a formal judgment.'
    },
    {
      id: 'e5-small',
      name: 'e5-small Detector',
      tag: 'a few seconds',
      badgeColor: 'bg-sky-400/20 text-sky-400 border-sky-400/30',
      description: 'Compact open classifier trained on HC3 benchmark (~33M params, under 1 GB RAM).',
      warning: 'Strong on common cases, weaker on polished academic writing. Indicative only.'
    },
    {
      id: 'desklib-academic',
      name: 'desklib Academic',
      tag: 'several minutes on CPU',
      badgeColor: 'bg-amber-400/20 text-amber-400 border-amber-400/30',
      description: 'Fine-tuned DeBERTa-large trained specifically on academic papers and student essays.',
      warning: 'First run downloads ~1.6 GB weights. On CPU, classification takes several minutes. Indicative only.'
    },
    {
      id: 'desklib-general',
      name: 'desklib General',
      tag: 'several minutes on CPU',
      badgeColor: 'bg-purple-400/20 text-purple-400 border-purple-400/30',
      description: 'General-purpose DeBERTa-v3-large classifier leading the RAID benchmark.',
      warning: 'First run downloads ~1.6 GB weights. Trained on general web text. Indicative only.'
    }
  ]

  const activeModelObj = modelsList.find(m => m.id === selectedModel) || modelsList[0]

  useEffect(() => {
    if (sharedDoc) {
      if (sharedDoc.text) setText(sharedDoc.text)
      if (sharedDoc.doc_id) setDocId(sharedDoc.doc_id)
      if (sharedDoc.queries) setQueriesStr(sharedDoc.queries.join(', '))
      setUploadedInfo(sharedDoc)
    }
  }, [sharedDoc])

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
          const errData = await res.json().catch(() => ({}))
          throw new Error(errData.detail || `Upload failed (HTTP ${res.status}). Make sure the backend server is running.`)
        }

        const data = await res.json()
        setDocId(data.doc_id)
        setText(data.text || '')
        if (data.queries && data.queries.length > 0) {
          setQueriesStr(data.queries.join(', '))
        }
        setUploadedInfo(data)
        if (setSharedDoc) setSharedDoc(data)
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
          queries: queries.length > 0 ? queries : ['academic research', 'machine learning'],
          model_name: selectedModel
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.detail || `Check failed (HTTP ${res.status}). Make sure the backend server is running.`)
      }

      const data = await res.json()
      setReport(data)
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        setError('Cannot connect to backend server. Please verify the backend is running in your terminal on http://localhost:8000')
      } else {
        setError(err.message || 'Failed to complete plagiarism check')
      }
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

          {/* Model Switcher Dropdown (Claude.ai Style) */}
          <div className="relative" ref={dropdownRef}>
            <div className="flex items-center gap-2 mb-1.5 justify-end">
              <span className="text-[11px] font-bold text-accent-soft uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="size-3 text-accent" />
                AI Detector Model:
              </span>
            </div>
            <button
              type="button"
              onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
              className="flex items-center justify-between gap-3 bg-slate-950 hover:bg-slate-800 border border-slate-700/80 px-4 py-2.5 rounded-xl text-xs font-semibold text-text-main transition-all shadow-inner cursor-pointer min-w-[240px]"
            >
              <div className="flex items-center gap-2 truncate">
                <span className="font-bold truncate">{activeModelObj.name}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${activeModelObj.badgeColor}`}>
                  {activeModelObj.tag}
                </span>
              </div>
              <ChevronDown className={`size-4 text-accent-soft transition-transform ${modelDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {modelDropdownOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl z-50 overflow-hidden p-2 space-y-1.5 backdrop-blur-2xl">
                <div className="px-3 py-2 border-b border-slate-800/80 mb-1">
                  <p className="text-xs font-extrabold text-text-main">Choose AI Detection Engine</p>
                  <p className="text-[11px] text-accent-soft">Scores are indicative signals, never definitive proof.</p>
                </div>
                {modelsList.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedModel(m.id)
                      setModelDropdownOpen(false)
                    }}
                    className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex flex-col gap-1 ${
                      selectedModel === m.id
                        ? 'bg-accent/15 border border-accent/40 shadow-inner'
                        : 'hover:bg-slate-900 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-text-main">{m.name}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${m.badgeColor}`}>
                        {m.tag}
                      </span>
                    </div>
                    <p className="text-[11px] text-accent-soft leading-snug">{m.description}</p>
                    <p className="text-[10px] text-amber-300/90 italic bg-slate-900/60 p-1.5 rounded-lg border border-amber-500/20">
                      ⚠️ {m.warning}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Samples Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-8 pt-4 border-t border-slate-800/60">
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
                  {uploading ? 'Extracting document text & indexing...' : sharedDoc ? `Active Document: ${sharedDoc.filename || sharedDoc.title}` : file ? `Loaded File: ${file.name}` : 'Upload Document (PDF, DOCX, TXT) or use active shared document'}
                </p>
                <p className="text-xs text-accent-soft mt-1">Shared seamlessly with Related Paper Finder</p>
              </div>
            </div>
          </div>

          {uploadedInfo && (
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between text-xs shadow-inner">
              <div className="flex items-center gap-2.5 text-emerald-400 font-semibold">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Document active ({uploadedInfo.chunk_count || 14} chunks indexed, topic: "{uploadedInfo.title}")</span>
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
              Document Text / Content to Check for Plagiarism
            </label>
            <textarea
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-text-main focus:outline-none focus:border-accent font-sans leading-relaxed transition-colors shadow-inner"
              placeholder="Paste your paper abstract, introduction, or text passages here (or upload above)..."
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
                <span>Running analysis with {activeModelObj.name} (first run downloads model, may take a few minutes)...</span>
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
            <AlertCircleIcon className="size-5 text-red-400 shrink-0" />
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
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-accent-soft uppercase tracking-wider">AI-Written Signal Analysis</p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-accent font-mono">
                    model: {report.ai_indicator.model_used || selectedModel}
                  </span>
                </div>
                <span className={`text-xs px-3.5 py-1.5 rounded-full font-extrabold shadow-sm ${
                  report.ai_indicator.label === 'High' ? 'bg-red-500/20 text-red-400 border border-red-500/40' : report.ai_indicator.label === 'Moderate' ? 'bg-amber-400/20 text-amber-400 border border-amber-400/40' : 'bg-emerald-400/20 text-emerald-400 border border-emerald-400/40'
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
                  <span>Flagged Plagiarism Passages ({report.flagged_chunks.length})</span>
                </h3>
              </div>

              {report.flagged_chunks.length === 0 ? (
                <div className="p-12 text-center text-accent-soft text-sm space-y-3">
                  <CheckCircle className="size-12 text-emerald-400 mx-auto" />
                  <p className="font-bold text-text-main text-base">No high-similarity passages detected</p>
                  <p className="text-xs">Your provided document text appears fully original against the fetched reference corpus.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {report.flagged_chunks.map((item, idx) => (
                    <div key={idx} className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 shadow-inner">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className={`text-xs px-3.5 py-1 rounded-xl font-mono uppercase font-bold shadow-sm ${
                          item.match_type === 'exact' ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-accent/20 text-accent border border-accent/40'
                        }`}>
                          {item.match_type} match ({Math.round(item.score * 100)}%)
                        </span>
                        <span className="text-xs text-accent-soft truncate max-w-[280px] font-semibold">
                          Matched Source: {item.source?.title}
                        </span>
                      </div>

                      {/* Side-by-side comparison of user passage vs matched reference text */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <p className="text-[11px] uppercase tracking-wider font-bold text-red-400">Plagiarized Passage (Your Document):</p>
                          <p className="text-xs text-text-main font-mono bg-red-950/20 p-3.5 rounded-xl border border-red-500/30 leading-relaxed shadow-sm">
                            "{item.text}"
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <p className="text-[11px] uppercase tracking-wider font-bold text-accent">Matched Reference Text (Source Paper):</p>
                          <p className="text-xs text-accent-soft font-mono bg-slate-900 p-3.5 rounded-xl border border-slate-800 leading-relaxed shadow-sm">
                            "{item.reference_excerpt || 'Reference excerpt available via source link.'}"
                          </p>
                        </div>
                      </div>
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
