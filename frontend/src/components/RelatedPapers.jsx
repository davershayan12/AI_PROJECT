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
    <div className="ws-page">
      <header className="ws-page-head">
        <div>
          <p className="ws-eyebrow">Literature discovery</p>
          <h1 className="ws-title">Find related research</h1>
          <p className="ws-lede">Upload a paper and we rank arXiv and OpenAlex results by how close they sit to your document.</p>
        </div>
      </header>

      <section className="ws-panel">
        <div className="ws-panel__head">
          <div>
            <h2 className="ws-panel__title">Source paper</h2>
            <p className="ws-hint">Analyse once; the document then feeds every tool.</p>
          </div>
          <div className="ws-samples">
            <span className="ws-hint">Try a sample</span>
            {samplePapers.map((sp, idx) => (
              <button key={idx} type="button" onClick={() => loadSample(sp)} disabled={loading} className="ws-chip ws-chip--btn">
                Sample {idx + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="ws-panel__body">
          <form onSubmit={handleUpload} className="ws-form">
            <label className="ws-drop">
              <input
                type="file"
                aria-label="Choose a research paper"
                accept=".pdf,.docx,.txt"
                onChange={handleFileChange}
              />
              <span className="ws-drop__icon"><Upload size={16} aria-hidden="true" /></span>
              <span className="ws-drop__title">
                {file ? file.name : sharedDoc ? 'Active document: ' + (sharedDoc.filename || sharedDoc.title) : 'Drop a paper here, or click to browse'}
              </span>
              <span className="ws-drop__meta">PDF · DOCX · TXT — up to 15 MB</span>
            </label>

            <button type="submit" className="ws-btn ws-btn--primary ws-btn--block" disabled={!file || loading}>
              {loading ? (
                <><RefreshCw size={14} className="ws-spin" aria-hidden="true" /><span>{loadingStep || 'Processing document…'}</span></>
              ) : (
                <><Sparkles size={14} aria-hidden="true" /><span>Analyse and find related work</span></>
              )}
            </button>

            {error && <div className="ws-error" role="alert"><AlertCircle size={15} aria-hidden="true" /><p>{error}</p></div>}
          </form>
        </div>
      </section>

      {uploadResult && (
        <section className="ws-section">
          <div className="ws-section-head">
            <h2>Indexed document</h2>
            <span className="ws-chip"><Layers size={11} aria-hidden="true" />{uploadResult.chunk_count} chunks</span>
          </div>
          <div className="ws-panel">
            <div className="ws-panel__body ws-stack">
              <p className="ws-inline ws-indexed-title"><CheckCircle2 size={15} aria-hidden="true" />{uploadResult.title}</p>
              <div className="ws-samples">
                {uploadResult.queries.map((query, idx) => <span key={idx} className="ws-chip">{query}</span>)}
              </div>
            </div>
          </div>
        </section>
      )}

      {(searching || papers.length > 0) && (
        <section className="ws-section">
          <div className="ws-section-head">
            <h2>Related papers</h2>
            <span>{searching ? 'Ranking results…' : papers.length + ' ranked by similarity'}</span>
          </div>

          {searching && (
            <div className="ws-note" role="status">
              <RefreshCw size={14} className="ws-spin" aria-hidden="true" />
              <span>Querying arXiv and OpenAlex, then ranking by semantic similarity.</span>
            </div>
          )}

          {searching && papers.length === 0 && (
            <div className="ws-skeleton" aria-hidden="true"><span /><span /><span /></div>
          )}

          <div className="ws-results">
            {papers.map((paper, idx) => (
              <article key={idx} className="ws-result">
                <div className="ws-result__top">
                  <div>
                    <div className="ws-result__meta">
                      <span className="ws-chip">{paper.source} · {paper.year}</span>
                      {paper.authors?.length > 0 && <span>{paper.authors.join(', ')}</span>}
                    </div>
                    <h3 className="ws-result__title">{paper.title}</h3>
                  </div>
                  <p className="ws-result__score">
                    {Math.round((paper.similarity_score || 0) * 100)}%<small>match</small>
                  </p>
                </div>
                {paper.abstract && <p className="ws-result__abstract">{paper.abstract}</p>}
                {paper.url && (
                  <a href={paper.url} target="_blank" rel="noopener noreferrer" className="ws-result__link">
                    Read the full paper<ExternalLink size={12} aria-hidden="true" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {uploadResult && !searching && papers.length === 0 && !error && (
        <div className="ws-empty" role="status">
          <span className="ws-empty__icon"><Search size={17} aria-hidden="true" /></span>
          <h3>No related papers found</h3>
          <p>Try one of the sample searches, or upload a different paper above.</p>
        </div>
      )}
    </div>
  )
}
