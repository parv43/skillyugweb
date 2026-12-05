export interface HomeFaqItem {
  question: string
  answer: string
  href?: string
  linkLabel?: string
}

export const homeFaqItems: HomeFaqItem[] = [
  {
    question: "What exactly will my child learn at Skillyug?",
    answer:
      "Students learn across five core areas: Artificial Intelligence & AI Tools, Python Programming & Libraries, Machine Learning Fundamentals, Web Development, and Automation & Practical Projects—combining clear concepts with guided hands-on building.",
    href: "/#what-they-learn",
    linkLabel: "Explore what students learn",
  },
  {
    question: "Is this suitable for a Class 8 student?",
    answer:
      "Yes. Skillyug is designed for students in Classes 5 to 9. No prior coding background is needed—lessons guide students step by step from AI fundamentals through Python coding, web development, and practical projects.",
    href: "/#ask-ai",
    linkLabel: "Ask the SKILLYUG Assistant",
  },
  {
    question: "What kind of projects do students build?",
    answer:
      "Students apply their learning through hands-on projects across AI tools, foundational Python programming, web development pages, and automation workflows so they build practical confidence.",
    href: "/#projects",
    linkLabel: "View learning outcomes",
  },
  {
    question: "How can I enrol my child?",
    answer:
      "You can start by attending our free demo session. After the demo, if you feel the programme is right for your child, you can proceed with enrolment for ₹5,000.",
    href: "tel:7817831143",
    linkLabel: "Connect with our counsellor",
  },
]
