import { useState, useEffect } from "react";

function Dashboard({ username, onLogout }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [secrets, setSecrets] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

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

  function startEdit(item) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditContent(item.content);
    setStatusMessage("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditContent("");
  }

  async function handleUpdateSecret(id) {
    setStatusMessage("");
    try {
      const response = await fetch(`http://127.0.0.1:5000/api/secrets/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTitle, content: editContent }),
      });
      const data = await response.json();
      setStatusMessage(data.message || data.error || "updated");

      if (response.ok) {
        cancelEdit();
        fetchSecrets();
      }
    } catch {
      setStatusMessage("can't connect to Flask");
    }
  }

  async function handleDeleteSecret(id) {
    setStatusMessage("");
    try {
      const response = await fetch(`http://127.0.0.1:5000/api/secrets/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      setStatusMessage(data.message || data.error || "deleted");

      if (response.ok) {
        if (editingId === id) cancelEdit();
        fetchSecrets();
      }
    } catch {
      setStatusMessage("can't connect to Flask");
    }
  }

  async function handleDeleteAccount() {
    setStatusMessage("");
    try {
      const response = await fetch("http://127.0.0.1:5000/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await response.json();
      if (response.ok) {
        onLogout();
      } else {
        setStatusMessage(data.error || data.message || "failed to delete account");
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
                style={{
                  textAlign: "left",
                  marginBottom: "12px",
                  paddingBottom: "8px",
                  borderBottom: "1px solid #334155",
                }}
              >
                {editingId === item.id ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <input
                      className="auth-input"
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                    <input
                      className="auth-input"
                      type="text"
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                    />
                    <div className="auth-actions">
                      <button
                        className="btn btn-primary"
                        type="button"
                        onClick={() => handleUpdateSecret(item.id)}
                      >
                        Save
                      </button>
                      <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={cancelEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ marginBottom: "6px" }}>
                      <strong>{item.title}</strong>: {item.content}
                    </div>
                    <div className="auth-actions">
                      <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={() => handleDeleteSecret(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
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
          <button
            className="btn btn-secondary"
            type="button"
            style={{ backgroundColor: "#7f1d1d" }}
            onClick={handleDeleteAccount}
          >
            Delete Account
          </button>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
