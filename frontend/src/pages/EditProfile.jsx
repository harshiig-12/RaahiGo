
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getProfile,
  updateProfile
} from "../services/profileService";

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

export default function EditProfile() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    displayName: "",
    username: "",
    age: "",
    gender: "",
    nativePlace: "",
    bio: "",
    interests: []
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const profile = await getProfile(currentUser.uid);

        if (!profile) {
          navigate("/create-profile", { replace: true });
          return;
        }

        setFormData({
          displayName: profile.displayName || "",
          username: profile.username || "",
          age: profile.age || "",
          gender: profile.gender || "",
          nativePlace: profile.nativePlace || "",
          bio: profile.bio || "",
          interests: profile.interests || []
        });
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
      [name]: value
    }));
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

    if (
      !formData.displayName.trim() ||
      !formData.nativePlace.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (formData.interests.length === 0) {
      setError("Please select at least one travel interest.");
      return;
    }

    try {
      setSaving(true);

      await updateProfile(currentUser.uid, formData);

      navigate("/profile");
    } catch (err) {
      setError(err.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p>Loading profile...</p>;
  }

  return (
    <div className="profile-page">
      <h1>Edit Your Profile</h1>
      <p>Keep your travel profile up to date.</p>

      <form onSubmit={handleSubmit}>
        <label>Display Name *</label>
        <input
          name="displayName"
          value={formData.displayName}
          onChange={handleChange}
          required
        />

       <label>Username</label>
<input value={formData.username} disabled />

        <label>Age *</label>
        <input
          type="number"
          name="age"
          value={formData.age}
          onChange={handleChange}
          min="18"
          max="100"
          required
        />

        <label>Gender *</label>
        <select
          name="gender"
          value={formData.gender}
          onChange={handleChange}
          required
        >
          <option value="">Select gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>

        <label>Native Place *</label>
        <input
          name="nativePlace"
          value={formData.nativePlace}
          onChange={handleChange}
          required
        />

        <label>Short Bio</label>
        <textarea
          name="bio"
          value={formData.bio}
          onChange={handleChange}
          maxLength={250}
        />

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
          onClick={() => navigate("/profile")}
        >
          Cancel
        </button>
      </form>
    </div>
  );
}
