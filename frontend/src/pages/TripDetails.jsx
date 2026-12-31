
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getProfile } from "../services/profileService";

import {
  getTrip,
  getMyTripRequest,
  submitTripRequest,
  listenToTrip,
  listenToMyTripRequest,
  listenToTripRequests,
  listenToTripMembers,
  acceptTripRequest,
  rejectTripRequest,
  cancelTrip,
  leaveTrip,
  removeTripMember
} from "../services/tripService";

import { useAuth } from "../context/AuthContext";
import UserSafetyActions from "../components/UserSafetyActions";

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
  const [actionLoading, setActionLoading] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState("");

  const [error, setError] = useState("");
  const [requestMessage, setRequestMessage] = useState("");

  const isCreator = trip?.creatorId === currentUser?.uid;

  const myMembership = members.find(
    (member) => member.userId === currentUser?.uid
  );

  const isConfirmedMember = Boolean(myMembership);

  const confirmedMemberCount = trip?.confirmedMemberCount ?? 1;

  const remainingSlots = trip
    ? Math.max(0, trip.maxMembers - confirmedMemberCount)
    : 0;

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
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

        if (
          tripData &&
          tripData.creatorId !== currentUser.uid
        ) {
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

    loadInitialData();

    return () => {
      active = false;
    };
  }, [tripId, currentUser.uid]);

  useEffect(() => {
    if (!tripId) return;

    return listenToTrip(
      tripId,
      setTrip,
      (err) => {
        console.error("Unable to listen to trip:", err);
        setError("Unable to receive trip updates.");
      }
    );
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
    if (!tripId || !currentUser?.uid || !trip) return;
    if (trip.creatorId === currentUser.uid) return;

    return listenToMyTripRequest(
      tripId,
      currentUser.uid,
      setMyRequest,
      (err) => {
        console.error("Unable to listen to your request:", err);
      }
    );
  }, [tripId, currentUser.uid, trip?.creatorId]);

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
  }, [tripId, trip?.creatorId, isCreator]);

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

  async function handleCancelTrip() {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this trip? Pending requests will also be cancelled."
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");
      setRequestMessage("");

      await cancelTrip(tripId, currentUser.uid);
      await refreshTrip();

      setRequestMessage(
        "Trip cancelled. Pending join requests have been marked as cancelled."
      );
    } catch (err) {
      console.error("Trip cancellation failed:", err);
      setError(err.message || "Unable to cancel this trip.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleLeaveTrip() {
    const confirmed = window.confirm(
      "Are you sure you want to leave this trip? Your confirmed membership will be removed."
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");
      setRequestMessage("");

      await leaveTrip(tripId, currentUser.uid);
      await refreshTrip();

      setRequestMessage("You have successfully left this trip.");
    } catch (err) {
      console.error("Leaving trip failed:", err);
      setError(err.message || "Unable to leave this trip.");
    } finally {
      setActionLoading(false);
    }
  }

  // Organiser removes a confirmed member.
  async function handleRemoveMember(member) {
    const confirmed = window.confirm(
      `Are you sure you want to remove ${
        member.displayName || "this member"
      } from the trip? They will lose access to the trip group chat.`
    );

    if (!confirmed) return;

    try {
      setRemovingMemberId(member.userId);
      setError("");
      setRequestMessage("");

      await removeTripMember(
        tripId,
        currentUser.uid,
        member.userId
      );

      await refreshTrip();

      setRequestMessage(
        `${member.displayName || "The member"} has been removed from this trip.`
      );
    } catch (err) {
      console.error("Member removal failed:", err);
      setError(err.message || "Unable to remove this member.");
    } finally {
      setRemovingMemberId("");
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

  const isCancelled = trip.status === "cancelled";

  const canAccessChat =
    !isCancelled && (isCreator || isConfirmedMember);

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

          {isCancelled && (
            <p className="error-message">
              <strong>This trip has been cancelled.</strong>
            </p>
          )}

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

              {!isCancelled && (
                <>
                  <Link to={`/trips/${trip.id}/edit`}>
                    <button type="button">Edit Trip</button>
                  </Link>

                  <button
                    onClick={handleCancelTrip}
                    disabled={actionLoading}
                  >
                    {actionLoading ? "Processing..." : "Cancel Trip"}
                  </button>
                </>
              )}
            </div>
          )}

          {!isCreator && (
            <div>
              <h3>Your Participation</h3>

              {isCancelled ? (
                <>
                  <p>
                    <strong>Trip Status: Cancelled</strong>
                  </p>

                  {myRequest && (
                    <p>
                      Your request status:{" "}
                      <strong>{myRequest.status}</strong>
                    </p>
                  )}
                </>
              ) : isConfirmedMember ? (
                <>
                  <p><strong>You are a confirmed member.</strong></p>

                  <button
                    onClick={handleLeaveTrip}
                    disabled={actionLoading || trip.status !== "open"}
                  >
                    {actionLoading ? "Processing..." : "Leave Trip"}
                  </button>

                  <p>
                    You can leave only before the four-full-calendar-day
                    deadline.
                  </p>
                </>
              ) : myRequest ? (
                <p>
                  Your request status:{" "}
                  <strong>{myRequest.status}</strong>
                </p>
              ) : trip.status !== "open" ? (
                <p>This trip is not currently accepting requests.</p>
              ) : remainingSlots <= 0 ? (
                <p>This trip is full.</p>
              ) : (
                <button
                  onClick={handleJoinRequest}
                  disabled={requestLoading || !profile}
                >
                  {requestLoading ? "Sending Request..." : "Request to Join"}
                </button>
              )}
            </div>
          )}

          {canAccessChat && (
            <section className="trip-chat-entry">
              <h3>Trip Group Chat</h3>
              <p>
                Connect with the organiser and confirmed travellers.
              </p>

              <Link to={`/trips/${trip.id}/chat`}>
                <button type="button">
                  Open Group Chat
                </button>
              </Link>
            </section>
          )}

          {!isCreator && !isCancelled && (
            <UserSafetyActions
              targetUserId={trip.creatorId}
              targetName={trip.creatorName || "Trip organiser"}
              tripId={trip.id}
            />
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

                  {request.status === "pending" &&
                    trip.status === "open" && (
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

            {!isCreator && !isCancelled && (
              <UserSafetyActions
                targetUserId={trip.creatorId}
                targetName={trip.creatorName || "Trip organiser"}
                tripId={trip.id}
              />
            )}
          </article>

          {members.map((member) => (
            <article key={member.id}>
              <p>
                <strong>{member.displayName}</strong>{" "}
                (@{member.username})
              </p>

              <p>Confirmed member</p>

              {!isCancelled && (
                <UserSafetyActions
                  targetUserId={member.userId}
                  targetName={member.displayName || "Traveller"}
                  tripId={trip.id}
                />
              )}

              {isCreator &&
                !isCancelled &&
                trip.status === "open" && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(member)}
                    disabled={
                      actionLoading ||
                      removingMemberId === member.userId
                    }
                  >
                    {removingMemberId === member.userId
                      ? "Removing..."
                      : "Remove Member"}
                  </button>
                )}
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
