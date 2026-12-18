import { Loader2, Mic, PenLine, X } from 'lucide-react';
import {
  PRESET_SONGS,
  VOICE_OPTIONS,
  type GeminiVoiceId,
  type PresetSong,
} from '../scene/songs';
import type { PerformanceStyle } from '../scene/types';

interface SongDrawerProps {
  open: boolean;
  onClose: () => void;
  style: PerformanceStyle;
  voice: GeminiVoiceId;
  onVoiceChange: (voice: GeminiVoiceId) => void;
  songTitle: string;
  lyrics: string;
  onLyricsChange: (lyrics: string) => void;
  onSelectPreset: (song: PresetSong) => void;
  topic: string;
  onTopicChange: (topic: string) => void;
  isWritingLyrics: boolean;
  onWriteLyrics: () => void;
  isGeneratingAudio: boolean;
  onSingSong: () => void;
  errorMessage: string | null;
}

export function SongDrawer({
  open,
  onClose,
  style,
  voice,
  onVoiceChange,
  songTitle,
  lyrics,
  onLyricsChange,
  onSelectPreset,
  topic,
  onTopicChange,
  isWritingLyrics,
  onWriteLyrics,
  isGeneratingAudio,
  onSingSong,
  errorMessage,
}: SongDrawerProps) {
  if (!open) return null;

  return (
    <section
      aria-label="Gemini Song Studio"
      className="mb-2.5 rounded-2xl bg-[#101119]/96 border border-white/14 shadow-2xl p-4 flex flex-col gap-3 max-h-[58vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-stone-100">
            Song &amp; Lyrics
          </h2>
          <p className="text-xs text-stone-400">
            Pick a preset song, write lyrics, or generate new lines for Gemini voice singing.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close song panel"
          className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Preset songs row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESET_SONGS.map((song) => {
          const active = songTitle === song.title && lyrics.trim() === song.lyrics.trim();
          return (
            <button
              key={song.id}
              type="button"
              onClick={() => onSelectPreset(song)}
              aria-pressed={active}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-white/5 border-white/10 text-stone-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {song.title}
            </button>
          );
        })}
      </div>

      {/* Voice selector */}
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor="gemini-voice-select"
          className="text-xs text-stone-400 whitespace-nowrap"
        >
          Singer Voice
        </label>
        <select
          id="gemini-voice-select"
          value={voice}
          onChange={(e) => onVoiceChange(e.target.value as GeminiVoiceId)}
          className="rounded-lg bg-black/55 border border-white/15 px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400 cursor-pointer"
        >
          {VOICE_OPTIONS.map((v) => (
            <option key={v.id} value={v.id} className="bg-[#12131c] text-stone-100">
              {v.label} — {v.character}
            </option>
          ))}
        </select>

        {/* Generate fresh lyrics from topic */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onWriteLyrics();
          }}
          className="flex flex-1 min-w-[200px] items-center gap-1.5"
        >
          <input
            type="text"
            value={topic}
            onChange={(e) => onTopicChange(e.target.value)}
            maxLength={120}
            placeholder={`Topic for ${style} lyrics (e.g. midnight rain)`}
            aria-label="Song topic for lyrics"
            className="flex-1 min-w-0 rounded-lg bg-black/55 border border-white/15 px-3 py-1.5 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={isWritingLyrics || !topic.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 text-stone-100 hover:bg-white/18 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isWritingLyrics ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isWritingLyrics ? 'Writing' : 'Write Lyrics'}</span>
          </button>
        </form>
      </div>

      {/* Editable Lyrics Box */}
      <textarea
        value={lyrics}
        onChange={(e) => onLyricsChange(e.target.value)}
        maxLength={900}
        rows={4}
        aria-label="Song lyrics"
        placeholder="Enter lyrics for the singer to perform..."
        className="w-full rounded-xl bg-black/55 border border-white/12 px-3 py-2 text-xs leading-relaxed text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400 resize-none"
      />

      {errorMessage && (
        <p role="alert" className="text-xs text-rose-300">
          {errorMessage}
        </p>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-stone-500 tabular-nums">
          {lyrics.length} / 900 chars
        </span>
        <button
          type="button"
          onClick={onSingSong}
          disabled={isGeneratingAudio || !lyrics.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-stone-950 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {isGeneratingAudio ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Generating Voice...</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sing with Gemini Voice</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
