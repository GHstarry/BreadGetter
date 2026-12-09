import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./supabaseClient";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Home from "./pages/Home";
import TripPage from "./pages/TripPage";

function App() {
  const [session, setSession] = useState(undefined); // undefined means that it is still checking, undefined if logged out, and a object when signed in

  useEffect(() => {
    // 1. check if the user is already logged in
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    // 2. future logins and logouts
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe(); // clean up
  }, []);

  if (session === undefined) return <p>Loading...</p>;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={session ? <Home /> : <Navigate to="/login" />} />
        <Route path="/login" element={session ? <Navigate to="/" /> : <Login />} />
        <Route path="/signup" element={session ? <Navigate to="/" /> : <Signup />} />
        <Route path="/trips/:tripId" element={session ? <TripPage /> : <Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;