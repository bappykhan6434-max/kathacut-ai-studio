import React, { useRef, useState } from 'react';
import {
  Scissors,
  Trash2,
  Copy,
  ZoomIn,
  ZoomOut,
  Film,
  Type,
  Music,
  Smile,
  Undo2,
  Magnet,
} from 'lucide-react';
import type {
  AudioClip,
  MediaAsset,
  SelectedItem,
  StickerClip,
  TextClip,
  VisualClip,
} from '../types/editor';

interface TimelineDockProps {
  currentTime: number;
  totalDuration: number;
  visualClips: VisualClip[];
  textClips: TextClip[];
  stickerClips: StickerClip[];
  audioClips: AudioClip[];
  assets: MediaAsset[];
  selected: SelectedItem;
  canUndo: boolean;
  onUndo: () => void;
  onCommitHistory: () => void;
  onSeek: (time: number) => void;
  onSelect: (sel: SelectedItem) => void;
  onUpdateVisual: (id: string, patch: Partial<VisualClip>) => void;
  onUpdateText: (id: string, patch: Partial<TextClip>) => void;
  onUpdateSticker: (id: string, patch: Partial<StickerClip>) => void;
  onUpdateAudio: (id: string, patch: Partial<AudioClip>) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export const TimelineDock: React.FC<TimelineDockProps> = ({
  currentTime,
  totalDuration,
  visualClips,
  textClips,
  stickerClips,
  audioClips,
  assets,
  selected,
  canUndo,
  onUndo,
  onCommitHistory,
  onSeek,
  onSelect,
  onUpdateVisual,
  onUpdateText,
  onUpdateSticker,
  onUpdateAudio,
  onSplit,
  onDuplicate,
  onDelete,
}) => {
  const [pxPerSec, setPxPerSec] = useState(54);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const timelineSeconds = Math.max(25, Math.ceil(totalDuration + 8));
  const timelineWidth = timelineSeconds * pxPerSec;

  const snapPoints = [
    0,
    currentTime,
    ...visualClips.flatMap((c) => [c.startTime, c.startTime + c.duration]),
    ...textClips.flatMap((c) => [c.startTime, c.startTime + c.duration]),
    ...stickerClips.flatMap((c) => [c.startTime, c.startTime + c.duration]),
    ...audioClips.flatMap((c) => [c.startTime, c.startTime + c.duration]),
  ];

  const maybeSnap = (rawTime: number): number => {
    if (!snapEnabled) return Math.max(0, Math.round(rawTime * 10) / 10);
    let best = rawTime;
    let bestDist = 0.22;
    for (const pt of snapPoints) {
      const d = Math.abs(rawTime - pt);
      if (d < bestDist) {
        bestDist = d;
        best = pt;
      }
    }
    return Math.max(0, Math.round(best * 10) / 10);
  };

  const handleRulerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const updateFromClientX = (clientX: number) => {
      const x = Math.max(0, clientX - rect.left);
      onSeek(x / pxPerSec);
    };
    updateFromClientX(e.clientX);

    const onMove = (ev: MouseEvent) => updateFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startDragClip = (
    e: React.MouseEvent,
    track: 'visual' | 'text' | 'sticker' | 'audio',
    id: string,
    origStart: number,
    origDur: number,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    onSelect({ track, id });
    onCommitHistory();
    const startX = e.clientX;

    const onMove = (ev: MouseEvent) => {
      const dxSec = (ev.clientX - startX) / pxPerSec;
      if (mode === 'move') {
        const nextStart = maybeSnap(origStart + dxSec);
        if (track === 'visual') onUpdateVisual(id, { startTime: nextStart });
        if (track === 'text') onUpdateText(id, { startTime: nextStart });
        if (track === 'sticker') onUpdateSticker(id, { startTime: nextStart });
        if (track === 'audio') onUpdateAudio(id, { startTime: nextStart });
      } else {
        const nextDur = Math.max(0.5, Math.round((origDur + dxSec) * 10) / 10);
        if (track === 'visual') onUpdateVisual(id, { duration: nextDur });
        if (track === 'text') onUpdateText(id, { duration: nextDur });
        if (track === 'sticker') onUpdateSticker(id, { duration: nextDur });
        if (track === 'audio') onUpdateAudio(id, { duration: nextDur });
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const ticks = Array.from({ length: timelineSeconds + 1 }, (_, i) => i);

  return (
    <section className="timeline-dock" aria-label="Timeline Editor">
      <div className="timeline-toolbar">
        <div className="timeline-tools-left">
          <button
            id="btn-undo"
            className="tool-icon-btn"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={13} /> Undo
          </button>
          <button
            id="btn-split-clip"
            className="tool-icon-btn"
            disabled={!selected}
            onClick={onSplit}
            title="প্লেহেড বরাবর কাটুন (S)"
          >
            <Scissors size={13} /> Split
          </button>
          <button
            className="tool-icon-btn"
            disabled={!selected}
            onClick={onDuplicate}
            title="ক্লিপ ডুপ্লিকেট করুন"
          >
            <Copy size={13} /> Duplicate
          </button>
          <button
            className="tool-icon-btn"
            disabled={!selected}
            onClick={onDelete}
            style={{ color: selected ? 'var(--danger)' : undefined }}
            title="ক্লিপ মুছুন (Del)"
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>

        <div className="timeline-tools-right">
          <button
            id="btn-snap-toggle"
            className="tool-icon-btn"
            onClick={() => setSnapEnabled((s) => !s)}
            style={{
              borderColor: snapEnabled ? 'var(--accent)' : undefined,
              color: snapEnabled ? 'var(--accent)' : undefined,
            }}
            title="ম্যাগনেটিক স্ন্যাপ চালু/বন্ধ"
          >
            <Magnet size={13} /> Snap
          </button>
          <button
            className="tool-icon-btn"
            onClick={() => setPxPerSec((p) => Math.max(24, p - 10))}
            title="Zoom Out"
          >
            <ZoomOut size={13} />
          </button>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 38, textAlign: 'center' }}>
            {pxPerSec}px/s
          </span>
          <button
            className="tool-icon-btn"
            onClick={() => setPxPerSec((p) => Math.min(120, p + 10))}
            title="Zoom In"
          >
            <ZoomIn size={13} />
          </button>
        </div>
      </div>

      <div className="timeline-body">
        <div className="track-headers">
          <div className="track-header-ruler" />
          <div className="track-header-item">
            <Film size={13} color="var(--accent)" />
            <span>ভিডিও/ইমেজ</span>
          </div>
          <div className="track-header-item">
            <Type size={13} color="var(--amber)" />
            <span>টেক্সট</span>
          </div>
          <div className="track-header-item">
            <Smile size={13} color="#a78bfa" />
            <span>স্টিকার</span>
          </div>
          <div className="track-header-item">
            <Music size={13} color="var(--emerald)" />
            <span>অডিও</span>
          </div>
        </div>

        <div className="timeline-scroll" ref={scrollRef} onClick={() => onSelect(null)}>
          <div style={{ width: timelineWidth, position: 'relative', minHeight: '100%' }}>
            {/* Time Ruler */}
            <div className="timeline-ruler" onMouseDown={handleRulerMouseDown}>
              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="ruler-tick"
                  style={{ left: sec * pxPerSec }}
                >
                  {sec % 2 === 0 ? `${sec}s` : ''}
                </div>
              ))}
            </div>

            {/* Track 1: Visual */}
            <div className="track-lane">
              {visualClips.map((clip) => {
                const isSel = selected?.track === 'visual' && selected.id === clip.id;
                const asset = assets.find((a) => a.id === clip.assetId);
                return (
                  <div
                    key={clip.id}
                    className={`clip-block visual ${isSel ? 'selected' : ''}`}
                    style={{
                      left: clip.startTime * pxPerSec,
                      width: Math.max(24, clip.duration * pxPerSec),
                    }}
                    onMouseDown={(e) =>
                      startDragClip(e, 'visual', clip.id, clip.startTime, clip.duration, 'move')
                    }
                    onClick={(e) => e.stopPropagation()}
                  >
                    {asset?.thumbnail && (
                      <img
                        src={asset.thumbnail}
                        alt=""
                        style={{
                          width: 24,
                          height: 24,
                          objectFit: 'cover',
                          borderRadius: 4,
                          marginRight: 6,
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {clip.name}
                    </span>
                    <div
                      className="clip-resize-handle"
                      onMouseDown={(e) =>
                        startDragClip(
                          e,
                          'visual',
                          clip.id,
                          clip.startTime,
                          clip.duration,
                          'resize'
                        )
                      }
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 2: Text */}
            <div className="track-lane">
              {textClips.map((clip) => {
                const isSel = selected?.track === 'text' && selected.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    className={`clip-block text ${isSel ? 'selected' : ''}`}
                    style={{
                      left: clip.startTime * pxPerSec,
                      width: Math.max(24, clip.duration * pxPerSec),
                    }}
                    onMouseDown={(e) =>
                      startDragClip(e, 'text', clip.id, clip.startTime, clip.duration, 'move')
                    }
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      T: {clip.text}
                    </span>
                    <div
                      className="clip-resize-handle"
                      onMouseDown={(e) =>
                        startDragClip(e, 'text', clip.id, clip.startTime, clip.duration, 'resize')
                      }
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 3: Stickers */}
            <div className="track-lane">
              {stickerClips.map((clip) => {
                const isSel = selected?.track === 'sticker' && selected.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    className={`clip-block sticker ${isSel ? 'selected' : ''}`}
                    style={{
                      left: clip.startTime * pxPerSec,
                      width: Math.max(24, clip.duration * pxPerSec),
                    }}
                    onMouseDown={(e) =>
                      startDragClip(e, 'sticker', clip.id, clip.startTime, clip.duration, 'move')
                    }
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {clip.emoji} {clip.label}
                    </span>
                    <div
                      className="clip-resize-handle"
                      onMouseDown={(e) =>
                        startDragClip(
                          e,
                          'sticker',
                          clip.id,
                          clip.startTime,
                          clip.duration,
                          'resize'
                        )
                      }
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 4: Audio */}
            <div className="track-lane">
              {audioClips.map((clip) => {
                const isSel = selected?.track === 'audio' && selected.id === clip.id;
                const asset = assets.find((a) => a.id === clip.assetId);
                return (
                  <div
                    key={clip.id}
                    className={`clip-block audio ${isSel ? 'selected' : ''}`}
                    style={{
                      left: clip.startTime * pxPerSec,
                      width: Math.max(30, clip.duration * pxPerSec),
                      opacity: clip.muted ? 0.45 : 1,
                      gap: 6,
                    }}
                    onMouseDown={(e) =>
                      startDragClip(e, 'audio', clip.id, clip.startTime, clip.duration, 'move')
                    }
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 90,
                        flexShrink: 0,
                      }}
                    >
                      {clip.name}
                    </span>
                    {asset?.waveform && (
                      <div className="waveform-bars">
                        {asset.waveform.slice(0, 32).map((pk, idx) => (
                          <div
                            key={idx}
                            className="waveform-bar"
                            style={{ height: `${Math.round(pk * 100)}%` }}
                          />
                        ))}
                      </div>
                    )}
                    <div
                      className="clip-resize-handle"
                      onMouseDown={(e) =>
                        startDragClip(e, 'audio', clip.id, clip.startTime, clip.duration, 'resize')
                      }
                    />
                  </div>
                );
              })}
            </div>

            {/* Playhead */}
            <div className="playhead-line" style={{ left: currentTime * pxPerSec }}>
              <div className="playhead-head" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
