// frontend/src/App.jsx
import { useState, useEffect } from "react";
import "./App.css";

const API_URL = "http://localhost:5000";

function App() {
  const [habits, setHabits] = useState([]);
  const [checkinsByHabit, setCheckinsByHabit] = useState({});
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  const today = new Date().toISOString().split("T")[0];

  async function refreshAll() {
    try {
      const res = await fetch(`${API_URL}/habits`);
      const data = await res.json();
      setHabits(data);

      const obj = {};
      for (const h of data) {
        const r = await fetch(`${API_URL}/habits/${h.id}/checkins`);
        obj[h.id] = await r.json();
      }
      setCheckinsByHabit(obj);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }

  useEffect(() => {
    refreshAll();
  }, []);

  async function addHabit() {
    if (!name.trim()) return;
    try {
      await fetch(`${API_URL}/habits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() })
      });
      setName("");
      refreshAll();
    } catch (err) {
      console.error(err);
    }
  }

  async function checkIn(id) {
    try {
      await fetch(`${API_URL}/habits/${id}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      refreshAll();
    } catch (err) {
      console.error(err);
    }
  }

  async function deleteHabit(id) {
    try {
      await fetch(`${API_URL}/habits/${id}`, {
        method: "DELETE"
      });
      refreshAll();
    } catch (err) {
      console.error(err);
    }
  }

  const last7 = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().split("T")[0];
  });

  return (
    <div className="container">
      <h1>🔥 Habit Tracker</h1>

      <div className="newHabit">
        <input
          placeholder="e.g. Drink 2L water"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addHabit()}
        />
        <button onClick={addHabit}>Add Habit</button>
      </div>

      {loading ? (
        <p>Loading your habits...</p>
      ) : habits.length === 0 ? (
        <p>No habits yet. Add one above to get started!</p>
      ) : (
        habits.map((habit) => {
          const dates = checkinsByHabit[habit.id] || [];
          const checkedToday = dates.includes(today);

          return (
            <div className="habit-card" key={habit.id}>
              <h3>{habit.name}</h3>

              <p className="streak">
                {habit.streak > 0
                  ? `🔥 ${habit.streak} day streak`
                  : "No streak yet — check in today!"}
              </p>

              <button
                disabled={checkedToday}
                onClick={() => checkIn(habit.id)}
              >
                {checkedToday ? "✅ Checked in today" : "Check In"}
              </button>

              <div className="history">
                {last7.map((d) => (
                  <div
                    key={d}
                    className={dates.includes(d) ? "day done" : "day"}
                  >
                    {new Date(d).getDate()}
                  </div>
                ))}
              </div>

              <button
                className="delete"
                onClick={() => deleteHabit(habit.id)}
              >
                Delete Habit
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}

export default App;