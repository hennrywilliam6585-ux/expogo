import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import type { LocationSession, Visit } from "@workspace/api-client-react";

// Fix standard leaflet icon paths missing in React-Leaflet
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";

let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

// Custom dot marker for our command center
const createPulsingDot = () => {
  return L.divIcon({
    className: "custom-div-icon",
    html: `<div class="w-3 h-3 bg-primary rounded-full shadow-[0_0_10px_theme(colors.primary.DEFAULT)] border border-primary-foreground"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6]
  });
};

function MapBoundsUpdater({
  visits,
  sessions,
}: {
  visits: Visit[];
  sessions: LocationSession[];
}) {
  const map = useMap();
  
  useEffect(() => {
    const validVisits = visits.filter(v => v.lat !== null && v.lng !== null);
    const validSessions = sessions.filter(s => s.latestLat != null && s.latestLng != null);
    if (validVisits.length > 0 || validSessions.length > 0) {
      const bounds = L.latLngBounds([
        ...validVisits.map(v => [v.lat!, v.lng!] as [number, number]),
        ...validSessions.map(s => [s.latestLat!, s.latestLng!] as [number, number]),
      ]);
      // Only fit bounds if they make sense
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 8 });
      }
    }
  }, [visits, sessions, map]);

  return null;
}

export function WorldMap({
  visits,
  preciseSessions = [],
}: {
  visits: Visit[];
  preciseSessions?: LocationSession[];
}) {
  const validVisits = visits.filter(v => v.lat !== null && v.lng !== null);
  const validSessions = preciseSessions.filter(
    session =>
      session.status === "active" &&
      session.latestLat != null &&
      session.latestLng != null,
  );

  return (
    <div className="w-full h-full min-h-[300px] rounded-md overflow-hidden bg-[#0e1628] border border-border relative z-0">
      <MapContainer 
        center={[20, 0]} 
        zoom={2} 
        scrollWheelZoom={true} 
        style={{ height: '100%', width: '100%' }}
        className="z-0 outline-none"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {validVisits.map((visit) => (
          <Marker 
            key={visit.id} 
            position={[visit.lat!, visit.lng!]}
            icon={createPulsingDot()}
          >
            <Popup className="font-mono !bg-popover !text-popover-foreground !border !border-border !rounded-md">
              <div className="p-1">
                <div className="text-primary font-bold">{visit.ip}</div>
                <div className="text-xs mt-1 text-muted-foreground">
                  {visit.city ? `${visit.city}, ` : ''}{visit.country || 'Unknown'}
                </div>
                {visit.linkName && (
                  <div className="text-xs mt-1 truncate max-w-[150px]">
                    Target: {visit.linkName}
                  </div>
                )}
                <div className="text-xs mt-1 opacity-50">
                  {new Date(visit.visitedAt).toLocaleString()}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
        {validSessions.map((session) => (
          <Marker
            key={`precise-${session.id}`}
            position={[session.latestLat!, session.latestLng!]}
            icon={createPulsingDot()}
          >
            <Popup className="font-mono !bg-popover !text-popover-foreground !border !border-primary !rounded-md">
              <div className="p-1">
                <div className="text-primary font-bold">PRECISE GPS</div>
                <div className="text-xs mt-1">
                  {session.linkName || "Location session"}
                </div>
                <div className="text-xs mt-1 text-muted-foreground">
                  ±{session.accuracy ? `${Math.round(session.accuracy)}m` : "unknown"} accuracy
                </div>
                <div className="text-xs mt-1 opacity-50">
                  {session.lastSeenAt
                    ? new Date(session.lastSeenAt).toLocaleString()
                    : "Awaiting update"}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
        {(validVisits.length > 0 || validSessions.length > 0) && (
          <MapBoundsUpdater visits={validVisits} sessions={validSessions} />
        )}
      </MapContainer>
    </div>
  );
}
