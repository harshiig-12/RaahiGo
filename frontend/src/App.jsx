import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import { useAuth } from "./context/AuthContext";
import { getProfile } from "./services/profileService";

import Login from "./pages/Login";
import Register from "./pages/Register";
import CreateProfile from "./pages/CreateProfile";
import Profile from "./pages/Profile";
import EditProfile from "./pages/EditProfile";
import CreateTrip from "./pages/CreateTrip";
import Explore from "./pages/Explore";
import TripDetails from "./pages/TripDetails";
import EditTrip from "./pages/EditTrip";
import MyTrips from "./pages/MyTrips";

// Check whether the user has completed their profile.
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

// Application routes.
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
          currentUser ? (
            <Navigate to="/explore" replace />
          ) : (
            <Login />
          )
        }
      />

      <Route
        path="/register"
        element={
          currentUser ? (
            <Navigate to="/explore" replace />
          ) : (
            <Register />
          )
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
        path="/create-trip"
        element={
          currentUser ? (
            <ProfileGuard>
              <CreateTrip />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/my-trips"
        element={
          currentUser ? (
            <ProfileGuard>
              <MyTrips />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/trips/:tripId"
        element={
          currentUser ? (
            <ProfileGuard>
              <TripDetails />
            </ProfileGuard>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/trips/:tripId/edit"
        element={
          currentUser ? (
            <ProfileGuard>
              <EditTrip />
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

// Main App.
export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}