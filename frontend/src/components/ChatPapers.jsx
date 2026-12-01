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

  // Scroll only the transcript, never the page, so the workspace keeps its reading position.
  const scrollToBottom = () => {
    const list = messagesEndRef.current?.closest('.ws-chat__list')
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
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
    <div className="ws-page">
      <header className="ws-page-head">
        <div>
          <p className="ws-eyebrow">Grounded answers</p>
          <h1 className="ws-title">Document chat</h1>
          <p className="ws-lede">Ask about the active paper and its related work. Every answer comes back with the passages it used.</p>
        </div>
      </header>

      <div className="ws-chat">
        <section className="ws-chat__main" aria-label="Chat with your paper">
          <div className="ws-chat__head">
            <div className="min-w-0">
              <b>Chat with your paper</b>
              <span>{activeConversation?.docName || (sharedDoc ? 'Grounded in ' + (sharedDoc.filename || sharedDoc.title) : 'Grounded in retrieved document context with citations')}</span>
            </div>
            <div className="ws-inline ws-toggle">
              <Layers size={13} aria-hidden="true" />
              <span className="ws-hint">Related papers</span>
              <button
                type="button"
                onClick={() => setIncludeRelated(!includeRelated)}
                aria-pressed={includeRelated}
                className={includeRelated ? 'ws-chip ws-chip--accent' : 'ws-chip'}
              >
                {includeRelated ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <div className="ws-chat__list" data-empty={messages.length === 1 && !loading}>
            {messages.map((msg, idx) => (
              <div key={idx} className={msg.role === 'user' ? 'ws-msg ws-msg--user' : 'ws-msg'}>
                <span className="ws-msg__avatar">
                  {msg.role === 'user' ? <User size={13} aria-hidden="true" /> : <Bot size={13} aria-hidden="true" />}
                </span>
                <div className="ws-msg__bubble">
                  <div className="ws-msg__text">{msg.content || (loading && idx === messages.length - 1 ? 'Thinking…' : '')}</div>
                  {msg.role === 'assistant' && msg.sources?.length > 0 && (
                    <div className="ws-msg__sources">
                      <span className="ws-hint">Sources</span>
                      {msg.sources.map((source, sourceIdx) => (
                        <span key={sourceIdx} className="ws-chip">
                          {source.title === activeDocId ? (activeConversation?.docName || sharedDoc?.filename || sharedDoc?.title) : source.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {messages.length === 1 && !loading && (
              <div className="ws-suggestions">
                <span className="ws-hint">Try asking</span>
                <div className="ws-samples">
                  {['What is the main contribution?', 'Summarise the method in three sentences.', 'Which claims are unsupported?'].map((question) => (
                    <button key={question} type="button" className="ws-chip ws-chip--btn" onClick={() => setInput(question)}>{question}</button>
                  ))}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="ws-composer">
            <label className="sr-only" htmlFor="chat-input">Ask a question about your documents</label>
            <input
              id="chat-input"
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={loading}
              placeholder="Ask a question about your documents…"
              className="ws-input"
            />
            <button type="submit" className="ws-btn ws-btn--primary" disabled={loading || !input.trim()} aria-label="Send message">
              <Send size={15} aria-hidden="true" />
            </button>
          </form>
        </section>

        <aside className="ws-aside-panel" aria-label="Conversations and sources">
          <section aria-label="Saved conversations">
            <div className="ws-split">
              <h2 className="ws-aside-title">Saved conversations</h2>
              <button type="button" onClick={startConversation} aria-label="Start a new conversation" className="ws-btn ws-btn--quiet">
                <MessageSquarePlus size={14} aria-hidden="true" />New
              </button>
            </div>
            <p className="ws-hint ws-inline ws-hint--top"><ShieldCheck size={12} aria-hidden="true" />Saved only in this browser</p>
            <div className="ws-conv-list">
              {conversations.length === 0 && (
                <p className="ws-conv-empty">Your questions and answers will appear here.</p>
              )}
              {conversations.map((conversation) => (
                <div key={conversation.id} className="ws-conv" data-active={activeConversationId === conversation.id}>
                  <button type="button" onClick={() => openConversation(conversation)} className="ws-conv__main">
                    <span className="ws-conv__title">{conversation.title}</span>
                    <span className="ws-conv__meta">{conversation.docName} · {new Date(conversation.updatedAt).toLocaleDateString()}</span>
                  </button>
                  <button type="button" onClick={() => deleteConversation(conversation.id)} aria-label={'Delete conversation: ' + conversation.title} className="ws-conv__delete">
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="ws-aside-title ws-aside-title--rule"><BookOpen size={13} aria-hidden="true" />How answers are sourced</h2>
            <div className="ws-prose">
              <p><b>Strict grounding.</b> Answers come only from retrieved document chunks.</p>
              <p><b>Citations.</b> Responses cite their sources from ChromaDB.</p>
              <p><b>Lean context.</b> The top three to five chunks keep local inference fast.</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
