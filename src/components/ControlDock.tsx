import {
  Camera,
  ChevronDown,
  ChevronUp,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  STAGE_MOODS,
  type CameraPresetId,
  type PerformanceStyle,
  type StageMoodId,
} from '../scene/types';
import { SongDrawer } from './SongDrawer';
import type { GeminiVoiceId, PresetSong } from '../scene/songs';

interface ControlDockProps {
  style: PerformanceStyle;
  onStyleChange: (style: PerformanceStyle) => void;
  intensity: number;
  onIntensityChange: (intensity: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  cameraPreset: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  moodId: StageMoodId;
  onSelectMood: (id: StageMoodId) => void;
  backingEnabled: boolean;
  onToggleBacking: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  songDrawerOpen: boolean;
  onToggleSongDrawer: () => void;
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
  hasVocalTrack: boolean;
  isSingingLive: boolean;
  activeLyricLine: string;
  onReplaySong: () => void;
  errorMessage: string | null;
}

const STYLE_OPTIONS: { id: PerformanceStyle; label: string }[] = [
  { id: 'soul', label: 'Soul Ballad' },
  { id: 'rock', label: 'Rock Anthem' },
  { id: 'acoustic', label: 'Acoustic Groove' },
];

export function ControlDock(props: ControlDockProps) {
  const {
    style,
    onStyleChange,
    intensity,
    onIntensityChange,
    isPlaying,
    onTogglePlay,
    cameraPreset,
    onSelectCamera,
    moodId,
    onSelectMood,
    backingEnabled,
    onToggleBacking,
    collapsed,
    onToggleCollapsed,
    songDrawerOpen,
    onToggleSongDrawer,
    isGeneratingAudio,
    hasVocalTrack,
    isSingingLive,
    activeLyricLine,
    onReplaySong,
    songTitle,
    voice,
  } = props;

  return (
    <div
      className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(960px,95vw)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed ? 'translate-y-[calc(100%+14px)]' : 'translate-y-0'
      }`}
    >
      {/* Active lyric caption while Gemini voice is singing */}
      {!collapsed && isSingingLive && activeLyricLine && (
        <div
          aria-live="polite"
          className="mb-2 flex justify-center pointer-events-none"
        >
          <p className="px-4 py-1.5 rounded-xl bg-[#0d0e15]/88 border border-white/10 text-sm font-medium text-amber-100 text-center max-w-[90%]">
            “{activeLyricLine}”
          </p>
        </div>
      )}

      {/* Expandable Song & Lyrics Studio */}
      {!collapsed && (
        <SongDrawer
          open={songDrawerOpen}
          onClose={onToggleSongDrawer}
          style={style}
          voice={voice}
          onVoiceChange={props.onVoiceChange}
          songTitle={songTitle}
          lyrics={props.lyrics}
          onLyricsChange={props.onLyricsChange}
          onSelectPreset={props.onSelectPreset}
          topic={props.topic}
          onTopicChange={props.onTopicChange}
          isWritingLyrics={props.isWritingLyrics}
          onWriteLyrics={props.onWriteLyrics}
          isGeneratingAudio={isGeneratingAudio}
          onSingSong={props.onSingSong}
          errorMessage={props.errorMessage}
        />
      )}

      {/* Collapse / Expand toggle */}
      <div className="flex justify-center mb-2">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Show stage controls' : 'Hide stage controls'}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-stone-200 bg-[#14151e]/95 border border-white/15 hover:border-white/30 hover:text-white transition-colors shadow-lg cursor-pointer whitespace-nowrap ${
            collapsed ? '-translate-y-12' : ''
          }`}
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Unified Horizontal Bottom Control Dock */}
      <section
        aria-label="Stage Performance Controls"
        className="rounded-2xl bg-[#101119]/94 border border-white/12 shadow-2xl px-3.5 py-3 flex flex-col gap-2.5"
      >
        {/* Top Row: Play/Pause, Replay, Song Drawer Trigger, Performance Style, Energy & Backing */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isGeneratingAudio}
              aria-label={isPlaying ? 'Pause performance' : 'Play performance'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-stone-950 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              {isGeneratingAudio ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Loading</span>
                </>
              ) : isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Sing</span>
                </>
              )}
            </button>

            {hasVocalTrack && (
              <button
                type="button"
                onClick={onReplaySong}
                aria-label="Replay Gemini song"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium bg-white/8 text-stone-200 hover:bg-white/14 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Replay</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSongDrawer}
              aria-expanded={songDrawerOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                songDrawerOpen
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-white/6 border-white/12 text-stone-200 hover:border-white/30 hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Songs &amp; Lyrics</span>
            </button>

            <div
              role="group"
              aria-label="Performance style"
              className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/8"
            >
              {STYLE_OPTIONS.map((opt) => {
                const active = style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onStyleChange(opt.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-stone-300 whitespace-nowrap">
              <span>Energy</span>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={intensity}
                onChange={(e) => onIntensityChange(parseFloat(e.target.value))}
                aria-label="Performance energy"
                className="w-20 sm:w-24 accent-amber-400 cursor-pointer"
              />
              <span className="tabular-nums text-stone-400 w-8 text-right">
                {Math.round(intensity * 100)}%
              </span>
            </label>

            <button
              type="button"
              onClick={onToggleBacking}
              aria-pressed={backingEnabled}
              aria-label={backingEnabled ? 'Mute backing chords' : 'Enable backing chords'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                backingEnabled
                  ? 'bg-amber-500/18 border-amber-400/45 text-amber-200'
                  : 'bg-white/5 border-white/10 text-stone-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {backingEnabled ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{backingEnabled ? 'Chords On' : 'Chords Off'}</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Camera Angles & Lighting Moods */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs text-stone-400 whitespace-nowrap shrink-0 mr-0.5">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Camera</span>
            </span>
            <div role="group" aria-label="Camera angles" className="flex flex-wrap items-center gap-1">
              {CAMERA_PRESETS.map((preset) => {
                const active = cameraPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectCamera(preset.id)}
                    aria-pressed={active}
                    className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/15 text-white border border-white/20'
                        : 'text-stone-400 hover:text-stone-200 border border-transparent'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-stone-400 whitespace-nowrap">Lighting</span>
            <div role="group" aria-label="Stage lighting mood" className="flex flex-wrap items-center gap-1">
              {STAGE_MOODS.map((m) => {
                const active = moodId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMood(m.id)}
                    aria-pressed={active}
                    aria-label={`Lighting: ${m.label}`}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/15 text-white border border-white/20'
                        : 'text-stone-400 hover:text-stone-200 border border-transparent'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.swatchHex }}
                    />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
