import type { DestinationAirport } from '../../supabase/functions/server/scenario-policy';

export type FaaAirport = DestinationAirport & { icao: string };

export function readAirportDirectory(text: string): FaaAirport[] {
  return text.split('\n').flatMap(line => {
    const [identifier, icao, name, city, state] = line.split('\t');
    return identifier && name ? [{ identifier, icao, name, city, state }] : [];
  });
}

export function searchAirportDirectory(airports: FaaAirport[], query: string) {
  const id = query.trim().toUpperCase();
  if (!/^[A-Z0-9]{1,8}$/.test(id)) return { exact: undefined, suggestions: [] };
  const exact = airports.find(a => a.identifier === id || a.icao === id);
  const others = airports.filter(a => a !== exact && (a.identifier.startsWith(id) || a.icao.startsWith(id))).slice(0, exact ? 5 : 6);
  return { exact, suggestions: exact ? [exact, ...others] : others };
}
