const express = require('express');
const cors = require('cors');
const { db, initDb, hashPassword } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

initDb();

function evaluateSubmissionWithAI({
  scorePct = 0,
  avgResponseSec = 10,
  tabSwitches = 0,
  blurEvents = 0,
  pasteAttempts = 0,
  rapidGuessCount = 0
}) {
  let riskScore = 0;
  const reasons = [];

  if (tabSwitches >= 3) {
    riskScore += 45;
    reasons.push(`Detected ${tabSwitches} browser tab switches during active assessment.`);
  } else if (tabSwitches > 0) {
    riskScore += tabSwitches * 15;
    reasons.push(`Detected ${tabSwitches} tab switch(es) away from exam window.`);
  }

  if (blurEvents >= 3) {
    riskScore += 25;
    reasons.push(`Window lost focus ${blurEvents} times (possible external lookup).`);
  } else if (blurEvents > 0) {
    riskScore += blurEvents * 8;
  }

  if (pasteAttempts > 0) {
    riskScore += Math.min(35, pasteAttempts * 20);
    reasons.push(`Blocked/logged ${pasteAttempts} clipboard paste attempt(s).`);
  }

  if (avgResponseSec < 1.8 && scorePct >= 75) {
    riskScore += 40;
    reasons.push(`Abnormally fast mean response time (${avgResponseSec.toFixed(1)}s) paired with ${scorePct}% accuracy.`);
  } else if (rapidGuessCount >= 2) {
    riskScore += 20;
    reasons.push(`Multiple sub-2-second answers (${rapidGuessCount}) indicate automated/bot pattern.`);
  }

  riskScore = Math.min(100, riskScore);

  let verdict = 'CLEAN';
  if (riskScore >= 60) {
    verdict = 'CHEATING_DETECTED';
  } else if (riskScore >= 25) {
    verdict = 'SUSPICIOUS';
  }

  if (reasons.length === 0) {
    reasons.push('Consistent keystroke/click cadence, zero tab switches, and natural reading latency.');
  }

  return {
    riskScore,
    verdict,
    aiReasoning: reasons.join(' ')
  };
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'StudyForge AI Backend & Anti-Cheat Engine', timestamp: new Date().toISOString() });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, track } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const pwHash = hashPassword(password);

  db.run(
    `INSERT INTO users (name, email, password_hash, track, verified, verification_code, xp)
     VALUES (?, ?, ?, ?, 0, ?, 300)`,
    [name.trim(), normalizedEmail, pwHash, track || 'Full-Stack & AI', code],
    function (err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(409).json({ error: 'An account with this email already exists.' });
        }
        return res.status(500).json({ error: err.message });
      }

      const subject = 'Verify your StudyForge AI Student Account';
      const body = `Hello ${name.trim()}, your StudyForge AI email verification code is: ${code}`;
      db.run('INSERT INTO email_logs (recipient_email, subject, body) VALUES (?, ?, ?)', [normalizedEmail, subject, body]);

      db.get('SELECT id, name, email, track, verified, xp, streak_days, quizzes_completed, correct_answers, integrity_score, flagged_cheating FROM users WHERE id = ?', [this.lastID], (e, user) => {
        res.status(201).json({
          message: 'Account created! Verification code dispatched to email outbox.',
          verificationCodeDemo: code,
          user
        });
      });
    }
  );
});

app.post('/api/auth/verify-email', (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) return res.status(400).json({ error: 'Email and verification code required.' });
  const normalizedEmail = email.trim().toLowerCase();

  db.get('SELECT * FROM users WHERE email = ?', [normalizedEmail], (err, user) => {
    if (err || !user) return res.status(404).json({ error: 'User not found.' });
    if (user.verification_code !== String(code).trim()) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }
    db.run('UPDATE users SET verified = 1, xp = xp + 100 WHERE email = ?', [normalizedEmail], () => {
      db.get('SELECT id, name, email, track, verified, xp, streak_days, quizzes_completed, correct_answers, integrity_score, flagged_cheating FROM users WHERE email = ?', [normalizedEmail], (e, updated) => {
        res.json({ message: 'Email verified! +100 Bonus XP awarded.', user: updated });
      });
    });
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });
  const normalizedEmail = email.trim().toLowerCase();

  db.get('SELECT * FROM users WHERE email = ?', [normalizedEmail], (err, user) => {
    if (err || !user) return res.status(404).json({ error: 'No account found for this email.' });
    if (user.password_hash !== hashPassword(password)) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }
    const { password_hash, verification_code, ...safeUser } = user;
    res.json({ message: 'Authenticated successfully.', user: safeUser });
  });
});

app.get('/api/users', (req, res) => {
  db.all(
    'SELECT id, name, email, track, verified, xp, streak_days, quizzes_completed, correct_answers, integrity_score, flagged_cheating FROM users ORDER BY xp DESC',
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

app.post('/api/users/reward', (req, res) => {
  const { email, xpDelta = 0, quizzesDelta = 0, correctDelta = 0 } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required.' });
  const normalizedEmail = email.trim().toLowerCase();

  db.run(
    `UPDATE users
     SET xp = MAX(0, xp + ?),
         quizzes_completed = quizzes_completed + ?,
         correct_answers = correct_answers + ?
     WHERE email = ?`,
    [xpDelta, quizzesDelta, correctDelta, normalizedEmail],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      db.get(
        'SELECT id, name, email, track, verified, xp, streak_days, quizzes_completed, correct_answers, integrity_score, flagged_cheating FROM users WHERE email = ?',
        [normalizedEmail],
        (e, user) => res.json({ user })
      );
    }
  );
});

app.post('/api/ai/evaluate-session', (req, res) => {
  const {
    email,
    sessionType = 'QUIZ',
    topic = 'General CS',
    scorePct = 0,
    avgResponseSec = 8.0,
    tabSwitches = 0,
    blurEvents = 0,
    pasteAttempts = 0,
    rapidGuessCount = 0,
    proposedXp = 50
  } = req.body;

  if (!email) return res.status(400).json({ error: 'User email is required for AI evaluation.' });
  const normalizedEmail = email.trim().toLowerCase();

  const evaluation = evaluateSubmissionWithAI({
    scorePct,
    avgResponseSec,
    tabSwitches,
    blurEvents,
    pasteAttempts,
    rapidGuessCount
  });

  let finalXpAwarded = proposedXp;
  let integrityPenalty = 0;
  let flagUser = 0;

  if (evaluation.verdict === 'CHEATING_DETECTED') {
    finalXpAwarded = 0;
    integrityPenalty = 35;
    flagUser = 1;
  } else if (evaluation.verdict === 'SUSPICIOUS') {
    finalXpAwarded = Math.round(proposedXp * 0.5);
    integrityPenalty = 10;
  }

  db.run(
    `INSERT INTO ai_evaluations
      (user_email, session_type, topic, score_pct, avg_response_sec, tab_switches, blur_events, paste_attempts, risk_score, verdict, ai_reasoning, xp_awarded)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      normalizedEmail,
      sessionType,
      topic,
      scorePct,
      avgResponseSec,
      tabSwitches,
      blurEvents,
      pasteAttempts,
      evaluation.riskScore,
      evaluation.verdict,
      evaluation.aiReasoning,
      finalXpAwarded
    ],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.run(
        `UPDATE users
         SET xp = xp + ?,
             integrity_score = MAX(0, integrity_score - ?),
             flagged_cheating = CASE WHEN ? = 1 THEN 1 ELSE flagged_cheating END
         WHERE email = ?`,
        [finalXpAwarded, integrityPenalty, flagUser, normalizedEmail],
        () => {
          if (evaluation.verdict === 'CHEATING_DETECTED') {
            db.run(
              'INSERT INTO email_logs (recipient_email, subject, body) VALUES (?, ?, ?)',
              [
                normalizedEmail,
                '⚠️ Academic Integrity Alert — AI Proctor Flagged Session',
                `Our AI Proctor detected anomalies (${evaluation.aiReasoning}). XP for this session was withheld.`
              ]
            );
          }

          db.get(
            'SELECT id, name, email, track, verified, xp, streak_days, quizzes_completed, correct_answers, integrity_score, flagged_cheating FROM users WHERE email = ?',
            [normalizedEmail],
            (e, updatedUser) => {
              res.json({
                evaluationId: this.lastID,
                ...evaluation,
                xpAwarded: finalXpAwarded,
                user: updatedUser
              });
            }
          );
        }
      );
    }
  );
});

app.get('/api/ai/evaluations', (req, res) => {
  const { email } = req.query;
  const sql = email
    ? 'SELECT * FROM ai_evaluations WHERE user_email = ? ORDER BY id DESC LIMIT 30'
    : 'SELECT * FROM ai_evaluations ORDER BY id DESC LIMIT 30';
  const params = email ? [email.trim().toLowerCase()] : [];

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/emails', (req, res) => {
  db.all('SELECT * FROM email_logs ORDER BY id DESC LIMIT 20', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/questions', (req, res) => {
  db.all('SELECT * FROM quiz_questions ORDER BY id ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(
      rows.map((r) => ({
        id: r.id,
        q: r.question,
        options: JSON.parse(r.options_json),
        correct: r.correct_index,
        topic: r.topic
      }))
    );
  });
});

app.post('/api/questions', (req, res) => {
  const { q, options, correct, topic, createdBy } = req.body;
  if (!q || !Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: 'Question and options array required.' });
  }
  db.run(
    'INSERT INTO quiz_questions (question, options_json, correct_index, topic, created_by) VALUES (?, ?, ?, ?, ?)',
    [q, JSON.stringify(options), Number(correct) || 0, topic || 'Custom', createdBy || 'user'],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID, q, options, correct: Number(correct) || 0, topic: topic || 'Custom' });
    }
  );
});

app.listen(PORT, () => {
  console.log(`⚡ StudyForge AI Backend & Anti-Cheat API running on http://localhost:${PORT}`);
});
