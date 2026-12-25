import { useState } from "react";
import "./login.css";

function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function handleAction(e, endpoint) {
    e.preventDefault();
    setMessage("");

    try {
      const response = await fetch(`http://localhost:5000${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      setMessage(data.message || data.error || "answer recieved");

      if (endpoint === "/api/login" && response.ok && data.logged_in && onLoginSuccess) {
        onLoginSuccess(data.user || username.trim(), data.csrf_token || "");
      }

    } catch {
      setMessage("can't connect to Flask");
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="auth-title">Vault</h1>
          <p className="auth-subtitle">Welcome !</p>
        </div>

        <form
          className="auth-form"
          onSubmit={(e) => handleAction(e, "/api/login")}
        >
          <div className="input-group">
            <input
              className="auth-input"
              type="text"
              placeholder="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          <div className="input-group">
            <input
              className="auth-input"
              type="password"
              placeholder="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="auth-actions">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={(e) => handleAction(e, "/api/signup")}
            >
              Sign up
            </button>

            <button className="btn btn-primary" type="submit">
              Log in
            </button>
          </div>
        </form>

        {message && <p className="auth-message">{message}</p>}
      </div>
    </div>
  );
}

export default Login;
