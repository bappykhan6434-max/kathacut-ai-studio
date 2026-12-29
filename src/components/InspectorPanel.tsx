import React from 'react';
import { Sliders, Type, Volume2, Scissors, Trash2, Smile } from 'lucide-react';
import type {
  AudioClip,
  FilterPreset,
  MotionPreset,
  SelectedItem,
  StickerClip,
  TextClip,
  TransitionType,
  VisualClip,
} from '../types/editor';

interface InspectorPanelProps {
  selected: SelectedItem;
  visualClips: VisualClip[];
  textClips: TextClip[];
  stickerClips: StickerClip[];
  audioClips: AudioClip[];
  onUpdateVisual: (id: string, patch: Partial<VisualClip>) => void;
  onUpdateText: (id: string, patch: Partial<TextClip>) => void;
  onUpdateSticker: (id: string, patch: Partial<StickerClip>) => void;
  onUpdateAudio: (id: string, patch: Partial<AudioClip>) => void;
  onSplitSelected: () => void;
  onDeleteSelected: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selected,
  visualClips,
  textClips,
  stickerClips,
  audioClips,
  onUpdateVisual,
  onUpdateText,
  onUpdateSticker,
  onUpdateAudio,
  onSplitSelected,
  onDeleteSelected,
}) => {
  if (!selected) {
    return (
      <aside className="right-panel">
        <div className="panel-heading">ইন্সপেক্টর (Properties)</div>
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            color: 'var(--text-muted)',
            padding: 20,
            gap: 8,
          }}
        >
          <Sliders size={28} opacity={0.5} />
          <p style={{ fontSize: 12, lineHeight: 1.5 }}>
            টাইমলাইন থেকে যেকোনো ভিডিও, ইমেজ, টেক্সট, স্টিকার বা অডিও ক্লিপ সিলেক্ট করুন এডিট করার জন্য।
          </p>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
            শর্টকাট: Space = Play/Pause • S = Split • Del = Delete • Ctrl+Z = Undo
          </p>
        </div>
      </aside>
    );
  }

  const vClip =
    selected.track === 'visual' ? visualClips.find((c) => c.id === selected.id) : undefined;
  const tClip =
    selected.track === 'text' ? textClips.find((c) => c.id === selected.id) : undefined;
  const sClip =
    selected.track === 'sticker' ? stickerClips.find((c) => c.id === selected.id) : undefined;
  const aClip =
    selected.track === 'audio' ? audioClips.find((c) => c.id === selected.id) : undefined;

  return (
    <aside className="right-panel">
      <div className="panel-heading">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {vClip && <Sliders size={14} color="var(--accent)" />}
          {tClip && <Type size={14} color="var(--amber)" />}
          {sClip && <Smile size={14} color="#a78bfa" />}
          {aClip && <Volume2 size={14} color="var(--emerald)" />}
          {vClip
            ? 'ভিডিও / ইমেজ সেটিংস'
            : tClip
            ? 'টেক্সট সেটিংস'
            : sClip
            ? 'স্টিকার সেটিংস'
            : 'অডিও সেটিংস'}
        </span>
      </div>

      {vClip && (
        <>
          <div className="inspector-section">
            <div style={{ fontWeight: 600, fontSize: 12 }}>{vClip.name}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="field-label">শুরু (Start s)</label>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={Number(vClip.startTime.toFixed(2))}
                  onChange={(e) =>
                    onUpdateVisual(vClip.id, { startTime: Math.max(0, Number(e.target.value)) })
                  }
                  style={{ width: '100%', padding: '5px 8px' }}
                />
              </div>
              <div>
                <label className="field-label">দৈর্ঘ্য (Dur s)</label>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  value={Number(vClip.duration.toFixed(2))}
                  onChange={(e) =>
                    onUpdateVisual(vClip.id, { duration: Math.max(0.5, Number(e.target.value)) })
                  }
                  style={{ width: '100%', padding: '5px 8px' }}
                />
              </div>
            </div>
            {vClip.type === 'video' && (
              <div>
                <label className="field-label">স্পিড (Playback Speed)</label>
                <select
                  value={vClip.speed ?? 1}
                  onChange={(e) => onUpdateVisual(vClip.id, { speed: Number(e.target.value) })}
                  style={{ width: '100%', padding: '6px 8px' }}
                >
                  <option value={0.5}>0.5x (Slow Motion)</option>
                  <option value={1}>1.0x (Normal)</option>
                  <option value={1.5}>1.5x (Fast)</option>
                  <option value={2}>2.0x (2x Fast)</option>
                </select>
              </div>
            )}
          </div>

          <div className="inspector-section">
            <div>
              <label className="field-label">মোশন / অ্যানিমেশন (Ken Burns)</label>
              <select
                value={vClip.motion}
                onChange={(e) =>
                  onUpdateVisual(vClip.id, { motion: e.target.value as MotionPreset })
                }
                style={{ width: '100%', padding: '6px 8px' }}
              >
                <option value="static">Static (স্থির)</option>
                <option value="zoom-in">Slow Zoom In</option>
                <option value="zoom-out">Slow Zoom Out</option>
                <option value="pan-left">Pan Left</option>
                <option value="pan-right">Pan Right</option>
              </select>
            </div>

            <div>
              <label className="field-label">ট্রানজিশন (Transition In)</label>
              <select
                value={vClip.transitionIn}
                onChange={(e) =>
                  onUpdateVisual(vClip.id, { transitionIn: e.target.value as TransitionType })
                }
                style={{ width: '100%', padding: '6px 8px' }}
              >
                <option value="none">None</option>
                <option value="fade">Smooth Fade</option>
                <option value="slide-left">Slide Left</option>
                <option value="slide-right">Slide Right</option>
                <option value="zoom">Zoom Pop</option>
                <option value="wipe">Wipe Reveal</option>
              </select>
            </div>

            <div>
              <label className="field-label">কালার ফিল্টার (Filter)</label>
              <select
                value={vClip.filter}
                onChange={(e) =>
                  onUpdateVisual(vClip.id, { filter: e.target.value as FilterPreset })
                }
                style={{ width: '100%', padding: '6px 8px' }}
              >
                <option value="none">Original</option>
                <option value="vivid">Vivid (উজ্জ্বল)</option>
                <option value="warm">Warm (উষ্ণ)</option>
                <option value="cool">Cool (শীতল)</option>
                <option value="bw">Black & White</option>
                <option value="vintage">Vintage</option>
              </select>
            </div>

            <div>
              <label className="field-label">উজ্জ্বলতা (Brightness): {vClip.brightness ?? 100}%</label>
              <input
                type="range"
                min={50}
                max={150}
                value={vClip.brightness ?? 100}
                onChange={(e) => onUpdateVisual(vClip.id, { brightness: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label className="field-label">কনট্রাস্ট (Contrast): {vClip.contrast ?? 100}%</label>
              <input
                type="range"
                min={50}
                max={150}
                value={vClip.contrast ?? 100}
                onChange={(e) => onUpdateVisual(vClip.id, { contrast: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label className="field-label">স্কেল (Zoom): {Math.round(vClip.scale * 100)}%</label>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={vClip.scale}
                onChange={(e) => onUpdateVisual(vClip.id, { scale: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label className="field-label">অপাসিটি: {Math.round(vClip.opacity * 100)}%</label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={vClip.opacity}
                onChange={(e) => onUpdateVisual(vClip.id, { opacity: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={!!vClip.flipH}
                onChange={(e) => onUpdateVisual(vClip.id, { flipH: e.target.checked })}
              />
              <span>ফ্লিপ হরাইজন্টাল (Mirror)</span>
            </label>
          </div>
        </>
      )}

      {tClip && (
        <div className="inspector-section">
          <div>
            <label className="field-label">টেক্সট কন্টেন্ট</label>
            <textarea
              rows={3}
              value={tClip.text}
              onChange={(e) => onUpdateText(tClip.id, { text: e.target.value })}
              style={{ width: '100%', padding: '7px 9px' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label className="field-label">অবস্থান</label>
              <select
                value={tClip.position}
                onChange={(e) =>
                  onUpdateText(tClip.id, {
                    position: e.target.value as 'top' | 'center' | 'bottom',
                  })
                }
                style={{ width: '100%', padding: '6px 8px' }}
              >
                <option value="top">Top (উপরে)</option>
                <option value="center">Center (মাঝে)</option>
                <option value="bottom">Bottom (নিচে)</option>
              </select>
            </div>
            <div>
              <label className="field-label">অ্যানিমেশন</label>
              <select
                value={tClip.animation}
                onChange={(e) =>
                  onUpdateText(tClip.id, {
                    animation: e.target.value as 'none' | 'fade' | 'pop',
                  })
                }
                style={{ width: '100%', padding: '6px 8px' }}
              >
                <option value="none">None</option>
                <option value="fade">Fade In</option>
                <option value="pop">Pop</option>
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">ফন্ট স্টাইল</label>
            <select
              value={tClip.fontFamily || '"Noto Sans Bengali", "Inter", sans-serif'}
              onChange={(e) => onUpdateText(tClip.id, { fontFamily: e.target.value })}
              style={{ width: '100%', padding: '6px 8px' }}
            >
              <option value='"Noto Sans Bengali", "Inter", sans-serif'>Modern Sans (ডিফল্ট)</option>
              <option value='Georgia, "Noto Serif Bengali", serif'>Classic Serif</option>
              <option value='"Courier New", monospace'>Monospace Tech</option>
            </select>
          </div>
          <div>
            <label className="field-label">ব্যাকগ্রাউন্ড বক্স</label>
            <select
              value={tClip.bgColor}
              onChange={(e) => onUpdateText(tClip.id, { bgColor: e.target.value })}
              style={{ width: '100%', padding: '6px 8px' }}
            >
              <option value="rgba(0, 0, 0, 0.65)">Dark Pill</option>
              <option value="rgba(0, 210, 255, 0.85)">Cyan Highlight</option>
              <option value="rgba(245, 158, 11, 0.9)">Amber Badge</option>
              <option value="transparent">No Background</option>
            </select>
          </div>
          <div>
            <label className="field-label">ফন্ট সাইজ: {tClip.fontSize}px</label>
            <input
              type="range"
              min={18}
              max={72}
              value={tClip.fontSize}
              onChange={(e) => onUpdateText(tClip.id, { fontSize: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
          <div className="inspector-row">
            <span className="field-label" style={{ margin: 0 }}>
              টেক্সট রঙ
            </span>
            <input
              type="color"
              value={tClip.color}
              onChange={(e) => onUpdateText(tClip.id, { color: e.target.value })}
              style={{ width: 38, height: 28, padding: 2 }}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={!!tClip.stroke}
              onChange={(e) => onUpdateText(tClip.id, { stroke: e.target.checked })}
            />
            <span>টেক্সট আউটলাইন (Black Stroke)</span>
          </label>
        </div>
      )}

      {sClip && (
        <div className="inspector-section">
          <div style={{ fontWeight: 600, fontSize: 13 }}>
            {sClip.emoji} {sClip.label}
          </div>
          <div>
            <label className="field-label">অ্যানিমেশন</label>
            <select
              value={sClip.animation}
              onChange={(e) =>
                onUpdateSticker(sClip.id, {
                  animation: e.target.value as StickerClip['animation'],
                })
              }
              style={{ width: '100%', padding: '6px 8px' }}
            >
              <option value="none">Static</option>
              <option value="bounce">Bounce</option>
              <option value="pulse">Pulse</option>
            </select>
          </div>
          <div>
            <label className="field-label">সাইজ: {sClip.size}px</label>
            <input
              type="range"
              min={24}
              max={120}
              value={sClip.size}
              onChange={(e) => onUpdateSticker(sClip.id, { size: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="field-label">অবস্থান X (Left-Right): {Math.round(sClip.x * 100)}%</label>
            <input
              type="range"
              min={0.08}
              max={0.92}
              step={0.02}
              value={sClip.x}
              onChange={(e) => onUpdateSticker(sClip.id, { x: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="field-label">অবস্থান Y (Top-Bottom): {Math.round(sClip.y * 100)}%</label>
            <input
              type="range"
              min={0.08}
              max={0.92}
              step={0.02}
              value={sClip.y}
              onChange={(e) => onUpdateSticker(sClip.id, { y: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      )}

      {aClip && (
        <div className="inspector-section">
          <div style={{ fontWeight: 600, fontSize: 12 }}>{aClip.name}</div>
          <div>
            <label className="field-label">ভলিউম: {Math.round(aClip.volume * 100)}%</label>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={aClip.volume}
              onChange={(e) => onUpdateAudio(aClip.id, { volume: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label className="field-label">Fade In (s)</label>
              <input
                type="number"
                step={0.2}
                min={0}
                max={5}
                value={aClip.fadeIn}
                onChange={(e) => onUpdateAudio(aClip.id, { fadeIn: Number(e.target.value) })}
                style={{ width: '100%', padding: '5px 8px' }}
              />
            </div>
            <div>
              <label className="field-label">Fade Out (s)</label>
              <input
                type="number"
                step={0.2}
                min={0}
                max={5}
                value={aClip.fadeOut}
                onChange={(e) => onUpdateAudio(aClip.id, { fadeOut: Number(e.target.value) })}
                style={{ width: '100%', padding: '5px 8px' }}
              />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={aClip.muted}
              onChange={(e) => onUpdateAudio(aClip.id, { muted: e.target.checked })}
            />
            <span>মিউট করুন (Mute Track)</span>
          </label>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
        <button
          className="btn-secondary"
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={onSplitSelected}
        >
          <Scissors size={14} /> Split
        </button>
        <button
          className="btn-secondary"
          style={{
            flex: 1,
            justifyContent: 'center',
            color: 'var(--danger)',
            borderColor: 'rgba(239,68,68,0.35)',
          }}
          onClick={onDeleteSelected}
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>
    </aside>
  );
};
