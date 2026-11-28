import { useEffect } from "react";
import { useMap } from "react-leaflet";

export default function ViewSync({ docId, view }) {
  const map = useMap();

  useEffect(() => {
    if (!view?.center) return;
    map.setView(view.center, view.zoom ?? map.getZoom(), { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  return null;
}