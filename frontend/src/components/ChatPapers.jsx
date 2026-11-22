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
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Chat Area (3 columns) */}
      <div className="lg:col-span-3 rounded-xl bg-surface border border-brand flex flex-col h-[700px] shadow-2xl overflow-hidden">
        {/* Chat Header */}
        <div className="p-4 bg-base border-b border-brand/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-surface border border-brand flex items-center justify-center text-accent">
              <Bot className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-text-main">Q&A Chat with Papers</h3>
              <p className="text-xs text-accent-soft">Grounded in retrieved document context with citations</p>
            </div>
          </div>

          {/* Toggle scope */}
          <div className="flex items-center gap-2 bg-surface px-3 py-1.5 rounded-lg border border-brand text-xs">
            <Layers className="size-3.5 text-accent" />
            <span className="text-accent-soft">Include Related Papers:</span>
            <button
              onClick={() => setIncludeRelated(!includeRelated)}
              className={`px-2 py-0.5 rounded font-medium transition-colors cursor-pointer ${
                includeRelated ? 'bg-accent text-base' : 'bg-base text-accent-soft border border-brand'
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
              <div className={`size-8 rounded-full shrink-0 flex items-center justify-center border ${
                msg.role === 'user' ? 'bg-accent text-base border-accent' : 'bg-surface text-accent border-brand'
              }`}>
                {msg.role === 'user' ? <User className="size-4" /> : <Bot className="size-4" />}
              </div>

              <div className={`space-y-2 rounded-2xl p-4 text-sm leading-relaxed ${
                msg.role === 'user' ? 'bg-accent text-base rounded-tr-none' : 'bg-base border border-brand/60 text-text-main rounded-tl-none'
              }`}>
                <div className="whitespace-pre-wrap">{msg.content || (loading && idx === messages.length - 1 ? 'Thinking...' : '')}</div>

                {/* Sources badges under assistant messages */}
                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="pt-3 border-t border-brand/30 flex flex-wrap gap-1.5 mt-2">
                    <span className="text-[10px] uppercase tracking-wider text-accent-soft self-center mr-1">Sources:</span>
                    {msg.sources.map((src, sIdx) => (
                      <span key={sIdx} className="text-[10px] bg-surface px-2 py-0.5 rounded border border-brand text-accent-soft">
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
        <form onSubmit={handleSend} className="p-4 bg-base border-t border-brand/40 flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="Ask a question about your documents..."
            className="flex-1 bg-surface border border-brand/60 rounded-xl px-4 py-3 text-sm text-text-main focus:outline-none focus:border-accent disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="size-11 rounded-xl bg-accent text-base flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-lg shadow-accent/20 shrink-0"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>

      {/* Sidebar Info (1 column) */}
      <div className="rounded-xl bg-surface border border-brand p-6 shadow-xl space-y-6 h-fit">
        <h3 className="text-sm font-bold text-text-main border-b border-brand/30 pb-3 flex items-center gap-2">
          <BookOpen className="size-4 text-accent" />
          <span>RAG Guidelines</span>
        </h3>

        <div className="space-y-4 text-xs text-accent-soft leading-relaxed">
          <p>
            <strong className="text-text-main">Strict Grounding:</strong> Answers are derived solely from retrieved document chunks.
          </p>
          <p>
            <strong className="text-text-main">Citations:</strong> Responses include inline citations and source tags referencing ChromaDB chunks.
          </p>
          <p>
            <strong className="text-text-main">CPU Optimized:</strong> Context is kept to top 3–5 chunks for fast local inference via Ollama (`qwen3:4b`).
          </p>
        </div>
      </div>
    </div>
  )
}
