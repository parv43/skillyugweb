"use client"

import React, { useState, useRef, useEffect } from "react"
import Link from "next/link"
import {
  Bot,
  User,
  Send,
  Phone,
  ArrowLeft,
  ChevronRight,
  GraduationCap,
  IndianRupee,
  Clock,
  Users,
  Rocket,
  CalendarCheck,
  RotateCcw,
  type LucideIcon,
} from "lucide-react"
import {
  ADVISOR_TEL_HREF,
  COUNSELLOR_FOLLOW_UP,
  PARENT_ASSISTANT_CATEGORIES,
  matchParentAssistantResponse,
  type AssistantAction,
  type CategoryId,
} from "@/lib/parentAssistant"

interface InteractiveChatDemoProps {
  id?: string
}

interface ChatMessage {
  role: "user" | "assistant"
  content: string
  action?: AssistantAction
}

const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  curriculum: GraduationCap,
  fees: IndianRupee,
  schedule: Clock,
  mentorship: Users,
  outcomes: Rocket,
  admissions: CalendarCheck,
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "Welcome! Ask anything about SKILLYUG's Classes 5–9 programme—including our **free demo**, **₹5,000 programme fee**, **9 PM–10 PM** batch timings, **mentorship**, **projects**, or **admissions**. Pick a category above or type a question below.",
  },
]

const INITIAL_FOLLOW_UPS = [
  "What will my child learn?",
  "What is the course fee?",
  COUNSELLOR_FOLLOW_UP,
]

function renderFormattedText(content: string) {
  const parts = content.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>
  })
}

export default function InteractiveChatDemo({ id = "ask-ai" }: InteractiveChatDemoProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES)
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null)
  const [followUpQuestions, setFollowUpQuestions] = useState<string[]>(INITIAL_FOLLOW_UPS)
  const [inputVal, setInputVal] = useState("")
  const [isTyping, setIsTyping] = useState(false)

  const chatContainerRef = useRef<HTMLDivElement>(null)
  const inputFormRef = useRef<HTMLFormElement>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hasInteractedRef = useRef(false)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  useEffect(() => {
    if (!hasInteractedRef.current) return
    const container = chatContainerRef.current
    if (!container) return
    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    })
  }, [messages, isTyping])

  const selectedCategory =
    PARENT_ASSISTANT_CATEGORIES.find((cat) => cat.id === selectedCategoryId) || null

  const handleSend = (rawText: string) => {
    const trimmed = rawText.trim()
    if (!trimmed || isTyping) return

    hasInteractedRef.current = true
    setMessages((prev) => [...prev, { role: "user", content: trimmed }])
    setInputVal("")
    setIsTyping(true)

    const reply = matchParentAssistantResponse(trimmed, selectedCategoryId)

    timeoutRef.current = setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: reply.answer,
          action: reply.action,
        },
      ])
      if (reply.followUpQuestions.length > 0) {
        setFollowUpQuestions(reply.followUpQuestions)
      }
      if (reply.categoryId && !selectedCategoryId) {
        setSelectedCategoryId(reply.categoryId)
      }
      setIsTyping(false)
    }, 450)
  }

  const handleReset = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    hasInteractedRef.current = false
    setIsTyping(false)
    setMessages(INITIAL_MESSAGES)
    setSelectedCategoryId(null)
    setFollowUpQuestions(INITIAL_FOLLOW_UPS)
    setInputVal("")
  }

  const handleInputFocus = () => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return
    setTimeout(() => {
      inputFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
    }, 180)
  }

  return (
    <section
      id={id}
      className="relative w-full scroll-mt-20 md:scroll-mt-24 pt-14 pb-36 md:py-24 bg-transparent overflow-x-clip border-t border-slate-200/60 dark:border-white/5"
    >
      {/* Restrained SKILLYUG Blue/Orange Ambient Glow */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] md:w-[760px] h-[520px] bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-[#0060aa]/8 via-[#ff8b12]/5 to-transparent dark:from-[#0060aa]/15 dark:via-[#ff8b12]/5 rounded-full pointer-events-none" />

      {/* Section Header */}
      <div className="text-center mb-7 md:mb-10 px-5 sm:px-6 max-w-3xl mx-auto relative z-20">
        <h2 className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#0060aa] via-[#3b82f6] to-[#ff8b12] pb-1.5 mb-3 tracking-tight leading-tight">
          Meet Your SKILLYUG Assistant
        </h2>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base md:text-lg font-normal leading-relaxed max-w-2xl mx-auto">
          Get instant answers about our Classes 5–9 programmes, fees, 9 PM–10 PM class timings, and admissions.
        </p>
      </div>

      {/* Parent Assistant Container */}
      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 relative z-10">
        <div className="w-full bg-white/95 dark:bg-[#0a0f1c]/95 rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.05)] dark:shadow-[0_0_40px_rgba(0,96,170,0.08)] overflow-hidden flex flex-col">
          {/* Assistant Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0060aa] to-[#ff8b12] flex items-center justify-center shrink-0 shadow-sm text-white">
                <Bot className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-slate-900 dark:text-white font-bold text-sm sm:text-base leading-tight truncate">
                  SKILLYUG Parent Assistant
                </h3>
                <p className="text-xs font-normal text-slate-500 dark:text-slate-400 truncate">
                  Programmes, fees &amp; batch guidance
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Reset conversation"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}

              <a
                href={ADVISOR_TEL_HREF}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-[#0060aa] to-[#ff8b12] hover:from-[#005291] hover:to-[#e0770b] shadow-sm transition-all"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Talk to Advisor</span>
              </a>
            </div>
          </div>

          {/* Structured 6-Category Navigator */}
          <div className="px-3.5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200/70 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.01]">
            {!selectedCategory ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Select a category
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-2.5">
                  {PARENT_ASSISTANT_CATEGORIES.map((category) => {
                    const Icon = CATEGORY_ICONS[category.id]
                    const isOrange = category.accent === "orange"
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(category.id)}
                        className="group text-left rounded-xl p-2.5 sm:p-3 bg-white dark:bg-white/[0.03] border border-slate-200/90 dark:border-white/10 hover:border-[#0060aa]/50 dark:hover:border-[#ff8b12]/50 hover:shadow-sm transition-all cursor-pointer flex items-center gap-2.5 min-w-0"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isOrange
                              ? "bg-[#ff8b12]/10 text-[#e0770b] dark:bg-[#ff8b12]/15 dark:text-[#ff9d3b]"
                              : "bg-[#0060aa]/10 text-[#0060aa] dark:bg-[#0060aa]/20 dark:text-[#60a5fa]"
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug break-words">
                            {category.title}
                          </div>
                          <div className="hidden sm:block text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {category.description}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(null)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0060aa] dark:text-[#60a5fa] bg-[#0060aa]/10 dark:bg-[#0060aa]/20 hover:bg-[#0060aa]/15 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All Categories</span>
                  </button>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {selectedCategory.title}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedCategory.questions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isTyping}
                      onClick={() => handleSend(item.question)}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-medium leading-snug bg-white dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:border-[#0060aa]/50 dark:hover:border-[#ff8b12]/50 hover:bg-blue-50/40 dark:hover:bg-white/[0.08] transition-all cursor-pointer flex items-center justify-between gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="whitespace-normal break-words">{item.question}</span>
                      <ChevronRight
                        className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Conversation Thread */}
          <div
            ref={chatContainerRef}
            aria-live="polite"
            className="flex-1 min-h-[200px] max-h-[340px] sm:max-h-[380px] overflow-y-auto px-3.5 sm:px-6 py-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800 scrollbar-track-transparent"
          >
            {messages.map((msg, i) => {
              const isUser = msg.role === "user"
              return (
                <div
                  key={i}
                  className={`flex items-start gap-2.5 sm:gap-3.5 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-full bg-[#0060aa]/10 dark:bg-[#0060aa]/20 border border-[#0060aa]/20 dark:border-[#60a5fa]/30 flex items-center justify-center mt-0.5 text-[#0060aa] dark:text-[#60a5fa]">
                      <Bot className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}

                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3.5 ${
                      isUser
                        ? "bg-[#0060aa] text-white rounded-tr-sm shadow-sm dark:bg-[#0060aa]/85 dark:border dark:border-blue-400/30"
                        : "bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 rounded-tl-sm"
                    }`}
                  >
                    <p
                      className={`text-[13.5px] sm:text-[15px] font-normal leading-relaxed whitespace-pre-wrap break-words ${
                        isUser ? "text-white" : "text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {isUser ? msg.content : renderFormattedText(msg.content)}
                    </p>

                    {!isUser && msg.action && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap gap-2">
                        {msg.action.external ? (
                          <a
                            href={msg.action.href}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ff8b12]/15 text-[#c2410c] dark:bg-[#ff8b12]/20 dark:text-[#ff9d3b] hover:bg-[#ff8b12]/25 transition-colors"
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            <span>{msg.action.label}</span>
                          </a>
                        ) : (
                          <Link
                            href={msg.action.href}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#0060aa]/10 text-[#0060aa] dark:bg-[#0060aa]/25 dark:text-[#60a5fa] hover:bg-[#0060aa]/20 transition-colors"
                          >
                            <span>{msg.action.label}</span>
                            <ChevronRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-full bg-[#ff8b12]/15 dark:bg-[#ff8b12]/20 border border-[#ff8b12]/30 flex items-center justify-center mt-0.5 text-[#c2410c] dark:text-[#ff9d3b]">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                </div>
              )
            })}

            {isTyping && (
              <div className="flex items-start gap-2.5 sm:gap-3.5">
                <div className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-full bg-[#0060aa]/10 dark:bg-[#0060aa]/20 border border-[#0060aa]/20 dark:border-[#60a5fa]/30 flex items-center justify-center mt-0.5 text-[#0060aa] dark:text-[#60a5fa]">
                  <Bot className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 rounded-2xl rounded-tl-sm px-4 py-3.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-[#0060aa] dark:bg-[#60a5fa] rounded-full animate-bounce-dot-1" />
                  <span className="w-2 h-2 bg-[#0060aa] dark:bg-[#60a5fa] rounded-full animate-bounce-dot-2" />
                  <span className="w-2 h-2 bg-[#ff8b12] dark:bg-[#ff9d3b] rounded-full animate-bounce-dot-3" />
                </div>
              </div>
            )}
          </div>

          {/* Follow-up Bar & Accessible Input */}
          <div className="p-3.5 sm:p-4 bg-slate-50/70 dark:bg-white/[0.02] border-t border-slate-200/70 dark:border-white/10">
            {(followUpQuestions.length > 0 || selectedCategoryId !== null) && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-3">
                {selectedCategoryId !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-[#0060aa] dark:text-[#60a5fa] bg-[#0060aa]/10 dark:bg-[#0060aa]/20 hover:bg-[#0060aa]/15 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                    <span>Categories</span>
                  </button>
                )}

                {followUpQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={isTyping}
                    onClick={() => handleSend(question)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium text-left whitespace-normal break-words text-slate-700 dark:text-slate-200 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-[#0060aa]/45 dark:hover:border-[#ff8b12]/45 hover:bg-slate-100/70 dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer"
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}

            <form
              ref={inputFormRef}
              onSubmit={(e) => {
                e.preventDefault()
                handleSend(inputVal)
              }}
              className="relative flex items-center"
            >
              <label htmlFor="interactive-chat-input" className="sr-only">
                Ask a parent question about SKILLYUG
              </label>
              <input
                id="interactive-chat-input"
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onFocus={handleInputFocus}
                placeholder="Ask about curriculum, fees, timings, or admission..."
                disabled={isTyping}
                className="w-full bg-white dark:bg-[#0f172a] border border-slate-300/80 dark:border-white/15 rounded-xl py-3 pl-3.5 sm:pl-4 pr-14 text-base sm:text-sm font-normal text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#0060aa] dark:focus:border-[#ff8b12] focus:ring-2 focus:ring-[#0060aa]/15 dark:focus:ring-[#ff8b12]/20 shadow-xs transition-all disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!inputVal.trim() || isTyping}
                aria-label="Send message"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 bg-gradient-to-r from-[#0060aa] to-[#ff8b12] hover:from-[#005291] hover:to-[#e0770b] rounded-lg flex items-center justify-center text-white disabled:opacity-45 transition-all shadow-sm cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}
