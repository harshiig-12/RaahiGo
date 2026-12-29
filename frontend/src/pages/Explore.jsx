import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { listenToTrips } from "../services/tripService";

export default function Explore() {
  const { currentUser, logout } = useAuth();

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsubscribe = listenToTrips(
      (data) => {
        setTrips(data);
        setLoading(false);
      },
      (err) => {
        console.error("Unable to load trips:", err);
        setError("Unable to load trips. Please try again.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  return (
    <div className="profile-page">
      <header>
        <h1>Explore Trips</h1>
        <p>Find your people. Discover your journey.</p>

        <p>
          Welcome, {currentUser?.displayName || currentUser?.email}
        </p>

        <Link to="/profile">My Profile</Link>{" "}
        <Link to="/my-trips">My Trips</Link>{" "}
        <Link to="/create-trip">Create a Trip</Link>{" "}
        <button onClick={logout}>Logout</button>
      </header>

      <main>
        <h2>Discover Journeys</h2>

        {loading && <p>Loading trips...</p>}

        {error && <p className="error-message">{error}</p>}

        {!loading && !error && trips.length === 0 && (
          <div>
            <h3>No trips available yet.</h3>
            <p>Be the first to create a journey!</p>

            <Link to="/create-trip">
              <button>Create Your First Trip</button>
            </Link>
          </div>
        )}

        <div className="trip-list">
          {trips.map((trip) => (
            <article className="profile-card" key={trip.id}>
              <h2>{trip.destination}</h2>

              <p>
                <strong>Organised by:</strong>{" "}
                {trip.creatorName} (@{trip.creatorUsername})
              </p>

              <p>
                <strong>Travel dates:</strong>{" "}
                {trip.startDate} to {trip.endDate}
              </p>

              <p>
                <strong>Duration:</strong> {trip.durationDays} days
              </p>

              <p>
                <strong>Group capacity:</strong> {trip.maxMembers} people
              </p>

              <p>{trip.description}</p>

              <div className="profile-interests">
                {(trip.interests || []).map((interest) => (
                  <span key={interest}>{interest}</span>
                ))}
              </div>

              <p>
                <strong>Status:</strong> {trip.status}
              </p>

              <Link to={`/trips/${trip.id}`}>
                View Trip Details →
              </Link>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}