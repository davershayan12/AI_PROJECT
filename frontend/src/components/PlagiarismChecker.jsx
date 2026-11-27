import React, { useState, useEffect } from 'react'
import { ShieldAlert, CheckCircle, ExternalLink, RefreshCw, FileText, Sparkles, AlertCircle as AlertCircleIcon, Upload, CheckCircle2, Zap } from 'lucide-react'
import PaperReview from './PaperReview'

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
      const savedModel = localStorage.getItem('researchradar_ai_model')
      // Fast was the previous default; migrate it once to the academic classifier.
      if (!localStorage.getItem('researchradar_ai_model_v3') && (!savedModel || savedModel === 'fast' || savedModel === 'e5-small')) {
        localStorage.setItem('researchradar_ai_model_v3', '1')
        return 'desklib-academic'
      }
      return savedModel || 'desklib-consensus'
    } catch {
      return 'desklib-consensus'
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('researchradar_ai_model', selectedModel)
    } catch {}
  }, [selectedModel])

  const modelsList = [
    {
      id: 'fast',
      name: 'Fast Check (Heuristic)',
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
      description: 'Compact open classifier (~33M parameters) for quick checks; its training examples are social-media text, not academic papers.',
      warning: 'Useful as a second opinion, but less suited to research writing. Indicative only.'
    },
    {
      id: 'desklib-academic',
      name: 'desklib Academic',
      tag: 'several minutes on CPU',
      badgeColor: 'bg-amber-400/20 text-amber-400 border-amber-400/30',
      description: 'Fine-tuned DeBERTa-large trained specifically on academic papers and student essays.',
      warning: 'First run downloads about 1.75 GB. On CPU, a long paper may take several minutes. Indicative only.'
    },
    {
      id: 'desklib-general',
      name: 'desklib General',
      tag: 'several minutes on CPU',
      badgeColor: 'bg-slate-700 text-slate-200 border-slate-600',
      description: 'General-purpose DeBERTa-v3-large classifier leading the RAID benchmark.',
      warning: 'First run downloads about 1.75 GB. Trained for general English text. Indicative only.'
    },
    {
      id: 'desklib-consensus',
      name: 'Academic + General consensus',
      tag: 'both models · slower',
      badgeColor: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/30',
      description: 'Runs the academic and general classifiers and reports their average plus disagreement.',
      warning: 'Requires both models to load and run. The score is still an estimate, not a calibrated authorship probability.'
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
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Input Box */}
      <section data-scroll-reveal className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <div className="mb-7 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-accent">
              <ShieldAlert className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-accent">Document review</p>
              <h2 className="text-2xl font-bold text-text-main">Check similarity and AI signals</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-accent-soft">Compare passages with the available reference papers and review writing-pattern signals. Scores are indicative, not proof.</p>
            </div>
          </div>

          {/* Model Switcher Dropdown (Claude.ai Style) */}
          <div className="w-full max-w-sm">
            <label htmlFor="detector-model" className="mb-2 block text-sm font-medium text-slate-200">AI signal method</label>
            <select
              id="detector-model"
              value={selectedModel}
              onChange={(event) => setSelectedModel(event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-text-main"
            >
              {modelsList.map((model) => <option key={model.id} value={model.id}>{model.name} · {model.tag}</option>)}
            </select>
            <p className="mt-2 text-sm leading-5 text-accent-soft">{activeModelObj.description} {activeModelObj.warning}</p>
          </div>
        </div>

        {/* Quick Samples Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-8 pt-4 border-t border-slate-800/60">
          <span className="flex items-center gap-1.5 text-sm font-medium text-accent-soft">
            <Zap className="size-4" aria-hidden="true" />
            Try a sample
          </span>
          <div className="flex flex-wrap gap-2">
            {sampleTexts.map((st, idx) => (
              <button
                key={idx}
                onClick={() => loadSampleText(st)}
                disabled={loading || uploading}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
              >
                {st.name.split(':')[0]}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleCheck} className="space-y-6">
          {/* File Upload Dropzone */}
          <div className="group relative cursor-pointer rounded-xl border border-dashed border-slate-600 bg-slate-950 px-5 py-7 text-center hover:border-accent focus-within:border-accent">
            <input
              type="file"
              aria-label="Choose a paper to check"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 z-10 size-full cursor-pointer opacity-0"
            />
            <div className="pointer-events-none flex flex-col items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-slate-800 text-accent">
                <Upload className="size-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-base font-semibold text-text-main">
                  {uploading ? 'Extracting document text & indexing...' : sharedDoc ? `Active Document: ${sharedDoc.filename || sharedDoc.title}` : file ? `Loaded File: ${file.name}` : 'Upload Document (PDF, DOCX, TXT) or use active shared document'}
                </p>
                <p className="mt-1 text-sm text-accent-soft">PDF, DOCX or TXT · up to 15 MB</p>
              </div>
            </div>
          </div>

          {uploadedInfo && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
              <div className="flex items-center gap-2.5 font-medium text-emerald-300">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Document active ({uploadedInfo.chunk_count || 14} chunks indexed, topic: "{uploadedInfo.title}")</span>
              </div>
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-200">
              Search Queries (Comma-separated for fetching reference corpus)
            </label>
            <input
              type="text"
              value={queriesStr}
              onChange={(e) => setQueriesStr(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-text-main placeholder:text-slate-500"
              placeholder="e.g. transformer models, quantum computing"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-200">
              Document Text / Content to Check for Plagiarism
            </label>
            <textarea
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-4 text-sm leading-6 text-text-main placeholder:text-slate-500"
              placeholder="Paste your paper abstract, introduction, or text passages here (or upload above)..."
            />
          </div>

          <button
            type="submit"
            disabled={loading || uploading || (!text.trim() && !docId)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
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
      </section>

      <div data-scroll-reveal><PaperReview report={report} paperText={text} fileName={uploadedInfo?.filename || file?.name || sharedDoc?.filename} isScanning={loading} /></div>
    </div>
  )
}
