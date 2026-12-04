const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const crypto = require('crypto');

const dbPath = path.join(__dirname, '..', 'studyforge.sqlite');
const db = new sqlite3.Database(dbPath);

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function initDb() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        track TEXT DEFAULT 'Full-Stack & AI',
        verified INTEGER DEFAULT 0,
        verification_code TEXT,
        xp INTEGER DEFAULT 250,
        streak_days INTEGER DEFAULT 1,
        quizzes_completed INTEGER DEFAULT 0,
        correct_answers INTEGER DEFAULT 0,
        integrity_score INTEGER DEFAULT 100,
        flagged_cheating INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS email_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipient_email TEXT NOT NULL,
        subject TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS ai_evaluations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_email TEXT NOT NULL,
        session_type TEXT NOT NULL,
        topic TEXT,
        score_pct REAL,
        avg_response_sec REAL,
        tab_switches INTEGER DEFAULT 0,
        blur_events INTEGER DEFAULT 0,
        paste_attempts INTEGER DEFAULT 0,
        risk_score INTEGER DEFAULT 0,
        verdict TEXT NOT NULL,
        ai_reasoning TEXT NOT NULL,
        xp_awarded INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS quiz_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question TEXT NOT NULL,
        options_json TEXT NOT NULL,
        correct_index INTEGER NOT NULL,
        topic TEXT DEFAULT 'General CS',
        created_by TEXT DEFAULT 'system'
      )
    `);

    db.get('SELECT COUNT(*) AS count FROM users', (err, row) => {
      if (!err && row && row.count === 0) {
        const stmt = db.prepare(`
          INSERT INTO users (name, email, password_hash, track, verified, xp, streak_days, quizzes_completed, correct_answers, integrity_score, flagged_cheating)
          VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
        `);
        stmt.run('Alex Rivera', 'alex@studyforge.ai', hashPassword('demo123'), 'Algorithms & React', 2650, 14, 24, 22, 98, 0);
        stmt.run('Aarav Sharma', 'aarav@studyforge.ai', hashPassword('demo123'), 'Machine Learning', 2840, 19, 30, 28, 100, 0);
        stmt.run('Meera Nair', 'meera@studyforge.ai', hashPassword('demo123'), 'System Design', 2710, 12, 26, 24, 96, 0);
        stmt.finalize();
      }
    });

    db.get('SELECT COUNT(*) AS count FROM quiz_questions', (err, row) => {
      if (!err && row && row.count === 0) {
        const starter = [
          {
            q: 'Which React hook is best suited for memoizing an expensive computation between renders?',
            options: ['useMemo()', 'useEffect()', 'useRef()', 'useLayoutEffect()'],
            correct: 0,
            topic: 'React'
          },
          {
            q: 'What is the worst-case time complexity of searching for a key in a balanced Binary Search Tree?',
            options: ['O(1)', 'O(log n)', 'O(n log n)', 'O(n²)'],
            correct: 1,
            topic: 'Data Structures'
          },
          {
            q: 'Which CSS property enables frosted glass translucency behind an element?',
            options: ['mix-blend-mode', 'backdrop-filter: blur(12px)', 'filter: contrast()', 'isolation: isolate'],
            correct: 1,
            topic: 'CSS'
          },
          {
            q: 'Which graph traversal algorithm uses a Queue (FIFO) to explore neighbors level by level?',
            options: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Dijkstra with Stack', 'Kruskal’s MST'],
            correct: 1,
            topic: 'Algorithms'
          }
        ];
        const stmt = db.prepare('INSERT INTO quiz_questions (question, options_json, correct_index, topic) VALUES (?, ?, ?, ?)');
        starter.forEach((item) => stmt.run(item.q, JSON.stringify(item.options), item.correct, item.topic));
        stmt.finalize();
      }
    });
  });
}

module.exports = { db, initDb, hashPassword };
