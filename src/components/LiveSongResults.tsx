import { useEffect, useState } from 'react';
import { MapPin, Radio, RefreshCw } from 'lucide-react';
import { searchLiveSongs, type LiveMatch } from '../lib/liveSongs';
import { hasStationSignal } from '../lib/stationEligibility';
import { matchesStationGenre, type StationGenre } from '../lib/stationGenres';
import type { RadioStation } from '../types/radio';

type Props = {
  query: string;
  genre: StationGenre;
  onSelect: (station: RadioStation) => void;
};

export default function LiveSongResults({ query, genre, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [results, setResults] = useState<LiveMatch[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'expired' | 'limited'>(
    'loading'
  );

  useEffect(() => {
    if (status !== 'loading') return;
    const controller = new AbortController();
    const { signal } = controller;

    const timer = setTimeout(async () => {
      try {
        const matches = await searchLiveSongs(query, signal);
        if (signal.aborted) return;
        setResults(matches);
        setStatus('ready');
      } catch (error) {
        if (!signal.aborted)
          setStatus(error instanceof Error && error.message.includes('429') ? 'limited' : 'error');
      }
    }, 550);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, status]);

  useEffect(() => {
    if (status !== 'ready') return;
    const timer = setTimeout(() => setStatus('expired'), 60000);
    return () => clearTimeout(timer);
  }, [status]);

  const matches = results.filter(({ station }) => matchesStationGenre(station, genre));
  const messages = {
    loading: 'Checking live broadcasts…',
    error: 'Live search unavailable. Try refreshing.',
    limited: 'Live search limit reached. Try again later.',
    expired: 'Songs may have changed. Refresh live results.',
    ready: matches.length
      ? ''
      : genre === 'all'
        ? 'No matching songs on air right now.'
        : 'No live matches in this genre. Try All.',
  };

  return (
    <section aria-label="Live song matches" className="mb-2 border-b border-white/10 pb-2">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Radio size={14} className="text-emerald-300" />
        <h3 className="text-xs font-semibold text-emerald-200">On air now</h3>
        <a
          href="https://tuneping.com/"
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-[10px] text-white/55 hover:underline"
        >
          Data by Tuneping
        </a>
        <button
          type="button"
          aria-label="Refresh live songs"
          className="p-1 text-white/60 hover:text-white"
          disabled={status === 'loading'}
          onClick={() => setStatus('loading')}
        >
          <RefreshCw size={13} className={status === 'loading' ? 'animate-spin' : ''} />
        </button>
      </div>
      <p aria-live="polite" className="px-2 text-xs text-white/60">
        {messages[status]}
      </p>
      {status === 'ready' &&
        matches.slice(0, expanded ? matches.length : 3).map(({ station, song }) => (
          <button
            key={station.stationuuid}
            onClick={() => onSelect(station)}
            title={song + ' · ' + station.name}
            className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-emerald-300/10 focus-visible:bg-emerald-300/10"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b788]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-white/95">{song}</span>
              <span className="block truncate text-[11px] text-white/55">
                {station.countrycode} · {station.name}
              </span>
            </span>
            {hasStationSignal(station) && (
              <MapPin aria-label="Located on globe" size={13} className="text-blue-300" />
            )}
          </button>
        ))}
      {status === 'ready' && matches.length > 3 && (
        <button
          className="px-2 py-1 text-xs text-emerald-200/80 hover:text-emerald-200"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show fewer' : `Show all ${matches.length} live matches`}
        </button>
      )}
    </section>
  );
}
