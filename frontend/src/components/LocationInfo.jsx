import { useEffect, useState } from "react";
import { reverseGeocode } from "../utils/geocoding";

export default function LocationInfo({ location, label }) {
  const [locationName, setLocationName] = useState("");

  useEffect(() => {
    if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
      console.warn(`LocationInfo: Invalid location for ${label}`, location);
      setLocationName("");
      return;
    }

    console.log(`LocationInfo: Fetching name for ${label}:`, location);

    // Try to get city name from reverse geocoding
    reverseGeocode(location.lat, location.lng)
      .then((result) => {
        console.log(`LocationInfo: Got result for ${label}:`, result);
        if (result && result.city) {
          setLocationName(result.city);
        } else {
          setLocationName("");
        }
      })
      .catch((err) => {
        console.warn(`LocationInfo: Reverse geocode failed for ${label}:`, err);
        setLocationName("");
      });
  }, [location?.lat, location?.lng, label]);

  if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
    return null;
  }

  return (
    <div className="location-info">
      <h4>{label}</h4>
      {locationName && (
        <p className="location-name">{locationName}</p>
      )}
      <p className="location-coords">
        {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
      </p>
    </div>
  );
}
