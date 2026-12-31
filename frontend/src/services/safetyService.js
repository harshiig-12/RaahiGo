
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  where,
  addDoc,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

export async function blockUser(blockerId, blockedUserId) {
  if (!blockerId || !blockedUserId) {
    throw new Error("User information is missing.");
  }

  if (blockerId === blockedUserId) {
    throw new Error("You cannot block yourself.");
  }

  const blockId = `${blockerId}_${blockedUserId}`;

  await setDoc(doc(db, "userBlocks", blockId), {
    blockerId,
    blockedUserId,
    createdAt: serverTimestamp(),
  });
}

export async function unblockUser(blockerId, blockedUserId) {
  if (!blockerId || !blockedUserId) {
    throw new Error("User information is missing.");
  }

  const blockId = `${blockerId}_${blockedUserId}`;

  await deleteDoc(doc(db, "userBlocks", blockId));
}

export async function isBlockedEitherWay(userA, userB) {
  if (!userA || !userB) return false;

  const blockA = await getDoc(
    doc(db, "userBlocks", `${userA}_${userB}`)
  );

  if (blockA.exists()) return true;

  const blockB = await getDoc(
    doc(db, "userBlocks", `${userB}_${userA}`)
  );

  return blockB.exists();
}

export async function getBlockedUsers(userId) {
  if (!userId) return [];

  const blocksQuery = query(
    collection(db, "userBlocks"),
    where("blockerId", "==", userId)
  );

  const snapshot = await getDocs(blocksQuery);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
}

export async function reportUser({
  reporterId,
  reportedUserId,
  reason,
  description = "",
  tripId = "",
}) {
  if (!reporterId || !reportedUserId) {
    throw new Error("User information is missing.");
  }

  if (reporterId === reportedUserId) {
    throw new Error("You cannot report yourself.");
  }

  const validReasons = [
    "Harassment or bullying",
    "Fake profile or impersonation",
    "Spam or scams",
    "Inappropriate behaviour",
    "Safety concern",
    "Other",
  ];

  if (!validReasons.includes(reason)) {
    throw new Error("Please select a valid report reason.");
  }

  const cleanedDescription = description.trim();

  if (cleanedDescription.length > 1000) {
    throw new Error("Description cannot exceed 1000 characters.");
  }

  await addDoc(collection(db, "userReports"), {
    reporterId,
    reportedUserId,
    reason,
    description: cleanedDescription,
    tripId,
    status: "open",
    createdAt: serverTimestamp(),
  });
}
