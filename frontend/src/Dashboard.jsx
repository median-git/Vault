function Dashboard({ username, onLogout }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="auth-title">User Space</h1>
          <p className="auth-subtitle">Logged in as {username}</p>
        </div>

        <div className="auth-message">
          Secrets Locker module will live here.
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