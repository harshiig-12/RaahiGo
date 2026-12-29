
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc
} from "firebase/firestore";

import { db } from "../firebase/firebase";

// Normalize usernames.
function normalizeUsername(username) {
  return username.trim().toLowerCase();
}

// Create a profile and reserve its username atomically.
export async function createProfile(uid, profileData) {
  const username = normalizeUsername(profileData.username);

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    throw new Error(
      "Username must be 3–20 characters and contain only letters, numbers or underscores."
    );
  }

  const usernameRef = doc(db, "usernames", username);
  const userRef = doc(db, "users", uid);

  await runTransaction(db, async (transaction) => {
    const usernameSnap = await transaction.get(usernameRef);
    const userSnap = await transaction.get(userRef);

    if (usernameSnap.exists()) {
      throw new Error("This username is already taken.");
    }

    if (userSnap.exists()) {
      throw new Error("Your profile has already been created.");
    }

    transaction.set(usernameRef, {
      uid,
      createdAt: serverTimestamp()
    });

    transaction.set(userRef, {
      uid,
      username,
      displayName: profileData.displayName.trim(),
      age: Number(profileData.age),
      nativePlace: profileData.nativePlace.trim(),
      bio: profileData.bio.trim(),
      interests: profileData.interests || [],
      gender: profileData.gender || "",
      photoURL: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  });
}

// Retrieve a user's profile.
export async function getProfile(uid) {
  const userRef = doc(db, "users", uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    return userSnap.data();
  }

  return null;
}

// Update an existing user's profile.
export async function updateProfile(uid, profileData) {
  const userRef = doc(db, "users", uid);

  const age = Number(profileData.age);

  if (!Number.isInteger(age) || age < 18 || age > 100) {
    throw new Error("Age must be between 18 and 100.");
  }

  if (!["Male", "Female", "Other"].includes(profileData.gender)) {
    throw new Error("Please select a valid gender.");
  }

  await updateDoc(userRef, {
    displayName: profileData.displayName.trim(),
    age,
    gender: profileData.gender,
    nativePlace: profileData.nativePlace.trim(),
    bio: profileData.bio.trim(),
    interests: profileData.interests,
    updatedAt: serverTimestamp()
  });
}
