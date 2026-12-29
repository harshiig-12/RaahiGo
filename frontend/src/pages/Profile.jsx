
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getProfile } from "../services/profileService";

export default function Profile() {
  const { currentUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await getProfile(currentUser.uid);

        if (data) {
          setProfile(data);
        } else {
          setError("Profile not found.");
        }
      } catch {
        setError("Unable to load your profile.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [currentUser.uid]);

  if (loading) return <p>Loading your profile...</p>;
  if (error) return <p>{error}</p>;

  return (
    <div className="profile-page">
      <Link to="/explore">← Back to Explore</Link>

      <div className="profile-card">
        <div className="profile-avatar">
          {profile.displayName?.charAt(0).toUpperCase()}
        </div>

        <h1>{profile.displayName}</h1>
        <p>@{profile.username}</p>

        <div className="profile-details">
          <div>
            <strong>Age</strong>
            <p>{profile.age}</p>
          </div>

          <div>
            <strong>Gender</strong>
            <p>{profile.gender}</p>
          </div>

          <div>
            <strong>Native Place</strong>
            <p>{profile.nativePlace}</p>
          </div>
        </div>

        <div>
          <h3>About Me</h3>
          <p>{profile.bio || "No bio added yet."}</p>
        </div>

        <div>
          <h3>Travel Interests</h3>
          <div className="profile-interests">
            {(profile.interests || []).map((interest) => (
              <span key={interest}>{interest}</span>
            ))}
          </div>
        </div>

        <p className="profile-email">
          Account: {currentUser.email}
        </p>

        <Link to="/edit-profile">
          <button type="button">Edit Profile</button>
        </Link>
      </div>
    </div>
  );
}
