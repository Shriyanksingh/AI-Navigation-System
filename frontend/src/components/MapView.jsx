import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function MapView({ origin, destination, currentLocation, route, trafficScore, onMapClick, selectingLocation }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const origMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const currentLocMarkerRef = useRef(null);
  const polylineRef = useRef(null);
  const routePolylineRef = useRef(null);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;

    // Create map centered on origin
    mapRef.current = L.map(mapEl.current).setView([origin.lat, origin.lng], 13);

    // Add OpenStreetMap tiles
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(mapRef.current);

    // Handle map clicks
    mapRef.current.on("click", (e) => {
      if (onMapClick) {
        onMapClick(e.latlng.lat, e.latlng.lng);
      }
    });

    // Change cursor when selecting location
    const mapCanvas = mapRef.current.getContainer();
    if (selectingLocation) {
      mapCanvas.style.cursor = "crosshair";
    } else {
      mapCanvas.style.cursor = "grab";
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update markers and polyline when locations change
  useEffect(() => {
    if (!mapRef.current) return;

    // Remove old markers
    if (origMarkerRef.current) mapRef.current.removeLayer(origMarkerRef.current);
    if (destMarkerRef.current) mapRef.current.removeLayer(destMarkerRef.current);
    if (currentLocMarkerRef.current) mapRef.current.removeLayer(currentLocMarkerRef.current);
    if (polylineRef.current) mapRef.current.removeLayer(polylineRef.current);
    if (routePolylineRef.current) mapRef.current.removeLayer(routePolylineRef.current);

    // Add current location marker (blue pulse icon)
    if (currentLocation) {
      currentLocMarkerRef.current = L.circleMarker([currentLocation.lat, currentLocation.lng], {
        radius: 6,
        fillColor: "#3b82f6",
        color: "#fff",
        weight: 3,
        opacity: 1,
        fillOpacity: 0.9,
      })
        .bindPopup("📍 Current Location")
        .addTo(mapRef.current);
    }

    // Add origin marker (green)
    origMarkerRef.current = L.circleMarker([origin.lat, origin.lng], {
      radius: 8,
      fillColor: "#2a9d8f",
      color: "#fff",
      weight: 2,
      opacity: 1,
      fillOpacity: 0.8,
    })
      .bindPopup("🚗 Start")
      .addTo(mapRef.current);

    // Add destination marker (color based on traffic)
    const destColor = trafficScore > 0.7 ? "#e63946" : trafficScore > 0.4 ? "#f4a261" : "#2a9d8f";
    destMarkerRef.current = L.circleMarker([destination.lat, destination.lng], {
      radius: 8,
      fillColor: destColor,
      color: "#fff",
      weight: 2,
      opacity: 1,
      fillOpacity: 0.8,
    })
      .bindPopup("🎯 Destination")
      .addTo(mapRef.current);

    // Draw actual route if available
    if (route && route.length > 0) {
      const routeCoords = route.map(p => [p.lat, p.lng]);
      routePolylineRef.current = L.polyline(routeCoords, {
        color: "#38bdf8",
        weight: 4,
        opacity: 0.8,
        dashArray: "0",
      }).addTo(mapRef.current);
    } else {
      // Fallback: draw simple line if no route data
      polylineRef.current = L.polyline([[origin.lat, origin.lng], [destination.lat, destination.lng]], {
        color: destColor,
        weight: 3,
        opacity: 0.7,
        dashArray: "5, 5",
      }).addTo(mapRef.current);
    }

    // Fit bounds to all markers
    const bounds = [
      [origin.lat, origin.lng],
      [destination.lat, destination.lng],
    ];
    if (currentLocation) {
      bounds.push([currentLocation.lat, currentLocation.lng]);
    }

    mapRef.current.fitBounds(L.latLngBounds(bounds), { padding: [50, 50] });
  }, [origin, destination, currentLocation, route, trafficScore]);

  // Update cursor based on selection mode
  useEffect(() => {
    if (!mapRef.current) return;
    const mapCanvas = mapRef.current.getContainer();
    mapCanvas.style.cursor = selectingLocation ? "crosshair" : "grab";
  }, [selectingLocation]);

  return (
    <div className="map-container">
      <div ref={mapEl} className="map" />
      <div className="legend">
        <span className="dot green" /> Low congestion
        <span className="dot yellow" /> Moderate
        <span className="dot red" /> High
      </div>
    </div>
  );
}
