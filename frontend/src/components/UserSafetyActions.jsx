
import { useEffect, useState } from "react";
import {
  blockUser,
  unblockUser,
  reportUser,
  getBlockedUsers,
} from "../services/safetyService";
import { useAuth } from "../context/AuthContext";

const REPORT_REASONS = [
  "Harassment or bullying",
  "Fake profile or impersonation",
  "Spam or scams",
  "Inappropriate behaviour",
  "Safety concern",
  "Other",
];

export default function UserSafetyActions({
  targetUserId,
  targetName = "this user",
  tripId = "",
}) {
  const { currentUser } = useAuth();

  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkBlockStatus() {
      if (!currentUser?.uid || !targetUserId ||
          currentUser.uid === targetUserId) {
        setLoading(false);
        return;
      }

      try {
        const blocks = await getBlockedUsers(currentUser.uid);

        if (active) {
          setBlocked(
            blocks.some((item) => item.blockedUserId === targetUserId)
          );
        }
      } catch (err) {
        console.error("Unable to check block status:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    checkBlockStatus();

    return () => {
      active = false;
    };
  }, [currentUser?.uid, targetUserId]);

  if (!currentUser || !targetUserId ||
      currentUser.uid === targetUserId) {
    return null;
  }

  async function handleBlockToggle() {
    const action = blocked ? "unblock" : "block";

    const confirmed = window.confirm(
      blocked
        ? `Unblock ${targetName}?`
        : `Block ${targetName}? They may no longer interact with you through supported RaahiGo features.`
    );

    if (!confirmed) return;

    try {
      setProcessing(true);
      setError("");
      setMessage("");

      if (blocked) {
        await unblockUser(currentUser.uid, targetUserId);
        setBlocked(false);
        setMessage(`${targetName} has been unblocked.`);
      } else {
        await blockUser(currentUser.uid, targetUserId);
        setBlocked(true);
        setMessage(`${targetName} has been blocked.`);
      }
    } catch (err) {
      console.error(`Unable to ${action} user:`, err);
      setError(err.message || `Unable to ${action} user.`);
    } finally {
      setProcessing(false);
    }
  }

  async function handleReport(event) {
    event.preventDefault();

    try {
      setProcessing(true);
      setError("");
      setMessage("");

      await reportUser({
        reporterId: currentUser.uid,
        reportedUserId: targetUserId,
        reason,
        description,
        tripId,
      });

      setShowReport(false);
      setDescription("");
      setReason(REPORT_REASONS[0]);
      setMessage("Your report has been submitted. Thank you.");
    } catch (err) {
      console.error("Unable to submit report:", err);
      setError(err.message || "Unable to submit report.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="user-safety-actions">
      <div className="safety-buttons">
        <button
          type="button"
          onClick={handleBlockToggle}
          disabled={loading || processing}
        >
          {loading
            ? "Loading..."
            : processing
              ? "Please wait..."
              : blocked
                ? "Unblock User"
                : "Block User"}
        </button>

        <button
          type="button"
          onClick={() => {
            setError("");
            setMessage("");
            setShowReport((previous) => !previous);
          }}
          disabled={processing}
        >
          Report User
        </button>
      </div>

      {showReport && (
        <form onSubmit={handleReport} className="report-user-form">
          <h4>Report {targetName}</h4>

          <label htmlFor="report-reason">Reason</label>
          <select
            id="report-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            {REPORT_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <label htmlFor="report-description">
            Additional details (optional)
          </label>

          <textarea
            id="report-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Describe what happened..."
          />

          <p>{description.length}/1000 characters</p>

          <button type="submit" disabled={processing}>
            {processing ? "Submitting..." : "Submit Report"}
          </button>

          <button
            type="button"
            onClick={() => setShowReport(false)}
            disabled={processing}
          >
            Cancel
          </button>
        </form>
      )}

      {message && <p role="status">{message}</p>}
      {error && <p className="error-message" role="alert">{error}</p>}
    </div>
  );
}
