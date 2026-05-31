import React, { useState } from "react";

function Login() {
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const login = () => {
    const users = JSON.parse(localStorage.getItem("users")) || [];

    const user = users.find(
      (u) =>
        u.username === username &&
        u.password === password &&
        u.role === role
    );

    if (!user) {
      setMessage("Invalid credentials!");
      return;
    }

    localStorage.setItem("currentUser", JSON.stringify(user));
    window.location.href = "/dashboard";
  };

  return (
    <div className="login-wrapper">
      <div className="header">
        <div className="logo-left">
          <img src="/logo.1.png" alt="SK Logo" height="60" />
        </div>
        <div className="header-text">
          <h1>SANGGUNIANG KABATAAN (SK) MANAGEMENT SYSTEM</h1>
          <p>1920 Visayan Ave. Corner Mindoro Street Sampaloc Manila</p>
        </div>
        <div className="logo-right">
          <img src="/logo.png" alt="SK Logo" height="60" />
        </div>
      </div>

      <div className="container">
        <h2>Login</h2>

        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="admin">Admin</option>
          <option value="resident">Resident</option>
          <option value="member">Member</option>
        </select>

        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button onClick={login}>Login</button>

        <p>
          Don't have an account?{" "}
          <a href="/register">Register Here</a>
        </p>

        <p>{message}</p>
      </div>
    </div>
  );
}

export default Login;