import { useEffect, useRef, useState } from 'react';
import { Check, Compass, Loader2, MapPin, Navigation, Search, X } from 'lucide-react';

export interface PickedCoordinates {
  lat: number;
  lng: number;
}

interface MapPinPickerModalProps {
  isOpen: boolean;
  initialLocation: string;
  initialCoords: PickedCoordinates | null;
  onClose: () => void;
  onConfirm: (locationLabel: string, coords: PickedCoordinates) => void;
}

interface LeafletMarker {
  setLatLng: (coords: [number, number]) => void;
  on: (event: string, cb: (e: { target: { getLatLng: () => { lat: number; lng: number } } }) => void) => void;
}

interface LeafletMap {
  setView: (coords: [number, number], zoom: number) => void;
  on: (event: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
  invalidateSize: () => void;
}

interface LeafletGlobal {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (map: LeafletMap) => void };
  divIcon: (opts: Record<string, unknown>) => unknown;
  marker: (coords: [number, number], opts?: Record<string, unknown>) => LeafletMarker & { addTo: (map: LeafletMap) => LeafletMarker };
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

const DEFAULT_CENTER: PickedCoordinates = { lat: 22.7224, lng: 88.481 }; // Barasat, Kolkata

let leafletLoadPromise: Promise<LeafletGlobal> | null = null;

function ensureLeafletLoaded(): Promise<LeafletGlobal> {
  if (typeof window !== 'undefined' && window.L) {
    return Promise.resolve(window.L);
  }
  if (leafletLoadPromise) {
    return leafletLoadPromise;
  }

  leafletLoadPromise = new Promise<LeafletGlobal>((resolve, reject) => {
    const cssId = 'leaflet-cdn-stylesheet';
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link');
      link.id = cssId;
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.crossOrigin = '';
      document.head.appendChild(link);
    }

    const scriptId = 'leaflet-cdn-script';
    const existingScript = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existingScript && window.L) {
      resolve(window.L);
      return;
    }

    const script = existingScript || document.createElement('script');
    script.id = scriptId;
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.crossOrigin = '';

    script.onload = () => {
      if (window.L) {
        resolve(window.L);
      } else {
        leafletLoadPromise = null;
        reject(new Error('Leaflet failed to initialize.'));
      }
    };
    script.onerror = () => {
      leafletLoadPromise = null;
      reject(new Error('Failed to load interactive OpenStreetMap library. Check internet connection.'));
    };

    if (!existingScript) {
      document.body.appendChild(script);
    }
  });

  return leafletLoadPromise;
}

function formatIndianMicroLocation(
  data: {
    display_name?: string;
    address?: {
      neighbourhood?: string;
      suburb?: string;
      quarter?: string;
      hamlet?: string;
      village?: string;
      road?: string;
      city_district?: string;
      town?: string;
      city?: string;
      municipality?: string;
      county?: string;
      state_district?: string;
      postcode?: string;
    };
  },
  fallbackLat: number,
  fallbackLng: number
): string {
  const addr = data?.address;
  if (!addr) {
    return data?.display_name
      ? data.display_name.split(',').slice(0, 3).join(',').trim()
      : `${fallbackLat.toFixed(4)}, ${fallbackLng.toFixed(4)}`;
  }

  const micro =
    addr.neighbourhood ||
    addr.suburb ||
    addr.quarter ||
    addr.hamlet ||
    addr.village ||
    addr.road ||
    '';
  const townOrCity =
    addr.town ||
    addr.city ||
    addr.municipality ||
    addr.city_district ||
    addr.county ||
    addr.state_district ||
    '';
  const pin = addr.postcode ? addr.postcode.trim() : '';

  const parts: string[] = [];
  if (micro) parts.push(micro);
  if (townOrCity && townOrCity.toLowerCase() !== micro.toLowerCase()) {
    parts.push(townOrCity);
  }

  let label = parts.join(', ');
  if (pin) {
    label = label ? `${label} - ${pin}` : pin;
  }

  if (!label && data.display_name) {
    label = data.display_name.split(',').slice(0, 3).join(',').trim();
  }
  return label || `${fallbackLat.toFixed(4)}, ${fallbackLng.toFixed(4)}`;
}

export function MapPinPickerModal({
  isOpen,
  initialLocation,
  initialCoords,
  onClose,
  onConfirm,
}: MapPinPickerModalProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);

  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState('');

  const [pinCoords, setPinCoords] = useState<PickedCoordinates>(initialCoords || DEFAULT_CENTER);
  const [resolvedLabel, setResolvedLabel] = useState(initialLocation || 'Barasat, Kolkata');

  async function reverseGeocode(lat: number, lng: number) {
    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort();
    }
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setGeocoding(true);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}&addressdetails=1&zoom=18`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        }
      );
      if (!res.ok) throw new Error('Geocoding unavailable');
      const data = (await res.json()) as Parameters<typeof formatIndianMicroLocation>[0];
      const formatted = formatIndianMicroLocation(data, lat, lng);
      setResolvedLabel(formatted);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setResolvedLabel(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } finally {
      setGeocoding(false);
    }
  }

  function placePinAndGeocode(L: LeafletGlobal, map: LeafletMap, lat: number, lng: number, zoom?: number) {
    const nextCoords = { lat, lng };
    setPinCoords(nextCoords);

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const pinIcon = L.divIcon({
        className: 'jit-custom-map-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;transform:translate(-50%,-100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="#1d4ed8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
            <circle cx="12" cy="10" r="3" fill="#ffffff"/>
          </svg>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([lat, lng], { icon: pinIcon, draggable: true }).addTo(map);
      marker.on('dragend', (ev) => {
        const pos = ev.target.getLatLng();
        setPinCoords({ lat: pos.lat, lng: pos.lng });
        void reverseGeocode(pos.lat, pos.lng);
      });
      markerRef.current = marker;
    }

    if (typeof zoom === 'number') {
      map.setView([lat, lng], zoom);
    }
    void reverseGeocode(lat, lng);
  }

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setMapLoading(true);
    setMapError(null);
    setResolvedLabel(initialLocation || 'Barasat, Kolkata');
    const startCoords = initialCoords || DEFAULT_CENTER;
    setPinCoords(startCoords);

    void (async () => {
      try {
        const L = await ensureLeafletLoaded();
        if (cancelled || !mapContainerRef.current) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
          markerRef.current = null;
        }

        const map = L.map(mapContainerRef.current, {
          center: [startCoords.lat, startCoords.lng],
          zoom: initialCoords ? 15 : 13,
          zoomControl: true,
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);

        mapInstanceRef.current = map;

        // Place initial marker cleanly
        const pinIcon = L.divIcon({
          className: 'jit-custom-map-pin',
          html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;transform:translate(-50%,-100%);">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="#1d4ed8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
              <circle cx="12" cy="10" r="3" fill="#ffffff"/>
            </svg>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const initialMarker = L.marker([startCoords.lat, startCoords.lng], {
          icon: pinIcon,
          draggable: true,
        }).addTo(map);

        initialMarker.on('dragend', (ev) => {
          const pos = ev.target.getLatLng();
          setPinCoords({ lat: pos.lat, lng: pos.lng });
          void reverseGeocode(pos.lat, pos.lng);
        });
        markerRef.current = initialMarker;

        map.on('click', (ev) => {
          placePinAndGeocode(L, map, ev.latlng.lat, ev.latlng.lng);
        });

        setTimeout(() => {
          map.invalidateSize();
        }, 120);

        // If user typed a location and hasn't picked coords yet, center map near that typed location
        if (!initialCoords && initialLocation.trim()) {
          try {
            const qRes = await fetch(
              `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(
                `${initialLocation.trim()}, India`
              )}`,
              { headers: { Accept: 'application/json' } }
            );
            if (!cancelled && qRes.ok) {
              const items = (await qRes.json()) as Array<{ lat?: string; lon?: string }>;
              const first = items?.[0];
              if (first?.lat && first?.lon) {
                const parsedLat = Number(first.lat);
                const parsedLng = Number(first.lon);
                if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
                  setPinCoords({ lat: parsedLat, lng: parsedLng });
                  initialMarker.setLatLng([parsedLat, parsedLng]);
                  map.setView([parsedLat, parsedLng], 14);
                }
              }
            }
          } catch {
            // Keep default center cleanly
          }
        }
      } catch (err) {
        if (!cancelled) {
          setMapError(
            err instanceof Error ? err.message : 'Unable to load OpenStreetMap right now.'
          );
        }
      } finally {
        if (!cancelled) setMapLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (reverseAbortRef.current) {
        reverseAbortRef.current.abort();
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  function handleUseCurrentGps() {
    if (!navigator.geolocation) {
      setMapError('GPS geolocation is not supported in this browser.');
      return;
    }
    setLocatingGps(true);
    setMapError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingGps(false);
        const { latitude, longitude } = position.coords;
        if (window.L && mapInstanceRef.current) {
          placePinAndGeocode(window.L, mapInstanceRef.current, latitude, longitude, 16);
        } else {
          setPinCoords({ lat: latitude, lng: longitude });
          void reverseGeocode(latitude, longitude);
        }
      },
      (geoErr) => {
        setLocatingGps(false);
        setMapError(
          geoErr.message || 'Location permission denied. Click directly on the map to drop a pin.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSearchPlaceOnMap() {
    const query = mapSearchQuery.trim();
    if (!query) return;
    setSearchingPlace(true);
    setMapError(null);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(
          query.toLowerCase().includes('india') ? query : `${query}, India`
        )}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) throw new Error('Map place lookup unavailable.');
      const items = (await res.json()) as Array<
        { lat?: string; lon?: string } & Parameters<typeof formatIndianMicroLocation>[0]
      >;
      const first = items?.[0];
      if (!first?.lat || !first?.lon) {
        setMapError(`Could not locate "${query}" on OpenStreetMap. Click directly on the map.`);
        return;
      }
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      if (window.L && mapInstanceRef.current) {
        placePinAndGeocode(window.L, mapInstanceRef.current, lat, lng, 15);
      } else {
        setPinCoords({ lat, lng });
        setResolvedLabel(formatIndianMicroLocation(first, lat, lng));
      }
    } catch (err) {
      setMapError(err instanceof Error ? err.message : 'Unable to search place.');
    } finally {
      setSearchingPlace(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="map-pin-picker-title"
    >
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="map-pin-picker-title"
              className="font-display text-base font-bold text-slate-900 flex items-center gap-2"
            >
              <MapPin className="h-4 w-4 text-blue-700 shrink-0" />
              <span>Pick Exact Micro-Location on Map</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Click anywhere on the map (or drag the pin) to detect exact locality, area &amp; PIN code.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map picker"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Map Controls: Search Spot + GPS */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-2">
          <div className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mapSearchQuery}
                onChange={(e) => setMapSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSearchPlaceOnMap();
                  }
                }}
                placeholder="Jump map to area, crossing or PIN (e.g. Champadali, 700124)"
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSearchPlaceOnMap()}
              disabled={searchingPlace || !mapSearchQuery.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 shrink-0"
            >
              {searchingPlace ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Go'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={locatingGps}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 shrink-0"
          >
            {locatingGps ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Navigation className="h-3.5 w-3.5" />
            )}
            Use My Current GPS Location
          </button>
        </div>

        {/* Map Canvas */}
        <div className="relative w-full h-72 sm:h-96 bg-slate-100">
          <div ref={mapContainerRef} className="w-full h-full z-0" />
          {mapLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100/90 text-slate-600 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
              <span className="text-xs font-medium">Loading interactive OpenStreetMap...</span>
            </div>
          )}
        </div>

        {mapError && (
          <div className="px-4 sm:px-5 py-2 bg-amber-50 border-t border-amber-200 text-xs text-amber-900">
            {mapError}
          </div>
        )}

        {/* Footer: Selected Pin Preview + Confirm */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Compass className="h-3.5 w-3.5 text-blue-700 shrink-0" />
              <span className="truncate">
                {geocoding ? 'Detecting area & PIN code...' : resolvedLabel}
              </span>
            </div>
            <p className="text-[11px] font-mono tabular-nums text-slate-500">
              Coordinates: {pinCoords.lat.toFixed(5)}, {pinCoords.lng.toFixed(5)} · OpenStreetMap (Free)
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(resolvedLabel, pinCoords)}
              disabled={geocoding || !resolvedLabel.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              Use This Micro-Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
