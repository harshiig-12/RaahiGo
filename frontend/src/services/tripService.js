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
  where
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

// Listen to all trips in real time.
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

// Retrieve one trip using its document ID.
export async function getTrip(tripId) {
  const tripRef = doc(db, "trips", tripId);
  const tripSnap = await getDoc(tripRef);

  if (!tripSnap.exists()) {
    return null;
  }

  return {
    id: tripSnap.id,
    ...tripSnap.data()
  };
}

// Update an existing trip.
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

// Listen to trips created by the current user.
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

      // Sort newest trips first on the client.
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