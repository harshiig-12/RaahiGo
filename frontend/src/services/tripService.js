
import {
  addDoc,
  collection,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  updateDoc,
  where,
  setDoc,
  runTransaction,
  getDocs,
  writeBatch
} from "firebase/firestore";

import { db } from "../firebase/firebase";

// Calculate midnight UTC four calendar days before the trip.
function getLeaveDeadline(startDate) {
  const [year, month, day] = startDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 4));
}

// Create a new trip.
export async function createTrip(user, profile, tripData) {
  const trip = {
    creatorId: user.uid,
    creatorName: profile.displayName,
    creatorUsername: profile.username,
    destination: tripData.destination.trim(),
    startDate: tripData.startDate,
    endDate: tripData.endDate,
    leaveDeadline: getLeaveDeadline(tripData.startDate),
    durationDays: Number(tripData.durationDays),
    maxMembers: Number(tripData.maxMembers),
    description: tripData.description.trim(),
    interests: tripData.interests,
    status: "open",
    confirmedMemberCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const docRef = await addDoc(collection(db, "trips"), trip);
  return docRef.id;
}

// Listen to all trips.
export function listenToTrips(callback, onError) {
  const tripsQuery = query(
    collection(db, "trips"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    tripsQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data()
        }))
      );
    },
    onError
  );
}

// Listen to one trip in real time.
export function listenToTrip(tripId, callback, onError) {
  return onSnapshot(
    doc(db, "trips", tripId),
    (snapshot) => {
      callback(
        snapshot.exists()
          ? { id: snapshot.id, ...snapshot.data() }
          : null
      );
    },
    onError
  );
}

// Get one trip.
export async function getTrip(tripId) {
  const tripSnap = await getDoc(doc(db, "trips", tripId));

  if (!tripSnap.exists()) return null;

  return {
    id: tripSnap.id,
    ...tripSnap.data()
  };
}

// Update a trip.
export async function updateTrip(tripId, userId, tripData) {
  const tripRef = doc(db, "trips", tripId);
  const tripSnap = await getDoc(tripRef);

  if (!tripSnap.exists()) {
    throw new Error("This trip no longer exists.");
  }

  const trip = tripSnap.data();

  if (trip.creatorId !== userId) {
    throw new Error("You are not authorised to edit this trip.");
  }

  if (trip.status !== "open") {
    throw new Error("Only open trips can be edited.");
  }

  await updateDoc(tripRef, {
    destination: tripData.destination.trim(),
    startDate: tripData.startDate,
    endDate: tripData.endDate,
    leaveDeadline: getLeaveDeadline(tripData.startDate),
    durationDays: Number(tripData.durationDays),
    maxMembers: Number(tripData.maxMembers),
    description: tripData.description.trim(),
    interests: tripData.interests,
    updatedAt: serverTimestamp()
  });
}

// Listen to trips created by the user.
export function listenToMyTrips(userId, callback, onError) {
  const myTripsQuery = query(
    collection(db, "trips"),
    where("creatorId", "==", userId)
  );

  return onSnapshot(
    myTripsQuery,
    (snapshot) => {
      const trips = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      trips.sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

      callback(trips);
    },
    onError
  );
}

// Listen to trips the user has been accepted into.
export function listenToJoinedTrips(userId, callback, onError) {
  const membershipsQuery = query(
    collection(db, "tripMembers"),
    where("userId", "==", userId)
  );

  let active = true;
  let requestVersion = 0;

  const unsubscribe = onSnapshot(
    membershipsQuery,
    async (snapshot) => {
      const memberships = snapshot.docs.map((document) =>
        document.data()
      );

      const currentVersion = ++requestVersion;

      try {
        const tripResults = await Promise.all(
          memberships.map((membership) => getTrip(membership.tripId))
        );

        if (!active || currentVersion !== requestVersion) return;

        const joinedTrips = tripResults
          .filter(Boolean)
          .filter((trip) => trip.creatorId !== userId);

        joinedTrips.sort((a, b) =>
          a.startDate.localeCompare(b.startDate)
        );

        callback(joinedTrips);
      } catch (error) {
        if (active) onError?.(error);
      }
    },
    onError
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

// Listen to trips for which the user has submitted a join request.
export function listenToRequestedTrips(userId, callback, onError) {
  const requestsQuery = query(
    collection(db, "tripRequests"),
    where("requesterId", "==", userId)
  );

  let active = true;
  let requestVersion = 0;

  const unsubscribe = onSnapshot(
    requestsQuery,
    async (snapshot) => {
      const requests = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      const currentVersion = ++requestVersion;

      try {
        const results = await Promise.all(
          requests.map(async (request) => {
            const trip = await getTrip(request.tripId);

            return trip
              ? { ...trip, myRequestStatus: request.status }
              : null;
          })
        );

        if (!active || currentVersion !== requestVersion) return;

        callback(results.filter(Boolean));
      } catch (error) {
        if (active) onError?.(error);
      }
    },
    onError
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

// Submit a join request.
export async function submitTripRequest(user, profile, trip) {
  if (!user?.uid || !profile?.username || !trip?.id) {
    throw new Error("Unable to identify your account or this trip.");
  }

  if (trip.creatorId === user.uid) {
    throw new Error("You cannot request to join your own trip.");
  }

  if (trip.status !== "open") {
    throw new Error("This trip is not accepting requests.");
  }

  const requestId = `${trip.id}_${user.uid}`;
  const requestRef = doc(db, "tripRequests", requestId);
  const existingRequest = await getDoc(requestRef);

  if (existingRequest.exists()) {
    throw new Error("You have already requested to join this trip.");
  }

  await setDoc(requestRef, {
    tripId: trip.id,
    requesterId: user.uid,
    requesterName: profile.displayName,
    requesterUsername: profile.username,
    status: "pending",
    createdAt: serverTimestamp()
  });

  return requestId;
}

// Get the current user's request.
export async function getMyTripRequest(tripId, userId) {
  const requestRef = doc(db, "tripRequests", `${tripId}_${userId}`);
  const requestSnap = await getDoc(requestRef);

  if (!requestSnap.exists()) return null;

  return {
    id: requestSnap.id,
    ...requestSnap.data()
  };
}

// Listen to the current user's request in real time.
export function listenToMyTripRequest(
  tripId,
  userId,
  callback,
  onError
) {
  return onSnapshot(
    doc(db, "tripRequests", `${tripId}_${userId}`),
    (snapshot) => {
      callback(
        snapshot.exists()
          ? { id: snapshot.id, ...snapshot.data() }
          : null
      );
    },
    onError
  );
}

// Listen to incoming requests.
export function listenToTripRequests(tripId, callback, onError) {
  const requestsQuery = query(
    collection(db, "tripRequests"),
    where("tripId", "==", tripId)
  );

  return onSnapshot(
    requestsQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data()
        }))
      );
    },
    onError
  );
}

// Listen to confirmed trip members.
export function listenToTripMembers(tripId, callback, onError) {
  const membersQuery = query(
    collection(db, "tripMembers"),
    where("tripId", "==", tripId)
  );

  return onSnapshot(
    membersQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data()
        }))
      );
    },
    onError
  );
}

// Accept a request using an atomic transaction.
export async function acceptTripRequest(
  tripId,
  requestId,
  creatorId
) {
  const tripRef = doc(db, "trips", tripId);
  const requestRef = doc(db, "tripRequests", requestId);

  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    const requestSnap = await transaction.get(requestRef);

    if (!tripSnap.exists() || !requestSnap.exists()) {
      throw new Error("Trip or request not found.");
    }

    const trip = tripSnap.data();
    const request = requestSnap.data();

    if (trip.creatorId !== creatorId) {
      throw new Error("Only the trip organiser can accept requests.");
    }

    if (request.tripId !== tripId || request.status !== "pending") {
      throw new Error("This request is no longer pending.");
    }

    if (trip.status !== "open") {
      throw new Error("This trip is not accepting members.");
    }

    const memberCount = trip.confirmedMemberCount ?? 1;

    if (memberCount >= trip.maxMembers) {
      throw new Error("This trip is already full.");
    }

    const memberId = `${tripId}_${request.requesterId}`;
    const memberRef = doc(db, "tripMembers", memberId);
    const memberSnap = await transaction.get(memberRef);

    if (memberSnap.exists()) {
      throw new Error("This user is already a confirmed member.");
    }

    transaction.update(requestRef, {
      status: "accepted",
      updatedAt: serverTimestamp()
    });

    transaction.set(memberRef, {
      tripId,
      userId: request.requesterId,
      displayName: request.requesterName,
      username: request.requesterUsername,
      role: "member",
      joinedAt: serverTimestamp()
    });

    transaction.update(tripRef, {
      confirmedMemberCount: memberCount + 1,
      lastAcceptedUserId: request.requesterId,
      updatedAt: serverTimestamp()
    });
  });
}

// Reject a request.
export async function rejectTripRequest(
  tripId,
  requestId,
  creatorId
) {
  const tripRef = doc(db, "trips", tripId);
  const requestRef = doc(db, "tripRequests", requestId);

  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    const requestSnap = await transaction.get(requestRef);

    if (!tripSnap.exists() || !requestSnap.exists()) {
      throw new Error("Trip or request not found.");
    }

    const trip = tripSnap.data();
    const request = requestSnap.data();

    if (trip.creatorId !== creatorId || trip.status !== "open") {
      throw new Error("This trip cannot process join requests.");
    }

    if (request.tripId !== tripId || request.status !== "pending") {
      throw new Error("This request has already been processed.");
    }

    transaction.update(requestRef, {
      status: "rejected",
      updatedAt: serverTimestamp()
    });
  });
}

// Cancel a trip.
export async function cancelTrip(tripId, creatorId) {
  const tripRef = doc(db, "trips", tripId);

  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);

    if (!tripSnap.exists()) {
      throw new Error("This trip no longer exists.");
    }

    const trip = tripSnap.data();

    if (trip.creatorId !== creatorId) {
      throw new Error("Only the organiser can cancel this trip.");
    }

    if (trip.status !== "open") {
      throw new Error("This trip is no longer open.");
    }

    transaction.update(tripRef, {
      status: "cancelled",
      updatedAt: serverTimestamp()
    });
  });

  const pendingQuery = query(
    collection(db, "tripRequests"),
    where("tripId", "==", tripId),
    where("status", "==", "pending")
  );

  const pendingSnapshot = await getDocs(pendingQuery);
  const requests = pendingSnapshot.docs;

  for (let i = 0; i < requests.length; i += 500) {
    const batch = writeBatch(db);

    requests.slice(i, i + 500).forEach((requestDoc) => {
      batch.update(requestDoc.ref, {
        status: "cancelled",
        updatedAt: serverTimestamp()
      });
    });

    await batch.commit();
  }
}

// A confirmed member can leave before the four-day deadline.
export async function leaveTrip(tripId, userId) {
  const tripRef = doc(db, "trips", tripId);
  const memberRef = doc(db, "tripMembers", `${tripId}_${userId}`);

  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    const memberSnap = await transaction.get(memberRef);

    if (!tripSnap.exists() || !memberSnap.exists()) {
      throw new Error("You are not a confirmed member of this trip.");
    }

    const trip = tripSnap.data();
    const member = memberSnap.data();

    if (trip.status !== "open") {
      throw new Error("You cannot leave a trip that is not open.");
    }

    if (member.userId !== userId || member.role !== "member") {
      throw new Error("Only confirmed members can leave this trip.");
    }

    if (!trip.leaveDeadline) {
      throw new Error(
        "This older trip needs to be updated by its organiser before members can leave."
      );
    }

    if (Date.now() >= trip.leaveDeadline.toMillis()) {
      throw new Error(
        "You can only leave at least four full calendar days before the trip starts."
      );
    }

    const memberCount = trip.confirmedMemberCount ?? 1;

    if (memberCount <= 1) {
      throw new Error("The organiser cannot be removed from the trip.");
    }

    transaction.delete(memberRef);

    transaction.update(tripRef, {
      confirmedMemberCount: memberCount - 1,
      lastRemovedUserId: userId,
      updatedAt: serverTimestamp()
    });
  });
}

// Organiser can remove a confirmed member until the trip starts.
export async function removeTripMember(
  tripId,
  creatorId,
  memberUserId
) {
  if (!tripId || !creatorId || !memberUserId) {
    throw new Error("Trip or member information is missing.");
  }

  if (creatorId === memberUserId) {
    throw new Error("The organiser cannot remove themselves.");
  }

  const tripRef = doc(db, "trips", tripId);
  const memberRef = doc(
    db,
    "tripMembers",
    `${tripId}_${memberUserId}`
  );

  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    const memberSnap = await transaction.get(memberRef);

    if (!tripSnap.exists()) {
      throw new Error("This trip no longer exists.");
    }

    if (!memberSnap.exists()) {
      throw new Error("This user is not a confirmed member.");
    }

    const trip = tripSnap.data();
    const member = memberSnap.data();

    if (trip.creatorId !== creatorId) {
      throw new Error("Only the trip organiser can remove members.");
    }

    if (trip.status !== "open") {
      throw new Error("Members can only be removed from an open trip.");
    }

    if (
      member.userId !== memberUserId ||
      member.role !== "member"
    ) {
      throw new Error("This user is not a removable trip member.");
    }

    if (!trip.leaveDeadline) {
      throw new Error("This trip is missing its removal deadline.");
    }

    // leaveDeadline is four days before the trip.
    // Adding four days gives the trip's start-date midnight UTC.
    const organiserRemovalDeadline =
      trip.leaveDeadline.toMillis() +
      4 * 24 * 60 * 60 * 1000;

    if (Date.now() >= organiserRemovalDeadline) {
      throw new Error("Members cannot be removed after the trip starts.");
    }

    const memberCount = trip.confirmedMemberCount ?? 1;

    if (memberCount <= 1) {
      throw new Error("There are no removable members in this trip.");
    }

    transaction.delete(memberRef);

    transaction.update(tripRef, {
      confirmedMemberCount: memberCount - 1,
      lastRemovedUserId: memberUserId,
      updatedAt: serverTimestamp()
    });
  });
}
