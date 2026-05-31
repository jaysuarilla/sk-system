import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
const existing = JSON.parse(localStorage.getItem("users")) || [];
const hasAndrew = existing.find((u) => u.username === "andrew");
if (!hasAndrew) {
  if (existing.length === 0) {
    existing.push(
      { username: "admin", password: "admin123", role: "admin" },
      { username: "resident", password: "resident123", role: "resident" }
    );
  }
  existing.push({ username: "andrew", password: "12345", role: "member" });
  localStorage.setItem("users", JSON.stringify(existing));
} else {
  localStorage.setItem("users", JSON.stringify(existing));
}