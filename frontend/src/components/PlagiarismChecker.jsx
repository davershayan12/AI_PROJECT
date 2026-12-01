import React, { useState, useEffect } from 'react'
import { RefreshCw, Sparkles, AlertCircle as AlertCircleIcon, Upload, CheckCircle2, ChevronDown } from 'lucide-react'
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
    <div className="ws-page">
      <header className="ws-page-head">
        <div>
          <p className="ws-eyebrow">Document review</p>
          <h1 className="ws-title">Check similarity and AI signals</h1>
          <p className="ws-lede">Compare passages with the reference papers we can reach and review writing-pattern signals. Scores are indicative, never proof.</p>
        </div>
        <div className="ws-field ws-model-field">
          <label className="ws-label" htmlFor="detector-model">AI signal method</label>
          <div className="ws-select-wrap">
            <select id="detector-model" value={selectedModel} onChange={(event) => setSelectedModel(event.target.value)} className="ws-select">
              {modelsList.map((model) => <option key={model.id} value={model.id}>{model.name} · {model.tag}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </div>
          <p className="ws-hint">{activeModelObj.description} {activeModelObj.warning}</p>
        </div>
      </header>

      <section className="ws-panel">
        <div className="ws-panel__head">
          <div>
            <h2 className="ws-panel__title">Paper to check</h2>
            <p className="ws-hint">Upload a file, or paste the text you want reviewed.</p>
          </div>
          <div className="ws-samples">
            <span className="ws-hint">Try a sample</span>
            {sampleTexts.map((sample, idx) => (
              <button key={idx} type="button" onClick={() => loadSampleText(sample)} disabled={loading || uploading} className="ws-chip ws-chip--btn">
                {sample.name.split(':')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="ws-panel__body">
          <form onSubmit={handleCheck} className="ws-form">
            <label className="ws-drop">
              <input type="file" aria-label="Choose a paper to check" accept=".pdf,.docx,.txt" onChange={handleFileChange} />
              <span className="ws-drop__icon"><Upload size={16} aria-hidden="true" /></span>
              <span className="ws-drop__title">
                {uploading ? 'Extracting text and indexing…' : sharedDoc ? 'Active document: ' + (sharedDoc.filename || sharedDoc.title) : file ? 'Loaded file: ' + file.name : 'Upload a document, or use the active paper'}
              </span>
              <span className="ws-drop__meta">PDF · DOCX · TXT — up to 15 MB</span>
            </label>

            {uploadedInfo && (
              <div className="ws-note ws-note--ok">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>{uploadedInfo.chunk_count || 14} chunks indexed · topic “{uploadedInfo.title}”</span>
              </div>
            )}

            <div className="ws-field">
              <label className="ws-label" htmlFor="query-terms">Search terms<span className="ws-hint">Comma separated</span></label>
              <input
                id="query-terms"
                type="text"
                value={queriesStr}
                onChange={(event) => setQueriesStr(event.target.value)}
                className="ws-input"
                placeholder="transformer models, quantum computing"
              />
            </div>

            <div className="ws-field">
              <label className="ws-label" htmlFor="paper-text">Document text<span className="ws-hint">{text.trim() ? text.trim().split(/\s+/).length.toLocaleString() + ' words' : 'Empty'}</span></label>
              <textarea
                id="paper-text"
                rows={7}
                value={text}
                onChange={(event) => setText(event.target.value)}
                className="ws-textarea"
                placeholder="Paste an abstract, an introduction, or the passages you want reviewed…"
              />
            </div>

            <button type="submit" className="ws-btn ws-btn--primary ws-btn--block" disabled={loading || uploading || (!text.trim() && !docId)}>
              {loading ? (
                <><RefreshCw size={14} className="ws-spin" aria-hidden="true" /><span>Running {activeModelObj.name} — the first run downloads the model.</span></>
              ) : (
                <><Sparkles size={14} aria-hidden="true" /><span>Run similarity and plagiarism report</span></>
              )}
            </button>

            {error && <div className="ws-error" role="alert"><AlertCircleIcon size={15} aria-hidden="true" /><p>{error}</p></div>}
          </form>
        </div>
      </section>

      <div className="ws-section">
        <PaperReview report={report} paperText={text} fileName={uploadedInfo?.filename || file?.name || sharedDoc?.filename} isScanning={loading} />
      </div>
    </div>
  )
}
