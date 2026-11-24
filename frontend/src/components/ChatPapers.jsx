import React, { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, BookOpen, Layers } from 'lucide-react'

export default function ChatPapers({ sharedDoc }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Ask a question about the active paper. Answers use retrieved passages and include their sources.', sources: [] }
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
          doc_id: sharedDoc?.doc_id || undefined,
          include_related: includeRelated
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.detail || `Chat request failed (HTTP ${res.status})`)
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
                let unescaped = parsed.token.replace(/\\n/g, '\n')
                // Guarantee proper word spacing between streamed chunks
                if (accumulatedText.length > 0 && !/\s$/.test(accumulatedText) && !/^\s/.test(unescaped)) {
                  const lastChar = accumulatedText.slice(-1)
                  const firstChar = unescaped.slice(0, 1)
                  if (/[a-zA-Z0-9]/.test(lastChar) && /[a-zA-Z0-9]/.test(firstChar)) {
                    accumulatedText += ' '
                  }
                }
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

      if (!accumulatedText.trim()) {
        throw new Error('The local model returned an empty response. Check Ollama status in Settings & Status.')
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
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-4">
      {/* Chat Area (3 columns) */}
      <section className="flex min-h-[70dvh] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 lg:col-span-3 lg:min-h-[680px]">
        {/* Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-950 p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-800 text-accent">
              <Bot className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-text-main">Chat with your paper</h2>
              <p className="max-w-[420px] truncate text-sm text-accent-soft">
                {sharedDoc ? `Grounded in "${sharedDoc.filename || sharedDoc.title}"` : 'Grounded in retrieved document context with citations'}
              </p>
            </div>
          </div>

          {/* Toggle scope */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm">
            <Layers className="size-4 text-accent" aria-hidden="true" />
            <span className="text-accent-soft">Related papers</span>
            <button
              onClick={() => setIncludeRelated(!includeRelated)}
              aria-pressed={includeRelated}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                includeRelated ? 'bg-accent text-slate-950' : 'border border-slate-700 text-slate-300'
              }`}
            >
              {includeRelated ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex max-w-3xl gap-3 ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
            >
              <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${
                msg.role === 'user' ? 'border-accent bg-accent text-slate-950' : 'border-slate-800 bg-slate-950 text-accent'
              }`}>
                {msg.role === 'user' ? <User className="size-4" aria-hidden="true" /> : <Bot className="size-4" aria-hidden="true" />}
              </div>

              <div className={`max-w-full space-y-2 break-words overflow-x-auto rounded-xl p-4 text-sm leading-6 ${
                msg.role === 'user' ? 'bg-slate-800 text-text-main' : 'border border-slate-800 bg-slate-950 text-text-main'
              }`}>
                <div className="whitespace-pre-wrap break-words max-w-none">{msg.content || (loading && idx === messages.length - 1 ? 'Thinking...' : '')}</div>

                {/* Sources badges under assistant messages */}
                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-1.5 mt-2">
                    <span className="mr-1 self-center text-xs font-medium text-accent-soft">Sources</span>
                    {msg.sources.map((src, sIdx) => (
                      <span key={sIdx} className="max-w-full truncate rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-accent-soft">
                        {src.title === sharedDoc?.doc_id ? (sharedDoc.filename || sharedDoc.title) : src.title}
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
        <form onSubmit={handleSend} className="flex items-center gap-3 border-t border-slate-800 bg-slate-950 p-4">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="Ask a question about your documents..."
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-text-main placeholder:text-slate-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </form>
      </section>

      {/* Sidebar Info (1 column) */}
      <aside className="h-fit space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 text-base font-semibold text-text-main">
          <BookOpen className="size-4 text-accent" aria-hidden="true" />
          <span>How answers are sourced</span>
        </h3>

        <div className="space-y-4 text-sm leading-6 text-accent-soft">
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
      </aside>
    </div>
  )
}
