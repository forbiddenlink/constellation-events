"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import useGeolocation from "@/hooks/useGeolocation";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

const fallbackCenter: [number, number] = [-115.1728, 36.1147];

// NASA GIBS serves the VIIRS "Black Marble" night-lights composite without a key.
// Its newest global composite is 2016 and its tiles stop at zoom 8.
const NIGHT_LIGHTS_TILES =
  "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png";
const NIGHT_LIGHTS_MAX_ZOOM = 8;

type StarMapProps = {
  showLightPollution: boolean;
  overlayOpacity: number;
};

export default function StarMap({ showLightPollution, overlayOpacity }: StarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const geo = useGeolocation();

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    if (!mapboxgl.accessToken) return;

    const center: [number, number] =
      geo.lat !== null && geo.lng !== null ? [geo.lng, geo.lat] : fallbackCenter;

    mapRef.current = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center,
      zoom: 4
    });

    mapRef.current.on("load", () => {
      setReady(true);
    });

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || geo.lat === null || geo.lng === null) return;
    mapRef.current.flyTo({ center: [geo.lng, geo.lat], zoom: 5, essential: true });
  }, [geo.lat, geo.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    const sourceId = "light-pollution";
    const layerId = "light-pollution-layer";

    if (showLightPollution) {
      if (!map.getSource(sourceId)) {
        map.addSource(sourceId, {
          type: "raster",
          tiles: [NIGHT_LIGHTS_TILES],
          tileSize: 256,
          maxzoom: NIGHT_LIGHTS_MAX_ZOOM,
          attribution: "NASA EOSDIS GIBS"
        });
      }

      if (!map.getLayer(layerId)) {
        // Sit below the first label layer so place names stay readable.
        const firstLabelId = map.getStyle()?.layers.find((layer) => layer.type === "symbol")?.id;
        map.addLayer(
          {
            id: layerId,
            type: "raster",
            source: sourceId,
            paint: {
              "raster-opacity": overlayOpacity
            }
          },
          firstLabelId
        );
      } else {
        map.setPaintProperty(layerId, "raster-opacity", overlayOpacity);
      }
    } else {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
    }
  }, [showLightPollution, ready, overlayOpacity]);

  return (
    <div className="relative h-64 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
      {!mapboxgl.accessToken && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-starlight/55">
          <div>
            <div className="text-starlight/60">Sky map unavailable</div>
            <div className="mt-1 text-xs text-starlight/50">The map is not available right now.</div>
          </div>
        </div>
      )}
      <div ref={containerRef} className="h-full w-full" />
      {ready && (
        <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-aurora/20 px-3 py-1 text-xs text-aurora">
          Live map
        </div>
      )}
    </div>
  );
}
