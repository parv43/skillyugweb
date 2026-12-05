export type CategoryId =
  | "curriculum"
  | "fees"
  | "schedule"
  | "mentorship"
  | "outcomes"
  | "admissions"

export interface AssistantAction {
  label: string
  href: string
  external?: boolean
}

export interface AssistantQuestion {
  id: string
  question: string
  answer: string
  followUpIds?: string[]
  action?: AssistantAction
}

export interface AssistantCategory {
  id: CategoryId
  title: string
  shortLabel: string
  description: string
  accent: "blue" | "orange"
  questions: AssistantQuestion[]
}

export interface AssistantReply {
  answer: string
  categoryId?: CategoryId
  followUpQuestions: string[]
  action?: AssistantAction
}

export const ADVISOR_PHONE = "7817831143"
export const ADVISOR_TEL_HREF = `tel:${ADVISOR_PHONE}`

export const PARENT_ASSISTANT_CATEGORIES: AssistantCategory[] = [
  {
    id: "curriculum",
    title: "Course & Curriculum",
    shortLabel: "Curriculum",
    description: "AI, Python, ML & grades",
    accent: "blue",
    questions: [
      {
        id: "curr-what-learn",
        question: "What will my child learn?",
        answer:
          "Students learn across five structured areas designed for Classes 5–9:\n\n1. Artificial Intelligence & AI Tools — understand AI and use tools effectively and responsibly.\n2. Python Programming & Libraries — learn coding fundamentals, logical thinking, and useful Python libraries.\n3. Machine Learning Fundamentals — understand how machines learn from data and recognize patterns.\n4. Web Development — learn how websites are designed, developed, and brought to life.\n5. Automation & Practical Projects — explore automation workflows and apply learning hands-on.",
        followUpIds: ["curr-classes", "curr-projects"],
        action: { label: "View Learning Areas", href: "/#what-they-learn" },
      },
      {
        id: "curr-classes",
        question: "Is this suitable for Classes 5–9?",
        answer:
          "Yes. The programme is designed specifically for students in Classes 5–9. Concepts begin with beginner-friendly explanations and guided practice before moving into Python programming, Machine Learning fundamentals, Web Development, and hands-on projects—so no prior coding background is required.",
        followUpIds: ["curr-stack", "sched-timings"],
      },
      {
        id: "curr-stack",
        question: "Do students learn AI, Python, Machine Learning and Web Development?",
        answer:
          "Yes—all four pillars are part of the curriculum. Students learn responsible AI usage, Python programming fundamentals with useful libraries, Machine Learning fundamentals (how machines learn from data and patterns), Web Development, and Automation & Practical Projects.",
        followUpIds: ["curr-projects", "out-coding"],
      },
      {
        id: "curr-projects",
        question: "Do students work on practical projects?",
        answer:
          "Yes. Instead of passive theory alone, students regularly apply concepts in guided practical activities and hands-on projects across AI tools, Python exercises, automation workflows, and web building.",
        followUpIds: ["out-what-projects", "adm-demo"],
      },
    ],
  },
  {
    id: "fees",
    title: "Fees & Payment",
    shortLabel: "Fees",
    description: "Pricing from ₹5,000 & options",
    accent: "orange",
    questions: [
      {
        id: "fee-course",
        question: "What is the course fee?",
        answer:
          "Programme pricing starts from ₹5,000, with full programme fee options up to ₹10,000 depending on the applicable batch plan or eligible promo code on the booking page. Families can also begin seat reservation at ₹1,500 on /book-slot or speak with our advisor to confirm the exact payable fee.",
        followUpIds: ["fee-start-5000", "fee-options"],
        action: { label: "View Booking Page", href: "/book-slot" },
      },
      {
        id: "fee-start-5000",
        question: "Does the programme start from ₹5,000?",
        answer:
          "Yes, programme pricing starts from ₹5,000. Our admissions advisor can walk you through the exact applicable fee structure and current batch details before you reserve a seat.",
        followUpIds: ["fee-additional", "adm-advisor"],
        action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "fee-additional",
        question: "Are there any additional charges?",
        answer:
          "There are no hidden syllabus charges inside the portal. To verify exact payable fees and payment details for an upcoming batch, please confirm directly with our admissions advisor.",
        followUpIds: ["fee-options", "adm-advisor"],
        action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "fee-options",
        question: "What payment options are available?",
        answer:
          "Online enrollment on the Book Slot page is processed via Razorpay, supporting full enrollment or a ₹1,500 seat reservation option. For exact payment options or assistance, our advisor is happy to help.",
        followUpIds: ["adm-enroll", "adm-advisor"],
        action: { label: "Go to Enrollment", href: "/book-slot" },
      },
    ],
  },
  {
    id: "schedule",
    title: "Class Schedule",
    shortLabel: "Schedule",
    description: "9 PM–10 PM live batch timings",
    accent: "blue",
    questions: [
      {
        id: "sched-timings",
        question: "What are the class timings?",
        answer:
          "The confirmed standard timing for all upcoming SKILLYUG batches is **9 PM–10 PM** IST, designed so school students in Classes 5–9 can attend comfortably after school and homework hours.",
        followUpIds: ["sched-next-batch", "sched-length"],
      },
      {
        id: "sched-next-batch",
        question: "When will the next batch start?",
        answer:
          "All upcoming batches follow our **9 PM–10 PM** timing. Because cohort start dates are scheduled per intake, please connect with an advisor directly so we can share the exact confirmed start date for the next batch.",
        followUpIds: ["adm-seats", "adm-advisor"],
        action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "sched-count",
        question: "How many classes will there be?",
        answer:
          "The exact class count and full cohort calendar are confirmed per upcoming batch intake rather than fixed in advance here. Please speak with our advisor to receive the confirmed session plan for the next **9 PM–10 PM** batch.",
        followUpIds: ["sched-length", "sched-next-batch"],
        action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "sched-length",
        question: "How long is each class?",
        answer:
          "Each live class runs for **1 hour** during our confirmed **9 PM–10 PM** evening slot.",
        followUpIds: ["ment-missed", "sched-next-batch"],
      },
    ],
  },
  {
    id: "mentorship",
    title: "Mentorship & Support",
    shortLabel: "Mentorship",
    description: "Guidance, tracking & recordings",
    accent: "orange",
    questions: [
      {
        id: "ment-teachers",
        question: "Who teaches the students?",
        answer:
          "Live classes are taught by SKILLYUG instructors and mentors who guide students step by step from AI concepts to Python coding and project building. Please connect with an advisor if you would like details on the assigned mentor for an upcoming batch.",
        followUpIds: ["ment-attention", "adm-demo"],
        action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "ment-attention",
        question: "Will students receive individual attention?",
        answer:
          "Yes. Live sessions are structured for Classes 5–9 with guided walkthroughs, interactive Q&A, and mentor feedback so students can ask doubts comfortably while practicing.",
        followUpIds: ["ment-progress", "ment-missed"],
      },
      {
        id: "ment-progress",
        question: "Can parents track their child's progress?",
        answer:
          "Yes. Enrolled students and parents can view session progress, upcoming schedule updates, and class recordings inside the My Batch portal, and you can reach our support team or advisor anytime for direct updates.",
        followUpIds: ["ment-missed", "adm-advisor"],
      },
      {
        id: "ment-missed",
        question: "What happens if a student misses a class?",
        answer:
          "No problem—recordings of live classes are uploaded to the student's **My Batch** portal so your child can catch up on any missed session at their own pace.",
        followUpIds: ["sched-timings", "curr-what-learn"],
      },
    ],
  },
  {
    id: "outcomes",
    title: "Projects & Learning Outcomes",
    shortLabel: "Outcomes",
    description: "Practical builds & coding skills",
    accent: "blue",
    questions: [
      {
        id: "out-what-projects",
        question: "What projects will students build?",
        answer:
          "Students apply what they learn through practical hands-on builds—combining responsible AI tools, foundational Python scripts, basic web development exercises, and automation workflows into student projects they can present confidently.",
        followUpIds: ["out-coding", "out-skills"],
      },
      {
        id: "out-coding",
        question: "Will students learn practical coding?",
        answer:
          "Yes. Alongside learning how to use AI tools effectively, students practice logical thinking, Python programming fundamentals with useful libraries, and Web Development basics so they learn how software is built—not just how to type prompts.",
        followUpIds: ["out-automation", "curr-stack"],
      },
      {
        id: "out-automation",
        question: "Will they create automation workflows?",
        answer:
          "Yes. Automation & Practical Projects is one of our five core learning areas—students explore how automation workflows operate and apply them in guided hands-on projects.",
        followUpIds: ["out-skills", "curr-projects"],
      },
      {
        id: "out-skills",
        question: "What skills will they develop?",
        answer:
          "Students develop responsible AI tool usage, structured logical thinking, introductory Python programming, an understanding of how Machine Learning works with data and patterns, foundational Web Development skills, and practical project confidence.",
        followUpIds: ["adm-demo", "fee-course"],
      },
    ],
  },
  {
    id: "admissions",
    title: "Admission & Demo",
    shortLabel: "Admission",
    description: "Demo booking, seats & enrollment",
    accent: "orange",
    questions: [
      {
        id: "adm-demo",
        question: "How can I book a demo?",
        answer:
          "To book a demo or counseling call for your child, tap **Talk to Advisor** to call **7817831143** or send us a quick message in the Contact section on this page. Our team will help you schedule the next available demo session.",
        followUpIds: ["adm-advisor", "adm-enroll"],
        action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "adm-enroll",
        question: "How do I enrol my child?",
        answer:
          "You can enroll online via our **Book Slot** page—sign in, enter student and parent details (Classes 5–9), and complete payment securely through Razorpay. If you prefer confirmation before enrolling, speak with our advisor first.",
        followUpIds: ["fee-course", "adm-seats"],
        action: { label: "Book Your Seat", href: "/book-slot" },
      },
      {
        id: "adm-advisor",
        question: "How can I speak to an advisor?",
        answer:
          "You can call our admissions advisor directly at **7817831143** (Monday–Friday, 9:00 AM–6:00 PM IST) using the **Talk to Advisor** button right in this assistant, or submit your details in the Contact form below.",
        followUpIds: ["adm-demo", "sched-next-batch"],
        action: { label: "Call 7817831143", href: ADVISOR_TEL_HREF, external: true },
      },
      {
        id: "adm-seats",
        question: "Are seats currently available?",
        answer:
          "Seat availability updates dynamically as families enroll and is not shown as a live counter here. Please contact our advisor at **7817831143** to confirm live seat availability for the upcoming **9 PM–10 PM** batch.",
        followUpIds: ["adm-enroll", "adm-advisor"],
        action: { label: "Check With Advisor", href: ADVISOR_TEL_HREF, external: true },
      },
    ],
  },
]

const QUESTION_BY_ID: Record<string, { categoryId: CategoryId; item: AssistantQuestion }> =
  PARENT_ASSISTANT_CATEGORIES.reduce(
    (acc, category) => {
      category.questions.forEach((item) => {
        acc[item.id] = { categoryId: category.id, item }
      })
      return acc
    },
    {} as Record<string, { categoryId: CategoryId; item: AssistantQuestion }>
  )

function resolveFollowUpQuestions(ids?: string[], excludeQuestion?: string): string[] {
  if (!ids || ids.length === 0) return []
  return ids
    .map((id) => QUESTION_BY_ID[id]?.item.question)
    .filter((q): q is string => Boolean(q) && q !== excludeQuestion)
    .slice(0, 2)
}

function buildReplyFromQuestion(
  categoryId: CategoryId,
  item: AssistantQuestion
): AssistantReply {
  return {
    answer: item.answer,
    categoryId,
    followUpQuestions: resolveFollowUpQuestions(item.followUpIds, item.question),
    action: item.action,
  }
}

export function matchParentAssistantResponse(
  rawInput: string,
  activeCategoryId?: CategoryId | null
): AssistantReply {
  const normalized = rawInput.trim().toLowerCase()

  // 1. Exact curated question match
  for (const category of PARENT_ASSISTANT_CATEGORIES) {
    const exact = category.questions.find(
      (q) => q.question.toLowerCase() === normalized
    )
    if (exact) {
      return buildReplyFromQuestion(category.id, exact)
    }
  }

  // 2. High-precision intent matching across verified SKILLYUG facts
  if (
    normalized.includes("miss") ||
    normalized.includes("recording") ||
    normalized.includes("replay") ||
    normalized.includes("absent")
  ) {
    const entry = QUESTION_BY_ID["ment-missed"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("track") ||
    normalized.includes("progress") ||
    normalized.includes("report") ||
    normalized.includes("parent update")
  ) {
    const entry = QUESTION_BY_ID["ment-progress"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("individual") ||
    normalized.includes("doubt") ||
    normalized.includes("personal attention") ||
    normalized.includes("batch size")
  ) {
    const entry = QUESTION_BY_ID["ment-attention"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("teacher") ||
    normalized.includes("mentor") ||
    normalized.includes("faculty") ||
    normalized.includes("instructor") ||
    normalized.includes("who teaches")
  ) {
    const entry = QUESTION_BY_ID["ment-teachers"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("seat") ||
    normalized.includes("available") ||
    normalized.includes("vacancy") ||
    normalized.includes("left")
  ) {
    const entry = QUESTION_BY_ID["adm-seats"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("demo") ||
    normalized.includes("trial") ||
    normalized.includes("sample class")
  ) {
    const entry = QUESTION_BY_ID["adm-demo"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("advisor") ||
    normalized.includes("call") ||
    normalized.includes("phone") ||
    normalized.includes("contact") ||
    normalized.includes("speak") ||
    normalized.includes("talk")
  ) {
    const entry = QUESTION_BY_ID["adm-advisor"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("enrol") ||
    normalized.includes("enroll") ||
    normalized.includes("register") ||
    normalized.includes("book") ||
    normalized.includes("join") ||
    normalized.includes("admission")
  ) {
    const entry = QUESTION_BY_ID["adm-enroll"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("additional charge") ||
    normalized.includes("hidden") ||
    normalized.includes("extra fee") ||
    normalized.includes("extra charge")
  ) {
    const entry = QUESTION_BY_ID["fee-additional"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("installment") ||
    normalized.includes("payment") ||
    normalized.includes("razorpay") ||
    normalized.includes("upi") ||
    normalized.includes("emi") ||
    normalized.includes("pay")
  ) {
    const entry = QUESTION_BY_ID["fee-options"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("5000") ||
    normalized.includes("5,000") ||
    normalized.includes("start from")
  ) {
    const entry = QUESTION_BY_ID["fee-start-5000"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("fee") ||
    normalized.includes("price") ||
    normalized.includes("cost") ||
    normalized.includes("pricing") ||
    normalized.includes("rupee") ||
    normalized.includes("rs") ||
    normalized.includes("₹")
  ) {
    const entry = QUESTION_BY_ID["fee-course"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("how long") ||
    normalized.includes("duration of each") ||
    normalized.includes("class length")
  ) {
    const entry = QUESTION_BY_ID["sched-length"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("how many") ||
    normalized.includes("total class") ||
    normalized.includes("number of class") ||
    normalized.includes("sessions") ||
    normalized.includes("duration")
  ) {
    const entry = QUESTION_BY_ID["sched-count"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("next batch") ||
    normalized.includes("start date") ||
    normalized.includes("when does") ||
    normalized.includes("when will") ||
    normalized.includes("upcoming batch")
  ) {
    const entry = QUESTION_BY_ID["sched-next-batch"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("time") ||
    normalized.includes("timing") ||
    normalized.includes("schedule") ||
    normalized.includes("pm") ||
    normalized.includes("evening")
  ) {
    const entry = QUESTION_BY_ID["sched-timings"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (normalized.includes("automation") || normalized.includes("workflow")) {
    const entry = QUESTION_BY_ID["out-automation"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (normalized.includes("skill") || normalized.includes("outcome")) {
    const entry = QUESTION_BY_ID["out-skills"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("python") ||
    normalized.includes("machine learning") ||
    normalized.includes("web dev") ||
    normalized.includes("coding") ||
    normalized.includes("libraries")
  ) {
    const entry = QUESTION_BY_ID["curr-stack"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (normalized.includes("project") || normalized.includes("build")) {
    const entry = QUESTION_BY_ID["out-what-projects"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("class 5") ||
    normalized.includes("class 6") ||
    normalized.includes("class 7") ||
    normalized.includes("class 8") ||
    normalized.includes("class 9") ||
    normalized.includes("classes 5") ||
    normalized.includes("age") ||
    normalized.includes("grade") ||
    normalized.includes("suitable") ||
    normalized.includes("beginner")
  ) {
    const entry = QUESTION_BY_ID["curr-classes"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  if (
    normalized.includes("learn") ||
    normalized.includes("curriculum") ||
    normalized.includes("syllabus") ||
    normalized.includes("teach") ||
    normalized.includes("course") ||
    normalized.includes("program") ||
    normalized.includes("ai tool") ||
    normalized.includes("skillyug")
  ) {
    const entry = QUESTION_BY_ID["curr-what-learn"]
    return buildReplyFromQuestion(entry.categoryId, entry.item)
  }

  // 3. Follow-up awareness inside the active category
  if (
    activeCategoryId &&
    (normalized.includes("more") ||
      normalized.includes("detail") ||
      normalized.includes("yes") ||
      normalized.includes("next") ||
      normalized.includes("explain"))
  ) {
    const cat = PARENT_ASSISTANT_CATEGORIES.find((c) => c.id === activeCategoryId)
    if (cat && cat.questions[0]) {
      return buildReplyFromQuestion(cat.id, cat.questions[0])
    }
  }

  // 4. Honest fallback directing to categories or advisor
  return {
    answer:
      "I can help with questions about SKILLYUG's curriculum (Classes 5–9), fees starting from ₹5,000, upcoming 9 PM–10 PM batch timings, mentorship, projects, or admissions. Select a topic above or connect directly with our advisor at **7817831143** for personalized guidance.",
    followUpQuestions: [
      "What will my child learn?",
      "What are the class timings?",
    ],
    action: { label: "Talk to Advisor", href: ADVISOR_TEL_HREF, external: true },
  }
}
