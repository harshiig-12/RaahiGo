
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { getProfile } from "../services/profileService";
import { createTrip } from "../services/tripService";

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

export default function CreateTrip() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [formData, setFormData] = useState({
    destination: "",
    startDate: "",
    endDate: "",
    maxMembers: "6",
    description: "",
    interests: []
  });

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await getProfile(currentUser.uid);

        if (!data) {
          navigate("/create-profile", { replace: true });
          return;
        }

        setProfile(data);
      } catch {
        setError("Unable to load your profile.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [currentUser.uid, navigate]);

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
    setSuccess("");
  }

  function handleInterest(interest) {
    setFormData((prev) => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter((item) => item !== interest)
        : [...prev.interests, interest]
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setSuccess("");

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
      setError("Please select valid future travel dates.");
      return;
    }

    if (maxMembers < 2 || maxMembers > 20) {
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

      const tripId = await createTrip(currentUser, profile, {
        ...formData,
        destination,
        description,
        durationDays,
        maxMembers
      });

      setSuccess("Your trip has been created successfully!");

      navigate("/explore", {
        state: { createdTripId: tripId }
      });
    } catch (err) {
      console.error("Trip creation failed:", err);
      setError(err.message || "Unable to create your trip.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p>Loading your profile...</p>;
  }

  return (
    <div className="profile-page">
      <Link to="/explore">← Back to Explore</Link>

      <div className="profile-card">
        <h1>Create a Trip</h1>
        <p>Find people who want to experience the same journey.</p>

        <form onSubmit={handleSubmit}>
          <label>Destination *</label>
          <input
            type="text"
            name="destination"
            placeholder="e.g. Manali, Himachal Pradesh"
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
            placeholder="Describe your trip, plans and the kind of travel companions you're looking for..."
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

          {error && (
            <p className="error-message">{error}</p>
          )}

          {success && (
            <p>{success}</p>
          )}

          <button type="submit" disabled={saving}>
            {saving ? "Creating Trip..." : "Create Trip"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/explore")}
            disabled={saving}
          >
            Cancel
          </button>
        </form>
      </div>
    </div>
  );
}
