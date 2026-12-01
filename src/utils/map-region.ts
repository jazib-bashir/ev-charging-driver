import type { Station } from '@/types/station';

export type MapRegion = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

/**
 * Country-scale view of Pakistan — used when the map first opens without
 * an enabled user location.
 *
 * Tuned for portrait Map View + fullscreen mapPadding: full country visible,
 * northern tip near the top, Arabian Sea as a narrow strip under the coast.
 */
export const PAKISTAN_DEFAULT_REGION: MapRegion = {
  latitude: 32.5,
  longitude: 69.2,
  latitudeDelta: 10.0,
  longitudeDelta: 9.6,
};

/** @deprecated Use PAKISTAN_DEFAULT_REGION. Kept for any lingering imports. */
export const LAHORE_DEFAULT_REGION = PAKISTAN_DEFAULT_REGION;

/** Neighborhood-scale zoom used when centering on the driver's GPS position. */
export const USER_LOCATION_REGION_DELTA = 0.045;

export function getMapRegionForUserLocation(
  latitude: number,
  longitude: number,
): MapRegion {
  return {
    latitude,
    longitude,
    latitudeDelta: USER_LOCATION_REGION_DELTA,
    longitudeDelta: USER_LOCATION_REGION_DELTA,
  };
}

const MIN_DELTA = 0.08;
const SINGLE_STATION_DELTA = 0.12;
/** Tight neighborhood zoom when focusing the nearest station (e.g. &lt; 3 km filter). */
const CLOSEST_STATION_DELTA = 0.035;
const REGION_PADDING = 1.35;

export function hasValidCoordinates(station: Station): boolean {
  return (
    typeof station.latitude === 'number'
    && typeof station.longitude === 'number'
    && Number.isFinite(station.latitude)
    && Number.isFinite(station.longitude)
  );
}

export function getStationsWithCoordinates(stations: Station[]): Station[] {
  const seen = new Set<string>();
  const result: Station[] = [];

  for (const station of stations) {
    if (!hasValidCoordinates(station) || !station.id || seen.has(station.id)) {
      continue;
    }

    seen.add(station.id);
    result.push(station);
  }

  return result;
}

export function getMapRegionForStations(stations: Station[]): MapRegion {
  const validStations = getStationsWithCoordinates(stations);

  if (validStations.length === 0) {
    return PAKISTAN_DEFAULT_REGION;
  }

  if (validStations.length === 1) {
    const station = validStations[0];
    return {
      latitude: station.latitude!,
      longitude: station.longitude!,
      latitudeDelta: SINGLE_STATION_DELTA,
      longitudeDelta: SINGLE_STATION_DELTA,
    };
  }

  const latitudes = validStations.map((station) => station.latitude!);
  const longitudes = validStations.map((station) => station.longitude!);

  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);

  const latitudeDelta = Math.max((maxLat - minLat) * REGION_PADDING, MIN_DELTA);
  const longitudeDelta = Math.max((maxLng - minLng) * REGION_PADDING, MIN_DELTA);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta,
    longitudeDelta,
  };
}

/** Zoom to the nearest station (by distanceKm when present, otherwise first mappable). */
export function getMapRegionForClosestStation(stations: Station[]): MapRegion {
  const validStations = getStationsWithCoordinates(stations);

  if (validStations.length === 0) {
    return PAKISTAN_DEFAULT_REGION;
  }

  const ranked = [...validStations].sort((left, right) => {
    const leftDistance =
      typeof left.distanceKm === 'number' && Number.isFinite(left.distanceKm)
        ? left.distanceKm
        : Number.POSITIVE_INFINITY;
    const rightDistance =
      typeof right.distanceKm === 'number' && Number.isFinite(right.distanceKm)
        ? right.distanceKm
        : Number.POSITIVE_INFINITY;

    if (leftDistance !== rightDistance) {
      return leftDistance - rightDistance;
    }

    return left.id.localeCompare(right.id);
  });

  const closest = ranked[0];

  return {
    latitude: closest.latitude!,
    longitude: closest.longitude!,
    latitudeDelta: CLOSEST_STATION_DELTA,
    longitudeDelta: CLOSEST_STATION_DELTA,
  };
}
