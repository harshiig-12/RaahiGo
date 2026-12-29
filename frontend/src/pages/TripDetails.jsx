import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getTrip } from "../services/tripService";
import { useAuth } from "../context/AuthContext";

export default function TripDetails() {
  const { tripId } = useParams();
  const { currentUser } = useAuth();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTrip() {
      try {
        setLoading(true);
        setError("");

        const data = await getTrip(tripId);

        if (active) {
          setTrip(data);
        }
      } catch (err) {
        console.error("Unable to load trip:", err);

        if (active) {
          setError("Unable to load this trip. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTrip();

    return () => {
      active = false;
    };
  }, [tripId]);

  if (loading) {
    return (
      <div className="profile-page">
        <p>Loading trip details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="profile-page">
        <p className="error-message">{error}</p>
        <Link to="/explore">Back to Explore</Link>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="profile-page">
        <h2>Trip not found</h2>
        <p>This trip may have been deleted or is no longer available.</p>
        <Link to="/explore">Back to Explore</Link>
      </div>
    );
  }

  const isCreator = currentUser?.uid === trip.creatorId;

  return (
    <div className="profile-page">
      <header>
        <Link to="/explore">← Back to Explore</Link>

        <h1>{trip.destination}</h1>
        <p>Find your people. Discover your journey.</p>
      </header>

      <main>
        <article className="profile-card">
          <h2>Trip Overview</h2>

          <p>
            <strong>Destination:</strong> {trip.destination}
          </p>

          <p>
            <strong>Organised by:</strong> {trip.creatorName}
          </p>

          <p>
            <strong>Username:</strong> @{trip.creatorUsername}
          </p>

          <p>
            <strong>Start date:</strong> {trip.startDate}
          </p>

          <p>
            <strong>End date:</strong> {trip.endDate}
          </p>

          <p>
            <strong>Duration:</strong> {trip.durationDays} days
          </p>

          <p>
            <strong>Maximum group size:</strong> {trip.maxMembers} people
          </p>

          <p>
            <strong>Status:</strong> {trip.status}
          </p>

          <div>
            <h3>About this journey</h3>
            <p>{trip.description || "No description provided."}</p>
          </div>

          <div>
            <h3>Travel interests</h3>

            {trip.interests?.length > 0 ? (
              <div className="profile-interests">
                {trip.interests.map((interest) => (
                  <span key={interest}>{interest}</span>
                ))}
              </div>
            ) : (
              <p>No specific interests listed.</p>
            )}
          </div>

          {isCreator && (
            <div>
              <p><strong>You created this trip.</strong></p>

              <Link to={`/trips/${trip.id}/edit`}>
                <button>Edit Trip</button>
              </Link>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}