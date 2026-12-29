
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link
} from "react-router-dom";

import { useAuth } from "./context/AuthContext";
import { getProfile } from "./services/profileService";

import Login from "./pages/Login";
import Register from "./pages/Register";
import CreateProfile from "./pages/CreateProfile";
import Profile from "./pages/Profile";
import EditProfile from "./pages/EditProfile";

// Explore page
function Explore() {
  const { currentUser, logout } = useAuth();

  return (
    <div style={{ padding: "40px", textAlign: "center" }}>
      <h1>Welcome to RaahiGo!</h1>
      <p>Your profile is complete.</p>

      <p>Email: {currentUser?.email}</p>

      <div style={{ display: "flex", justifyContent: "center", gap: "12px" }}>
        <Link to="/profile">
          <button type="button">View My Profile</button>
        </Link>

        <button onClick={logout}>Logout</button>
      </div>
    </div>
  );
}

// Check whether the user has completed their profile
function ProfileGuard({ children, requireIncomplete = false }) {
  const { currentUser } = useAuth();
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let active = true;

    async function checkProfile() {
      try {
        const profile = await getProfile(currentUser.uid);

        if (active) {
          setStatus(profile ? "complete" : "incomplete");
        }
      } catch (error) {
        console.error("Profile check failed:", error);

        if (active) {
          setStatus("error");
        }
      }
    }

    checkProfile();

    return () => {
      active = false;
    };
  }, [currentUser.uid]);

  if (status === "checking") {
    return <p>Checking your profile...</p>;
  }

  if (status === "error") {
    return (
      <p>
        Could not load your profile. Please refresh and try again.
      </p>
    );
  }

  if (requireIncomplete && status === "complete") {
    return <Navigate to="/explore" replace />;
  }

  if (!requireIncomplete && status === "incomplete") {
    return <Navigate to="/create-profile" replace />;
  }

  return children;
}

// Application routes
function AppRoutes() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return <p>Loading RaahiGo...</p>;
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to="/explore" replace />}
      />

      <Route
        path="/login"
        element={
          currentUser
            ? <Navigate to="/explore" replace />
            : <Login />
        }
      />

      <Route
        path="/register"
        element={
          currentUser
            ? <Navigate to="/explore" replace />
            : <Register />
        }
      />

      <Route
        path="/create-profile"
        element={
          currentUser ? (
            <ProfileGuard requireIncomplete>
              <CreateProfile />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/explore"
        element={
          currentUser ? (
            <ProfileGuard>
              <Explore />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/profile"
        element={
          currentUser ? (
            <ProfileGuard>
              <Profile />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/edit-profile"
        element={
          currentUser ? (
            <ProfileGuard>
              <EditProfile />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

// Main App
export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
