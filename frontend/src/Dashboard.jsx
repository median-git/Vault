import { useState, useEffect } from "react";

function Dashboard({ username, csrfToken, onLogout }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [secrets, setSecrets] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const [deletePassword, setDeletePassword] = useState("");

  function authHeaders(extra = {}) {
    return {
      ...extra,
      "X-CSRF-Token": csrfToken || "",
    };
  }

  async function fetchSecrets() {
    try {
      const response = await fetch("http://localhost:5000/api/secrets", {
        credentials: "include",
      });
      const data = await response.json();
      if (response.ok && Array.isArray(data.secrets)) {
        setSecrets(data.secrets);
      } else if (response.status === 401) {
        onLogout();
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
      const response = await fetch("http://localhost:5000/api/secrets", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        credentials: "include",
        body: JSON.stringify({ title, content }),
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
      const response = await fetch(`http://localhost:5000/api/secrets/${id}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        credentials: "include",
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
      const response = await fetch(`http://localhost:5000/api/secrets/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
        credentials: "include",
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

  async function handleLogout() {
    try {
      await fetch("http://localhost:5000/api/logout", {
        method: "POST",
        headers: authHeaders(),
        credentials: "include",
      });
    } finally {
      onLogout();
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setStatusMessage("");

    try {
      const response = await fetch("http://localhost:5000/api/account", {
        method: "DELETE",
        headers: authHeaders({ "Content-Type": "application/json" }),
        credentials: "include",
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await response.json();
      if (response.ok) {
        setDeletePassword("");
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
                    {/* مؤقت لاختبار XSS فقط */}
                    <div
                      style={{ marginBottom: "6px" }}
                      dangerouslySetInnerHTML={{
                        __html: `<strong>${item.title}</strong>: ${item.content}`,
                      }}
                    />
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

        <form
          className="auth-form"
          onSubmit={handleDeleteAccount}
          style={{ marginTop: "14px" }}
        >
          <div className="input-group">
            <input
              className="auth-input"
              type="password"
              placeholder="confirm password to delete account"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </div>
          <div className="auth-actions">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={handleLogout}
            >
              Log out
            </button>
            <button
              className="btn btn-secondary"
              type="submit"
              style={{ backgroundColor: "#7f1d1d" }}
            >
              Delete Account
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Dashboard;
