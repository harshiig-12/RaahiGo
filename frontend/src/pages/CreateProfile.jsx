
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createProfile } from "../services/profileService";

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

export default function CreateProfile() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    displayName: "",
    username: "",
    age: "",
    nativePlace: "",
    bio: "",
    gender: "",
    interests: []
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

    if (!currentUser) {
      setError("Please log in first.");
      return;
    }

    if (
      !formData.displayName.trim() ||
      !formData.username.trim() ||
      !formData.age ||
      !formData.nativePlace.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    const age = Number(formData.age);

    if (!Number.isInteger(age) || age < 18 || age > 100) {
      setError("Age must be a whole number between 18 and 100.");
      return;
    }

    if (formData.interests.length === 0) {
      setError("Please select at least one travel interest.");
      return;
    }

    if (!formData.gender) {
  setError("Please select your gender.");
  return;
}

    try {
      setLoading(true);

      await createProfile(currentUser.uid, {
        ...formData,
        age
      });

      navigate("/explore");
    } catch (err) {
      setError(err.message || "Could not create your profile.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="profile-page">
      <h1>Create Your Profile</h1>
      <p>Tell fellow travellers a little about yourself.</p>

      <form onSubmit={handleSubmit}>
        <label>Display Name *</label>
        <input
          name="displayName"
          value={formData.displayName}
          onChange={handleChange}
          placeholder="Your name"
          required
        />

        <label>Username *</label>
        <input
          name="username"
          value={formData.username}
          onChange={handleChange}
          placeholder="e.g. traveller_21"
          minLength={3}
          maxLength={20}
          required
        />
        <small>3–20 characters. Letters, numbers and underscores only.</small>

        <label>Age *</label>
        <input
          type="number"
          name="age"
          value={formData.age}
          onChange={handleChange}
          min="18"
          max="100"
          placeholder="Your age"
          required
        />

        <label>Native Place *</label>
        <input
          name="nativePlace"
          value={formData.nativePlace}
          onChange={handleChange}
          placeholder="City, State"
          required
        />

        <label>Short Bio</label>
        <textarea
          name="bio"
          value={formData.bio}
          onChange={handleChange}
          placeholder="Tell us about yourself..."
          maxLength={250}
        />

        <label>Gender *</label>
<select
  name="gender"
  value={formData.gender}
  onChange={handleChange}
  required
>
  <option value="">Select your gender</option>
  <option value="Male">Male</option>
  <option value="Female">Female</option>
  <option value="Other">Other</option>
</select>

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

        <button type="submit" disabled={loading}>
          {loading ? "Creating Profile..." : "Create My Profile"}
        </button>
      </form>
    </div>
  );
}
