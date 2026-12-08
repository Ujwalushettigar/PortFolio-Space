/**
 * Centralized portfolio dataset for THE UJWAL EXPEDITION.
 * Every entry is strictly sourced from PROJECT_BRIEF.md, Phase 6 links,
 * and verified public GitHub repositories documented in docs/PHASE6_CONTENT_SOURCES.md.
 * Unverified or missing items use explicit 'TODO' placeholders and are handled
 * gracefully by UI components via isTodoValue().
 */

export function isTodoValue(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' || trimmed === 'TODO' || trimmed.startsWith('TODO:');
  }
  return false;
}

export const EXPEDITION_META = {
  title: 'THE UJWAL EXPEDITION',
  subtitle: 'UJWAL // ORBITAL MISSION CONTROL DEVELOPER LOG — 2026',
  introHeadline: 'Computer Science Engineering Student & Full-Stack Builder',
};

export const PROFILE_DATA = {
  name: 'Ujwal U Shettigar',
  role: 'Computer Science Engineering student',
  institution: 'Sahyadri College of Engineering and Management, Mangalore',
  location: 'Udupi, Karnataka, India',
  expectedGraduation: '2028',
  cgpa: '9.21/10',
  summary: 'TODO', // Not supplied in PROJECT_BRIEF.md
  portraitUrl: 'TODO', // PROJECT_BRIEF.md: "A professional portrait if I add one later"
};

export const SKILLS_DATA = [
  {
    id: 'programming',
    label: 'Programming',
    orbitCode: 'CORE-01',
    items: [
      { id: 'cpp', name: 'C++' },
      { id: 'javascript', name: 'JavaScript' },
    ],
  },
  {
    id: 'frontend',
    label: 'Frontend',
    orbitCode: 'UI-02',
    items: [
      { id: 'react', name: 'React' },
      { id: 'nextjs', name: 'Next.js' },
      { id: 'tailwind', name: 'Tailwind CSS' },
    ],
  },
  {
    id: 'backend',
    label: 'Backend',
    orbitCode: 'API-03',
    items: [
      { id: 'nodejs', name: 'Node.js' },
      { id: 'expressjs', name: 'Express.js' },
    ],
  },
  {
    id: 'databases',
    label: 'Databases',
    orbitCode: 'DATA-04',
    items: [
      { id: 'supabase', name: 'Supabase' },
      { id: 'firebase', name: 'Firebase' },
      { id: 'sql', name: 'SQL' },
    ],
  },
  {
    id: 'tools-foundations',
    label: 'Tools & Other Technologies',
    orbitCode: 'SYS-05',
    items: [
      { id: 'git', name: 'Git' },
      { id: 'github', name: 'GitHub' },
      { id: 'linux', name: 'Linux' },
      { id: 'dsa', name: 'DSA' },
      { id: 'oop', name: 'OOP' },
      { id: 'stl', name: 'STL' },
      { id: 'opengl', name: 'OpenGL and graphics programming' },
    ],
  },
];

export const PROJECTS_DATA = [
  {
    id: 'quickfix-grocery',
    title: 'QuickFix Grocery',
    subtitle: 'Full-Stack Quick-Commerce Order Fulfillment & Delivery Platform',
    description:
      'Full-stack grocery order fulfillment and delivery platform managing the end-to-end order lifecycle across four dedicated role workspaces: Customer ordering, dark-store Picker fulfillment with substitution approvals, Delivery Partner dispatch, and Admin analytics.',
    role: 'TODO', // Collaborative repo with Sweekk; individual role not specified
    techStack: [
      'React',
      'Vite',
      'Tailwind CSS',
      'JavaScript',
      'Node.js',
      'Express.js',
      'PostgreSQL',
      'Supabase Realtime',
    ],
    features: [
      'Four decoupled role workspaces: Customer, Store Picker, Delivery Partner, and Admin',
      'Live order lifecycle synchronization via Supabase Postgres change streams',
      'Inventory substitution workflow enforcing a bounded 15-second customer response window',
      'Role-based route protection and fulfillment SLA / dispute visibility for admins',
    ],
    githubUrl: 'https://github.com/Sweekk/no-delivery',
    liveUrl: 'TODO',
    screenshotUrl: 'TODO',
  },
  {
    id: 'ai-doc-intelligence',
    title: 'AI Document Intelligence Platform',
    subtitle: 'AIDoc — AI Complaint Analyser',
    description:
      'Full-stack React, Express, and MongoDB application integrating AI (Google Gemini / Groq SDK) to automate customer complaint and text submission triage with instant sentiment analysis, priority classification, category detection, and draft resolution replies.',
    role: 'TODO',
    techStack: [
      'React 19',
      'Vite',
      'React Router DOM',
      'Node.js',
      'Express.js',
      'MongoDB',
      'Mongoose',
      'Google Gemini AI',
      'Groq SDK',
    ],
    features: [
      'Automated complaint submission with AI sentiment scoring and priority classification',
      'Category detection and pre-generated context-aware response drafts',
      'Dashboard analytics, filterable complaint list, and detailed triage view',
      'Express controller-service backend paired with Vite API proxy in development',
    ],
    githubUrl: 'https://github.com/Ujwalushettigar/AIDoc',
    liveUrl: 'TODO',
    screenshotUrl: 'TODO',
  },
  {
    id: 'resto',
    title: 'Resto',
    subtitle: 'Modern Culinary & Restaurant Web Application',
    description:
      'Modern multi-page restaurant web application built with Next.js App Router and Tailwind CSS v4, featuring interactive menus, dish catalogs, shop, blog, and authentication views deployed on Vercel.',
    role: 'Built Home, shared components, and menu pages; managed client routing and responsive behavior (collaborated with Prajwal T Kulal).',
    techStack: ['Next.js 16', 'React 19', 'Tailwind CSS v4', 'JavaScript', 'ESLint'],
    features: [
      'Interactive menu showcase alongside dedicated about, shop, blog, login, and register routes',
      'Modular component architecture with responsive layouts across screen sizes',
      'Production deployment live on Vercel edge hosting',
    ],
    githubUrl: 'https://github.com/Ujwalushettigar/Resto',
    liveUrl: 'https://resto-one-delta.vercel.app/',
    screenshotUrl: 'TODO',
  },
  {
    id: 'firetodo',
    title: 'fireTodo',
    subtitle: 'Next.js App Router + Firebase Auth & Zustand Task Manager',
    description:
      'Three-page Next.js App Router task management web application combining Firebase Email/Password authentication with a centralized Zustand store across Login/Signup, a protected Dashboard, and a Todo Manager view.',
    role: 'TODO',
    techStack: ['Next.js 16', 'React 19', 'Tailwind CSS v4', 'Firebase Auth', 'Zustand', 'ESLint'],
    features: [
      'Firebase Email/Password authentication with auth state listener route protection',
      'Global Zustand store coordinating task creation, completion toggles, and deletions',
      'Clean three-route App Router split across Login/Signup, Dashboard, and Todos',
    ],
    githubUrl: 'https://github.com/Ujwalushettigar/fireTodo',
    liveUrl: 'TODO',
    screenshotUrl: 'TODO',
  },
  {
    id: 'smart-curriculum-attendance',
    title: 'Smart Curriculum Attendance System',
    subtitle: 'Academic UI/UX Concept & Prototype',
    description:
      'Localized, time-bounded QR-code attendance verification architecture and UI/UX prototype designed in Figma to streamline university lecture hall attendance logging and deter proxy check-ins.',
    role: 'TODO',
    techStack: ['Figma (UI/UX)', 'JavaScript', 'System Architecture'],
    features: [
      'Time-bounded localized QR verification workflow designed for lecture halls',
      'Lecturer management console and student check-in prototype screens',
      'Streamlined check-in ergonomics focused on speed and accessibility',
    ],
    githubUrl: 'TODO', // Not found in github.com/Ujwalushettigar public repos
    liveUrl: 'TODO',
    screenshotUrl: 'TODO',
  },
  {
    id: 'ai-personal-finance-coach',
    title: 'AI Personal Finance Coach',
    subtitle: 'FinPilot — Personal Finance Telemetry & Coaching Platform',
    description:
      'Full-stack personal finance and cash-flow telemetry platform built with Next.js, Express, and Supabase PostgreSQL, combining deterministic financial health scoring, intelligent CSV ingestion, subscription leak detection, and generative AI coaching.',
    role: 'TODO',
    techStack: [
      'Next.js 14',
      'React 18',
      'Tailwind CSS',
      'Node.js',
      'Express.js',
      'Supabase',
      'PostgreSQL',
      'Mistral AI SDK',
      'csv-parse',
      'Day.js',
      'Three.js',
    ],
    features: [
      'Transaction ledger with two-step CSV upload, alias header mapping, and duplicate-safe upserts',
      'Subscription tracker flagging unused, duplicate, and high-cost recurring leaks',
      'Category budgets with real-time utilization thresholds and milestone savings goals',
      'Deterministic 4-component Financial Health Score engine (0–100, A–D grade) plus AI Coach',
    ],
    githubUrl: 'https://github.com/Ujwalushettigar/AI-Personal-Finance-Coach',
    liveUrl: 'TODO',
    screenshotUrl: 'TODO',
  },
];

export const DSA_DATA = {
  primaryLanguage: 'C++',
  headlineStat: {
    value: '160+',
    label: 'LeetCode Problems Solved',
    note: 'Solved primarily using C++ & STL',
  },
  patterns: [
    {
      id: 'binary-search',
      name: 'Binary Search',
      category: 'Search & Boundaries',
      focus: 'Search-space monotonicity, lower/upper bounds, and answer-space binary search in C++.',
    },
    {
      id: 'monotonic-stack-queue',
      name: 'Monotonic Stacks & Queues',
      category: 'Linear Structures',
      focus: 'Next greater/smaller element sweeps, sliding window extrema, and linear-time range queries.',
    },
    {
      id: 'hash-tables',
      name: 'Hash Tables',
      category: 'Lookup & Frequency',
      focus: 'Constant-time frequency maps, two-sum/complement indexing, and deduplication state.',
    },
    {
      id: 'prefix-sums',
      name: 'Prefix Sums',
      category: 'Cumulative Indexing',
      focus: 'Precomputed subarray sums, difference arrays, and hash-backed subarray target counts.',
    },
    {
      id: 'stl-patterns',
      name: 'STL & Algorithmic Patterns',
      category: 'Standard Library & Core',
      focus: 'Priority queues, ordered sets, custom comparators, sorting, two pointers, and greedy invariants.',
    },
  ],
  platforms: [
    {
      id: 'leetcode',
      name: 'LeetCode',
      handle: 'Ujwal_Shettigar',
      stat: '160+ solved',
      url: 'https://leetcode.com/u/Ujwal_Shettigar/',
    },
    {
      id: 'codeforces',
      name: 'Codeforces',
      handle: 'UjwalShettigar',
      stat: null, // Intentionally unpopulated — no invented rating, rank, or solved count
      url: 'https://codeforces.com/profile/UjwalShettigar',
    },
  ],
};

export const EDUCATION_DATA = {
  institution: 'Sahyadri College of Engineering and Management',
  location: 'Mangalore, Karnataka, India',
  degree: 'B.E. Computer Science and Engineering',
  duration: 'November 2024 – June 2028 (expected)',
  cgpa: '9.21 / 10',
  coursework: [
    'Data Structures and Algorithms',
    'Database Management Systems',
    'Object-Oriented Programming',
    'Artificial Intelligence and Machine Learning',
    'Cloud Computing',
    'Advanced Web Technologies',
  ],
};

export const CONTACT_DATA = {
  invitation:
    'Open to software engineering internships, collaborative builds, and engineering conversations. Send a transmission below or connect directly on any platform.',
  email: 'ujwalshettigar@gmail.com',
  links: [
    {
      id: 'github',
      label: 'GitHub',
      value: 'github.com/Ujwalushettigar',
      url: 'https://github.com/Ujwalushettigar',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      value: 'linkedin.com/in/ujwal-shettigar-ab497b2b3',
      url: 'https://www.linkedin.com/in/ujwal-shettigar-ab497b2b3/',
    },
    {
      id: 'leetcode',
      label: 'LeetCode',
      value: 'leetcode.com/u/Ujwal_Shettigar',
      url: 'https://leetcode.com/u/Ujwal_Shettigar/',
    },
    {
      id: 'codeforces',
      label: 'Codeforces',
      value: 'codeforces.com/profile/UjwalShettigar',
      url: 'https://codeforces.com/profile/UjwalShettigar',
    },
  ],
};
