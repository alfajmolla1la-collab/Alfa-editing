import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { TranslationStrings } from '../../data/i18n';
import { DownloadTask, MusicPlaylist, MusicTrack } from '../../types/media';

interface MusicPlayerViewProps {
  t: TranslationStrings;
  tracks: MusicTrack[];
  playlists: MusicPlaylist[];
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  downloads: DownloadTask[];
  searchQuery: string;
  onSelectTrack: (track: MusicTrack, playlistTracks?: MusicTrack[]) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (seconds: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onCreatePlaylist: (name: string) => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onDownloadTrack: (track: MusicTrack) => void;
}

export const MusicPlayerView: React.FC<MusicPlayerViewProps> = ({
  t,
  tracks,
  playlists,
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  downloads,
  searchQuery,
  onSelectTrack,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onCreatePlaylist,
  onToggleTrackInPlaylist,
  onDeletePlaylist,
  onDownloadTrack,
}) => {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('all');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [assignTrackId, setAssignTrackId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId) || null;

  const displayedTracks = useMemo(() => {
    const base =
      activePlaylist === null
        ? tracks
        : tracks.filter((tr) => activePlaylist.trackIds.includes(tr.id));
    if (!q) return base;
    return base.filter(
      (tr) =>
        tr.title.toLowerCase().includes(q) ||
        tr.artist.toLowerCase().includes(q) ||
        tr.album.toLowerCase().includes(q)
    );
  }, [tracks, activePlaylist, q]);

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    onCreatePlaylist(newPlaylistName.trim());
    setNewPlaylistName('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          Background Audio &amp; Offline MP3 Vault
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight mt-0.5">
          {t.musicTitle}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Now Playing Turntable Deck */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-5">
          <div className="relative aspect-square max-w-xs mx-auto rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 shadow-lg">
            <img
              src={currentTrack?.coverUrl || '/assets/media/music-cover.jpg'}
              alt={currentTrack?.title || 'Now Playing'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="text-center space-y-1">
            <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {t.nowPlaying}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white truncate">
              {currentTrack?.title || 'Select a track to play'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {currentTrack
                ? `${currentTrack.artist} · ${currentTrack.album}`
                : 'Open-license & offline audio ready'}
            </p>
          </div>

          {/* Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={Math.max(1, duration || currentTrack?.durationSeconds || 1)}
              step={1}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-full media-slider"
            />
            <div className="flex justify-between text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration || currentTrack?.durationSeconds || 0)}</span>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Shuffle"
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer ${
                shuffle
                  ? 'bg-rose-600/15 text-rose-600 dark:text-rose-400'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white flex items-center justify-center cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!currentTrack && tracks.length > 0) {
                  onSelectTrack(tracks[0], displayedTracks);
                } else {
                  onTogglePlay();
                }
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-14 h-14 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg cursor-pointer"
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white flex items-center justify-center cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label="Repeat mode"
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-xs font-mono-tabular cursor-pointer ${
                repeatMode !== 'off'
                  ? 'bg-rose-600/15 text-rose-600 dark:text-rose-400'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Repeat className="w-4 h-4" />
              {repeatMode === 'one' && <span className="text-[10px] ml-0.5">1</span>}
            </button>
          </div>
        </div>

        {/* Right Column: Playlists + Tracklist */}
        <div className="lg:col-span-7 space-y-4">
          {/* Playlist Selector & Create */}
          <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
                <ListMusic className="w-4 h-4 text-rose-500" />
                <span>{t.playlists}</span>
              </div>
              <form onSubmit={handleCreatePlaylist} className="flex gap-1.5">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name..."
                  className="h-9 w-36 sm:w-44 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0D12] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:border-rose-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.createPlaylist}</span>
                </button>
              </form>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedPlaylistId('all')}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedPlaylistId === 'all'
                    ? 'bg-rose-600 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {t.allTracks} ({tracks.length})
              </button>
              {playlists.map((pl) => (
                <div key={pl.id} className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPlaylistId(pl.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      selectedPlaylistId === pl.id
                        ? 'bg-rose-600 text-white'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {pl.name} ({pl.trackIds.length})
                  </button>
                  {!pl.isSystem && selectedPlaylistId === pl.id && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePlaylist(pl.id);
                        setSelectedPlaylistId('all');
                      }}
                      aria-label="Delete playlist"
                      className="w-8 h-8 rounded-lg text-zinc-400 hover:text-rose-500 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Tracks */}
          <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
            {displayedTracks.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No tracks in this playlist yet. Switch to All Tracks and click + to add music.
              </div>
            ) : (
              displayedTracks.map((track) => {
                const isActive = currentTrack?.id === track.id;
                const dl = downloads.find((d) => d.url === track.url);
                return (
                  <div key={track.id} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectTrack(track, displayedTracks)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <img
                          src={track.coverUrl}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-bold truncate ${
                              isActive
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-zinc-900 dark:text-white'
                            }`}
                          >
                            {track.title}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {track.artist} · {formatTime(track.durationSeconds)}
                            {track.blobId ? ' · Offline' : ''}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAssignTrackId((cur) => (cur === track.id ? null : track.id))
                          }
                          aria-label="Add to playlist"
                          className="min-w-[38px] min-h-[38px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        {!track.blobId && (
                          <button
                            type="button"
                            disabled={dl?.status === 'downloading' || dl?.status === 'completed'}
                            onClick={() => onDownloadTrack(track)}
                            aria-label="Download audio offline"
                            className="min-w-[38px] min-h-[38px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:text-rose-500 flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            {dl?.status === 'completed' ? (
                              <Check className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {assignTrackId === track.id && (
                      <div className="pl-14 flex flex-wrap items-center gap-1.5">
                        {playlists.map((pl) => {
                          const inPl = pl.trackIds.includes(track.id);
                          return (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                inPl
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              {inPl ? '✓ ' : '+ '}
                              {pl.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
