# StudyForge AI — Complete Full-Stack Smart Learning & AI Proctor Suite

A complete full-stack web application featuring:
- **Warm Espresso (`#1e150e`), Amber-Gold (`#f59e0b`), and Forest Emerald (`#1b3224`) UI**
- **Multi-User Account System & Relational SQLite Database** (`backend/src/db.js`):
  - SHA-256 password hashing, email registration, 6-digit email verification codes, SMTP notification outbox logs, and pre-seeded demo student accounts.
- **AI Anti-Cheat & Behavioral Proctoring Engine** (`backend/src/server.js`):
  - Monitors browser tab switches (`visibilitychange`), window focus loss (`blur`), clipboard paste events (`paste`), and average response latency vs. accuracy.
  - Computes an Integrity Risk Score (`0–100`), assigns `CLEAN`, `SUSPICIOUS`, or `CHEATING_DETECTED` verdicts, logs full AI reasoning to SQLite, revokes fraudulent XP, and dispatches integrity alerts.
- **Complete Interactive Study Suite** (`frontend/src/App.js`):
  - Home, Performance Dashboard & Live Cohort Leaderboard, AI-Proctored Quiz + Custom Question Builder, AI Proctor Audit Logs, Active-Recall Flashcards, Daily Study Planner + 25m Pomodoro Focus Timer + HTML5 Canvas Scratch Card Reward, Account & Email Database Manager, and AI Assistant Chatbot.

---

## How to Run Locally

### 1. Start the Backend API & SQLite Database (`http://localhost:5000`)
```bash
cd backend
npm install
npm start
```

### 2. Start the React Frontend (`http://localhost:3000`)
Open a second terminal:
```bash
cd frontend
npm install
npm start
```
