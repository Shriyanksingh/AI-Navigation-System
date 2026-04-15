/**
 * Geocoding utilities using OpenStreetMap/Nominatim API (free, no key required)
 */

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";
const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving";

const FETCH_OPTIONS = {
  headers: {
    "User-Agent": "AI-Navigation-App/1.0",
  },
};

/**
 * Convert place name (address, city, etc.) to coordinates
 * @param {string} query - Place name, address, or city
 * @returns {Promise<{lat: number, lng: number, displayName: string} | null>}
 */
export async function geocodePlace(query) {
  try {
    const url = `${NOMINATIM_BASE}/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
    console.log("Geocoding:", url);
    
    const response = await fetch(url, FETCH_OPTIONS);
    const data = await response.json();

    if (data && data.length > 0) {
      const result = data[0];
      return {
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        displayName: result.display_name,
      };
    }
    return null;
  } catch (err) {
    console.error("Geocoding error:", err);
    return null;
  }
}

/**
 * Convert coordinates to place name (reverse geocoding)
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {Promise<{displayName: string, city: string, country: string} | null>}
 */
export async function reverseGeocode(lat, lng) {
  try {
    const url = `${NOMINATIM_BASE}/reverse?format=json&lat=${lat}&lon=${lng}`;
    console.log("Reverse geocoding:", url);
    
    const response = await fetch(url, FETCH_OPTIONS);
    const data = await response.json();

    if (data && data.address) {
      const { address } = data;
      const city = address.city || address.town || address.village || "Unknown";
      const country = address.country || "";
      
      return {
        displayName: data.display_name,
        city,
        country,
        address: {
          road: address.road || "",
          city,
          postcode: address.postcode || "",
          country,
        },
      };
    }
    return null;
  } catch (err) {
    console.error("Reverse geocoding error:", err);
    return null;
  }
}

/**
 * Extract city/country from reverse geocode result
 * @param {string} displayName - Full display name from Nominatim
 * @returns {string} - Formatted city/country string
 */
export function extractCityName(displayName) {
  if (!displayName) return "Unknown Location";
  
  const parts = displayName.split(",").map(p => p.trim());
  if (parts.length > 0) {
    return parts.slice(-2).join(", ");
  }
  return displayName;
}

/**
 * Calculate shortest route between two coordinates using OSRM
 * @param {number} lat1 - Start latitude
 * @param {number} lng1 - Start longitude
 * @param {number} lat2 - End latitude
 * @param {number} lng2 - End longitude
 * @returns {Promise<{distance: number, duration: number, route: {lat, lng}[]} | null>}
 */
export async function calculateRoute(lat1, lng1, lat2, lng2) {
  try {
    // OSRM format: lng,lat (opposite of standard GIS)
    const url = `${OSRM_BASE}/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`;
    console.log("Calculating route:", url);
    
    const response = await fetch(url, FETCH_OPTIONS);
    const data = await response.json();

    if (data && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const geometry = route.geometry.coordinates;
      
      return {
        distance: route.distance, // meters
        duration: route.duration, // seconds
        route: geometry.map(([lng, lat]) => ({ lat, lng })),
      };
    }
    return null;
  } catch (err) {
    console.error("Route calculation error:", err);
    return null;
  }
}
