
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
  runTransaction
} from "firebase/firestore";

import { db } from "../firebase/firebase";

// Create a new trip.
export async function createTrip(user, profile, tripData) {
  const trip = {
    creatorId: user.uid,
    creatorName: profile.displayName,
    creatorUsername: profile.username,
    destination: tripData.destination.trim(),
    startDate: tripData.startDate,
    endDate: tripData.endDate,
    durationDays: Number(tripData.durationDays),
    maxMembers: Number(tripData.maxMembers),
    description: tripData.description.trim(),
    interests: tripData.interests,
    status: "open",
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
      const trips = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      callback(trips);
    },
    onError
  );
}

// Get one trip.
export async function getTrip(tripId) {
  const tripRef = doc(db, "trips", tripId);
  const tripSnap = await getDoc(tripRef);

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

  if (tripSnap.data().creatorId !== userId) {
    throw new Error("You are not authorised to edit this trip.");
  }

  await updateDoc(tripRef, {
    destination: tripData.destination.trim(),
    startDate: tripData.startDate,
    endDate: tripData.endDate,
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
  let latestMemberships = [];
  let requestVersion = 0;

  const unsubscribe = onSnapshot(
    membershipsQuery,
    async (snapshot) => {
      latestMemberships = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      const currentVersion = ++requestVersion;

      try {
        const tripResults = await Promise.all(
          latestMemberships.map((membership) =>
            getTrip(membership.tripId)
          )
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
  const requestId = `${tripId}_${userId}`;
  const requestRef = doc(db, "tripRequests", requestId);
  const requestSnap = await getDoc(requestRef);

  if (!requestSnap.exists()) return null;

  return {
    id: requestSnap.id,
    ...requestSnap.data()
  };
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
      const requests = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      callback(requests);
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
      const members = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      callback(members);
    },
    onError
  );
}

// Accept a request using an atomic transaction.
export async function acceptTripRequest(tripId, requestId, creatorId) {
  const tripRef = doc(db, "trips", tripId);
  const requestRef = doc(db, "tripRequests", requestId);

  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    const requestSnap = await transaction.get(requestRef);

    if (!tripSnap.exists()) {
      throw new Error("This trip no longer exists.");
    }

    if (!requestSnap.exists()) {
      throw new Error("This join request no longer exists.");
    }

    const trip = tripSnap.data();
    const request = requestSnap.data();

    if (trip.creatorId !== creatorId) {
      throw new Error("Only the trip organiser can accept requests.");
    }

    if (request.tripId !== tripId) {
      throw new Error("This request belongs to another trip.");
    }

    if (request.status !== "pending") {
      throw new Error("This request has already been processed.");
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
export async function rejectTripRequest(tripId, requestId, creatorId) {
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
      throw new Error("Only the trip organiser can reject requests.");
    }

    if (request.tripId !== tripId) {
      throw new Error("This request belongs to another trip.");
    }

    if (request.status !== "pending") {
      throw new Error("This request has already been processed.");
    }

    transaction.update(requestRef, {
      status: "rejected",
      updatedAt: serverTimestamp()
    });
  });
}
