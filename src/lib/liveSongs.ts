import { fetchJsonWithTimeout, fetchStationsById } from './radioApi';
import { hasStationSignal } from './stationEligibility';
import type { RadioStation } from '../types/radio';

export type LiveMatch = { station: RadioStation; song: string };

interface Broadcast {
  station: { id: string };
  raw_title: string;
  classification: string;
}

const normalize = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\p{M}\p{P}\s]+/gu, '');

export async function searchLiveSongs(query: string, signal: AbortSignal) {
  const url = new URL('https://api.tuneping.com/v1/now-playing/search');
  url.searchParams.set('q', query);
  url.searchParams.set('max_age_seconds', '90');
  url.searchParams.set('limit', '20');
  const { data } = await fetchJsonWithTimeout<{ data: Broadcast[] }>(url.href, { signal });
  if (!Array.isArray(data)) throw new Error('Invalid live search response');

  const songs = new Map<string, string>();
  const terms = query.split(/\s+/).map(normalize).filter(Boolean);
  for (const row of data) {
    const id = row?.station?.id;
    if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)) continue;
    if (row.classification !== 'song' || typeof row.raw_title !== 'string') continue;
    const title = normalize(row.raw_title);
    if (terms.length && terms.every((term) => title.includes(term)) && !songs.has(id))
      songs.set(id, row.raw_title);
  }
  if (!songs.size) return [];

  const stations = await fetchStationsById([...songs.keys()], signal);
  const byId = new Map(stations.map((station) => [station.stationuuid, station]));
  const supportsHls = document.createElement('audio').canPlayType('application/vnd.apple.mpegurl');
  const matches: LiveMatch[] = [];
  for (const [id, song] of songs) {
    const station = byId.get(id);
    if (!station || station.lastcheckok !== 1) continue;
    const stream = station.url_resolved || station.url;
    if (!/^https?:\/\//i.test(stream)) continue;
    if (!supportsHls && (station.hls || /\.m3u8(?:$|\?)/i.test(stream))) continue;
    matches.push({ station, song });
  }
  return matches.sort(
    (a, b) => Number(hasStationSignal(b.station)) - Number(hasStationSignal(a.station))
  );
}
