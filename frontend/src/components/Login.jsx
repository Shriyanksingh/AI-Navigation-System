import { useState } from "react";
import axios from "axios";

export default function Login({ onLoginSuccess }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      setLoading(false);
      return;
    }

    try {
      const res = await axios.post("/api/auth/register", {
        username,
        email,
        password,
        confirmPassword
      });

      // Save token to localStorage
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("username", res.data.user.username);

      onLoginSuccess(res.data.user.username, res.data.token);
      setUsername("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await axios.post("/api/auth/login", {
        username,
        password
      });

      // Save token to localStorage
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("username", res.data.user.username);

      onLoginSuccess(res.data.user.username, res.data.token);
      setUsername("");
      setPassword("");
    } catch (err) {
      setError(err.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1> AI Navigation</h1>
        <p className="subtitle">Smart Route Planning with ML Predictions</p>

        <form onSubmit={isRegistering ? handleRegister : handleLogin}>
          <h2>{isRegistering ? "Create Account" : "Login"}</h2>

          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              placeholder="Choose a username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength="3"
            />
          </div>

          {isRegistering && (
            <div className="form-group">
              <label htmlFor="email">Email (Optional)</label>
              <input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength="6"
            />
          </div>

          {isRegistering && (
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          {error && <div className="error-message">{error}</div>}

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? "Processing..." : isRegistering ? "Create Account" : "Login"}
          </button>
        </form>

        <div className="toggle-auth">
          <p>
            {isRegistering ? "Already have an account? " : "Don't have an account? "}
            <button
              type="button"
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError("");
              }}
              className="link-button"
            >
              {isRegistering ? "Login" : "Register"}
            </button>
          </p>
        </div>

        <div className="demo-section">
          <p>Or continue as demo user (limited features)</p>
          <button
            type="button"
            onClick={() => onLoginSuccess("demo_user_1", "demo-token")}
            className="btn-demo"
          >
            Try Demo
          </button>
        </div>
      </div>
    </div>
  );
}
