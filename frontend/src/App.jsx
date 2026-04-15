import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import MapView from "./components/MapView";
import TimeSlider from "./components/TimeSlider";
import DateTimeDisplay from "./components/DateTimeDisplay";
import WeatherDisplay from "./components/WeatherDisplay";
import LocationInfo from "./components/LocationInfo";
import Login from "./components/Login";
import { geocodePlace, calculateRoute } from "./utils/geocoding";

const DEFAULT_ORIGIN = { lat: 37.7749, lng: -122.4194 }; // San Francisco
const DEFAULT_DEST = { lat: 37.7849, lng: -122.4094 };
const DEMO_USERS = [
  { id: "demo_user_1", label: "User A (avoids tolls)" },
  { id: "demo_user_2", label: "User B (prefers speed)" },
];

function isoTimestamp(date) {
  return date.toISOString();
}

export default function App() {
  // Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [userToken, setUserToken] = useState("");

  // All hooks must be defined before any conditional return (React Rules of Hooks)
  const [departure, setDeparture] = useState(new Date());
  const [userId, setUserId] = useState(DEMO_USERS[0].id);
  const [preferences, setPreferences] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [geocodingLoading, setGeocodingLoading] = useState(false);

  // Custom location inputs
  const [originInput, setOriginInput] = useState("");
  const [destInput, setDestInput] = useState("");
  const [origin, setOrigin] = useState(DEFAULT_ORIGIN);
  const [destination, setDestination] = useState(DEFAULT_DEST);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [selectingLocation, setSelectingLocation] = useState(null); // "origin" or "destination"
  const [route, setRoute] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [starredRoutes, setStarredRoutes] = useState([]);
  const [recommendations, setRecommendations] = useState([]);

  // Initialize from localStorage (must be after all useState)
  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    const savedUsername = localStorage.getItem("username");
    if (savedToken && savedUsername) {
      setUserToken(savedToken);
      setUsername(savedUsername);
      setIsAuthenticated(true);
      setUserId(savedUsername);
      axios.defaults.headers.common["Authorization"] = `Bearer ${savedToken}`;
    }
  }, []);

  const handleLoginSuccess = (loggedInUsername, token) => {
    setUsername(loggedInUsername);
    setUserToken(token);
    setIsAuthenticated(true);
    setUserId(loggedInUsername);
    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    delete axios.defaults.headers.common["Authorization"];
    setUsername("");
    setUserToken("");
    setIsAuthenticated(false);
    setUserId(DEMO_USERS[0].id);
    setPreferences(null);
    setStarredRoutes([]);
  };

  // Get user's current device location
  const handleUseCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setOrigin({ lat: latitude, lng: longitude });
          setCurrentLocation({ lat: latitude, lng: longitude });
          setOriginInput("Current Location");
          setSelectingLocation(null);
        },
        (err) => {
          console.error("Geolocation error:", err);
          setError("Could not access your location. Please enable location services.");
        }
      );
    }
  };

  const handleLocationInput = (isOrigin, value) => {
    if (isOrigin) {
      setOriginInput(value);
    } else {
      setDestInput(value);
    }
  };

  const parseLocationInput = (input) => {
    // Try to parse as coordinates first (lat, lng)
    const parts = input.split(",");
    if (parts.length === 2) {
      const lat = parseFloat(parts[0].trim());
      const lng = parseFloat(parts[1].trim());
      if (!isNaN(lat) && !isNaN(lng)) {
        return { lat, lng };
      }
    }
    return null; // Return null to indicate it's a place name
  };

  const handleSetLocation = async (isOrigin) => {
    const input = isOrigin ? originInput : destInput;
    
    // Try parsing as coordinates first
    let parsed = parseLocationInput(input);
    
    // If not coordinates, try geocoding as place name
    if (!parsed && input && input !== "Current Location") {
      setGeocodingLoading(true);
      try {
        const result = await geocodePlace(input);
        if (result) {
          parsed = { lat: result.lat, lng: result.lng };
        } else {
          setError(`Could not find location: "${input}". Try entering a city, address, or coordinates.`);
        }
      } catch (err) {
        setError(`Error searching for place: ${err.message}`);
      } finally {
        setGeocodingLoading(false);
      }
    }
    
    if (parsed) {
      if (isOrigin) {
        setOrigin(parsed);
      } else {
        setDestination(parsed);
      }
      setSelectingLocation(null);
    } else if (!parsed && input !== "Current Location") {
      setError("Invalid format. Use: city name, address, or coordinates (lat, lng)");
    }
  };

  const handleMapClick = (lat, lng) => {
    if (selectingLocation === "origin") {
      setOrigin({ lat, lng });
      setOriginInput(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      setSelectingLocation(null);
    } else if (selectingLocation === "destination") {
      setDestination({ lat, lng });
      setDestInput(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      setSelectingLocation(null);
    }
  };

  // Fetch starred routes for current user
  const fetchStarredRoutes = async () => {
    if (!userId) return; // don't fetch with empty userId
    try {
      const res = await axios.get(`/api/users/${userId}/starred-routes`);
      // Always store as array — backend may return an object on bad routes
      setStarredRoutes(Array.isArray(res.data) ? res.data : []);
      console.log("Starred routes loaded:", res.data);
    } catch (err) {
      console.warn("Could not fetch starred routes:", err.message);
      setStarredRoutes([]);
    }
  };

  // Star current route
  const handleStarRoute = async () => {
    if (!origin || !destination) return;

    try {
      const res = await axios.post(`/api/users/${userId}/starred-routes`, {
        originLat: origin.lat,
        originLng: origin.lng,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        originName: originInput || "Start",
        destinationName: destInput || "End",
        distance: route?.distance || 0,
      });
      setStarredRoutes(res.data || []);
      console.log("Route starred successfully");
      setError(null);
    } catch (err) {
      console.error("Failed to star route:", err);
      setError("Failed to save this route");
    }
  };

  // Check if current route is already starred
  const isCurrentRouteStarred = useMemo(() => {
    if (!origin || !destination) return false;
    return starredRoutes.some(
      (route) =>
        Math.abs(route.originLat - origin.lat) < 0.001 &&
        Math.abs(route.originLng - origin.lng) < 0.001 &&
        Math.abs(route.destinationLat - destination.lat) < 0.001 &&
        Math.abs(route.destinationLng - destination.lng) < 0.001
    );
  }, [origin, destination, starredRoutes]);

  // Get route recommendations (starred routes with better traffic at current time)
  const getRecommendations = async () => {
    if (starredRoutes.length === 0) return;

    const recommendationsList = [];

    for (const starredRoute of starredRoutes) {
      try {
        const recommendationQuery = {
          origin: `${starredRoute.originLat},${starredRoute.originLng}`,
          destination: `${starredRoute.destinationLat},${starredRoute.destinationLng}`,
          departure_ts: isoTimestamp(departure),
          userId,
        };

        const res = await axios.get("/api/predictions/departure", {
          params: recommendationQuery,
        });

        recommendationsList.push({
          routeId: starredRoute._id,
          originName: starredRoute.originName,
          destinationName: starredRoute.destinationName,
          congestion: res.data.congestion_now,
          frequency: starredRoute.frequency,
          prediction: res.data,
        });
      } catch (err) {
        console.warn(`Could not get prediction for starred route:`, err);
      }
    }

    // Sort by congestion (lowest first) and filter out routes with higher congestion than current
    const filtered = recommendationsList.filter(
      (rec) => rec.congestion < (prediction?.congestion_now || 1)
    );

    setRecommendations(filtered.sort((a, b) => a.congestion - b.congestion));
  };

  // Fetch starred routes on user change
  useEffect(() => {
    fetchStarredRoutes();
  }, [userId]);

  // Get recommendations when prediction changes
  useEffect(() => {
    getRecommendations();
  }, [prediction, starredRoutes, departure, userId]);

  const query = useMemo(() => {
    return {
      origin: `${origin.lat},${origin.lng}`,
      destination: `${destination.lat},${destination.lng}`,
      departure_ts: isoTimestamp(departure),
      userId,
    };
  }, [departure, userId, origin, destination]);

  useEffect(() => {
    setLoading(true);
    setError(null);

    console.log("Fetching prediction with query:", query);

    axios
      .get(`/api/users/${userId}`)
      .then((res) => {
        console.log("User preferences loaded:", res.data);
        setPreferences(res.data);
      })
      .catch((err) => {
        console.warn("Could not load user preferences:", err.message);
        setPreferences(null);
      });

    axios
      .get("/api/predictions/departure", { params: query })
      .then((res) => {
        console.log("Prediction received:", res.data);
        setPrediction(res.data);
      })
      .catch((err) => {
        console.error("Prediction error:", err);
        setError(err?.response?.data?.error || err.message);
      })
      .finally(() => setLoading(false));
  }, [query, userId]);

  // Calculate route when origin/destination change
  useEffect(() => {
    if (!origin || !destination) return;

    setRouteLoading(true);
    console.log("Calculating route from", origin, "to", destination);

    calculateRoute(origin.lat, origin.lng, destination.lat, destination.lng)
      .then((routeData) => {
        if (routeData) {
          console.log("Route calculated:", routeData);
          setRoute(routeData.route);
        } else {
          console.warn("No route found");
          setRoute(null);
        }
      })
      .catch((err) => {
        console.error("Route calculation error:", err);
        setRoute(null);
      })
      .finally(() => setRouteLoading(false));
  }, [origin, destination]);

  // All hooks are now above this — safe to conditionally render
  if (!isAuthenticated) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="header-title">
            <h1>AI Navigation Demo</h1>
            <p>Set your destination, drag the time slider, and get smart predictions.</p>
          </div>
          <div className="header-user">
            <span className="username">👤 {username}</span>
            <button onClick={handleLogout} className="btn-logout">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        <section className="controls">
          <div className="location-section">
            <h3>Trip Details</h3>
            
            <div className="location-input">
              <label>Origin</label>
              <div className="input-group">
                <input
                  type="text"
                  placeholder="City name, address, or lat,lng"
                  value={originInput}
                  onChange={(e) => handleLocationInput(true, e.target.value)}
                />
                <button onClick={() => handleSetLocation(true)} disabled={geocodingLoading}>
                  {geocodingLoading ? "..." : "Set"}
                </button>
                <button onClick={() => setSelectingLocation("origin")} className="btn-mode">
                  {selectingLocation === "origin" ? "✓ Click map" : "📍 Map"}
                </button>
                <button onClick={handleUseCurrentLocation} className="btn-mode">
                  📍 Current
                </button>
              </div>
            </div>

            <div className="location-input">
              <label>Destination</label>
              <div className="input-group">
                <input
                  type="text"
                  placeholder="City name, address, or lat,lng"
                  value={destInput}
                  onChange={(e) => handleLocationInput(false, e.target.value)}
                />
                <button onClick={() => handleSetLocation(false)} disabled={geocodingLoading}>
                  {geocodingLoading ? "..." : "Set"}
                </button>
                <button onClick={() => setSelectingLocation("destination")} className="btn-mode">
                  {selectingLocation === "destination" ? "✓ Click map" : "📍 Map"}
                </button>
              </div>
            </div>
          </div>

          <div className="user-selector">
            <label htmlFor="user-select">Demo User</label>
            <select
              id="user-select"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            >
              {DEMO_USERS.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.label}
                </option>
              ))}
            </select>
          </div>

          <TimeSlider
            departure={departure}
            onChange={setDeparture}
            label="Departure Time"
          />

          {loading && <div className="status">Loading predictions…</div>}
          {error && <div className="error">{error}</div>}

          {prediction && (
            <div className="prediction">
              <h2>Prediction</h2>
              <ul>
                <li>
                  <strong>Requested departure:</strong> {prediction.requested_departure}
                </li>
                <li>
                  <strong>Suggested departure:</strong> {prediction.suggested_departure}
                </li>
                <li>
                  <strong>Recommended delay (baseline):</strong> {prediction.recommended_delay_minutes} min
                </li>
                <li>
                  <strong>Adjusted delay (personalized):</strong>{" "}
                  {prediction.adjusted_recommended_delay_minutes} min
                </li>
                <li>
                  <strong>Congestion now:</strong> {prediction.congestion_now}
                </li>
                <li>
                  <strong>Congestion in 30m:</strong> {prediction.congestion_in_30m}
                </li>
              </ul>

              <div className="hint">
                <strong>Why this route?</strong>
                <p>{prediction.personalization_hint}</p>
              </div>

              {preferences && (
                <div className="prefs">
                  <strong>Your preferences:</strong>
                  <ul>
                    <li>Avoids tolls: {preferences.avoidsTolls ? "Yes" : "No"}</li>
                    <li>Speed weight: {preferences.speedWeight}</li>
                  </ul>
                </div>
              )}

              <div className="star-button">
                <button
                  onClick={handleStarRoute}
                  className={isCurrentRouteStarred ? "starred" : ""}
                  title={isCurrentRouteStarred ? "Remove from favorites" : "Save as favorite route"}
                >
                  {isCurrentRouteStarred ? "⭐ Saved" : "☆ Save Route"}
                </button>
              </div>
            </div>
          )}

          {recommendations.length > 0 && (
            <div className="recommendations">
              <h2>💡 Better Traffic Available</h2>
              <p className="rec-subtitle">These routes have less traffic:</p>
              {recommendations.map((rec, idx) => (
                <div key={rec.routeId || idx} className="recommendation-item">
                  <div className="rec-route">
                    <strong>{rec.originName}</strong> → <strong>{rec.destinationName}</strong>
                  </div>
                  <div className="rec-detail">
                    <span className="congestion">
                      Congestion: {(rec.congestion * 100).toFixed(0)}%
                    </span>
                    <span className="saved">
                      Save ~{((prediction?.congestion_now - rec.congestion) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <button
                    className="btn-recommend"
                    onClick={() => {
                      const [lat, lng] = rec.prediction.origin.split(",").map(Number);
                      const [destLat, destLng] = rec.prediction.destination.split(",").map(Number);
                      setOrigin({ lat, lng });
                      setDestination({ lat: destLat, lng: destLng });
                      setOriginInput(rec.originName);
                      setDestInput(rec.destinationName);
                    }}
                  >
                    Use This Route
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="map-section">
          <MapView
            origin={origin}
            destination={destination}
            currentLocation={currentLocation}
            route={route}
            trafficScore={prediction?.congestion_now}
            onMapClick={handleMapClick}
            selectingLocation={selectingLocation}
          />
        </section>

        <aside className="sidebar">
          <LocationInfo location={currentLocation || origin} label="📍 Current Location" />
          <LocationInfo location={origin} label="🚗 Start" />
          <LocationInfo location={destination} label="🎯 Destination" />
          <DateTimeDisplay currentTime={departure} />
          <WeatherDisplay />

          {starredRoutes.length > 0 && (
            <div className="starred-section">
              <h3>⭐ Favorite Routes ({starredRoutes.length})</h3>
              <div className="starred-list">
                {starredRoutes.map((route) => (
                  <div key={route._id} className="starred-item">
                    <div className="route-name">
                      <strong>{route.originName}</strong>
                      <span className="arrow">→</span>
                      <strong>{route.destinationName}</strong>
                    </div>
                    <div className="route-meta">
                      <span className="frequency">📊 Used {route.frequency}x</span>
                    </div>
                    <button
                      className="btn-quick"
                      onClick={() => {
                        setOrigin({ lat: route.originLat, lng: route.originLng });
                        setDestination({ lat: route.destinationLat, lng: route.destinationLng });
                      }}
                    >
                      Quick navigate
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </main>

      <footer className="footer">
        <p>
          {selectingLocation ? `Click on the map to select ${selectingLocation}...` : "Full AI Navigation demo with real predictions."}
        </p>
      </footer>
    </div>
  );
}
