
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import {
  listenToMyTrips,
  listenToJoinedTrips,
  listenToRequestedTrips
} from "../services/tripService";

function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTripCategory(trip, today) {
  if (trip.status === "cancelled") return "cancelled";
  if (trip.endDate < today) return "completed";

  if (trip.startDate <= today && trip.endDate >= today) {
    return "live";
  }

  return "upcoming";
}

function TripCard({ trip, isJoined, requestStatus }) {
  const confirmedCount = trip.confirmedMemberCount ?? 1;

  return (
    <article className="profile-card" key={trip.id}>
      <h2>{trip.destination}</h2>

      <p>
        <strong>Dates:</strong> {trip.startDate} to {trip.endDate}
      </p>

      <p>
        <strong>Duration:</strong> {trip.durationDays} days
      </p>

      <p>
        <strong>Group Size:</strong> {confirmedCount} / {trip.maxMembers}
      </p>

      <p>
        <strong>Organiser:</strong> {trip.creatorName}
      </p>

      <p>
        <strong>Trip Status:</strong> {trip.status}
      </p>

      {requestStatus && (
        <p>
          <strong>Your Request Status:</strong> {requestStatus}
        </p>
      )}

      {isJoined && (
        <p><strong>You are a confirmed member.</strong></p>
      )}

      <p>{trip.description}</p>

      <div className="profile-interests">
        {(trip.interests || []).map((interest) => (
          <span key={interest}>{interest}</span>
        ))}
      </div>

      <div>
        <Link to={`/trips/${trip.id}`}>View Details</Link>

        {!isJoined && trip.status === "open" &&
          !requestStatus && (
            <>
              {" | "}
              <Link to={`/trips/${trip.id}/edit`}>Edit Trip</Link>
            </>
          )}
      </div>
    </article>
  );
}

export default function MyTrips() {
  const { currentUser } = useAuth();

  const [createdTrips, setCreatedTrips] = useState([]);
  const [joinedTrips, setJoinedTrips] = useState([]);
  const [requestedTrips, setRequestedTrips] = useState([]);

  const [loadingCreated, setLoadingCreated] = useState(true);
  const [loadingJoined, setLoadingJoined] = useState(true);
  const [loadingRequested, setLoadingRequested] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsubscribeCreated = listenToMyTrips(
      currentUser.uid,
      (data) => {
        setCreatedTrips(data);
        setLoadingCreated(false);
      },
      (err) => {
        console.error("Unable to load created trips:", err);
        setError("Unable to load your organised trips.");
        setLoadingCreated(false);
      }
    );

    const unsubscribeJoined = listenToJoinedTrips(
      currentUser.uid,
      (data) => {
        setJoinedTrips(data);
        setLoadingJoined(false);
      },
      (err) => {
        console.error("Unable to load joined trips:", err);
        setError("Unable to load your joined trips.");
        setLoadingJoined(false);
      }
    );

    const unsubscribeRequested = listenToRequestedTrips(
      currentUser.uid,
      (data) => {
        setRequestedTrips(data);
        setLoadingRequested(false);
      },
      (err) => {
        console.error("Unable to load requested trips:", err);
        setError("Unable to load your join requests.");
        setLoadingRequested(false);
      }
    );

    return () => {
      unsubscribeCreated();
      unsubscribeJoined();
      unsubscribeRequested();
    };
  }, [currentUser.uid]);

  const today = getTodayString();

  const organisedIds = new Set(
    createdTrips.map((trip) => trip.id)
  );

  const joinedIds = new Set(
    joinedTrips.map((trip) => trip.id)
  );

  const allTrips = useMemo(() => {
    const combined = [
      ...createdTrips.map((trip) => ({
        ...trip,
        membershipType: "organised"
      })),
      ...joinedTrips
        .filter((trip) => !organisedIds.has(trip.id))
        .map((trip) => ({
          ...trip,
          membershipType: "joined"
        }))
    ];

    return combined.sort((a, b) =>
      a.startDate.localeCompare(b.startDate)
    );
  }, [createdTrips, joinedTrips]);

  const upcomingTrips = allTrips.filter(
    (trip) => getTripCategory(trip, today) === "upcoming"
  );

  const liveTrips = allTrips.filter(
    (trip) => getTripCategory(trip, today) === "live"
  );

  const completedTrips = allTrips.filter(
    (trip) => getTripCategory(trip, today) === "completed"
  );

  const cancelledTrips = allTrips.filter(
    (trip) => getTripCategory(trip, today) === "cancelled"
  );

  const requestedOnlyTrips = requestedTrips.filter(
    (trip) =>
      !organisedIds.has(trip.id) &&
      !joinedIds.has(trip.id)
  );

  const cancelledRequests = requestedOnlyTrips.filter(
    (trip) => trip.myRequestStatus === "cancelled"
  );

  const otherRequests = requestedOnlyTrips.filter(
    (trip) => trip.myRequestStatus !== "cancelled"
  );

  const sections = [
    {
      title: "Upcoming Trips",
      description: "Your journeys that haven't started yet.",
      trips: upcomingTrips
    },
    {
      title: "Live Trips",
      description: "Journeys currently in progress.",
      trips: liveTrips
    },
    {
      title: "Completed Trips",
      description: "Journeys whose end dates have passed.",
      trips: completedTrips
    },
    {
      title: "Cancelled Trips",
      description: "Journeys cancelled by their organisers.",
      trips: cancelledTrips
    }
  ];

  const loading =
    loadingCreated || loadingJoined || loadingRequested;

  return (
    <div className="profile-page">
      <header>
        <Link to="/explore">← Back to Explore</Link>

        <h1>My Trips</h1>
        <p>All the journeys you organise and join.</p>

        <Link to="/create-trip">
          <button>Create a New Trip</button>
        </Link>
      </header>

      <main>
        {loading && <p>Loading your trips...</p>}

        {error && <p className="error-message">{error}</p>}

        {!loading && !error && (
          <>
            <section className="profile-card">
              <h2>Your Journey Overview</h2>

              <p>
                <strong>Created by you:</strong> {createdTrips.length}
              </p>

              <p>
                <strong>Joined by you:</strong> {joinedTrips.length}
              </p>

              <p>
                <strong>Upcoming:</strong> {upcomingTrips.length}
              </p>

              <p>
                <strong>Live:</strong> {liveTrips.length}
              </p>

              <p>
                <strong>Completed:</strong> {completedTrips.length}
              </p>

              <p>
                <strong>Cancelled:</strong> {cancelledTrips.length}
              </p>

              <p>
                <strong>Cancelled join requests:</strong>{" "}
                {cancelledRequests.length}
              </p>
            </section>

            <section>
              <h2>Trips Created by Me ({createdTrips.length})</h2>

              {createdTrips.length === 0 ? (
                <div className="profile-card">
                  <p>You haven't organised any trips yet.</p>
                  <Link to="/create-trip">Create Your First Trip</Link>
                </div>
              ) : (
                <div className="trip-list">
                  {createdTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      isJoined={false}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2>Trips I've Joined ({joinedTrips.length})</h2>

              {joinedTrips.length === 0 ? (
                <div className="profile-card">
                  <p>You haven't joined any trips yet.</p>
                  <Link to="/explore">Explore Trips</Link>
                </div>
              ) : (
                <div className="trip-list">
                  {joinedTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      isJoined={true}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2>My Join Requests ({requestedOnlyTrips.length})</h2>

              {requestedOnlyTrips.length === 0 ? (
                <div className="profile-card">
                  <p>You don't have any outstanding or past join requests.</p>
                </div>
              ) : (
                <div className="trip-list">
                  {otherRequests.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      isJoined={false}
                      requestStatus={trip.myRequestStatus}
                    />
                  ))}

                  {cancelledRequests.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      isJoined={false}
                      requestStatus="cancelled"
                    />
                  ))}
                </div>
              )}
            </section>

            {sections.map((section) => (
              <section key={section.title}>
                <h2>
                  {section.title} ({section.trips.length})
                </h2>

                <p>{section.description}</p>

                {section.trips.length === 0 ? (
                  <div className="profile-card">
                    <p>No trips in this section yet.</p>
                  </div>
                ) : (
                  <div className="trip-list">
                    {section.trips.map((trip) => (
                      <TripCard
                        key={trip.id}
                        trip={trip}
                        isJoined={
                          trip.membershipType === "joined"
                        }
                      />
                    ))}
                  </div>
                )}
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
