import { useState } from "react";
import Login from "./login.jsx";
import Dashboard from "./Dashboard.jsx";

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");

  function handleLoginSuccess(user, token) {
    setCurrentUser(user);
    setCsrfToken(token || "");
  }

  function handleLogout() {
    setCurrentUser(null);
    setCsrfToken("");
  }

  if (!currentUser) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <Dashboard
      username={currentUser}
      csrfToken={csrfToken}
      onLogout={handleLogout}
    />
  );
}

export default App;
