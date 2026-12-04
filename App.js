import React, { useState, useEffect, useRef } from 'react';
import './App.css';

const API_BASE = 'http://localhost:5000/api';

const FALLBACK_QUESTIONS = [
  {
    id: 1,
    q: 'Which React hook is best suited for memoizing an expensive computation between renders?',
    options: ['useMemo()', 'useEffect()', 'useRef()', 'useLayoutEffect()'],
    correct: 0,
    topic: 'React'
  },
  {
    id: 2,
    q: 'What is the worst-case time complexity of searching for a key in a balanced Binary Search Tree?',
    options: ['O(1)', 'O(log n)', 'O(n log n)', 'O(n²)'],
    correct: 1,
    topic: 'Data Structures'
  },
  {
    id: 3,
    q: 'Which CSS property enables frosted glass translucency behind an element?',
    options: ['mix-blend-mode', 'backdrop-filter: blur(12px)', 'filter: contrast()', 'isolation: isolate'],
    correct: 1,
    topic: 'CSS'
  }
];

const FLASHCARDS = [
  { id: 1, category: 'React Internals', front: 'What is Reconciliation in React?', back: 'The diffing algorithm React uses to compare the new Virtual DOM tree with the previous one and update only changed DOM nodes.' },
  { id: 2, category: 'Algorithms', front: 'When should you use Dynamic Programming?', back: 'When subproblems overlap repeatedly and the problem exhibits optimal substructure.' },
  { id: 3, category: 'AI Security', front: 'How does behavioral AI proctoring detect exam cheating?', back: 'By correlating tab-switch frequency, focus-loss events, paste anomalies, and sub-2-second response latency against accuracy.' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [backendOnline, setBackendOnline] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Account & Database State
  const [users, setUsers] = useState([
    { id: 1, name: 'Alex Rivera', email: 'alex@studyforge.ai', track: 'Algorithms & React', verified: 1, xp: 2650, streak_days: 14, quizzes_completed: 24, correct_answers: 22, integrity_score: 98, flagged_cheating: 0 },
    { id: 2, name: 'Aarav Sharma', email: 'aarav@studyforge.ai', track: 'Machine Learning', verified: 1, xp: 2840, streak_days: 19, quizzes_completed: 30, correct_answers: 28, integrity_score: 100, flagged_cheating: 0 }
  ]);
  const [currentUser, setCurrentUser] = useState(users[0]);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', track: 'Full-Stack & AI' });
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [lastDemoCode, setLastDemoCode] = useState('');
  const [emailOutbox, setEmailOutbox] = useState([]);

  // AI Proctoring & Anti-Cheat State
  const [proctorActive] = useState(true);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [blurEvents, setBlurEvents] = useState(0);
  const [pasteAttempts, setPasteAttempts] = useState(0);
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());
  const [responseTimes, setResponseTimes] = useState([]);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionAnswered, setSessionAnswered] = useState(0);
  const [latestAiVerdict, setLatestAiVerdict] = useState(null);
  const [aiAuditLogs, setAiAuditLogs] = useState([]);

  // Quiz State
  const [searchTopic, setSearchTopic] = useState('Dynamic Programming & Graphs');
  const [questions, setQuestions] = useState(FALLBACK_QUESTIONS);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizSecs, setQuizSecs] = useState(299);
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [newQText, setNewQText] = useState('');
  const [newOpts, setNewOpts] = useState(['', '', '', '']);
  const [newCorrectIdx, setNewCorrectIdx] = useState(0);

  // Flashcards, Planner & Pomodoro
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState([1]);
  const [tasks, setTasks] = useState([
    { id: 1, text: 'Complete 3 Graph Traversal practice problems', done: true },
    { id: 2, text: 'Pass AI-Proctored React Hooks Assessment with 100% Integrity', done: false }
  ]);
  const [newTaskInput, setNewTaskInput] = useState('');
  const [pomoSecs, setPomoSecs] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const canvasRef = useRef(null);

  // Chatbot
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    { sender: 'bot', text: 'Hi! I am connected to your StudyForge DB & AI Proctor. Take a quiz or test the AI Anti-Cheat evaluator!' }
  ]);

  const notify = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3600);
  };

  const syncBackendData = async () => {
    try {
      const health = await fetch(`${API_BASE}/health`);
      if (!health.ok) return;
      setBackendOnline(true);

      const [uRes, qRes, eRes, mRes] = await Promise.all([
        fetch(`${API_BASE}/users`),
        fetch(`${API_BASE}/questions`),
        fetch(`${API_BASE}/ai/evaluations`),
        fetch(`${API_BASE}/emails`)
      ]);

      if (uRes.ok) {
        const uList = await uRes.json();
        if (uList.length > 0) {
          setUsers(uList);
          setCurrentUser((prev) => uList.find((u) => u.email === prev?.email) || uList[0]);
        }
      }
      if (qRes.ok) {
        const qList = await qRes.json();
        if (qList.length > 0) setQuestions(qList);
      }
      if (eRes.ok) setAiAuditLogs(await eRes.json());
      if (mRes.ok) setEmailOutbox(await mRes.json());
    } catch {
      setBackendOnline(false);
    }
  };

  useEffect(() => {
    syncBackendData();
  }, []);

  useEffect(() => {
    if (activeTab !== 'quiz' || !proctorActive) return;

    const onVisibility = () => {
      if (document.hidden) {
        setTabSwitches((c) => c + 1);
        notify('⚠️ AI Proctor: Tab switch recorded!');
      }
    };
    const onBlur = () => {
      setBlurEvents((c) => c + 1);
    };
    const onPaste = () => {
      setPasteAttempts((c) => c + 1);
      notify('⚠️ AI Proctor: Clipboard paste logged!');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('paste', onPaste);
    };
  }, [activeTab, proctorActive]);

  useEffect(() => {
    if (activeTab !== 'quiz') return;
    const t = setInterval(() => setQuizSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [activeTab]);

  useEffect(() => {
    if (!pomoRunning) return;
    const t = setInterval(() => {
      setPomoSecs((s) => {
        if (s <= 1) {
          setPomoRunning(false);
          grantXp(100);
          notify('🎉 Pomodoro Sprint Complete! +100 XP');
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [pomoRunning]);

  useEffect(() => {
    if (activeTab !== 'planner' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1e150e';
    ctx.font = 'bold 15px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ SCRATCH FOR +150 XP ✨', canvas.width / 2, canvas.height / 2 + 5);
  }, [activeTab]);

  const grantXp = async (delta) => {
    setCurrentUser((prev) => ({ ...prev, xp: prev.xp + delta }));
    if (backendOnline) {
      await fetch(`${API_BASE}/users/reward`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: currentUser.email, xpDelta: delta })
      });
      syncBackendData();
    }
  };

  const handleSelectOption = (idx) => {
    if (selectedOption !== null) return;
    const elapsedSec = Math.max(0.4, (Date.now() - questionStartTime) / 1000);
    setResponseTimes((prev) => [...prev, elapsedSec]);
    setSelectedOption(idx);
    setSessionAnswered((c) => c + 1);
    if (idx === questions[qIndex].correct) {
      setSessionCorrect((c) => c + 1);
    }
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setQuestionStartTime(Date.now());
    setQIndex((prev) => (prev + 1) % questions.length);
  };

  const submitForAiEvaluation = async (simulateCheating = false) => {
    const answered = Math.max(1, sessionAnswered);
    const scorePct = simulateCheating ? 100 : Math.round((sessionCorrect / answered) * 100);
    const avgSec = simulateCheating
      ? 0.9
      : responseTimes.length > 0
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
      : 6.5;

    const payload = {
      email: currentUser.email,
      sessionType: 'PROCTORED_QUIZ',
      topic: searchTopic,
      scorePct,
      avgResponseSec: avgSec,
      tabSwitches: simulateCheating ? 4 : tabSwitches,
      blurEvents: simulateCheating ? 5 : blurEvents,
      pasteAttempts: simulateCheating ? 2 : pasteAttempts,
      rapidGuessCount: simulateCheating ? 3 : responseTimes.filter((t) => t < 1.8).length,
      proposedXp: Math.max(50, sessionCorrect * 50)
    };

    if (backendOnline) {
      const res = await fetch(`${API_BASE}/ai/evaluate-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setLatestAiVerdict(data);
      if (data.user) setCurrentUser(data.user);
      syncBackendData();
      notify(`🤖 AI Evaluation Complete: ${data.verdict}`);
    } else {
      const isCheat = payload.tabSwitches >= 3 || payload.avgResponseSec < 1.8;
      const localResult = {
        verdict: isCheat ? 'CHEATING_DETECTED' : 'CLEAN',
        riskScore: isCheat ? 85 : 5,
        aiReasoning: isCheat
          ? `Detected ${payload.tabSwitches} tab switches and ${payload.avgResponseSec}s avg answer speed.`
          : 'Consistent reading latency and zero tab switches.',
        xpAwarded: isCheat ? 0 : payload.proposedXp
      };
      setLatestAiVerdict(localResult);
      notify(`🤖 AI Evaluation (${localResult.verdict})`);
    }

    setTabSwitches(0);
    setBlurEvents(0);
    setPasteAttempts(0);
    setResponseTimes([]);
    setSessionCorrect(0);
    setSessionAnswered(0);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!backendOnline) {
      const newUser = {
        id: Date.now(),
        name: authForm.name || authForm.email.split('@')[0],
        email: authForm.email.toLowerCase(),
        track: authForm.track,
        verified: 0,
        xp: 300,
        streak_days: 1,
        quizzes_completed: 0,
        correct_answers: 0,
        integrity_score: 100,
        flagged_cheating: 0
      };
      setUsers((prev) => [newUser, ...prev]);
      setCurrentUser(newUser);
      setLastDemoCode('482910');
      notify('Account created locally! Start backend for SQLite persistence.');
      return;
    }

    const endpoint = authMode === 'register' ? '/auth/register' : '/auth/login';
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authForm)
    });
    const data = await res.json();
    if (!res.ok) {
      notify(`❌ ${data.error}`);
      return;
    }
    setCurrentUser(data.user);
    if (data.verificationCodeDemo) setLastDemoCode(data.verificationCodeDemo);
    notify(`✅ ${data.message}`);
    syncBackendData();
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    if (!backendOnline) {
      setCurrentUser((u) => ({ ...u, verified: 1, xp: u.xp + 100 }));
      notify('✅ Email verified (+100 XP)');
      return;
    }
    const res = await fetch(`${API_BASE}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: currentUser.email, code: verifyCodeInput })
    });
    const data = await res.json();
    if (!res.ok) return notify(`❌ ${data.error}`);
    setCurrentUser(data.user);
    setVerifyCodeInput('');
    notify(`✅ ${data.message}`);
    syncBackendData();
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    const payload = { q: newQText, options: newOpts, correct: Number(newCorrectIdx), topic: 'Custom', createdBy: currentUser.email };
    if (backendOnline) {
      await fetch(`${API_BASE}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      syncBackendData();
    } else {
      setQuestions((prev) => [...prev, { id: Date.now(), ...payload }]);
    }
    setNewQText('');
    setNewOpts(['', '', '', '']);
    setShowAddQuestion(false);
    notify('✅ Custom question saved to database!');
  };

  const formatClock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div>
      {toastMsg && (
        <div style={{ position: 'fixed', top: 80, right: 24, zIndex: 60, background: '#1b3224', border: '1px solid #4ade80', color: '#dcfce7', padding: '10px 18px', borderRadius: 12, fontWeight: 700, fontSize: 13 }}>
          {toastMsg}
        </div>
      )}

      {/* NAVBAR */}
      <nav className="navbar">
        <div className="brand-wrap">
          <div className="brand-badge">⚡</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>
              StudyForge <span className="highlight">AI</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-stone)' }}>
              {backendOnline ? '🟢 SQLite DB & AI Proctor Connected' : '🟡 Offline Demo Mode (Run backend on :5000)'}
            </div>
          </div>
        </div>

        <div className="nav-links">
          {[
            { id: 'home', label: 'Home' },
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'quiz', label: 'AI-Proctored Quiz' },
            { id: 'proctor', label: '🛡️ AI Proctor & DB' },
            { id: 'flashcards', label: 'Flashcards' },
            { id: 'planner', label: 'Planner & Focus' },
            { id: 'account', label: '👤 Account & Email DB' }
          ].map((t) => (
            <button key={t.id} type="button" className={`nav-tab ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge-amber">⚡ {currentUser.xp.toLocaleString()} XP</span>
          <span className={currentUser.flagged_cheating ? 'badge-danger' : 'badge-forest'}>
            {currentUser.flagged_cheating ? `⚠️ Flagged (${currentUser.integrity_score}%)` : `🛡️ Integrity ${currentUser.integrity_score}%`}
          </span>
        </div>
      </nav>

      <main className="container">
        {/* HOME */}
        {activeTab === 'home' && (
          <div className="home-container">
            <h1 className="title">
              Full-Stack <span className="highlight">AI Learning &amp; Anti-Cheat</span> Platform
            </h1>
            <p className="tagline">
              Logged in as <strong>{currentUser.name}</strong> ({currentUser.email}). Every quiz session is monitored by our behavioral AI evaluation engine and stored in SQLite.
            </p>
            <div className="search-bar">
              <input type="text" value={searchTopic} onChange={(e) => setSearchTopic(e.target.value)} placeholder="Enter topic..." />
              <button type="button" onClick={() => setActiveTab('quiz')}>Start Proctored Quiz →</button>
            </div>
            <div className="home-buttons">
              <button type="button" onClick={() => setActiveTab('dashboard')}>Dashboard &amp; Leaderboard</button>
              <button type="button" className="btn-forest" onClick={() => setActiveTab('proctor')}>View AI Cheat Logs</button>
              <button type="button" className="btn-ghost" onClick={() => setActiveTab('account')}>Manage Email Accounts</button>
            </div>
          </div>
        )}

        {/* DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div>
            <div className="row">
              <div className="metric">Total XP<span className="metric-value">{currentUser.xp.toLocaleString()}</span></div>
              <div className="metric">Integrity Score<span className="metric-value" style={{ color: currentUser.integrity_score < 70 ? '#f87171' : '#4ade80' }}>{currentUser.integrity_score}%</span></div>
              <div className="metric">Quizzes Completed<span className="metric-value">{currentUser.quizzes_completed}</span></div>
              <div className="metric">Study Streak<span className="metric-value">{currentUser.streak_days} Days</span></div>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>🏆 Registered Database Users Leaderboard</h3>
              {users.map((u, idx) => (
                <div key={u.email} className="leaderboard-item" style={u.email === currentUser.email ? { borderColor: 'var(--accent-amber)' } : undefined}>
                  <div>
                    <strong>#{idx + 1} {u.name}</strong> <span style={{ color: 'var(--text-stone)', fontSize: 12 }}>({u.email})</span>
                    {u.flagged_cheating ? <span className="badge-danger" style={{ marginLeft: 8 }}>⚠️ Cheating Flagged</span> : <span className="badge-forest" style={{ marginLeft: 8 }}>✓ Verified Integrity</span>}
                  </div>
                  <span className="highlight">{u.xp.toLocaleString()} XP</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI-PROCTORED QUIZ */}
        {activeTab === 'quiz' && (
          <div className="quiz-container">
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span className="badge-forest">🛡️ AI Proctor Active</span>
                <span style={{ marginLeft: 10, fontSize: 13, color: 'var(--text-stone)' }}>
                  Tab Switches: <strong>{tabSwitches}</strong> • Focus Loss: <strong>{blurEvents}</strong> • Pastes: <strong>{pasteAttempts}</strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-ghost" style={{ padding: '7px 12px', fontSize: 12 }} onClick={() => setShowAddQuestion((s) => !s)}>
                  + Add Question
                </button>
                <button type="button" className="btn-forest" style={{ padding: '7px 12px', fontSize: 12 }} onClick={() => submitForAiEvaluation(false)}>
                  Submit to AI Evaluator
                </button>
                <button type="button" className="btn-danger" style={{ padding: '7px 12px', fontSize: 12 }} onClick={() => submitForAiEvaluation(true)}>
                  Simulate Cheating Attempt
                </button>
              </div>
            </div>

            {latestAiVerdict && (
              <div className="card" style={{ borderColor: latestAiVerdict.verdict === 'CLEAN' ? '#4ade80' : '#f87171' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>🤖 AI Evaluation Verdict: {latestAiVerdict.verdict}</strong>
                  <span className={latestAiVerdict.verdict === 'CLEAN' ? 'badge-forest' : 'badge-danger'}>
                    Risk Score: {latestAiVerdict.riskScore}/100 • XP Awarded: +{latestAiVerdict.xpAwarded}
                  </span>
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--text-stone)' }}>{latestAiVerdict.aiReasoning}</p>
              </div>
            )}

            {showAddQuestion && (
              <form className="card" onSubmit={handleAddQuestion}>
                <h3 style={{ marginTop: 0 }}>Save New Question to Database</h3>
                <input type="text" placeholder="Question text..." value={newQText} onChange={(e) => setNewQText(e.target.value)} required style={{ marginBottom: 10 }} />
                <div className="row" style={{ marginBottom: 10 }}>
                  {newOpts.map((o, i) => (
                    <div key={i} style={{ flex: '1 1 45%' }}>
                      <input type="text" placeholder={`Option ${String.fromCharCode(65 + i)}`} value={o} onChange={(e) => { const c = [...newOpts]; c[i] = e.target.value; setNewOpts(c); }} required />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <select value={newCorrectIdx} onChange={(e) => setNewCorrectIdx(e.target.value)} style={{ maxWidth: 200 }}>
                    <option value={0}>Correct: A</option>
                    <option value={1}>Correct: B</option>
                    <option value={2}>Correct: C</option>
                    <option value={3}>Correct: D</option>
                  </select>
                  <button type="submit">Save to DB</button>
                </div>
              </form>
            )}

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                <span className="badge-amber">Question {qIndex + 1} of {questions.length}</span>
                <span className="timer">⏱ {formatClock(quizSecs)}</span>
              </div>
              <h2 style={{ margin: '0 0 16px', fontSize: 20 }}>{questions[qIndex].q}</h2>
              {questions[qIndex].options.map((opt, idx) => {
                let cls = 'option';
                if (selectedOption !== null) {
                  if (idx === questions[qIndex].correct) cls += ' correct';
                  else if (idx === selectedOption) cls += ' selected';
                }
                return (
                  <button key={idx} type="button" className={cls} onClick={() => handleSelectOption(idx)}>
                    <span><strong>{String.fromCharCode(65 + idx)}.</strong> &nbsp;{opt}</span>
                  </button>
                );
              })}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
                <span style={{ fontSize: 13, color: 'var(--text-stone)' }}>
                  Session Score: {sessionCorrect}/{sessionAnswered}
                </span>
                <button type="button" onClick={handleNextQuestion}>Next Question →</button>
              </div>
            </div>
          </div>
        )}

        {/* AI PROCTOR & DATABASE AUDIT LOGS */}
        {activeTab === 'proctor' && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0 }}>🛡️ AI Anti-Cheat Evaluation Database Logs</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-stone)' }}>
                  Stores every session evaluated by POST /api/ai/evaluate-session with risk scores, telemetry counts, and AI explanations.
                </p>
              </div>
              <button type="button" className="btn-ghost" onClick={syncBackendData}>↻ Refresh DB</button>
            </div>
            {aiAuditLogs.length === 0 ? (
              <p style={{ color: 'var(--text-stone)' }}>No AI evaluations recorded yet. Complete or simulate a quiz in the Quiz tab!</p>
            ) : (
              aiAuditLogs.map((log) => (
                <div key={log.id} className="leaderboard-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
                    <strong>{log.user_email} • {log.topic}</strong>
                    <span className={log.verdict === 'CLEAN' ? 'badge-forest' : 'badge-danger'}>
                      {log.verdict} (Risk: {log.risk_score}/100 | XP: +{log.xp_awarded})
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-stone)' }}>{log.ai_reasoning}</div>
                </div>
              ))
            )}
          </div>
        )}

        {/* FLASHCARDS */}
        {activeTab === 'flashcards' && (
          <div className="quiz-container">
            <div className="card">
              <div className="flashcard-box" onClick={() => setIsFlipped((f) => !f)}>
                <span className={isFlipped ? 'badge-forest' : 'badge-amber'} style={{ marginBottom: 12 }}>
                  {isFlipped ? 'ANSWER' : `${FLASHCARDS[cardIdx].category} — CLICK TO FLIP`}
                </span>
                <h2 style={{ margin: 0 }}>{isFlipped ? FLASHCARDS[cardIdx].back : FLASHCARDS[cardIdx].front}</h2>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
                <button type="button" className="btn-ghost" onClick={() => { setIsFlipped(false); setCardIdx((c) => (c + 1) % FLASHCARDS.length); }}>Next Card →</button>
                <button type="button" className="btn-forest" onClick={() => { if (!masteredIds.includes(FLASHCARDS[cardIdx].id)) { setMasteredIds([...masteredIds, FLASHCARDS[cardIdx].id]); grantXp(30); notify('+30 XP Mastered!'); } }}>
                  ✓ Mark Mastered (+30 XP)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PLANNER & FOCUS */}
        {activeTab === 'planner' && (
          <div className="row">
            <div className="card" style={{ flex: 1.3, minWidth: 280 }}>
              <h3 style={{ marginTop: 0 }}>Daily Study Checklist</h3>
              <form onSubmit={(e) => { e.preventDefault(); if (!newTaskInput.trim()) return; setTasks([...tasks, { id: Date.now(), text: newTaskInput, done: false }]); setNewTaskInput(''); }} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <input type="text" value={newTaskInput} onChange={(e) => setNewTaskInput(e.target.value)} placeholder="New study milestone..." />
                <button type="submit">+ Add</button>
              </form>
              {tasks.map((t) => (
                <div key={t.id} className="leaderboard-item">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <input type="checkbox" checked={t.done} onChange={() => { setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x))); if (!t.done) grantXp(25); }} style={{ width: 18, height: 18 }} />
                    <span style={{ textDecoration: t.done ? 'line-through' : 'none' }}>{t.text}</span>
                  </label>
                </div>
              ))}
            </div>
            <div className="card" style={{ flex: 1, minWidth: 260, textAlign: 'center' }}>
              <span className="badge-amber">Pomodoro Timer</span>
              <div style={{ fontSize: 38, fontWeight: 800, margin: '12px 0', color: 'var(--accent-amber)' }}>{formatClock(pomoSecs)}</div>
              <button type="button" onClick={() => setPomoRunning((r) => !r)}>{pomoRunning ? 'Pause' : 'Start 25m Sprint'}</button>
              <div style={{ marginTop: 22 }}>
                <canvas ref={canvasRef} width={260} height={110} onMouseMove={(e) => { if (e.buttons !== 1) return; const ctx = canvasRef.current.getContext('2d'); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); const r = canvasRef.current.getBoundingClientRect(); ctx.arc(e.clientX - r.left, e.clientY - r.top, 20, 0, Math.PI * 2); ctx.fill(); }} />
              </div>
            </div>
          </div>
        )}

        {/* ACCOUNT & EMAIL DATABASE */}
        {activeTab === 'account' && (
          <div className="row">
            <div className="card" style={{ flex: 1, minWidth: 300 }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <button type="button" className={authMode === 'login' ? '' : 'btn-ghost'} onClick={() => setAuthMode('login')}>Log In</button>
                <button type="button" className={authMode === 'register' ? '' : 'btn-ghost'} onClick={() => setAuthMode('register')}>Create Account</button>
              </div>
              <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {authMode === 'register' && (
                  <input type="text" placeholder="Full Name" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} required />
                )}
                <input type="email" placeholder="Email ID (e.g., student@university.edu)" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} required />
                <input type="password" placeholder="Password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} required />
                <button type="submit">{authMode === 'register' ? 'Register & Dispatch Verification Email' : 'Authenticate'}</button>
              </form>

              {!currentUser.verified && (
                <form onSubmit={handleVerifyEmail} style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-umber)' }}>
                  <div style={{ fontSize: 13, marginBottom: 8, color: '#fcd34d' }}>
                    Verify Email ({currentUser.email}) {lastDemoCode && `— Demo Code: ${lastDemoCode}`}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input type="text" placeholder="6-digit code" value={verifyCodeInput} onChange={(e) => setVerifyCodeInput(e.target.value)} required />
                    <button type="submit" className="btn-forest">Verify (+100 XP)</button>
                  </div>
                </form>
              )}
            </div>

            <div className="card" style={{ flex: 1.2, minWidth: 300 }}>
              <h3 style={{ marginTop: 0 }}>📧 SQLite Email Database &amp; SMTP Outbox</h3>
              <p style={{ fontSize: 13, color: 'var(--text-stone)' }}>Click any registered user to switch active session:</p>
              {users.map((u) => (
                <div key={u.email} className="leaderboard-item" style={{ cursor: 'pointer' }} onClick={() => { setCurrentUser(u); notify(`Switched to ${u.name}`); }}>
                  <div>
                    <strong>{u.name}</strong> ({u.email})
                  </div>
                  <span className={u.verified ? 'badge-forest' : 'badge-amber'}>{u.verified ? 'Verified' : 'Unverified'}</span>
                </div>
              ))}
              {emailOutbox.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <strong style={{ fontSize: 13 }}>Recent Dispatched Emails:</strong>
                  {emailOutbox.slice(0, 3).map((m) => (
                    <div key={m.id} style={{ fontSize: 12, padding: 8, marginTop: 6, background: 'var(--bg-input)', borderRadius: 8 }}>
                      <strong>To: {m.recipient_email}</strong> — {m.subject}<br />
                      <span style={{ color: 'var(--text-stone)' }}>{m.body}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <button type="button" className="chat-btn" onClick={() => setChatOpen((o) => !o)}>💬</button>
      {chatOpen && (
        <div className="chat-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ color: 'var(--accent-amber)' }}>✨ AI Study &amp; Proctor Assistant</strong>
            <span onClick={() => setChatOpen(false)} style={{ cursor: 'pointer' }}>✕</span>
          </div>
          <div style={{ maxHeight: 150, overflowY: 'auto', fontSize: 12.5, marginBottom: 8 }}>
            {messages.map((m, i) => <div key={i} style={{ marginBottom: 6 }}>{m.text}</div>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (!chatInput.trim()) return; setMessages([...messages, { sender: 'user', text: chatInput }, { sender: 'bot', text: `Active user ${currentUser.email} has Integrity ${currentUser.integrity_score}% and ${currentUser.xp} XP.` }]); setChatInput(''); }} style={{ display: 'flex', gap: 6 }}>
            <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Ask AI..." style={{ padding: 8, fontSize: 12 }} />
            <button type="submit" style={{ padding: '8px 12px', fontSize: 12 }}>Send</button>
          </form>
        </div>
      )}
    </div>
  );
}
