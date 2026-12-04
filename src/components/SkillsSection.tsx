/* eslint-disable @next/next/no-img-element */
"use client"

import React, { useEffect, useRef } from "react"

interface LearningArea {
  title: string
  description: string
  image: string
  accent: "blue" | "orange"
}

const LEARNING_AREAS: LearningArea[] = [
  {
    title: "Artificial Intelligence & AI Tools",
    description: "Understand AI and learn to use tools effectively and responsibly.",
    image: "/images/learn/ai-tools.svg",
    accent: "blue",
  },
  {
    title: "Python Programming & Libraries",
    description: "Learn programming fundamentals, logical thinking and useful Python libraries.",
    image: "/images/learn/python-programming.svg",
    accent: "orange",
  },
  {
    title: "Machine Learning Fundamentals",
    description: "Understand how machines learn from data and recognize patterns.",
    image: "/images/learn/machine-learning.svg",
    accent: "blue",
  },
  {
    title: "Web Development",
    description: "Learn how websites are designed, developed and brought to life.",
    image: "/images/learn/web-development.svg",
    accent: "orange",
  },
  {
    title: "Automation & Practical Projects",
    description: "Explore automation workflows and apply learning through hands-on projects.",
    image: "/images/learn/automation-projects.svg",
    accent: "blue",
  },
]

export default function SkillsSection() {
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const cards = section.querySelectorAll(".skill-card")
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      cards.forEach((card) => card.classList.add("skill-card-visible"))
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("skill-card-visible")
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    )

    cards.forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={sectionRef}
      id="what-they-learn"
      className="relative w-full scroll-mt-20 md:scroll-mt-24 pt-14 pb-36 md:py-28 bg-transparent overflow-x-clip flex flex-col items-center justify-center border-t border-b border-slate-200/40 dark:border-white/5"
    >
      {/* Existing Classroom Background Layer with theme-aware overlay */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src="/classroom.webp"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#f8fafc]/85 dark:bg-[#020617]/90" />
      </div>

      {/* Subtle SKILLYUG Blue-Orange Ambient Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] md:w-[820px] h-[520px] md:h-[640px] bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-[#0060aa]/10 via-[#ff8b12]/5 to-transparent dark:from-[#0060aa]/15 dark:via-[#ff8b12]/5 pointer-events-none rounded-full z-10" />

      {/* Section Header */}
      <div className="w-full flex justify-center mb-8 md:mb-14 z-20 px-5 sm:px-6">
        <div className="text-center max-w-2xl w-full mx-auto">
          <h2 className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#0060aa] via-[#3b82f6] to-[#ff8b12] mb-3 md:mb-4 tracking-tight leading-tight">
            What Students Will Learn
          </h2>
          <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base md:text-lg font-normal leading-relaxed">
            Five core learning areas combining AI fluency, programming foundations, and hands-on building.
          </p>
        </div>
      </div>

      {/* Unified Vertical List Layout (Mobile & Desktop) */}
      <div className="w-full max-w-3xl mx-auto px-5 sm:px-6 z-20 relative">
        <ol className="flex flex-col divide-y divide-slate-200/80 dark:divide-white/10">
          {LEARNING_AREAS.map((area, idx) => {
            const tileAccent =
              area.accent === "orange"
                ? "border-[#ff8b12]/25 dark:border-[#ff8b12]/30 group-hover:border-[#ff8b12]/50"
                : "border-[#0060aa]/20 dark:border-[#38bdf8]/25 group-hover:border-[#0060aa]/45"

            return (
              <li
                key={area.title}
                className="skill-card group flex items-center gap-4 sm:gap-7 py-4 sm:py-6 first:pt-1 last:pb-1 opacity-0"
                style={{ transitionDelay: `${idx * 70}ms` }}
              >
                <div
                  className={`w-16 h-16 sm:w-20 sm:h-20 aspect-square rounded-2xl shrink-0 p-2 sm:p-2.5 bg-white/95 dark:bg-[#0f172a]/90 border ${tileAccent} shadow-sm flex items-center justify-center transition-all duration-300 group-hover:-translate-y-0.5`}
                >
                  <img
                    src={area.image}
                    alt=""
                    aria-hidden="true"
                    width={80}
                    height={80}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white leading-snug mb-1 group-hover:text-[#0060aa] dark:group-hover:text-[#ff9d3b] transition-colors">
                    {area.title}
                  </h3>
                  <p className="text-sm sm:text-base font-normal text-slate-700 dark:text-slate-300 leading-relaxed">
                    {area.description}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
