import { useState } from "react";
import Login from "./login.jsx";
import Dashboard from "./Dashboard.jsx";

function App() {
  const [currentUser, setCurrentUser] = useState(null);

  if (!currentUser) {
    return <Login onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <Dashboard
      username={currentUser}
      onLogout={() => setCurrentUser(null)}
    />
  );
}

export default App;
