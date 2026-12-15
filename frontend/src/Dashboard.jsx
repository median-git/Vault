import { useState, useEffect } from "react";

function Dashboard({ username, onLogout }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [secrets, setSecrets] = useState([]);

  async function fetchSecrets() {
    try {
      const response = await fetch(
        `http://127.0.0.1:5000/api/secrets?username=${encodeURIComponent(username)}`
      );
      const data = await response.json();
      if (response.ok && Array.isArray(data.secrets)) {
        setSecrets(data.secrets);
      }
    } catch {
      setStatusMessage("can't connect to Flask");
    }
  }

  useEffect(() => {
    if (username) {
      fetchSecrets();
    }
  }, [username]);

  async function handleAddSecret(e) {
    e.preventDefault();
    setStatusMessage("");

    try {
      const response = await fetch("http://127.0.0.1:5000/api/secrets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, title, content }),
      });

      const data = await response.json();
      setStatusMessage(data.message || data.error || "saved");

      if (response.ok) {
        setTitle("");
        setContent("");
        fetchSecrets();
      }
    } catch {
      setStatusMessage("can't connect to Flask");
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="auth-title">User Space</h1>
          <p className="auth-subtitle">Logged in as {username}</p>
        </div>

        <form className="auth-form" onSubmit={handleAddSecret}>
          <div className="input-group">
            <input
              className="auth-input"
              type="text"
              placeholder="secret title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="input-group">
            <input
              className="auth-input"
              type="text"
              placeholder="secret content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>

          <div className="auth-actions">
            <button className="btn btn-primary" type="submit">
              Save Secret
            </button>
          </div>
        </form>

        {statusMessage && <p className="auth-message">{statusMessage}</p>}

        <div className="auth-message">
          {secrets.length === 0 ? (
            <p>No secrets yet.</p>
          ) : (
            secrets.map((item) => (
              <div
                key={item.id}
                style={{ textAlign: "left", marginBottom: "8px" }}
              >
                <strong>{item.title}</strong>: {item.content}
              </div>
            ))
          )}
        </div>

        <div className="auth-actions">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={onLogout}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
