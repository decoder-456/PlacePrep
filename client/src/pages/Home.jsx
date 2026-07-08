import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

/* ─── DEMO DATA ─── */
const COMPANY_LOGOS = ['Google', 'Microsoft', 'Amazon', 'Flipkart', 'Atlassian', 'Adobe', 'Uber'];

const FEATURES = [
  { icon: '👥', bg: 'bg-[#EDE9FE]', color: 'text-[#7C3AED]', title: 'Senior Profiles', desc: 'Browse placed seniors by company, branch, and year' },
  { icon: '📊', bg: 'bg-[#FEE2E2]', color: 'text-[#EF4444]', title: 'DSA Tracker', desc: 'Unified stats from LeetCode, Codeforces, CodeChef & more' },
  { icon: '📄', bg: 'bg-[#D1FAE5]', color: 'text-[#10B981]', title: 'Resume Builder', desc: 'Build ATS-ready resumes with company-specific templates' },
  { icon: '🤖', bg: 'bg-[#FEF3C7]', color: 'text-[#F59E0B]', title: 'AI Coach', desc: 'RAG-powered chat that reviews your profile and guides you' },
  { icon: '⚖️', bg: 'bg-[#DBEAFE]', color: 'text-[#3B82F6]', title: 'Compare Engine', desc: 'Diff your profile against any placed senior instantly' },
  { icon: '🏢', bg: 'bg-[#FCE7F3]', color: 'text-[#EC4899]', title: 'Company Intel', desc: 'OA patterns, interview rounds, and insider tips by company' }
];

const TESTIMONIALS = [
  { name: 'Priya Sharma', detail: 'SDE at Google · CSE 2022', quote: 'The DSA Tracker combined with senior resumes showed me exactly what was missing in my profile. Landed Google off-campus!' },
  { name: 'Rohan Mehta', detail: 'SDE at Microsoft · ECE 2023', quote: 'Being able to diff my profile against someone who actually got the job I wanted was a game changer. The AI coach guided my interview prep.' },
  { name: 'Aisha Khan', detail: 'SDE at Amazon · CSE 2024', quote: 'Built my resume here and finally started getting shortlists. The company-specific insights from seniors were incredibly accurate.' }
];

/* ─── COMPONENTS ─── */

const Navbar = () => (
  <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 h-16 flex items-center justify-center">
    <div className="max-w-[1200px] w-full px-6 flex items-center justify-between">
      <div className="flex items-center gap-2 group cursor-pointer">
        <span className="text-indigo-600 text-xl font-bold">⚡</span>
        <span className="font-display font-semibold text-slate-900 text-lg">Place</span>
        <span className="font-display font-semibold text-gradient-primary text-lg">Prep</span>
      </div>
      <nav className="hidden md:flex items-center gap-6">
        {['Home', 'Features', 'Seniors', 'DSA Tracker'].map(item => (
          <a key={item} href={`#${item.toLowerCase().replace(' ', '-')}`} className="text-[15px] font-medium text-slate-600 hover:text-indigo-600 transition-colors">
            {item}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-4">
        <Link to="/login" className="hidden sm:flex text-slate-900 font-semibold px-5 py-2.5 rounded-[10px] border-[1.5px] border-slate-200 hover:bg-slate-50 transition-all text-sm">
          Sign in
        </Link>
        <Link to="/register" className="bg-indigo-600 text-white font-semibold px-[22px] py-2.5 rounded-[10px] hover:bg-indigo-700 transition-all text-sm flex items-center gap-1.5 shadow-sm">
          Get Started <span>→</span>
        </Link>
      </div>
    </div>
  </header>
);

const Hero = () => (
  <section className="bg-dot-pattern pt-24 pb-24 flex justify-center px-6" id="home">
    <div className="max-w-[1200px] w-full flex flex-col items-center text-center animate-slide-up">
      <div className="flex items-center gap-2 bg-indigo-600/5 border border-indigo-600/20 rounded-full py-1.5 pl-1.5 pr-4 mb-8">
        <span className="bg-indigo-600 text-white text-[11px] font-bold px-2.5 py-[3px] rounded-full">NEW</span>
        <span className="text-indigo-600 text-sm font-medium">Learn from real seniors</span>
        <span className="text-indigo-600 font-bold ml-1">›</span>
      </div>
      
      <h1 className="font-display text-[56px] md:text-[72px] font-[800] leading-[1.15] tracking-tight mb-6">
        <div className="text-slate-900">Crack placements with</div>
        <div>real <span className="text-gradient-primary">seniors</span> experience</div>
      </h1>
      
      <p className="text-slate-600 text-[20px] max-w-[540px] leading-[1.6] mb-12">
        Connect with placed seniors, build your resume, track your DSA, and get AI-powered guidance — all in one platform.
      </p>
      
      <div className="flex flex-col sm:flex-row items-center gap-4 mb-12">
        <Link to="/register" className="bg-indigo-600 text-white font-semibold px-7 py-3.5 rounded-xl hover:bg-indigo-800 transition-all shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex items-center gap-2 text-base">
          🚀 Get Started Free
        </Link>
        <Link to="/seniors" className="bg-white text-slate-900 border-[1.5px] border-slate-200 font-semibold px-7 py-3.5 rounded-xl hover:bg-slate-50 transition-all shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex items-center gap-2 text-base">
          👥 Meet Seniors →
        </Link>
      </div>

      <div className="flex items-center justify-center gap-2 text-sm text-slate-400 flex-wrap">
        <span className="font-semibold text-slate-900">✦ 2,400+</span> students placed
        <span className="mx-2">·</span>
        <span className="font-semibold text-slate-900">500+</span> seniors
        <span className="mx-2">·</span>
        <span className="font-semibold text-slate-900">50+</span> companies
      </div>
    </div>
  </section>
);

const LogoStrip = () => (
  <div className="w-full bg-slate-50 border-y border-slate-200 py-6 overflow-hidden flex items-center">
    <div className="flex items-center gap-6 px-6 shrink-0 z-10 bg-slate-50 relative">
      <span className="text-[13px] text-slate-400 italic font-medium">Seniors from</span>
    </div>
    <div className="flex flex-1 overflow-hidden relative">
      <div className="flex gap-12 items-center animate-marquee whitespace-nowrap min-w-full hover:[animation-play-state:paused] w-[200%]">
        {/* Double array for seamless loop */}
        {[...COMPANY_LOGOS, ...COMPANY_LOGOS, ...COMPANY_LOGOS, ...COMPANY_LOGOS].map((company, i) => (
          <span key={i} className="text-[28px] font-bold text-slate-400 grayscale opacity-50 shrink-0 font-display">
            {company}
          </span>
        ))}
      </div>
    </div>
  </div>
);

const FeatureGrid = () => (
  <section className="py-24 px-6 flex justify-center bg-white" id="features">
    <div className="max-w-[1200px] w-full flex flex-col items-center">
      <div className="text-center mb-16">
        <h2 className="font-display text-[42px] font-bold tracking-tight mb-4">
          <span className="text-slate-900">Everything you need to </span>
          <span className="text-gradient-primary">get placed</span>
        </h2>
        <p className="text-lg text-slate-600 max-w-[500px] mx-auto">
          The complete toolkit to prepare, track, and crack top tech company interviews.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 w-full">
        {FEATURES.map((feat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-[24px] p-8 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 hover:border-slate-200 hover:-translate-y-1 transition-all duration-300 cursor-pointer group flex flex-col h-full">
            <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center text-xl mb-5 ${feat.bg} ${feat.color}`}>
              {feat.icon}
            </div>
            <h3 className="text-[22px] font-semibold text-slate-900 mb-2">{feat.title}</h3>
            <p className="text-base text-slate-600 mb-6 flex-1">{feat.desc}</p>
            <span className="text-indigo-600 text-sm font-medium group-hover:underline">Learn more →</span>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const DsaPreview = () => (
  <section className="py-24 px-6 flex justify-center bg-slate-50" id="dsa-tracker">
    <div className="max-w-[1200px] w-full grid grid-cols-1 lg:grid-cols-[55%_45%] gap-12 items-center">
      {/* Mockup */}
      <div className="bg-white rounded-[24px] border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between bg-slate-50/50">
          <span className="font-semibold text-slate-900">DSA Progress Dashboard</span>
          <div className="flex items-center gap-1.5 bg-green-100 text-green-800 text-xs font-bold px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse"></span>
            Live
          </div>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-3 gap-4 mb-8">
            {[{v:'847',l:'Total Solved'}, {v:'🔥 42',l:'Streak'}, {v:'31',l:'Contests'}].map(s => (
              <div key={s.l} className="text-center p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-[28px] font-bold text-slate-900 mb-1 leading-none">{s.v}</div>
                <div className="text-[13px] text-slate-400 font-medium">{s.l}</div>
              </div>
            ))}
          </div>
          <div className="space-y-5">
            <h4 className="text-sm font-semibold text-slate-900 mb-4">Platform Breakdown</h4>
            {[
              { n: 'LeetCode', v: 423, t: 600, w: '70%' },
              { n: 'Codeforces', v: 284, t: 500, w: '55%' },
              { n: 'CodeChef', v: 140, t: 350, w: '40%' }
            ].map(p => (
              <div key={p.n}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-medium text-slate-700">{p.n}</span>
                  <span className="text-slate-500 font-mono text-xs">{p.v} / {p.t}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full transition-all duration-[800ms] ease-out w-0" style={{ width: p.w }}></div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 pt-4 border-t border-slate-100 text-center text-sm text-slate-500 font-medium">
            This week: <span className="text-indigo-600 font-bold">14 problems</span> · 2 contests
          </div>
        </div>
      </div>

      {/* Copy */}
      <div className="flex flex-col">
        <span className="text-indigo-600 text-[13px] font-semibold uppercase tracking-widest mb-3">DSA Tracker</span>
        <h2 className="font-display text-[36px] font-bold text-slate-900 leading-[1.2] mb-5">
          Track every solve across all platforms
        </h2>
        <p className="text-slate-600 text-[16px] mb-8 leading-relaxed">
          Stop manually updating spreadsheets. Connect your accounts once and see your unified problem-solving journey instantly.
        </p>
        <ul className="space-y-4">
          {[
            'LeetCode, Codeforces, CodeChef, AtCoder, GFG in one place',
            'Daily streak tracking with heatmap calendar',
            'Contest history — ratings, ranks, div changes',
            'Platform-wise difficulty breakdown (Easy/Med/Hard)'
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-3 text-[15px] text-slate-600">
              <span className="text-indigo-600 font-bold mt-0.5">✓</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

const SeniorPreview = () => (
  <section className="py-24 px-6 flex justify-center bg-white" id="seniors">
    <div className="max-w-[1200px] w-full grid grid-cols-1 lg:grid-cols-[45%_55%] gap-16 items-center">
      {/* Copy */}
      <div className="flex flex-col order-2 lg:order-1">
        <span className="text-indigo-600 text-[13px] font-semibold uppercase tracking-widest mb-3">Senior Hub</span>
        <h2 className="font-display text-[36px] font-bold text-slate-900 leading-[1.2] mb-5">
          Learn from people who've been there
        </h2>
        <p className="text-slate-600 text-[16px] mb-8 leading-relaxed">
          No more guessing what it takes. Browse detailed profiles of seniors placed at your dream companies. See their actual resumes, their DSA stats, and their exact interview experiences.
        </p>
        <Link to="/seniors" className="inline-flex items-center text-indigo-600 font-semibold text-[15px] hover:text-indigo-800 transition-colors">
          Browse senior profiles <span className="ml-1 text-lg">→</span>
        </Link>
      </div>

      {/* Mockup */}
      <div className="relative order-1 lg:order-2 h-[400px]">
        {/* Card 1 */}
        <div className="absolute top-0 right-0 lg:right-4 w-full max-w-[420px] bg-white rounded-[24px] border border-slate-100 shadow-xl shadow-slate-200/40 p-6 z-10 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-slate-200/50">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#EA4335]/10 text-[#EA4335] flex items-center justify-center font-bold">PS</div>
              <div>
                <div className="font-semibold text-slate-900 text-[15px]">Priya Sharma</div>
                <div className="text-[13px] text-slate-500 font-mono">Google · CSE 2022 batch</div>
              </div>
            </div>
            <span className="bg-red-50 text-red-600 text-[11px] font-bold px-2 py-1 rounded">SDE2</span>
          </div>
          <hr className="border-slate-100 mb-4" />
          <div className="flex items-center gap-4 text-[13px] text-slate-600 font-mono mb-5">
            <div><span className="font-bold text-slate-900">LC:</span> 650</div>
            <div><span className="font-bold text-slate-900">CF:</span> Specialist</div>
            <div><span className="font-bold text-slate-900">GPA:</span> 8.9</div>
          </div>
          <div className="flex gap-3">
            <button className="flex-1 border-[1.5px] border-indigo-200 text-indigo-600 font-semibold text-[13px] py-2 rounded-xl hover:bg-indigo-50">View Resume</button>
            <button className="flex-1 text-slate-600 font-semibold text-[13px] py-2 rounded-xl hover:bg-slate-50">Message</button>
          </div>
        </div>

        {/* Card 2 */}
        <div className="absolute top-24 left-0 lg:left-4 w-full max-w-[420px] bg-white rounded-[24px] border border-slate-100 shadow-xl shadow-slate-200/40 p-6 z-20 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-slate-200/50">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#00A4EF]/10 text-[#00A4EF] flex items-center justify-center font-bold">RM</div>
              <div>
                <div className="font-semibold text-slate-900 text-[15px]">Rohan Mehta</div>
                <div className="text-[13px] text-slate-500 font-mono">Microsoft · ECE 2023 batch</div>
              </div>
            </div>
            <span className="bg-blue-50 text-blue-600 text-[11px] font-bold px-2 py-1 rounded">SDE1</span>
          </div>
          <hr className="border-slate-100 mb-4" />
          <div className="flex items-center gap-4 text-[13px] text-slate-600 font-mono mb-5">
            <div><span className="font-bold text-slate-900">LC:</span> 420</div>
            <div><span className="font-bold text-slate-900">CF:</span> Pupil</div>
            <div><span className="font-bold text-slate-900">GPA:</span> 8.2</div>
          </div>
          <div className="flex gap-3">
            <button className="flex-1 border-[1.5px] border-indigo-200 text-indigo-600 font-semibold text-[13px] py-2 rounded-xl hover:bg-indigo-50">View Resume</button>
            <button className="flex-1 text-slate-600 font-semibold text-[13px] py-2 rounded-xl hover:bg-slate-50">Message</button>
          </div>
        </div>
      </div>
    </div>
  </section>
);

const AiCoachPreview = () => (
  <section className="py-24 px-6 flex flex-col items-center bg-slate-50 w-full" id="ai-coach">
    <div className="text-center mb-12 max-w-[700px]">
      <h2 className="font-display text-[36px] font-bold text-slate-900 mb-4">
        Your personal placement coach, available 24/7
      </h2>
      <p className="text-slate-600 text-[18px]">
        Trained on thousands of real interview experiences and resumes from your college. It knows what works.
      </p>
    </div>

    <div className="w-full max-w-[700px] bg-white rounded-[32px] shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50">
        <div className="flex items-center gap-2">
          <span className="text-indigo-600 text-xl font-bold">✦</span>
          <span className="font-semibold text-slate-900">PlacePrep AI Coach</span>
        </div>
        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-green-700 bg-green-100 px-2.5 py-1 rounded-full">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
          Live
        </div>
      </div>
      
      <div className="p-6 space-y-6">
        <div className="flex justify-end">
          <div className="bg-[#EDE9FE] text-[#3730A3] p-4 rounded-[16px_16px_4px_16px] max-w-[85%] text-[15px] leading-relaxed shadow-sm">
            My LeetCode is 320 solved. I'm targeting Google. What should I focus on?
          </div>
        </div>
        
        <div className="flex justify-start items-end gap-2">
          <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-sm shrink-0 mb-1 font-bold">✦</div>
          <div className="bg-white border border-slate-200 text-slate-700 p-4 rounded-[4px_16px_16px_16px] max-w-[85%] text-[15px] leading-relaxed shadow-sm">
            <p className="mb-2 font-medium text-slate-900">Great start! For Google, I'd focus on:</p>
            <ul className="list-disc pl-5 space-y-1 mb-2">
              <li>Graph problems (BFS/DFS, Dijkstra)</li>
              <li>DP — especially interval and tree DP</li>
            </ul>
            <p className="text-slate-500 text-sm italic">Based on Priya's Google prep path...</p>
          </div>
        </div>
      </div>
      
      <div className="p-4 border-t border-slate-100 bg-slate-50">
        <div className="flex items-center bg-white border-[1.5px] border-slate-200 rounded-xl p-1.5 focus-within:border-indigo-400 transition-colors">
          <input type="text" placeholder="Ask anything about your placement prep..." className="flex-1 outline-none px-3 text-[15px] text-slate-700 placeholder:text-slate-400 bg-transparent" readOnly />
          <button className="w-9 h-9 flex items-center justify-center bg-indigo-600 text-white rounded-[10px] font-bold text-lg hover:bg-indigo-700">→</button>
        </div>
      </div>
    </div>
  </section>
);

const ResumeBuilderPreview = () => (
  <section className="py-24 px-6 flex justify-center bg-white">
    <div className="max-w-[1200px] w-full grid grid-cols-1 lg:grid-cols-[45%_55%] gap-12 items-center">
      <div className="flex flex-col">
        <span className="text-indigo-600 text-[13px] font-semibold uppercase tracking-widest mb-3">Resume AI</span>
        <h2 className="font-display text-[36px] font-bold text-slate-900 leading-[1.2] mb-5">
          Build resumes that actually get shortlisted
        </h2>
        <p className="text-slate-600 text-[16px] mb-8 leading-relaxed">
          Select your target company and our AI will score your resume against their exact ATS criteria, providing line-by-line rewrites to maximize impact.
        </p>
        <Link to="/resume" className="inline-flex items-center bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-all self-start shadow-sm text-base">
          Try Resume Builder
        </Link>
      </div>

      <div className="bg-slate-50 rounded-[32px] border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3 flex items-center justify-between bg-white">
          <span className="font-semibold text-slate-900">Resume Builder</span>
          <div className="flex items-center gap-2 text-sm font-medium border border-slate-200 rounded-[10px] px-2.5 py-1.5 text-slate-600 bg-slate-50 cursor-pointer hover:bg-slate-100">
            Company: <span className="text-slate-900 font-bold">Google</span> ▾
          </div>
        </div>
        
        <div className="bg-indigo-50/50 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <span className="font-semibold text-slate-700 text-sm">ATS Score:</span>
          <div className="flex items-center gap-3">
            <div className="flex gap-[3px]">
              {[...Array(10)].map((_, i) => (
                <div key={i} className={`w-[14px] h-[10px] rounded-[2px] ${i < 9 ? 'bg-[#10B981]' : 'bg-slate-200'}`}></div>
              ))}
            </div>
            <span className="font-mono font-bold text-slate-900 text-sm">94/100</span>
            <span className="text-green-700 font-bold text-[11px] bg-green-100 px-2 py-0.5 rounded-full flex items-center gap-1">✓ Great</span>
          </div>
        </div>

        <div className="flex border-b border-slate-200 bg-slate-50 px-2">
          {['Education', 'Experience', 'Skills', 'Projects'].map((tab, i) => (
            <div key={tab} className={`px-4 py-2.5 text-[13px] font-semibold cursor-pointer ${i===0 ? 'text-indigo-600 border-b-[2.5px] border-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}>
              {tab}
            </div>
          ))}
        </div>

        <div className="p-6 bg-slate-100/50 flex justify-center">
          <div className="w-full max-w-[340px] bg-white rounded border border-slate-200 shadow-sm p-5 pb-8 scale-[0.98] origin-top">
            <div className="text-center border-b border-slate-200 pb-3 mb-3">
              <h3 className="font-display font-bold text-slate-900 text-[18px]">Arjun Verma</h3>
              <p className="text-slate-500 text-[10px] font-mono mt-1">arjun@email.com · github.com/arjunv</p>
            </div>
            <div className="mb-4">
              <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide border-b border-slate-100 pb-1 mb-2">Education</h4>
              <div className="flex justify-between items-start text-[11px]">
                <div>
                  <div className="font-bold text-slate-900">B.Tech CSE</div>
                  <div className="text-slate-600 mt-0.5">NIT Patna</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-slate-500">2021 - 2025</div>
                  <div className="font-bold text-indigo-600 mt-0.5">8.7 CGPA</div>
                </div>
              </div>
            </div>
            <div className="space-y-[5px]">
              <div className="h-2 bg-slate-100 rounded w-full"></div>
              <div className="h-2 bg-slate-100 rounded w-[85%]"></div>
              <div className="h-2 bg-slate-100 rounded w-[60%]"></div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-slate-200 flex justify-between items-center">
          <button className="text-[13px] font-semibold text-slate-600 hover:text-slate-900">← Google Template</button>
          <button className="bg-indigo-600 text-white font-semibold text-[13px] px-4 py-2 rounded-[10px] hover:bg-indigo-700">Download PDF →</button>
        </div>
      </div>
    </div>
  </section>
);

const StatsSection = () => {
  const [count, setCount] = useState(false);
  
  useEffect(() => {
    const handleScroll = () => {
      const el = document.getElementById('stats-row');
      if (el && window.scrollY + window.innerHeight > el.offsetTop + 100) {
        setCount(true);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section className="py-[80px] px-6 bg-white border-y border-slate-200 flex justify-center" id="stats-row">
      <div className="max-w-[1000px] w-full flex flex-col md:flex-row justify-between items-center gap-12 md:gap-0">
        
        <div className="text-center">
          <div className="font-display text-[56px] font-[800] text-slate-900 leading-tight">
            {count ? '2,400+' : '0'}
          </div>
          <div className="text-[16px] font-[600] text-slate-900 mt-1">students placed</div>
          <div className="text-[14px] text-slate-400 mt-0.5">in last 6 months</div>
        </div>

        <div className="hidden md:block w-px h-[60px] bg-slate-200"></div>

        <div className="text-center">
          <div className="font-display text-[56px] font-[800] text-slate-900 leading-tight">
            {count ? '500+' : '0'}
          </div>
          <div className="text-[16px] font-[600] text-slate-900 mt-1">seniors</div>
          <div className="text-[14px] text-slate-400 mt-0.5">sharing their profiles</div>
        </div>

        <div className="hidden md:block w-px h-[60px] bg-slate-200"></div>

        <div className="text-center">
          <div className="font-display text-[56px] font-[800] text-slate-900 leading-tight">
            {count ? '50+' : '0'}
          </div>
          <div className="text-[16px] font-[600] text-slate-900 mt-1">companies</div>
          <div className="text-[14px] text-slate-400 mt-0.5">offering jobs through platform</div>
        </div>

      </div>
    </section>
  );
};

const TestimonialsSection = () => (
  <section className="py-24 px-6 bg-slate-50 flex justify-center">
    <div className="max-w-[1200px] w-full flex flex-col items-center">
      <h2 className="font-display text-[36px] font-bold text-slate-900 mb-12">
        What students are saying
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
        {TESTIMONIALS.map((t, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-[24px] p-8 flex flex-col shadow-sm hover:shadow-xl hover:-translate-y-1 hover:shadow-slate-200/40 transition-all duration-300">
            <div className="text-[64px] leading-none text-[#EDE9FE] font-display mb-2">"</div>
            <p className="text-[16px] text-slate-600 italic leading-[1.6] mb-8 flex-1 relative -top-4">
              {t.quote}
            </p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700">
                {t.name[0]}
              </div>
              <div>
                <div className="font-semibold text-slate-900 text-[15px]">{t.name}</div>
                <div className="text-[13px] text-slate-400">{t.detail}</div>
              </div>
            </div>
            <div className="flex gap-1 mt-4 text-[#F59E0B]">
              ★ ★ ★ ★ ★
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const CtaBanner = () => (
  <section className="w-full bg-[#4F46E5] bg-dot-pattern-white relative overflow-hidden py-24 flex justify-center px-6">
    <div className="max-w-[800px] w-full text-center relative z-10 flex flex-col items-center">
      <h2 className="font-display text-[44px] font-[800] text-white leading-tight mb-5">
        Start your placement journey today
      </h2>
      <p className="text-[18px] text-white/75 max-w-[600px] leading-relaxed mb-10">
        Join 2,400+ students already using PlacePrep to land their dream jobs at top tech companies.
      </p>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <Link to="/register" className="bg-white text-indigo-600 font-semibold px-8 py-4 rounded-xl hover:bg-slate-50 transition-all text-[16px] shadow-lg">
          Create Free Account →
        </Link>
        <Link to="/seniors" className="bg-transparent border-[1.5px] border-white/40 text-white font-semibold px-8 py-4 rounded-xl hover:bg-white/10 transition-all text-[16px]">
          View Success Stories
        </Link>
      </div>
    </div>
  </section>
);

const Footer = () => (
  <footer className="w-full bg-white pt-16 pb-8 border-t border-slate-200 flex justify-center px-6">
    <div className="max-w-[1200px] w-full">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
        <div className="col-span-1 md:col-span-1">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-indigo-600 text-xl font-bold">⚡</span>
            <span className="font-display font-semibold text-slate-900 text-lg">PlacePrep</span>
          </div>
          <p className="text-[15px] text-slate-600 leading-relaxed mb-6 max-w-[250px]">
            Helping students crack placements with peer experience and AI.
          </p>
          <div className="flex items-center gap-4 text-slate-400">
            <span className="hover:text-indigo-600 cursor-pointer transition-colors font-semibold">Twitter</span>
            <span className="hover:text-indigo-600 cursor-pointer transition-colors font-semibold">LinkedIn</span>
            <span className="hover:text-indigo-600 cursor-pointer transition-colors font-semibold">GitHub</span>
          </div>
        </div>
        
        <div>
          <h4 className="text-[13px] font-semibold text-slate-900 uppercase tracking-widest mb-4">Product</h4>
          <ul className="space-y-3">
            {['Features', 'DSA Tracker', 'Resume Builder', 'AI Coach'].map(link => (
              <li key={link}><a href="#" className="text-[14px] text-slate-600 hover:text-indigo-600 transition-colors">{link}</a></li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-[13px] font-semibold text-slate-900 uppercase tracking-widest mb-4">Seniors</h4>
          <ul className="space-y-3">
            {['Browse seniors', 'Become a senior', 'Success stories', 'FAQ'].map(link => (
              <li key={link}><a href="#" className="text-[14px] text-slate-600 hover:text-indigo-600 transition-colors">{link}</a></li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-[13px] font-semibold text-slate-900 uppercase tracking-widest mb-4">Company</h4>
          <ul className="space-y-3">
            {['About us', 'Blog', 'Careers', 'Contact'].map(link => (
              <li key={link}><a href="#" className="text-[14px] text-slate-600 hover:text-indigo-600 transition-colors">{link}</a></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <p className="text-[13px] text-slate-400">
          © 2025 PlacePrep. Made with <span className="text-red-500 text-base leading-none">♥</span> for Indian students.
        </p>
      </div>
    </div>
  </footer>
);

export default function Home() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-indigo-100 selection:text-indigo-900 font-sans">
      <Navbar />
      <Hero />
      <LogoStrip />
      <FeatureGrid />
      <DsaPreview />
      <SeniorPreview />
      <AiCoachPreview />
      <ResumeBuilderPreview />
      <StatsSection />
      <TestimonialsSection />
      <CtaBanner />
      <Footer />
    </div>
  );
}
