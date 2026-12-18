import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { StageViewport } from './components/StageViewport';
import { ProceduralStageAudio } from './audio/vocalSynth';
import {
  getActiveLyricLine,
  getDefaultSongForStyle,
  type GeminiVoiceId,
  type PresetSong,
} from './scene/songs';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type PerformanceStyle,
  type StageMoodId,
} from './scene/types';

export default function App() {
  const initialSong = getDefaultSongForStyle('soul');

  const [style, setStyle] = useState<PerformanceStyle>('soul');
  const [intensity, setIntensity] = useState(0.8);
  const [isPlaying, setIsPlaying] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('front');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [moodId, setMoodId] = useState<StageMoodId>('amber');
  const [backingEnabled, setBackingEnabled] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Gemini TTS song studio state
  const [songDrawerOpen, setSongDrawerOpen] = useState(false);
  const [songTitle, setSongTitle] = useState(initialSong.title);
  const [lyrics, setLyrics] = useState(initialSong.lyrics);
  const [voice, setVoice] = useState<GeminiVoiceId>(initialSong.defaultVoice);
  const [topic, setTopic] = useState('');
  const [isWritingLyrics, setIsWritingLyrics] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [hasVocalTrack, setHasVocalTrack] = useState(false);
  const [isSingingLive, setIsSingingLive] = useState(false);
  const [activeLyricLine, setActiveLyricLine] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const audioRef = useRef<ProceduralStageAudio | null>(null);

  useEffect(() => {
    const player = new ProceduralStageAudio();
    player.setOnVocalEnded(() => {
      setIsSingingLive(false);
      setIsPlaying(false);
      setActiveLyricLine('');
    });
    audioRef.current = player;
    return () => {
      player.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    setCameraPreset(id);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleStyleChange = useCallback((nextStyle: PerformanceStyle) => {
    setStyle(nextStyle);
    audioRef.current?.setStyle(nextStyle);
    const matching = getDefaultSongForStyle(nextStyle);
    setSongTitle(matching.title);
    setLyrics(matching.lyrics);
    setVoice(matching.defaultVoice);
  }, []);

  const handleSelectPreset = useCallback((song: PresetSong) => {
    setSongTitle(song.title);
    setStyle(song.style);
    setVoice(song.defaultVoice);
    setLyrics(song.lyrics);
    setErrorMessage(null);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      const player = audioRef.current;
      if (player?.hasVocalTrack()) {
        if (next) {
          const resumed = player.resumeVocal();
          setIsSingingLive(resumed);
        } else {
          player.pauseVocal();
          setIsSingingLive(false);
        }
      }
      return next;
    });
  }, []);

  const handleReplaySong = useCallback(() => {
    const player = audioRef.current;
    if (player?.replayVocal()) {
      setIsPlaying(true);
      setIsSingingLive(true);
    }
  }, []);

  const handleWriteLyrics = useCallback(async () => {
    const trimmed = topic.trim();
    if (!trimmed) return;
    setIsWritingLyrics(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/lyrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: trimmed, style }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not write lyrics.');
      }
      setLyrics(data.lyrics);
      setSongTitle(trimmed);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not write lyrics.');
    } finally {
      setIsWritingLyrics(false);
    }
  }, [topic, style]);

  const handleSingSong = useCallback(async () => {
    const trimmedLyrics = lyrics.trim();
    if (!trimmedLyrics) return;
    setIsGeneratingAudio(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/sing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lyrics: trimmedLyrics, style, voice }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate Gemini singing audio.');
      }
      const player = audioRef.current;
      if (!player) throw new Error('Audio engine is not ready.');
      await player.playVocalBase64(data.audioBase64, style);
      setHasVocalTrack(true);
      setIsSingingLive(true);
      setIsPlaying(true);
      setActiveLyricLine(getActiveLyricLine(trimmedLyrics, 0));
      setSongDrawerOpen(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not generate Gemini singing audio.',
      );
    } finally {
      setIsGeneratingAudio(false);
    }
  }, [lyrics, style, voice]);

  const handleVocalProgress = useCallback(
    (ratio: number, singingNow: boolean) => {
      setIsSingingLive((prev) => (prev === singingNow ? prev : singingNow));
      if (singingNow) {
        const line = getActiveLyricLine(lyrics, ratio);
        setActiveLyricLine((prev) => (prev === line ? prev : line));
      }
    },
    [lyrics],
  );

  // Semantic state attributes on body
  useEffect(() => {
    document.body.dataset.style = style;
    document.body.dataset.playing = String(isPlaying);
    document.body.dataset.camera = cameraPreset;
    document.body.dataset.mood = moodId;
    document.body.dataset.dock = dockCollapsed ? 'collapsed' : 'expanded';
    document.body.dataset.singingLive = String(isSingingLive);
  }, [style, isPlaying, cameraPreset, moodId, dockCollapsed, isSingingLive]);

  // Keyboard shortcuts: Space (play/pause), H (hide/show dock), 1-4 (camera angles)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key >= '1' && e.key <= '4') {
        const preset = CAMERA_PRESETS[Number(e.key) - 1];
        if (preset) {
          handleSelectCamera(preset.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectCamera, handleTogglePlay]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#09090d]">
      <StageViewport
        style={style}
        intensity={intensity}
        isPlaying={isPlaying}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        moodId={moodId}
        backingEnabled={backingEnabled}
        audioRef={audioRef}
        onVocalProgress={handleVocalProgress}
      />

      <header className="pointer-events-none fixed top-4 left-5 z-10 flex flex-col gap-0.5">
        <h1 className="font-display text-lg font-semibold tracking-tight text-stone-100">
          Stage Spotlight
        </h1>
        <p className="text-xs text-stone-400">
          {songTitle} · {voice} · Drag to orbit · Scroll to zoom
        </p>
      </header>

      <ControlDock
        style={style}
        onStyleChange={handleStyleChange}
        intensity={intensity}
        onIntensityChange={setIntensity}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        cameraPreset={cameraPreset}
        onSelectCamera={handleSelectCamera}
        moodId={moodId}
        onSelectMood={setMoodId}
        backingEnabled={backingEnabled}
        onToggleBacking={() => setBackingEnabled((b) => !b)}
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((c) => !c)}
        songDrawerOpen={songDrawerOpen}
        onToggleSongDrawer={() => setSongDrawerOpen((o) => !o)}
        voice={voice}
        onVoiceChange={setVoice}
        songTitle={songTitle}
        lyrics={lyrics}
        onLyricsChange={setLyrics}
        onSelectPreset={handleSelectPreset}
        topic={topic}
        onTopicChange={setTopic}
        isWritingLyrics={isWritingLyrics}
        onWriteLyrics={handleWriteLyrics}
        isGeneratingAudio={isGeneratingAudio}
        onSingSong={handleSingSong}
        hasVocalTrack={hasVocalTrack}
        isSingingLive={isSingingLive}
        activeLyricLine={activeLyricLine}
        onReplaySong={handleReplaySong}
        errorMessage={errorMessage}
      />
    </main>
  );
}
