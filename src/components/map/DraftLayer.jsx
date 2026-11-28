import { CircleMarker, Polyline } from "react-leaflet";
import { routeWaypoints } from "@/lib/mapModel";

export default function DraftLayer({ route, routing }) {
  const waypoints = routeWaypoints(route);
  const geometry = route.points ?? [];
  const hasGeometry = geometry.length > waypoints.length;

  return (
    <>
      {waypoints.length > 1 && (
        <Polyline
          positions={waypoints}
          interactive={false}
          pathOptions={{ color: route.color, weight: 3, opacity: 0.45, dashArray: "5 8" }}
        />
      )}
      {hasGeometry && (
        <Polyline
          positions={geometry}
          interactive={false}
          pathOptions={{
            color: route.color,
            weight: Math.max(route.weight, 4),
            opacity: routing ? 0.5 : 0.92,
            lineCap: "round",
            lineJoin: "round",
          }}
        />
      )}
      {waypoints.map((point, index) => {
        const start = index === 0;
        return (
          <CircleMarker
            key={`${point[0]}-${point[1]}-${index}`}
            center={point}
            radius={start ? 8 : 6.5}
            interactive={false}
            pathOptions={{
              color: route.color,
              weight: 2.5,
              fillColor: start ? route.color : "#FFFFFF",
              fillOpacity: 1,
            }}
          />
        );
      })}
    </>
  );
}
