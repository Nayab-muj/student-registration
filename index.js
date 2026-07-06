// backend/index.js

const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();

app.use(cors());
app.use(express.json());

const db = new Database('data.db');

// Create the habits table used to store habit definitions.
db.prepare(`
CREATE TABLE IF NOT EXISTS habits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
)
`).run();

// Create the checkins table used to store daily habit completions.
db.prepare(`
CREATE TABLE IF NOT EXISTS checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  habit_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  UNIQUE(habit_id, date)
)
`).run();

function getToday() {
  return new Date().toISOString().split('T')[0];
}

function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

/*
  Count consecutive completed days.
  If today is checked in, start from today.
  If today is not checked in but yesterday is, start from yesterday.
  Otherwise the streak is 0.
*/
function calculateStreak(habitId) {
  const rows = db.prepare(`
    SELECT date
    FROM checkins
    WHERE habit_id = ?
    ORDER BY date DESC
  `).all(habitId);

  const dates = new Set(rows.map(r => r.date));

  const today = getToday();
  const yesterday = getDateOffset(-1);

  let current;

  if (dates.has(today)) {
    current = new Date(today);
  } else if (dates.has(yesterday)) {
    current = new Date(yesterday);
  } else {
    return 0;
  }

  let streak = 0;

  while (true) {
    const checkDate = current.toISOString().split('T')[0];

    if (!dates.has(checkDate)) break;

    streak++;

    current.setDate(current.getDate() - 1);
  }

  return streak;
}
// Create a new habit.
app.post('/habits', (req, res) => {
  const name = (req.body.name || '').trim();

  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }

  const created_at = new Date().toISOString();

  const result = db.prepare(
    'INSERT INTO habits(name, created_at) VALUES(?, ?)'
  ).run(name, created_at);

  const habit = db.prepare(
    'SELECT * FROM habits WHERE id=?'
  ).get(result.lastInsertRowid);

  res.status(201).json({ ...habit, streak: 0 });
});

// Return all habits with their current streak.
app.get('/habits', (req, res) => {
  const habits = db.prepare(
    'SELECT * FROM habits ORDER BY created_at ASC'
  ).all();

  res.json(
    habits.map(h => ({
      ...h,
      streak: calculateStreak(h.id)
    }))
  );
});

// Check in a habit for today or a supplied date.
app.post('/habits/:id/checkin', (req, res) => {
  const id = Number(req.params.id);

  const habit = db.prepare(
    'SELECT * FROM habits WHERE id=?'
  ).get(id);

  if (!habit) {
    return res.status(404).json({ error: 'Habit not found' });
  }

  const date = req.body.date || toDateString();
  const checked_at = new Date().toISOString();

  try {
    const result = db.prepare(
      'INSERT INTO checkins(habit_id,date,checked_at) VALUES(?,?,?)'
    ).run(id, date, checked_at);

    const checkin = db.prepare(
      'SELECT * FROM checkins WHERE id=?'
    ).get(result.lastInsertRowid);

    res.status(201).json({
      ...checkin,
      streak: calculateStreak(id)
    });

  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
        err.code === 'SQLITE_CONSTRAINT') {
      return res
        .status(409)
        .json({ error: 'Already checked in for this date' });
    }

    res.status(500).json({ error: err.message });
  }
});
// Return all check-in dates for a habit.
app.get('/habits/:id/checkins', (req, res) => {
  const id = Number(req.params.id);

  const habit = db.prepare(
    'SELECT * FROM habits WHERE id=?'
  ).get(id);

  if (!habit) {
    return res.status(404).json({ error: 'Habit not found' });
  }

  const dates = db.prepare(
    'SELECT date FROM checkins WHERE habit_id=? ORDER BY date DESC'
  ).all(id).map(r => r.date);

  res.json(dates);
});

// Remove a check-in for a specific date.
app.delete('/habits/:id/checkin/:date', (req, res) => {
  const id = Number(req.params.id);
  const { date } = req.params;

  db.prepare(
    'DELETE FROM checkins WHERE habit_id=? AND date=?'
  ).run(id, date);

  res.json({ message: 'Checkin removed' });
});

// Delete a habit and all its check-ins.
app.delete('/habits/:id', (req, res) => {
  const id = Number(req.params.id);

  db.prepare(
    'DELETE FROM checkins WHERE habit_id=?'
  ).run(id);

  db.prepare(
    'DELETE FROM habits WHERE id=?'
  ).run(id);

  res.json({
    message: `Habit ${id} and its checkins deleted`
  });
});

// Start the Express server.
app.listen(5000, () => {
  console.log('Server running on http://localhost:5000');
});