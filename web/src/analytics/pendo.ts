// Pendo Track Events. The Pendo agent attaches the visitor and account to each event,
// so the properties here only describe the event itself.
export type TrackProperties = Record<string, string | number | boolean>;

interface PendoAgent {
  track: (eventName: string, properties?: TrackProperties) => void;
}

declare global {
  interface Window {
    pendo?: PendoAgent;
  }
}

/** Sends a Pendo Track Event. Does nothing when the Pendo agent isn't loaded, and never throws. */
export function trackEvent(eventName: string, properties?: TrackProperties): void {
  try {
    window.pendo?.track(eventName, properties);
  } catch {
    // Tracking must never break the app.
  }
}

/** The number of days a trip covers, counting the start and end dates, or undefined if a date is invalid. */
export function tripLengthDays(startDate: string, endDate: string): number | undefined {
  const days = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1;
  return Number.isFinite(days) ? days : undefined;
}

/** The properties that describe a trip, shared by the trip events. */
export function tripProperties(trip: { startDate: string; endDate: string; travelers: number }): TrackProperties {
  const properties: TrackProperties = { travelers: trip.travelers };
  const days = tripLengthDays(trip.startDate, trip.endDate);
  if (days !== undefined) {
    properties.trip_length_days = days;
  }
  return properties;
}
