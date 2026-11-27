import React, { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, BookOpen, Layers, MessageSquarePlus, Trash2, ShieldCheck } from 'lucide-react'

const HISTORY_KEY = 'researchradar_chat_history_v1'
const welcomeMessage = { role: 'assistant', content: 'Ask a question about the active paper. Answers use retrieved passages and include their sources.', sources: [] }

function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(value) ? value.filter((item) => item?.id && Array.isArray(item.messages)) : []
  } catch { return [] }
}

export default function ChatPapers({ sharedDoc }) {
  const [conversations, setConversations] = useState(readHistory)
  const [activeConversationId, setActiveConversationId] = useState(() => readHistory()[0]?.id || null)
  const [messages, setMessages] = useState(() => readHistory()[0]?.messages || [welcomeMessage])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [includeRelated, setIncludeRelated] = useState(true)
  const messagesEndRef = useRef(null)
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId)
  const activeDocId = activeConversation?.docId || sharedDoc?.doc_id

  useEffect(() => {
    if (!activeConversationId) return
    setConversations((current) => {
      const currentConversation = current.find((conversation) => conversation.id === activeConversationId)
      const now = Date.now()
      const nextConversation = {
        id: activeConversationId,
        title: currentConversation?.title || messages.find((message) => message.role === 'user')?.content?.slice(0, 64) || 'New conversation',
        docId: currentConversation?.docId || sharedDoc?.doc_id || null,
        docName: currentConversation?.docName || sharedDoc?.filename || sharedDoc?.title || 'All research',
        createdAt: currentConversation?.createdAt || now,
        updatedAt: now,
        messages,
      }
      const next = [nextConversation, ...current.filter((conversation) => conversation.id !== activeConversationId)].slice(0, 50)
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [messages, activeConversationId])

  const startConversation = () => { setActiveConversationId(null); setMessages([welcomeMessage]) }
  const openConversation = (conversation) => { setActiveConversationId(conversation.id); setMessages(conversation.messages) }
  const deleteConversation = (id) => {
    const next = conversations.filter((conversation) => conversation.id !== id)
    setConversations(next)
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch {}
    if (id === activeConversationId) { setActiveConversationId(next[0]?.id || null); setMessages(next[0]?.messages || [welcomeMessage]) }
  }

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
    const conversationId = activeConversationId || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    if (!activeConversationId) setActiveConversationId(conversationId)
    setMessages(prev => [...prev.filter((message) => message.content || message.role === 'user'), { role: 'user', content: question, sources: [] }])
    setLoading(true)

    // Add placeholder for assistant response
    setMessages(prev => [...prev, { role: 'assistant', content: '', sources: [] }])

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          doc_id: activeDocId || undefined,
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
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2.1fr)_minmax(245px,.9fr)]">
      <section data-scroll-reveal className="flex min-h-[70dvh] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 lg:min-h-[680px]">
        {/* Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-950 p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-800 text-accent">
              <Bot className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-text-main">Chat with your paper</h2>
              <p className="max-w-[420px] truncate text-sm text-accent-soft">
                {activeConversation?.docName || (sharedDoc ? `Grounded in "${sharedDoc.filename || sharedDoc.title}"` : 'Grounded in retrieved document context with citations')}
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
                      {src.title === activeDocId ? (activeConversation?.docName || sharedDoc?.filename || sharedDoc?.title) : src.title}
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
      <aside data-scroll-reveal className="h-fit space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <section data-scroll-reveal aria-label="Saved conversations">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-text-main"><MessageSquarePlus className="size-4 text-accent" />Saved conversations</h3>
            <button type="button" onClick={startConversation} aria-label="Start a new conversation" className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"><MessageSquarePlus className="size-4" /></button>
          </div>
          <p className="mb-3 flex items-center gap-1.5 text-[11px] leading-5 text-accent-soft"><ShieldCheck className="size-3.5 shrink-0 text-emerald-300" />Saved only in this browser</p>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {conversations.length === 0 && <p className="rounded-lg border border-dashed border-slate-700 p-3 text-xs text-accent-soft">Your questions and answers will appear here.</p>}
            {conversations.map((conversation) => <div key={conversation.id} className={`group flex items-start gap-1 rounded-lg border p-2 ${activeConversationId === conversation.id ? 'border-accent/40 bg-accent/10' : 'border-transparent hover:border-slate-700 hover:bg-slate-800/60'}`}>
              <button type="button" onClick={() => openConversation(conversation)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-xs font-medium text-slate-100">{conversation.title}</span>
                <span className="mt-1 block truncate text-[10px] text-slate-400">{conversation.docName}</span>
                <span className="mt-1 block text-[10px] text-slate-500">{new Date(conversation.updatedAt).toLocaleDateString()}</span>
              </button>
              <button type="button" onClick={() => deleteConversation(conversation.id)} aria-label={`Delete conversation: ${conversation.title}`} className="rounded p-1.5 text-slate-500 hover:bg-red-950/60 hover:text-red-300 sm:opacity-70 sm:group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
            </div>)}
          </div>
        </section>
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
