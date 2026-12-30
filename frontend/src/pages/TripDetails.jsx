
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getProfile } from "../services/profileService";

import {
  getTrip,
  getMyTripRequest,
  submitTripRequest,
  listenToTripRequests,
  listenToTripMembers,
  acceptTripRequest,
  rejectTripRequest
} from "../services/tripService";

import { useAuth } from "../context/AuthContext";

export default function TripDetails() {
  const { tripId } = useParams();
  const { currentUser } = useAuth();

  const [trip, setTrip] = useState(null);
  const [profile, setProfile] = useState(null);
  const [myRequest, setMyRequest] = useState(null);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [requestLoading, setRequestLoading] = useState(false);
  const [processingRequest, setProcessingRequest] = useState("");
  const [error, setError] = useState("");
  const [requestMessage, setRequestMessage] = useState("");

  const isCreator = trip?.creatorId === currentUser?.uid;

  const confirmedMemberCount =
    trip?.confirmedMemberCount ?? 1;

  const remainingSlots = trip
    ? Math.max(0, trip.maxMembers - confirmedMemberCount)
    : 0;

  useEffect(() => {
    let active = true;

    async function loadTripDetails() {
      try {
        setLoading(true);
        setError("");

        const [tripData, profileData] = await Promise.all([
          getTrip(tripId),
          getProfile(currentUser.uid)
        ]);

        if (!active) return;

        setTrip(tripData);
        setProfile(profileData);

        if (!tripData) return;

        if (tripData.creatorId !== currentUser.uid) {
          const request = await getMyTripRequest(
            tripId,
            currentUser.uid
          );

          if (active) setMyRequest(request);
        }
      } catch (err) {
        console.error("Unable to load trip details:", err);

        if (active) {
          setError("Unable to load trip details. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTripDetails();

    return () => {
      active = false;
    };
  }, [tripId, currentUser.uid]);

  // Listen to live trip document updates.
  useEffect(() => {
    if (!tripId) return;

    let active = true;

    const loadLatestTrip = async () => {
      try {
        const updatedTrip = await getTrip(tripId);
        if (active && updatedTrip) setTrip(updatedTrip);
      } catch (err) {
        console.error("Unable to refresh trip:", err);
      }
    };

    // Membership and request listeners below provide live updates.
    // The organiser's actions also refresh the trip after processing.
    loadLatestTrip();

    return () => {
      active = false;
    };
  }, [tripId]);

  useEffect(() => {
    if (!tripId) return;

    return listenToTripMembers(
      tripId,
      setMembers,
      (err) => {
        console.error("Unable to load trip members:", err);
      }
    );
  }, [tripId]);

  useEffect(() => {
    if (!trip || !isCreator) return;

    return listenToTripRequests(
      tripId,
      setIncomingRequests,
      (err) => {
        console.error("Unable to load incoming requests:", err);
        setError("Unable to load join requests.");
      }
    );
  }, [trip, isCreator, tripId]);

  async function refreshTrip() {
    const updatedTrip = await getTrip(tripId);
    if (updatedTrip) setTrip(updatedTrip);
  }

  async function handleJoinRequest() {
    try {
      setRequestLoading(true);
      setRequestMessage("");
      setError("");

      const requestId = await submitTripRequest(
        currentUser,
        profile,
        trip
      );

      setMyRequest({
        id: requestId,
        status: "pending"
      });

      setRequestMessage(
        "Your join request has been sent successfully!"
      );
    } catch (err) {
      console.error("Join request failed:", err);
      setError(err.message || "Unable to send your request.");
    } finally {
      setRequestLoading(false);
    }
  }

  async function handleAccept(request) {
    try {
      setProcessingRequest(request.id);
      setError("");
      setRequestMessage("");

      await acceptTripRequest(
        tripId,
        request.id,
        currentUser.uid
      );

      await refreshTrip();

      setRequestMessage(
        `${request.requesterName}'s request has been accepted.`
      );
    } catch (err) {
      console.error("Accept request failed:", err);
      setError(err.message || "Unable to accept this request.");
    } finally {
      setProcessingRequest("");
    }
  }

  async function handleReject(request) {
    try {
      setProcessingRequest(request.id);
      setError("");
      setRequestMessage("");

      await rejectTripRequest(
        tripId,
        request.id,
        currentUser.uid
      );

      setRequestMessage(
        `${request.requesterName}'s request has been rejected.`
      );
    } catch (err) {
      console.error("Reject request failed:", err);
      setError(err.message || "Unable to reject this request.");
    } finally {
      setProcessingRequest("");
    }
  }

  if (loading) {
    return (
      <div className="profile-page">
        <p>Loading trip details...</p>
      </div>
    );
  }

  if (error && !trip) {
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
        <Link to="/explore">Back to Explore</Link>
      </div>
    );
  }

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

          <p><strong>Destination:</strong> {trip.destination}</p>
          <p><strong>Organised by:</strong> {trip.creatorName}</p>
          <p><strong>Username:</strong> @{trip.creatorUsername}</p>
          <p><strong>Start date:</strong> {trip.startDate}</p>
          <p><strong>End date:</strong> {trip.endDate}</p>
          <p><strong>Duration:</strong> {trip.durationDays} days</p>
          <p><strong>Maximum group size:</strong> {trip.maxMembers}</p>
          <p><strong>Confirmed members:</strong> {confirmedMemberCount}</p>
          <p><strong>Available slots:</strong> {remainingSlots}</p>
          <p><strong>Status:</strong> {trip.status}</p>

          <h3>About this journey</h3>
          <p>{trip.description || "No description provided."}</p>

          <h3>Travel interests</h3>

          <div className="profile-interests">
            {(trip.interests || []).map((interest) => (
              <span key={interest}>{interest}</span>
            ))}
          </div>

          {isCreator && (
            <div>
              <p><strong>You created this trip.</strong></p>
              <Link to={`/trips/${trip.id}/edit`}>
                <button>Edit Trip</button>
              </Link>
            </div>
          )}

          {!isCreator && (
            <div>
              <h3>Join this journey</h3>

              {trip.status !== "open" ? (
                <p>This trip is not currently accepting requests.</p>
              ) : remainingSlots <= 0 ? (
                <p>This trip is full.</p>
              ) : myRequest ? (
                <p>
                  Your request status:{" "}
                  <strong>{myRequest.status}</strong>
                </p>
              ) : (
                <button
                  onClick={handleJoinRequest}
                  disabled={requestLoading || !profile}
                >
                  {requestLoading
                    ? "Sending Request..."
                    : "Request to Join"}
                </button>
              )}
            </div>
          )}

          {requestMessage && <p>{requestMessage}</p>}

          {error && <p className="error-message">{error}</p>}
        </article>

        {isCreator && (
          <section className="profile-card">
            <h2>Join Requests</h2>

            {incomingRequests.length === 0 ? (
              <p>No one has requested to join this trip yet.</p>
            ) : (
              incomingRequests.map((request) => (
                <article key={request.id}>
                  <p>
                    <strong>{request.requesterName}</strong>{" "}
                    (@{request.requesterUsername})
                  </p>

                  <p>
                    Status: <strong>{request.status}</strong>
                  </p>

                  {request.status === "pending" && (
                    <div>
                      <button
                        onClick={() => handleAccept(request)}
                        disabled={
                          processingRequest === request.id ||
                          remainingSlots <= 0
                        }
                      >
                        {processingRequest === request.id
                          ? "Processing..."
                          : "Accept"}
                      </button>

                      <button
                        onClick={() => handleReject(request)}
                        disabled={processingRequest === request.id}
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  <hr />
                </article>
              ))
            )}
          </section>
        )}

        <section className="profile-card">
          <h2>Confirmed Members</h2>

          <p>
            {confirmedMemberCount} / {trip.maxMembers} members
          </p>

          <article>
            <p>
              <strong>{trip.creatorName}</strong>{" "}
              (@{trip.creatorUsername}) — Organiser
            </p>
          </article>

          {members.map((member) => (
            <article key={member.id}>
              <p>
                <strong>{member.displayName}</strong>{" "}
                (@{member.username})
              </p>
              <p>Confirmed member</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
