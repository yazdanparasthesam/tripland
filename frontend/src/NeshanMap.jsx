import React, { useEffect, useRef, useState } from "react";
import polyline from "@mapbox/polyline";
import "@neshan-maps-platform/mapbox-gl/dist/NeshanMapboxGl.css";

const MAP_KEY = import.meta.env.VITE_NESHAN_WEB_KEY || "";

/** Show Neshan's map and traffic layer and draw a route returned by its API. */
export function NeshanMap({ origin, destination, originName, destinationName, route, restaurantMarkers = [], showOrigin = false, selectedPoint, onSelectPoint }) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const sdkRef = useRef(null);
  const markers = useRef([]);
  const lastRoute = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const lastView = useRef(null);
  const lastSelected = useRef(null);
  const latestCenter = useRef(destination);
  const onSelectRef = useRef(onSelectPoint);
  onSelectRef.current = onSelectPoint;
  latestCenter.current = destination;

  // Initialize only once per mount; don't expose the server-side routing key.
  useEffect(() => {
    if (!MAP_KEY) {
      setError("برای نمایش نقشه و ترافیک، کلید نقشه وب نشان در سرور تنظیم نشده است.");
      return;
    }
    let disposed = false;
    let timer;
    let loaded = false;
    async function initialize() {
      try {
        const module = await import("@neshan-maps-platform/mapbox-gl");
        if (disposed) return;
        const sdk = module.default?.default || module.default || module;
        sdkRef.current = sdk;
        const [lat, lng] = latestCenter.current;
        const map = new sdk.Map({
          container: container.current,
          mapType: sdk.Map.mapTypes.neshanVector,
          mapKey: MAP_KEY,
          center: [lng, lat], zoom: 11, pitch: 0,
          poi: true, traffic: true, trackResize: true,
          mapTypeControllerOptions: { show: false, position: "bottom-left" },
        });
        mapRef.current = map;
        // A map click identifies coordinates, not necessarily a verified POI.
        map.on("click", (event) => {
          const lat = event.lngLat?.lat, lng = event.lngLat?.lng;
          if (Number.isFinite(lat) && Number.isFinite(lng)) onSelectRef.current?.({ lat, lng });
        });
        map.on("load", () => {
          if (disposed) return;
          loaded = true;
          clearTimeout(timer);
          setError("");
          setReady(true);
          map.resize();
        });
        map.on("error", () => {
          if (!disposed && !loaded) setError("نقشه نشان بارگذاری نشد؛ کلید نقشه وب، دامنه مجاز و اتصال اینترنت را بررسی کنید.");
        });
        timer = setTimeout(() => {
          if (!disposed && !loaded) setError("نقشه نشان بارگذاری نشد؛ کلید نقشه وب، دامنه مجاز و اتصال اینترنت را بررسی کنید.");
        }, 12000);
      } catch {
        if (!disposed) setError("راه‌اندازی نقشه نشان ممکن نشد؛ اتصال و پشتیبانی WebGL مرورگر را بررسی کنید.");
      }
    }
    initialize();
    return () => {
      disposed = true;
      clearTimeout(timer);
      markers.current.forEach((marker) => marker.remove());
      markers.current = [];
      if (mapRef.current) mapRef.current.remove();
      mapRef.current = null;
    };
  }, []);

  // Replace markers and geometry whenever the endpoints or route change.
  useEffect(() => {
    if (!ready || !mapRef.current || !sdkRef.current) return;
    const map = mapRef.current;
    const sdk = sdkRef.current;
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
    if (map.getLayer("trip-route")) map.removeLayer("trip-route");
    if (map.getSource("trip-route")) map.removeSource("trip-route");
    const addMarker = (point, title, color) => {
      const popup = new sdk.Popup({ offset: 20 }).setText(title);
      markers.current.push(new sdk.Marker({ color }).setLngLat([point[1], point[0]]).setPopup(popup).addTo(map));
    };
    addMarker(destination, `مقصد: ${destinationName}`, "#20745d");
    if (route || showOrigin) addMarker(origin, `مبدأ: ${originName}`, "#ed9a4d");
    restaurantMarkers.forEach((restaurant) => addMarker([restaurant.lat, restaurant.lng], `رستوران: ${restaurant.title}`, "#d4812c"));
    if (selectedPoint) addMarker([selectedPoint.lat, selectedPoint.lng], "نقطه انتخاب‌شده", "#ca7354");
    const lines = (route?.polylines || []).flatMap((encoded) => {
      try {
        const points = polyline.decode(encoded).map(([lat, lng]) => [lng, lat]);
        return points.length > 1 ? [points] : [];
      } catch { return []; }
    });
    if (lines.length) {
      map.addSource("trip-route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: lines } } });
      map.addLayer({ id: "trip-route", type: "line", source: "trip-route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#18775e", "line-width": 5 } });
      const bounds = new sdk.LngLatBounds();
      lines.forEach((line) => line.forEach((point) => bounds.extend(point)));
      if (lastRoute.current !== route) map.fitBounds(bounds, { padding: 45, maxZoom: 14 });
      lastRoute.current = route;
    } else {
      lastRoute.current = null;
      const center = showOrigin ? origin : destination;
      const viewKey = `${center[0]},${center[1]}`;
      if (lastView.current !== viewKey) map.flyTo({ center: [center[1], center[0]], zoom: 11 });
      lastView.current = viewKey;
    }
    const selectionKey = selectedPoint ? `${selectedPoint.lat},${selectedPoint.lng}` : null;
    if (selectionKey && lastSelected.current !== selectionKey) {
      map.flyTo({ center: [selectedPoint.lng, selectedPoint.lat], zoom: 13 });
    }
    lastSelected.current = selectionKey;
  }, [ready, origin, destination, originName, destinationName, route, showOrigin, selectedPoint, restaurantMarkers]);

  return <div className="neshan-map-container">
    <div ref={container} className="neshan-map" aria-label="نقشه نشان" />
    {(!ready || error) && <div className="map-unavailable" role="status"><strong>{error ? "نقشه در دسترس نیست" : "در حال بارگذاری نقشه نشان..."}</strong>{error && <p>{error}</p>}</div>}
    {ready && !error && <div className="map-label">نقشه و لایه ترافیک نشان</div>}
  </div>;
}
