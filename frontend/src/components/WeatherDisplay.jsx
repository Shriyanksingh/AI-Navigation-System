import { useEffect, useState } from "react";

export default function WeatherDisplay() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get user location and fetch weather
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          fetchWeather(latitude, longitude);
        },
        () => {
          // Default to San Francisco if geolocation fails
          fetchWeather(37.7749, -122.4194);
        }
      );
    }
  }, []);

  const fetchWeather = async (lat, lng) => {
    try {
      // Using Open-Meteo API (free, no API key required)
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit`
      );
      const data = await response.json();
      if (data.current) {
        setWeather(data.current);
      }
    } catch (err) {
      console.error("Weather fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const getWeatherIcon = (code) => {
    if (!code) return "🌤️";
    // WMO Weather interpretation codes
    if (code === 0) return "☀️"; // Clear sky
    if (code === 1 || code === 2) return "🌤️"; // Mainly clear
    if (code === 3) return "☁️"; // Overcast
    if (code === 45 || code === 48) return "🌫️"; // Foggy
    if (code >= 51 && code <= 67) return "🌧️"; // Drizzle/Rain
    if (code >= 71 && code <= 77) return "❄️"; // Snow
    if (code >= 80 && code <= 82) return "⛈️"; // Rain showers
    if (code >= 85 && code <= 86) return "🌨️"; // Snow showers
    if (code >= 80 && code <= 99) return "⛈️"; // Thunderstorm
    return "🌤️";
  };

  return (
    <div className="weather-display">
      <h3>🌡️ Weather</h3>
      {loading ? (
        <p className="loading">Loading...</p>
      ) : weather ? (
        <div className="weather-content">
          <div className="weather-icon">{getWeatherIcon(weather.weather_code)}</div>
          <div className="weather-info">
            <p className="temperature">{Math.round(weather.temperature_2m)}°F</p>
            <p className="wind">Wind: {Math.round(weather.wind_speed_10m)} mph</p>
          </div>
        </div>
      ) : (
        <p className="error">Weather unavailable</p>
      )}
    </div>
  );
}
