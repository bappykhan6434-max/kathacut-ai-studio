import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  Download,
  Settings,
  Volume2,
  VolumeX,
  Clapperboard,
  X,
} from 'lucide-react';
import type {
  AISettings,
  AspectRatio,
  AudioClip,
  MediaAsset,
  SelectedItem,
  StickerClip,
  StoryboardScene,
  TextClip,
  VisualClip,
} from './types/editor';
import {
  generateAudioAsset,
  generateImageAsset,
  getDimensionsForAspect,
} from './services/aiService';
import { exportTimelineToMp4, renderFrameToCanvas } from './utils/renderEngine';
import { LeftStudioPanel } from './components/LeftStudioPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { TimelineDock } from './components/TimelineDock';

interface TimelineSnapshot {
  visualClips: VisualClip[];
  textClips: TextClip[];
  stickerClips: StickerClip[];
  audioClips: AudioClip[];
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export function App() {
  const [projectName, setProjectName] = useState('আমার চ্যানেল ভিডিও ১');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [visualClips, setVisualClips] = useState<VisualClip[]>([]);
  const [textClips, setTextClips] = useState<TextClip[]>([]);
  const [stickerClips, setStickerClips] = useState<StickerClip[]>([]);
  const [audioClips, setAudioClips] = useState<AudioClip[]>([]);
  const [undoStack, setUndoStack] = useState<TimelineSnapshot[]>([]);
  const [selected, setSelected] = useState<SelectedItem>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Export modal state
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);

  // API Settings modal state
  const [showSettings, setShowSettings] = useState(false);
  const [aiSettings, setAiSettings] = useState<AISettings>({
    provider: 'demo',
    apiKey: '',
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaCacheRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const audioElPoolRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const pushHistory = useCallback(() => {
    setUndoStack((prev) => [
      ...prev.slice(-24),
      { visualClips, textClips, stickerClips, audioClips },
    ]);
  }, [visualClips, textClips, stickerClips, audioClips]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setVisualClips(last.visualClips);
      setTextClips(last.textClips);
      setStickerClips(last.stickerClips);
      setAudioClips(last.audioClips);
      setSelected(null);
      return prev.slice(0, -1);
    });
  }, []);

  const totalDuration = useMemo(() => {
    let maxEnd = 0;
    visualClips.forEach((c) => (maxEnd = Math.max(maxEnd, c.startTime + c.duration)));
    textClips.forEach((c) => (maxEnd = Math.max(maxEnd, c.startTime + c.duration)));
    stickerClips.forEach((c) => (maxEnd = Math.max(maxEnd, c.startTime + c.duration)));
    audioClips.forEach((c) => (maxEnd = Math.max(maxEnd, c.startTime + c.duration)));
    return Math.max(5, maxEnd);
  }, [visualClips, textClips, stickerClips, audioClips]);

  const currentTimeRef = useRef(0);
  const drawPreviewRef = useRef<(t: number) => void>(() => {});

  // Render preview frame whenever time, clips, or aspectRatio changes
  const drawPreview = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderFrameToCanvas(
        ctx,
        canvas.width,
        canvas.height,
        t,
        visualClips,
        textClips,
        mediaCacheRef.current,
        stickerClips
      );
    },
    [visualClips, textClips, stickerClips]
  );

  useEffect(() => {
    currentTimeRef.current = currentTime;
    drawPreviewRef.current = drawPreview;
  }, [currentTime, drawPreview]);

  // Cache media elements for fast canvas rendering
  useEffect(() => {
    assets.forEach((asset) => {
      if (asset.type === 'image' && !mediaCacheRef.current.has(asset.id)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => drawPreviewRef.current(currentTimeRef.current);
        img.src = asset.url;
        mediaCacheRef.current.set(asset.id, img);
      } else if (asset.type === 'video' && !mediaCacheRef.current.has(asset.id)) {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.src = asset.url;
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadeddata = () => drawPreviewRef.current(currentTimeRef.current);
        mediaCacheRef.current.set(asset.id, vid);
      } else if (asset.type === 'audio' && !audioElPoolRef.current.has(asset.id)) {
        const aud = new Audio(asset.url);
        aud.preload = 'auto';
        audioElPoolRef.current.set(asset.id, aud);
      }
    });
  }, [assets]);

  const previewDims = useMemo(() => getDimensionsForAspect(aspectRatio, 0.55), [aspectRatio]);

  useEffect(() => {
    drawPreview(currentTime);
  }, [currentTime, drawPreview, previewDims]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      audioElPoolRef.current.forEach((aud) => aud.pause());
      mediaCacheRef.current.forEach((el) => {
        if (el instanceof HTMLVideoElement) el.pause();
      });
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }

        // Sync video elements (grouped by assetId so split clips don't fight)
        const activeVideoByAsset = new Map<string, VisualClip>();
        visualClips.forEach((vc) => {
          if (vc.type === 'video' && next >= vc.startTime && next < vc.startTime + vc.duration) {
            activeVideoByAsset.set(vc.assetId, vc);
          }
        });
        mediaCacheRef.current.forEach((el, assetId) => {
          if (!(el instanceof HTMLVideoElement)) return;
          const vc = activeVideoByAsset.get(assetId);
          if (vc) {
            const speed = vc.speed ?? 1;
            if (el.playbackRate !== speed) el.playbackRate = speed;
            const target = (next - vc.startTime) * speed + vc.trimStart;
            if (Math.abs(el.currentTime - target) > 0.25) {
              el.currentTime = target;
            }
            if (el.paused) el.play().catch(() => {});
          } else if (!el.paused) {
            el.pause();
          }
        });

        // Sync audio elements (grouped by assetId so split clips don't fight)
        const activeAudioByAsset = new Map<string, AudioClip>();
        audioClips.forEach((ac) => {
          if (!isMuted && !ac.muted && next >= ac.startTime && next < ac.startTime + ac.duration) {
            activeAudioByAsset.set(ac.assetId, ac);
          }
        });
        audioElPoolRef.current.forEach((aud, assetId) => {
          const ac = activeAudioByAsset.get(assetId);
          if (ac) {
            aud.volume = Math.min(1, ac.volume);
            const target = next - ac.startTime + ac.trimStart;
            if (Math.abs(aud.currentTime - target) > 0.3) {
              aud.currentTime = target;
            }
            if (aud.paused) aud.play().catch(() => {});
          } else if (!aud.paused) {
            aud.pause();
          }
        });

        return next;
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration, visualClips, audioClips, isMuted]);

  const handleAddAsset = (asset: MediaAsset) => {
    setAssets((prev) => [asset, ...prev]);
  };

  const handleAddVisualToTimeline = (asset: MediaAsset) => {
    if (asset.type === 'audio') return;
    pushHistory();
    const endOfVisuals = visualClips.reduce(
      (max, c) => Math.max(max, c.startTime + c.duration),
      0
    );
    const clip: VisualClip = {
      id: crypto.randomUUID(),
      assetId: asset.id,
      name: asset.name,
      type: asset.type,
      startTime: endOfVisuals,
      duration: asset.duration,
      trimStart: 0,
      scale: 1,
      opacity: 1,
      motion: asset.type === 'image' ? 'zoom-in' : 'static',
      filter: 'none',
      transitionIn: 'fade',
    };
    setVisualClips((prev) => [...prev, clip]);
    setSelected({ track: 'visual', id: clip.id });
  };

  const handleAddAudioToTimeline = (asset: MediaAsset) => {
    pushHistory();
    const endOfAudio = audioClips.reduce(
      (max, c) => Math.max(max, c.startTime + c.duration),
      0
    );
    const clip: AudioClip = {
      id: crypto.randomUUID(),
      assetId: asset.id,
      name: asset.name,
      startTime: endOfAudio,
      duration: asset.duration,
      trimStart: 0,
      volume: 1,
      fadeIn: 0.5,
      fadeOut: 0.8,
      muted: false,
    };
    setAudioClips((prev) => [...prev, clip]);
    setSelected({ track: 'audio', id: clip.id });
  };

  const handleAddTextToTimeline = (
    text: string,
    position: 'top' | 'center' | 'bottom' = 'bottom'
  ) => {
    pushHistory();
    const clip: TextClip = {
      id: crypto.randomUUID(),
      text,
      startTime: currentTime,
      duration: 3.5,
      fontSize: 34,
      color: '#ffffff',
      bgColor: 'rgba(0, 0, 0, 0.65)',
      position,
      animation: 'pop',
    };
    setTextClips((prev) => [...prev, clip]);
    setSelected({ track: 'text', id: clip.id });
  };

  const handleAutoBuildStoryboard = async (
    scenes: StoryboardScene[],
    musicMood: string
  ) => {
    const styles = ['cinematic', 'nature', 'sunset', 'tech'];
    const newAssets: MediaAsset[] = [];
    const newVisuals: VisualClip[] = [];
    const newTexts: TextClip[] = [];

    let cursor = 0;
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const imgAsset = await generateImageAsset(
        sc.visualPrompt,
        styles[i % styles.length],
        aspectRatio
      );
      newAssets.push(imgAsset);

      newVisuals.push({
        id: crypto.randomUUID(),
        assetId: imgAsset.id,
        name: sc.title,
        type: 'image',
        startTime: cursor,
        duration: sc.duration,
        trimStart: 0,
        scale: 1,
        opacity: 1,
        motion: sc.motion,
        filter: 'none',
        transitionIn: 'fade',
      });

      newTexts.push({
        id: crypto.randomUUID(),
        text: sc.narration,
        startTime: cursor + 0.2,
        duration: Math.max(1.5, sc.duration - 0.4),
        fontSize: 32,
        color: '#ffffff',
        bgColor: 'rgba(0, 0, 0, 0.68)',
        position: 'bottom',
        animation: 'fade',
      });

      cursor += sc.duration;
    }

    const musicAsset = await generateAudioAsset({
      mode: 'music',
      prompt: 'Storyboard Soundtrack',
      mood: musicMood,
      duration: Math.ceil(cursor),
    });
    newAssets.push(musicAsset);

    const musicClip: AudioClip = {
      id: crypto.randomUUID(),
      assetId: musicAsset.id,
      name: musicAsset.name,
      startTime: 0,
      duration: cursor,
      trimStart: 0,
      volume: 0.85,
      fadeIn: 0.8,
      fadeOut: 1.2,
      muted: false,
    };

    pushHistory();
    setAssets((prev) => [...newAssets, ...prev]);
    setVisualClips(newVisuals);
    setTextClips(newTexts);
    setAudioClips([musicClip]);
    setCurrentTime(0);
    setSelected(null);
  };

  const handleAddStickerToTimeline = (emoji: string, label: string) => {
    pushHistory();
    const clip: StickerClip = {
      id: crypto.randomUUID(),
      emoji,
      label,
      startTime: currentTime,
      duration: 3.5,
      x: 0.85,
      y: 0.18,
      size: 56,
      animation: 'bounce',
    };
    setStickerClips((prev) => [...prev, clip]);
    setSelected({ track: 'sticker', id: clip.id });
  };

  const handleUpdateVisual = (id: string, patch: Partial<VisualClip>) => {
    setVisualClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const handleUpdateText = (id: string, patch: Partial<TextClip>) => {
    setTextClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const handleUpdateSticker = (id: string, patch: Partial<StickerClip>) => {
    setStickerClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const handleUpdateAudio = (id: string, patch: Partial<AudioClip>) => {
    setAudioClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleSplitSelected = useCallback(() => {
    if (!selected) return;
    pushHistory();
    if (selected.track === 'visual') {
      const clip = visualClips.find((c) => c.id === selected.id);
      if (!clip || currentTime <= clip.startTime + 0.2 || currentTime >= clip.startTime + clip.duration - 0.2) return;
      const leftDur = currentTime - clip.startTime;
      const rightDur = clip.duration - leftDur;
      const rightClip: VisualClip = {
        ...clip,
        id: crypto.randomUUID(),
        startTime: currentTime,
        duration: rightDur,
        trimStart: clip.trimStart + leftDur,
        transitionIn: 'none',
      };
      setVisualClips((prev) =>
        prev.flatMap((c) => (c.id === clip.id ? [{ ...c, duration: leftDur }, rightClip] : [c]))
      );
    } else if (selected.track === 'text') {
      const clip = textClips.find((c) => c.id === selected.id);
      if (!clip || currentTime <= clip.startTime + 0.2 || currentTime >= clip.startTime + clip.duration - 0.2) return;
      const leftDur = currentTime - clip.startTime;
      const rightClip: TextClip = {
        ...clip,
        id: crypto.randomUUID(),
        startTime: currentTime,
        duration: clip.duration - leftDur,
      };
      setTextClips((prev) =>
        prev.flatMap((c) => (c.id === clip.id ? [{ ...c, duration: leftDur }, rightClip] : [c]))
      );
    } else if (selected.track === 'sticker') {
      const clip = stickerClips.find((c) => c.id === selected.id);
      if (!clip || currentTime <= clip.startTime + 0.2 || currentTime >= clip.startTime + clip.duration - 0.2) return;
      const leftDur = currentTime - clip.startTime;
      const rightClip: StickerClip = {
        ...clip,
        id: crypto.randomUUID(),
        startTime: currentTime,
        duration: clip.duration - leftDur,
      };
      setStickerClips((prev) =>
        prev.flatMap((c) => (c.id === clip.id ? [{ ...c, duration: leftDur }, rightClip] : [c]))
      );
    } else if (selected.track === 'audio') {
      const clip = audioClips.find((c) => c.id === selected.id);
      if (!clip || currentTime <= clip.startTime + 0.2 || currentTime >= clip.startTime + clip.duration - 0.2) return;
      const leftDur = currentTime - clip.startTime;
      const rightClip: AudioClip = {
        ...clip,
        id: crypto.randomUUID(),
        startTime: currentTime,
        duration: clip.duration - leftDur,
        trimStart: clip.trimStart + leftDur,
      };
      setAudioClips((prev) =>
        prev.flatMap((c) => (c.id === clip.id ? [{ ...c, duration: leftDur }, rightClip] : [c]))
      );
    }
  }, [selected, visualClips, textClips, stickerClips, audioClips, currentTime, pushHistory]);

  const handleDuplicateSelected = () => {
    if (!selected) return;
    pushHistory();
    if (selected.track === 'visual') {
      const c = visualClips.find((x) => x.id === selected.id);
      if (c) {
        const copy = { ...c, id: crypto.randomUUID(), startTime: c.startTime + c.duration };
        setVisualClips((prev) => [...prev, copy]);
      }
    } else if (selected.track === 'text') {
      const c = textClips.find((x) => x.id === selected.id);
      if (c) {
        const copy = { ...c, id: crypto.randomUUID(), startTime: c.startTime + c.duration };
        setTextClips((prev) => [...prev, copy]);
      }
    } else if (selected.track === 'sticker') {
      const c = stickerClips.find((x) => x.id === selected.id);
      if (c) {
        const copy = { ...c, id: crypto.randomUUID(), startTime: c.startTime + c.duration };
        setStickerClips((prev) => [...prev, copy]);
      }
    } else if (selected.track === 'audio') {
      const c = audioClips.find((x) => x.id === selected.id);
      if (c) {
        const copy = { ...c, id: crypto.randomUUID(), startTime: c.startTime + c.duration };
        setAudioClips((prev) => [...prev, copy]);
      }
    }
  };

  const handleDeleteSelected = useCallback(() => {
    if (!selected) return;
    pushHistory();
    if (selected.track === 'visual') {
      setVisualClips((prev) => prev.filter((c) => c.id !== selected.id));
    } else if (selected.track === 'text') {
      setTextClips((prev) => prev.filter((c) => c.id !== selected.id));
    } else if (selected.track === 'sticker') {
      setStickerClips((prev) => prev.filter((c) => c.id !== selected.id));
    } else if (selected.track === 'audio') {
      setAudioClips((prev) => prev.filter((c) => c.id !== selected.id));
    }
    setSelected(null);
  }, [selected, pushHistory]);

  // Keyboard shortcuts: Space (Play/Pause), S (Split), Del/Backspace (Delete), Ctrl+Z (Undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleSplitSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleSplitSelected, handleDeleteSelected]);

  const handleExportMp4 = async () => {
    setIsPlaying(false);
    setExporting(true);
    setExportPct(0);
    setExportStatus('প্রস্তুত হচ্ছে...');
    setExportError(null);

    try {
      const dims = getDimensionsForAspect(aspectRatio, 0.75);
      const mp4Blob = await exportTimelineToMp4({
        width: dims.width,
        height: dims.height,
        fps: 24,
        totalDuration,
        filename: `${projectName.trim() || 'kathacut-video'}.mp4`,
        visualClips,
        textClips,
        stickerClips,
        audioClips,
        assets,
        mediaCache: mediaCacheRef.current,
        onProgress: (pct, status) => {
          setExportPct(pct);
          setExportStatus(status);
        },
      });

      const url = URL.createObjectURL(mp4Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName.trim() || 'kathacut-video'}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  return (
    <div className="studio-shell">
      {/* Header */}
      <header className="studio-header">
        <div className="brand-group">
          <div className="brand-logo">
            <Clapperboard size={17} />
          </div>
          <input
            aria-label="Project Name"
            className="project-title-input"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
          />
        </div>

        <div className="header-controls">
          <div className="aspect-pill-group" role="group" aria-label="Aspect Ratio">
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                className={`aspect-pill ${aspectRatio === ratio ? 'active' : ''}`}
                onClick={() => setAspectRatio(ratio)}
              >
                {ratio === '16:9' ? '16:9 YouTube' : ratio === '9:16' ? '9:16 Reels' : '1:1 Square'}
              </button>
            ))}
          </div>

          <button
            id="btn-api-settings"
            className="btn-secondary"
            onClick={() => setShowSettings(true)}
          >
            <Settings size={14} /> AI API সেটিংস
          </button>

          <button
            id="btn-export-mp4"
            className="btn-primary"
            disabled={visualClips.length === 0 && textClips.length === 0}
            onClick={handleExportMp4}
          >
            <Download size={14} /> Export MP4
          </button>
        </div>
      </header>

      {/* Main 3-column Studio */}
      <main className="studio-main">
        <LeftStudioPanel
          assets={assets}
          aspectRatio={aspectRatio}
          onAddAsset={handleAddAsset}
          onAddVisualToTimeline={handleAddVisualToTimeline}
          onAddAudioToTimeline={handleAddAudioToTimeline}
          onAddTextToTimeline={handleAddTextToTimeline}
          onAddStickerToTimeline={handleAddStickerToTimeline}
          onAutoBuildStoryboard={handleAutoBuildStoryboard}
        />

        {/* Center Preview */}
        <section className="preview-stage" aria-label="Video Preview">
          <div className="preview-canvas-wrap">
            <canvas
              ref={canvasRef}
              width={previewDims.width}
              height={previewDims.height}
              className="preview-canvas"
            />
          </div>

          <div className="preview-transport">
            <div className="timecode">
              <strong>{formatTime(currentTime)}</strong> / {formatTime(totalDuration)}
            </div>

            <div className="transport-center">
              <button
                className="tool-icon-btn"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                title="শুরুতে যান"
              >
                <SkipBack size={14} />
              </button>
              <button
                id="btn-play-pause"
                className="play-btn"
                onClick={() => setIsPlaying((p) => !p)}
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
              </button>
            </div>

            <button
              className="tool-icon-btn"
              onClick={() => setIsMuted((m) => !m)}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        </section>

        <InspectorPanel
          selected={selected}
          visualClips={visualClips}
          textClips={textClips}
          stickerClips={stickerClips}
          audioClips={audioClips}
          onUpdateVisual={handleUpdateVisual}
          onUpdateText={handleUpdateText}
          onUpdateSticker={handleUpdateSticker}
          onUpdateAudio={handleUpdateAudio}
          onSplitSelected={handleSplitSelected}
          onDeleteSelected={handleDeleteSelected}
        />
      </main>

      {/* Bottom Timeline */}
      <TimelineDock
        currentTime={currentTime}
        totalDuration={totalDuration}
        visualClips={visualClips}
        textClips={textClips}
        stickerClips={stickerClips}
        audioClips={audioClips}
        assets={assets}
        selected={selected}
        canUndo={undoStack.length > 0}
        onUndo={handleUndo}
        onCommitHistory={pushHistory}
        onSeek={(t) => {
          const clamped = Math.max(0, Math.min(totalDuration, t));
          setIsPlaying(false);
          setCurrentTime(clamped);
          visualClips.forEach((vc) => {
            if (vc.type === 'video' && clamped >= vc.startTime && clamped < vc.startTime + vc.duration) {
              const el = mediaCacheRef.current.get(vc.assetId);
              if (el instanceof HTMLVideoElement) {
                el.currentTime = (clamped - vc.startTime) * (vc.speed ?? 1) + vc.trimStart;
              }
            }
          });
        }}
        onSelect={setSelected}
        onUpdateVisual={handleUpdateVisual}
        onUpdateText={handleUpdateText}
        onUpdateSticker={handleUpdateSticker}
        onUpdateAudio={handleUpdateAudio}
        onSplit={handleSplitSelected}
        onDuplicate={handleDuplicateSelected}
        onDelete={handleDeleteSelected}
      />

      {/* Export Modal */}
      {exporting && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-heading">
              <span>MP4 ভিডিও এক্সপোর্ট</span>
              {(exportPct === 100 || exportError) && (
                <button onClick={() => setExporting(false)}>
                  <X size={16} />
                </button>
              )}
            </div>

            {exportError ? (
              <div style={{ color: 'var(--danger)', fontSize: 12 }}>{exportError}</div>
            ) : (
              <>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${exportPct}%` }} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>{exportStatus}</span>
                  <strong>{exportPct}%</strong>
                </div>
              </>
            )}

            {(exportPct === 100 || exportError) && (
              <button
                className="btn-primary"
                style={{ justifyContent: 'center' }}
                onClick={() => setExporting(false)}
              >
                সম্পন্ন (Close)
              </button>
            )}
          </div>
        </div>
      )}

      {/* AI API Settings Modal */}
      {showSettings && (
        <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-heading">
              <span>AI Provider & API Key সেটিংস</span>
              <button onClick={() => setShowSettings(false)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              বর্তমানে বিল্ট-ইন Demo Studio জেনারেটর চালু আছে। ভবিষ্যতে আপনি চাইলে এখানে Gemini, OpenAI বা ElevenLabs-এর API Key বসিয়ে রিয়েল AI মডেল যুক্ত করতে পারবেন।
            </p>
            <div>
              <label className="field-label">AI Provider</label>
              <select
                value={aiSettings.provider}
                onChange={(e) =>
                  setAiSettings((s) => ({
                    ...s,
                    provider: e.target.value as AISettings['provider'],
                  }))
                }
                style={{ width: '100%', padding: '7px 10px' }}
              >
                <option value="demo">Built-in Demo Studio (ফ্রি / অফলাইন রেডি)</option>
                <option value="gemini">Google Gemini / Imagen / Veo (API Key)</option>
                <option value="openai">OpenAI DALL-E / TTS (API Key)</option>
              </select>
            </div>
            {aiSettings.provider !== 'demo' && (
              <div>
                <label className="field-label">API Key</label>
                <input
                  type="password"
                  placeholder="sk-... বা AIza..."
                  value={aiSettings.apiKey}
                  onChange={(e) => setAiSettings((s) => ({ ...s, apiKey: e.target.value }))}
                  style={{ width: '100%', padding: '7px 10px' }}
                />
              </div>
            )}
            <button
              className="btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={() => setShowSettings(false)}
            >
              সেভ করুন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
