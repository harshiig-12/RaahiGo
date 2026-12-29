import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { listenToMyTrips } from "../services/tripService";

export default function MyTrips() {
  const { currentUser } = useAuth();

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsubscribe = listenToMyTrips(
      currentUser.uid,
      (data) => {
        setTrips(data);
        setLoading(false);
      },
      (err) => {
        console.error("Unable to load your trips:", err);
        setError("Unable to load your trips. Please try again.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [currentUser.uid]);

  return (
    <div className="profile-page">
      <header>
        <Link to="/explore">← Back to Explore</Link>

        <h1>My Trips</h1>
        <p>Manage the journeys you have organised.</p>

        <Link to="/create-trip">
          <button>Create a New Trip</button>
        </Link>
      </header>

      <main>
        {loading && <p>Loading your trips...</p>}

        {error && <p className="error-message">{error}</p>}

        {!loading && !error && trips.length === 0 && (
          <div className="profile-card">
            <h2>You haven't created any trips yet.</h2>
            <p>Start planning a journey and find people to travel with.</p>

            <Link to="/create-trip">
              Create Your First Trip
            </Link>
          </div>
        )}

        {!loading && !error && trips.length > 0 && (
          <>
            <h2>Your Organised Trips ({trips.length})</h2>

            <div className="trip-list">
              {trips.map((trip) => (
                <article className="profile-card" key={trip.id}>
                  <h2>{trip.destination}</h2>

                  <p>
                    <strong>Dates:</strong>{" "}
                    {trip.startDate} to {trip.endDate}
                  </p>

                  <p>
                    <strong>Duration:</strong> {trip.durationDays} days
                  </p>

                  <p>
                    <strong>Maximum Group Size:</strong>{" "}
                    {trip.maxMembers} people
                  </p>

                  <p>
                    <strong>Status:</strong> {trip.status}
                  </p>

                  <p>{trip.description}</p>

                  <div className="profile-interests">
                    {(trip.interests || []).map((interest) => (
                      <span key={interest}>{interest}</span>
                    ))}
                  </div>

                  <div>
                    <Link to={`/trips/${trip.id}`}>
                      View Details
                    </Link>
                    {" | "}
                    <Link to={`/trips/${trip.id}/edit`}>
                      Edit Trip
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}