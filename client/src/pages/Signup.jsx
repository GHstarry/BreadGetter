import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabaseClient";

export default function Signup() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser from reloading the page
    setError("");
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } }, // read by the trigger
    });
    if (error) setError(error.message);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12, maxWidth: 320, margin: "60px auto" }}>
      <h1>BreadGetter</h1>
      <input placeholder="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" placeholder="Password (6+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
      <button type="submit">Create account</button>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      <Link to="/login">Log in</Link>
    </form>
  );
}