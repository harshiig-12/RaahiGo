import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { getTrip, updateTrip } from "../services/tripService";

const travelOptions = [
  "Mountains",
  "Beaches",
  "Road Trips",
  "Adventure",
  "Camping",
  "Photography",
  "Culture",
  "Food",
  "Wildlife",
  "Trekking"
];

function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function calculateDuration(startDate, endDate) {
  if (!startDate || !endDate) return 0;

  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);

  return Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
}

export default function EditTrip() {
  const { tripId } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    destination: "",
    startDate: "",
    endDate: "",
    maxMembers: "6",
    description: "",
    interests: []
  });

  useEffect(() => {
    let active = true;

    async function loadTrip() {
      try {
        const trip = await getTrip(tripId);

        if (!trip) {
          if (active) {
            setError("This trip could not be found.");
          }
          return;
        }

        if (trip.creatorId !== currentUser.uid) {
          if (active) {
            setError("You are not authorised to edit this trip.");
          }
          return;
        }

        if (active) {
          setFormData({
            destination: trip.destination || "",
            startDate: trip.startDate || "",
            endDate: trip.endDate || "",
            maxMembers: String(trip.maxMembers || 6),
            description: trip.description || "",
            interests: trip.interests || []
          });
        }
      } catch (err) {
        console.error("Unable to load trip:", err);

        if (active) {
          setError("Unable to load trip details.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTrip();

    return () => {
      active = false;
    };
  }, [tripId, currentUser.uid]);

  function handleChange(e) {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "startDate" && prev.endDate && value > prev.endDate
        ? { endDate: "" }
        : {})
    }));

    setError("");
  }

  function handleInterest(interest) {
    setFormData((prev) => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter((item) => item !== interest)
        : [...prev.interests, interest]
    }));

    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const destination = formData.destination.trim();
    const description = formData.description.trim();
    const durationDays = calculateDuration(
      formData.startDate,
      formData.endDate
    );
    const maxMembers = Number(formData.maxMembers);

    if (!destination) {
      setError("Please enter a destination.");
      return;
    }

    if (
      !formData.startDate ||
      !formData.endDate ||
      formData.startDate < getToday() ||
      formData.endDate < formData.startDate
    ) {
      setError("Please select valid travel dates. The start date cannot be in the past.");
      return;
    }

    if (!Number.isInteger(maxMembers) || maxMembers < 2 || maxMembers > 20) {
      setError("Group size must be between 2 and 20.");
      return;
    }

    if (!description) {
      setError("Please add a trip description.");
      return;
    }

    if (description.length > 1000) {
      setError("Description cannot exceed 1000 characters.");
      return;
    }

    if (formData.interests.length === 0) {
      setError("Please select at least one travel interest.");
      return;
    }

    try {
      setSaving(true);

      await updateTrip(tripId, currentUser.uid, {
        ...formData,
        destination,
        description,
        durationDays,
        maxMembers
      });

      navigate(`/trips/${tripId}`, {
        state: { updated: true }
      });
    } catch (err) {
      console.error("Trip update failed:", err);
      setError(err.message || "Unable to update your trip.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p>Loading trip details...</p>;
  }

  if (error && !formData.destination) {
    return (
      <div className="profile-page">
        <p className="error-message">{error}</p>
        <Link to="/my-trips">Back to My Trips</Link>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <Link to={`/trips/${tripId}`}>← Back to Trip Details</Link>

      <div className="profile-card">
        <h1>Edit Trip</h1>
        <p>Update the details of your journey.</p>

        <form onSubmit={handleSubmit}>
          <label>Destination *</label>
          <input
            type="text"
            name="destination"
            value={formData.destination}
            onChange={handleChange}
            required
          />

          <label>Start Date *</label>
          <input
            type="date"
            name="startDate"
            min={getToday()}
            value={formData.startDate}
            onChange={handleChange}
            required
          />

          <label>End Date *</label>
          <input
            type="date"
            name="endDate"
            min={formData.startDate || getToday()}
            value={formData.endDate}
            onChange={handleChange}
            required
          />

          <label>Trip Duration</label>
          <input
            value={
              formData.startDate && formData.endDate
                ? `${calculateDuration(formData.startDate, formData.endDate)} days`
                : "Select your travel dates"
            }
            disabled
          />

          <label>Maximum Group Size *</label>
          <input
            type="number"
            name="maxMembers"
            min="2"
            max="20"
            value={formData.maxMembers}
            onChange={handleChange}
            required
          />

          <label>Trip Description *</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            maxLength={1000}
            rows={5}
            required
          />

          <p>{formData.description.length}/1000 characters</p>

          <label>Travel Interests *</label>

          <div className="interest-options">
            {travelOptions.map((interest) => (
              <label key={interest}>
                <input
                  type="checkbox"
                  checked={formData.interests.includes(interest)}
                  onChange={() => handleInterest(interest)}
                />
                {interest}
              </label>
            ))}
          </div>

          {error && <p className="error-message">{error}</p>}

          <button type="submit" disabled={saving}>
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>

          <button
            type="button"
            onClick={() => navigate(`/trips/${tripId}`)}
            disabled={saving}
          >
            Cancel
          </button>
        </form>
      </div>
    </div>
  );
}