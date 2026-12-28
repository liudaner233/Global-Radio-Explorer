import { afterEach, expect, it, vi } from 'vitest';
import { searchLiveSongs } from './liveSongs';

const id = '12345678-1234-1234-1234-123456789abc';
const broadcast = { station: { id }, raw_title: '周杰伦 - 晴天', classification: 'song' };
const station = {
  stationuuid: id,
  name: 'Example',
  url: 'https://example.org/live',
  lastcheckok: 1,
};

afterEach(() => vi.unstubAllGlobals());

it('matches a song once by station UUID even without coordinates', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: [broadcast, broadcast] }))
    .mockResolvedValueOnce(Response.json([station]));
  vi.stubGlobal('fetch', fetch);
  const results = await searchLiveSongs('晴天', new AbortController().signal);
  expect(results).toMatchObject([{ song: broadcast.raw_title, station: { stationuuid: id } }]);
  expect(new URL(fetch.mock.calls[1][0]).searchParams.get('uuids')).toBe(id);
});

it('ignores name-only matches and non-song entries', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(
    Response.json({
      data: [
        { ...broadcast, raw_title: 'Other song' },
        { ...broadcast, classification: 'programme' },
      ],
    })
  );
  vi.stubGlobal('fetch', fetch);
  expect(await searchLiveSongs('晴天', new AbortController().signal)).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('excludes offline stations', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: [broadcast] }))
      .mockResolvedValueOnce(Response.json([{ ...station, lastcheckok: 0 }]))
  );
  expect(await searchLiveSongs('晴天', new AbortController().signal)).toEqual([]);
});
