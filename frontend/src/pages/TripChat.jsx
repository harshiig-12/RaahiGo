
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebase/firebase";
import { useAuth } from "../context/AuthContext";
import { getProfile } from "../services/profileService";
import {
  listenToTripMessages,
  sendTripMessage,
} from "../services/chatService";
import UserSafetyActions from "../components/UserSafetyActions";

export default function TripChat() {
  const { tripId } = useParams();
  const { currentUser } = useAuth();

  const [trip, setTrip] = useState(null);
  const [profile, setProfile] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [accessAllowed, setAccessAllowed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function checkAccess() {
      try {
        const tripSnapshot = await getDoc(doc(db, "trips", tripId));

        if (!tripSnapshot.exists()) {
          throw new Error("This trip does not exist.");
        }

        const tripData = {
          id: tripSnapshot.id,
          ...tripSnapshot.data(),
        };

        const isCreator = tripData.creatorId === currentUser.uid;

        const memberSnapshot = await getDoc(
          doc(db, "tripMembers", `${tripId}_${currentUser.uid}`)
        );

        if (!active) return;

        if (!isCreator && !memberSnapshot.exists()) {
          setAccessAllowed(false);
          setTrip(tripData);
          return;
        }

        const userProfile = await getProfile(currentUser.uid);

        const membersQuery = query(
          collection(db, "tripMembers"),
          where("tripId", "==", tripId)
        );

        const membersSnapshot = await getDocs(membersQuery);

        if (!active) return;

        const confirmedMembers = membersSnapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        const creator = {
          userId: tripData.creatorId,
          displayName: tripData.creatorName || "Trip organiser",
          username: tripData.creatorUsername || "",
          role: "organiser",
        };

        const allParticipants = [
          creator,
          ...confirmedMembers.map((member) => ({
            userId: member.userId,
            displayName: member.displayName || "Traveller",
            username: member.username || "",
            role: member.role || "member",
          })),
        ];

        // Remove duplicate users, including the organiser if a member
        // record happens to contain the same user ID.
        const uniqueParticipants = Array.from(
          new Map(
            allParticipants
              .filter((person) => person.userId)
              .map((person) => [person.userId, person])
          ).values()
        );

        setTrip(tripData);
        setProfile(userProfile);
        setParticipants(uniqueParticipants);
        setAccessAllowed(true);
      } catch (err) {
        console.error("Chat access check failed:", err);

        if (active) {
          setError(err.message || "Could not load this chat.");
          setAccessAllowed(false);
        }
      } finally {
        if (active) {
          setCheckingAccess(false);
        }
      }
    }

    checkAccess();

    return () => {
      active = false;
    };
  }, [tripId, currentUser.uid]);

  useEffect(() => {
    if (!accessAllowed) return;

    const unsubscribe = listenToTripMessages(
      tripId,
      setMessages,
      (err) => {
        console.error("Chat listener failed:", err);
        setError(
          "Could not load messages. Check your connection and permissions."
        );
      }
    );

    return unsubscribe;
  }, [tripId, accessAllowed]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(event) {
    event.preventDefault();

    const cleanedText = messageText.trim();

    if (!cleanedText || sending || trip?.status === "cancelled") {
      return;
    }

    setSending(true);
    setError("");

    try {
      await sendTripMessage({
        tripId,
        senderId: currentUser.uid,
        senderName:
          profile?.displayName ||
          currentUser.displayName ||
          "Traveller",
        senderUsername: profile?.username || "",
        text: cleanedText,
      });

      setMessageText("");
    } catch (err) {
      console.error("Message sending failed:", err);
      setError(err.message || "Message could not be sent.");
    } finally {
      setSending(false);
    }
  }

  function formatMessageTime(timestamp) {
    if (!timestamp?.toDate) return "";

    return timestamp.toDate().toLocaleString([], {
      dateStyle: "short",
      timeStyle: "short",
    });
  }

  if (checkingAccess) {
    return <p style={{ padding: 24 }}>Checking chat access...</p>;
  }

  if (!accessAllowed) {
    return (
      <main style={styles.page}>
        <section style={styles.panel}>
          <h2>Chat unavailable</h2>
          <p>
            Only the trip organiser and confirmed members can access this
            conversation.
          </p>
          <Link to={`/trips/${tripId}`}>
            Back to trip details
          </Link>
        </section>
      </main>
    );
  }

  const tripCancelled = trip?.status === "cancelled";

  return (
    <main style={styles.page}>
      <section style={styles.panel}>
        <header style={styles.header}>
          <div>
            <Link to={`/trips/${tripId}`} style={styles.backLink}>
              ← Back to trip
            </Link>

            <h2 style={styles.heading}>Trip Group Chat</h2>

            <p style={styles.subtitle}>
              {trip?.destination || "Your trip"} · Private group conversation
            </p>
          </div>
        </header>

        {tripCancelled && (
          <p style={styles.notice}>
            This trip has been cancelled. The conversation is now read-only.
          </p>
        )}

        {error && <p style={styles.error}>{error}</p>}

        <section style={styles.peopleSection}>
          <h3 style={styles.peopleHeading}>
            People in this chat ({participants.length})
          </h3>

          <p style={styles.peopleDescription}>
            You can report or block another participant here.
          </p>

          <div style={styles.participantsList}>
            {participants.map((person) => {
              const isOwnProfile =
                person.userId === currentUser.uid;

              return (
                <article
                  key={person.userId}
                  style={styles.participantCard}
                >
                  <div style={styles.participantInfo}>
                    <strong>
                      {person.displayName}
                      {isOwnProfile ? " (You)" : ""}
                    </strong>

                    {person.username && (
                      <small style={styles.username}>
                        @{person.username}
                      </small>
                    )}

                    {person.role === "organiser" && (
                      <span style={styles.organiserLabel}>
                        Organiser
                      </span>
                    )}
                  </div>

                  {!isOwnProfile && (
                    <UserSafetyActions
                      targetUserId={person.userId}
                      targetName={person.displayName}
                      tripId={tripId}
                    />
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <div style={styles.messages}>
          {messages.length === 0 ? (
            <p style={styles.empty}>
              No messages yet. Start the conversation!
            </p>
          ) : (
            messages.map((message) => {
              const ownMessage =
                message.senderId === currentUser.uid;

              return (
                <div
                  key={message.id}
                  style={{
                    ...styles.messageRow,
                    justifyContent: ownMessage
                      ? "flex-end"
                      : "flex-start",
                  }}
                >
                  <article
                    style={{
                      ...styles.bubble,
                      ...(ownMessage
                        ? styles.ownBubble
                        : styles.otherBubble),
                    }}
                  >
                    <strong style={styles.sender}>
                      {ownMessage
                        ? "You"
                        : message.senderName || "Traveller"}

                      {!ownMessage && message.senderUsername
                        ? ` @${message.senderUsername}`
                        : ""}
                    </strong>

                    <p style={styles.messageText}>
                      {message.text}
                    </p>

                    <small style={styles.time}>
                      {formatMessageTime(message.createdAt)}
                    </small>
                  </article>
                </div>
              );
            })
          )}

          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} style={styles.form}>
          <input
            type="text"
            value={messageText}
            onChange={(event) => setMessageText(event.target.value)}
            placeholder={
              tripCancelled
                ? "Chat is read-only"
                : "Write a message..."
            }
            maxLength={2000}
            disabled={sending || tripCancelled}
            style={styles.input}
          />

          <button
            type="submit"
            disabled={
              sending ||
              tripCancelled ||
              !messageText.trim()
            }
            style={styles.sendButton}
          >
            {sending ? "Sending..." : "Send"}
          </button>
        </form>
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "32px 16px",
    background: "#f5f6fa",
  },
  panel: {
    maxWidth: 850,
    height: "min(780px, calc(100vh - 64px))",
    minHeight: 500,
    margin: "0 auto",
    padding: 20,
    background: "#fff",
    borderRadius: 16,
    display: "flex",
    flexDirection: "column",
    boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
  },
  header: {
    paddingBottom: 16,
    borderBottom: "1px solid #eee",
  },
  backLink: {
    color: "#555",
    textDecoration: "none",
    fontSize: 14,
  },
  heading: {
    margin: "12px 0 4px",
  },
  subtitle: {
    margin: 0,
    color: "#777",
    fontSize: 14,
  },
  notice: {
    padding: 12,
    background: "#fff4df",
    borderRadius: 8,
    color: "#805500",
  },
  error: {
    color: "#b42318",
    fontSize: 14,
  },
  peopleSection: {
    padding: "14px 0",
    borderBottom: "1px solid #eee",
    maxHeight: 190,
    overflowY: "auto",
  },
  peopleHeading: {
    margin: "0 0 4px",
    fontSize: 15,
  },
  peopleDescription: {
    margin: "0 0 10px",
    color: "#777",
    fontSize: 12,
  },
  participantsList: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  participantCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    padding: "8px 10px",
    background: "#f8f9fc",
    borderRadius: 8,
  },
  participantInfo: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    fontSize: 13,
  },
  username: {
    color: "#777",
  },
  organiserLabel: {
    fontSize: 11,
    color: "#253b80",
    background: "#e8efff",
    padding: "3px 7px",
    borderRadius: 20,
  },
  messages: {
    flex: 1,
    overflowY: "auto",
    padding: "20px 4px",
  },
  empty: {
    textAlign: "center",
    color: "#888",
    marginTop: 40,
  },
  messageRow: {
    display: "flex",
    marginBottom: 12,
  },
  bubble: {
    maxWidth: "78%",
    padding: "10px 14px",
    borderRadius: 14,
    overflowWrap: "anywhere",
  },
  ownBubble: {
    background: "#e8efff",
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    background: "#f0f1f4",
    borderBottomLeftRadius: 4,
  },
  sender: {
    display: "block",
    fontSize: 12,
    marginBottom: 5,
    color: "#555",
  },
  messageText: {
    margin: "0 0 6px",
    whiteSpace: "pre-wrap",
  },
  time: {
    display: "block",
    textAlign: "right",
    color: "#777",
    fontSize: 10,
  },
  form: {
    display: "flex",
    gap: 10,
    paddingTop: 14,
    borderTop: "1px solid #eee",
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: "12px 14px",
    border: "1px solid #ddd",
    borderRadius: 10,
    fontSize: 15,
  },
  sendButton: {
    padding: "0 20px",
    border: "none",
    borderRadius: 10,
    background: "#253b80",
    color: "#fff",
    cursor: "pointer",
  },
};
