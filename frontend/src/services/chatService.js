
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  limit,
  where,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

// Listen to messages belonging to one trip.
export function listenToTripMessages(tripId, callback, onError) {
  const messagesQuery = query(
    collection(db, "tripMessages"),
    where("tripId", "==", tripId),
    orderBy("createdAt", "desc"),
    limit(200)
  );

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const messages = snapshot.docs
        .map((messageDoc) => ({
          id: messageDoc.id,
          ...messageDoc.data(),
        }))
        .reverse();

      callback(messages);
    },
    (error) => {
      console.error("Error listening to trip messages:", error);

      if (onError) {
        onError(error);
      }
    }
  );
}

// Send a new message to a trip group.
export async function sendTripMessage({
  tripId,
  senderId,
  senderName,
  senderUsername,
  text,
}) {
  const cleanedText = text.trim();

  if (!tripId || !senderId) {
    throw new Error("Trip or sender information is missing.");
  }

  if (!cleanedText) {
    throw new Error("Message cannot be empty.");
  }

  if (cleanedText.length > 2000) {
    throw new Error("Message cannot exceed 2000 characters.");
  }

  if (!senderName || typeof senderName !== "string") {
    throw new Error("Sender name is missing.");
  }

  try {
    await addDoc(collection(db, "tripMessages"), {
      tripId,
      senderId,
      senderName,
      senderUsername: senderUsername || "",
      text: cleanedText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error sending trip message:", error);
    throw error;
  }
}
