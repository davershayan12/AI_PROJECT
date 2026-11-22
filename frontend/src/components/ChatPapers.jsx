import React, { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, BookOpen, Sparkles, RefreshCw, Layers, ExternalLink } from 'lucide-react'

export default function ChatPapers() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hello! I am your ResearchRadar AI assistant. Ask me questions about your uploaded document and related papers.', sources: [] }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [includeRelated, setIncludeRelated] = useState(true)
  const messagesEndRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const question = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: question, sources: [] }])
    setLoading(true)

    // Add placeholder for assistant response
    setMessages(prev => [...prev, { role: 'assistant', content: '', sources: [] }])

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          include_related: includeRelated
        })
      })

      if (!res.ok) {
        throw new Error(`Chat request failed (HTTP ${res.status})`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let accumulatedText = ''
      let currentSources = []

      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.replace('data: ', '').trim()
            if (dataStr === '[DONE]') break

            try {
              const parsed = JSON.parse(dataStr)
              if (parsed.sources) {
                currentSources = parsed.sources
              }
              if (parsed.token) {
                const unescaped = parsed.token.replace(/\\n/g, '\n')
                accumulatedText += unescaped
                setMessages(prev => {
                  const newMsgs = [...prev]
                  const lastMsg = newMsgs[newMsgs.length - 1]
                  lastMsg.content = accumulatedText
                  lastMsg.sources = currentSources
                  return newMsgs
                })
              }
            } catch (e) {
              // Ignore non-json frames
            }
          }
        }
      }
    } catch (err) {
      setMessages(prev => {
        const newMsgs = [...prev]
        const lastMsg = newMsgs[newMsgs.length - 1]
        lastMsg.content = `Error: ${err.message || 'Failed to get response'}`
        return newMsgs
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6 animate-fade-in">
      {/* Chat Area (3 columns) */}
      <div className="lg:col-span-3 rounded-3xl bg-slate-900/80 border border-slate-800 flex flex-col h-[700px] shadow-2xl overflow-hidden backdrop-blur-2xl">
        {/* Chat Header */}
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="size-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-accent shadow-inner">
              <Bot className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-text-main">Q&A Chat with Papers</h3>
              <p className="text-xs text-accent-soft font-medium">Grounded in retrieved document context with citations</p>
            </div>
          </div>

          {/* Toggle scope */}
          <div className="flex items-center gap-2.5 bg-slate-900 px-3.5 py-1.5 rounded-xl border border-slate-800 text-xs shadow-inner">
            <Layers className="size-3.5 text-accent" />
            <span className="text-accent-soft font-semibold">Include Related Papers:</span>
            <button
              onClick={() => setIncludeRelated(!includeRelated)}
              className={`px-2.5 py-0.5 rounded-lg font-bold transition-colors cursor-pointer text-xs ${
                includeRelated ? 'bg-accent text-slate-950 shadow-sm' : 'bg-slate-950 text-accent-soft border border-slate-800'
              }`}
            >
              {includeRelated ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-4 max-w-2xl ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
            >
              <div className={`size-9 rounded-2xl shrink-0 flex items-center justify-center border shadow-md ${
                msg.role === 'user' ? 'bg-accent text-slate-950 border-accent font-bold' : 'bg-slate-950 text-accent border-slate-800'
              }`}>
                {msg.role === 'user' ? <User className="size-4" /> : <Bot className="size-4" />}
              </div>

              <div className={`space-y-2 rounded-2xl p-4 text-sm leading-relaxed shadow-lg ${
                msg.role === 'user' ? 'bg-accent text-slate-950 font-medium rounded-tr-none' : 'bg-slate-950 border border-slate-800 text-text-main rounded-tl-none'
              }`}>
                <div className="whitespace-pre-wrap">{msg.content || (loading && idx === messages.length - 1 ? 'Thinking...' : '')}</div>

                {/* Sources badges under assistant messages */}
                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-1.5 mt-2">
                    <span className="text-[10px] uppercase tracking-wider text-accent-soft self-center mr-1 font-bold">Sources:</span>
                    {msg.sources.map((src, sIdx) => (
                      <span key={sIdx} className="text-[10px] bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 text-accent-soft font-semibold shadow-sm">
                        {src.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSend} className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="Ask a question about your documents..."
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3.5 text-sm text-text-main focus:outline-none focus:border-accent disabled:opacity-50 shadow-inner"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="size-12 rounded-xl bg-accent text-slate-950 flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-lg shadow-accent/25 shrink-0 font-bold"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>

      {/* Sidebar Info (1 column) */}
      <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-6 shadow-2xl space-y-6 h-fit backdrop-blur-2xl">
        <h3 className="text-sm font-bold text-text-main border-b border-slate-800 pb-3 flex items-center gap-2">
          <BookOpen className="size-4 text-accent" />
          <span>RAG Guidelines</span>
        </h3>

        <div className="space-y-4 text-xs text-accent-soft leading-relaxed font-medium">
          <p>
            <strong className="text-text-main">Strict Grounding:</strong> Answers are derived solely from retrieved document chunks.
          </p>
          <p>
            <strong className="text-text-main">Citations:</strong> Responses include inline citations and source tags referencing ChromaDB chunks.
          </p>
          <p>
            <strong className="text-text-main">Optimized:</strong> Context is kept to top 3–5 chunks for fast local inference.
          </p>
        </div>
      </div>
    </div>
  )
}
