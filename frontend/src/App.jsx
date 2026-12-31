
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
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
import TripChat from "./pages/TripChat";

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

function AppRoutes() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return <p>Loading RaahiGo...</p>;
  }

  const protectedPage = (page) =>
    currentUser ? (
      <ProfileGuard>{page}</ProfileGuard>
    ) : (
      <Navigate to="/login" replace />
    );

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/explore" replace />} />

      <Route
        path="/login"
        element={currentUser ? <Navigate to="/explore" replace /> : <Login />}
      />

      <Route
        path="/register"
        element={currentUser ? <Navigate to="/explore" replace /> : <Register />}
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

      <Route path="/explore" element={protectedPage(<Explore />)} />
      <Route path="/profile" element={protectedPage(<Profile />)} />
      <Route path="/edit-profile" element={protectedPage(<EditProfile />)} />
      <Route path="/create-trip" element={protectedPage(<CreateTrip />)} />
      <Route path="/my-trips" element={protectedPage(<MyTrips />)} />

      <Route
        path="/trips/:tripId"
        element={protectedPage(<TripDetails />)}
      />

      <Route
        path="/trips/:tripId/edit"
        element={protectedPage(<EditTrip />)}
      />

      <Route
        path="/trips/:tripId/chat"
        element={protectedPage(<TripChat />)}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
