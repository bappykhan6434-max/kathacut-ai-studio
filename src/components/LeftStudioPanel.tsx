import React, { useState } from 'react';
import {
  Sparkles,
  Image as ImageIcon,
  Video,
  Music,
  Type,
  Upload,
  Plus,
  Wand2,
  Loader2,
  Volume2,
  Smile,
} from 'lucide-react';
import type { AspectRatio, MediaAsset, StoryboardScene } from '../types/editor';
import {
  generateAudioAsset,
  generateImageAsset,
  generateStoryboardFromIdea,
  generateVideoAsset,
} from '../services/aiService';

type TabKey = 'idea' | 'image' | 'video' | 'audio' | 'text' | 'stickers' | 'upload';

interface LeftStudioPanelProps {
  assets: MediaAsset[];
  aspectRatio: AspectRatio;
  onAddAsset: (asset: MediaAsset) => void;
  onAddVisualToTimeline: (asset: MediaAsset) => void;
  onAddAudioToTimeline: (asset: MediaAsset) => void;
  onAddTextToTimeline: (text: string, position?: 'top' | 'center' | 'bottom') => void;
  onAddStickerToTimeline: (emoji: string, label: string) => void;
  onAutoBuildStoryboard: (scenes: StoryboardScene[], musicMood: string) => Promise<void>;
}

export const LeftStudioPanel: React.FC<LeftStudioPanelProps> = ({
  assets,
  aspectRatio,
  onAddAsset,
  onAddVisualToTimeline,
  onAddAudioToTimeline,
  onAddTextToTimeline,
  onAddStickerToTimeline,
  onAutoBuildStoryboard,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('idea');

  // Idea tab state
  const [ideaPrompt, setIdeaPrompt] = useState('বাংলাদেশের সুন্দরবন নিয়ে একটি তথ্যচিত্র');
  const [scenes, setScenes] = useState<StoryboardScene[]>([]);
  const [musicMood, setMusicMood] = useState('cinematic');
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [buildingTimeline, setBuildingTimeline] = useState(false);

  // Image tab state
  const [imgPrompt, setImgPrompt] = useState('Golden sunset over Mangrove forest river, cinematic');
  const [imgStyle, setImgStyle] = useState('cinematic');
  const [imgLoading, setImgLoading] = useState(false);

  // Video tab state
  const [vidPrompt, setVidPrompt] = useState('Glowing neon waves and floating particles');
  const [vidStyle, setVidStyle] = useState('tech');
  const [vidDuration, setVidDuration] = useState(3);
  const [vidLoading, setVidLoading] = useState(false);

  // Audio tab state
  const [audioMode, setAudioMode] = useState<'music' | 'voice'>('music');
  const [audioMood, setAudioMood] = useState('cinematic');
  const [voiceScript, setVoiceScript] = useState('স্বাগতম আমাদের চ্যানেলে! আজকের ভিডিওতে থাকছে নতুন কিছু।');
  const [audioDuration, setAudioDuration] = useState(10);
  const [audioLoading, setAudioLoading] = useState(false);

  // Text tab state
  const [customText, setCustomText] = useState('সাবস্ক্রাইব করুন 🔔');

  const handleGenerateStoryboard = async () => {
    setIdeaLoading(true);
    try {
      const res = await generateStoryboardFromIdea(ideaPrompt);
      setScenes(res.scenes);
      setMusicMood(res.musicMood);
    } finally {
      setIdeaLoading(false);
    }
  };

  const handleAutoBuild = async () => {
    if (scenes.length === 0) return;
    setBuildingTimeline(true);
    try {
      await onAutoBuildStoryboard(scenes, musicMood);
    } finally {
      setBuildingTimeline(false);
    }
  };

  const handleGenerateImage = async () => {
    setImgLoading(true);
    try {
      const asset = await generateImageAsset(imgPrompt, imgStyle, aspectRatio);
      onAddAsset(asset);
    } finally {
      setImgLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    setVidLoading(true);
    try {
      const asset = await generateVideoAsset(vidPrompt, vidStyle, vidDuration, aspectRatio);
      onAddAsset(asset);
    } finally {
      setVidLoading(false);
    }
  };

  const handleGenerateAudio = async () => {
    setAudioLoading(true);
    try {
      const asset = await generateAudioAsset({
        mode: audioMode,
        prompt: audioMode === 'voice' ? voiceScript : `${audioMood} background track`,
        mood: audioMood,
        duration: audioDuration,
      });
      onAddAsset(asset);
    } finally {
      setAudioLoading(false);
    }
  };

  const handleSpeakPreview = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(voiceScript);
      utter.lang = /[\u0980-\u09FF]/.test(voiceScript) ? 'bn-BD' : 'en-US';
      window.speechSynthesis.speak(utter);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      if (file.type.startsWith('image/')) {
        onAddAsset({
          id: crypto.randomUUID(),
          type: 'image',
          name: file.name,
          url,
          thumbnail: url,
          duration: 4,
          source: 'upload',
        });
      } else if (file.type.startsWith('video/')) {
        const vid = document.createElement('video');
        vid.src = url;
        vid.onloadedmetadata = () => {
          onAddAsset({
            id: crypto.randomUUID(),
            type: 'video',
            name: file.name,
            url,
            duration: Math.max(1, vid.duration || 5),
            source: 'upload',
          });
        };
      } else if (file.type.startsWith('audio/')) {
        const aud = new Audio(url);
        aud.onloadedmetadata = () => {
          onAddAsset({
            id: crypto.randomUUID(),
            type: 'audio',
            name: file.name,
            url,
            duration: Math.max(1, aud.duration || 10),
            source: 'upload',
            waveform: Array.from({ length: 48 }, () => 0.25 + Math.random() * 0.65),
          });
        };
      }
    }
    e.target.value = '';
  };

  const visualAssets = assets.filter((a) => a.type === 'image' || a.type === 'video');
  const audioAssets = assets.filter((a) => a.type === 'audio');

  return (
    <aside className="left-panel">
      <nav className="left-rail" aria-label="Studio Tools">
        <button
          id="tab-idea"
          className={`rail-btn ${activeTab === 'idea' ? 'active' : ''}`}
          onClick={() => setActiveTab('idea')}
        >
          <Sparkles size={18} />
          <span>AI আইডিয়া</span>
        </button>
        <button
          id="tab-image"
          className={`rail-btn ${activeTab === 'image' ? 'active' : ''}`}
          onClick={() => setActiveTab('image')}
        >
          <ImageIcon size={18} />
          <span>ইমেজ</span>
        </button>
        <button
          id="tab-video"
          className={`rail-btn ${activeTab === 'video' ? 'active' : ''}`}
          onClick={() => setActiveTab('video')}
        >
          <Video size={18} />
          <span>ভিডিও</span>
        </button>
        <button
          id="tab-audio"
          className={`rail-btn ${activeTab === 'audio' ? 'active' : ''}`}
          onClick={() => setActiveTab('audio')}
        >
          <Music size={18} />
          <span>অডিও</span>
        </button>
        <button
          id="tab-text"
          className={`rail-btn ${activeTab === 'text' ? 'active' : ''}`}
          onClick={() => setActiveTab('text')}
        >
          <Type size={18} />
          <span>টেক্সট</span>
        </button>
        <button
          id="tab-stickers"
          className={`rail-btn ${activeTab === 'stickers' ? 'active' : ''}`}
          onClick={() => setActiveTab('stickers')}
        >
          <Smile size={18} />
          <span>স্টিকার</span>
        </button>
        <button
          id="tab-upload"
          className={`rail-btn ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => setActiveTab('upload')}
        >
          <Upload size={18} />
          <span>আপলোড</span>
        </button>
      </nav>

      <div className="left-content">
        {activeTab === 'idea' && (
          <>
            <div className="panel-heading">
              <span>আইডিয়া থেকে ভিডিও (AI Storyboard)</span>
            </div>
            <div>
              <label className="field-label">আপনার ভিডিওর আইডিয়া লিখুন (বাংলা বা English)</label>
              <textarea
                id="idea-prompt-input"
                rows={3}
                value={ideaPrompt}
                onChange={(e) => setIdeaPrompt(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', resize: 'vertical' }}
                placeholder="যেমন: বাংলাদেশের সুন্দরবন নিয়ে একটি তথ্যচিত্র..."
              />
            </div>
            <button
              id="btn-generate-storyboard"
              className="btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={handleGenerateStoryboard}
              disabled={ideaLoading}
            >
              {ideaLoading ? <Loader2 size={15} className="spin" /> : <Wand2 size={15} />}
              {ideaLoading ? 'তৈরি হচ্ছে...' : 'স্টোরিবোর্ড তৈরি করুন'}
            </button>

            {scenes.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="panel-heading" style={{ fontSize: 12 }}>
                  <span>সিন লিস্ট ({scenes.length}টি দৃশ্য)</span>
                </div>
                {scenes.map((sc) => (
                  <div
                    key={sc.id}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: 8,
                      fontSize: 11,
                    }}
                  >
                    <div style={{ fontWeight: 600, color: 'var(--accent)', marginBottom: 3 }}>
                      {sc.title} ({sc.duration}s)
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginBottom: 2 }}>
                      {sc.narration}
                    </div>
                  </div>
                ))}
                <button
                  id="btn-autobuild-timeline"
                  className="btn-primary"
                  style={{
                    justifyContent: 'center',
                    background: 'var(--emerald)',
                    color: '#031a11',
                  }}
                  onClick={handleAutoBuild}
                  disabled={buildingTimeline}
                >
                  {buildingTimeline ? (
                    <Loader2 size={15} className="spin" />
                  ) : (
                    <Sparkles size={15} />
                  )}
                  {buildingTimeline
                    ? 'ইমেজ, অডিও ও টাইমলাইন সাজানো হচ্ছে...'
                    : 'এক ক্লিকে টাইমলাইনে সাজান'}
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'image' && (
          <>
            <div className="panel-heading">AI ইমেজ জেনারেটর</div>
            <div>
              <label className="field-label">ইমেজ প্রম্পট</label>
              <textarea
                rows={2}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', resize: 'vertical' }}
              />
            </div>
            <div>
              <label className="field-label">স্টাইল</label>
              <select
                value={imgStyle}
                onChange={(e) => setImgStyle(e.target.value)}
                style={{ width: '100%', padding: '7px 10px' }}
              >
                <option value="cinematic">Cinematic (সিনেম্যাটিক)</option>
                <option value="nature">Nature & Forest (প্রকৃতি)</option>
                <option value="tech">Neon Tech (টেক / সাইবার)</option>
                <option value="sunset">Warm Sunset (গোধূলি)</option>
                <option value="documentary">Documentary (তথ্যচিত্র)</option>
              </select>
            </div>
            <button
              id="btn-generate-image"
              className="btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={handleGenerateImage}
              disabled={imgLoading}
            >
              {imgLoading ? <Loader2 size={15} className="spin" /> : <ImageIcon size={15} />}
              {imgLoading ? 'তৈরি হচ্ছে...' : 'ইমেজ তৈরি করুন'}
            </button>

            <div className="panel-heading" style={{ fontSize: 12, marginTop: 4 }}>
              <span>মিডিয়া বিন ({visualAssets.length})</span>
            </div>
            <div className="media-grid">
              {visualAssets.map((a) => (
                <div key={a.id} className="media-card">
                  <div className="media-thumb">
                    {a.thumbnail ? (
                      <img src={a.thumbnail} alt={a.name} />
                    ) : (
                      <Video size={22} color="#64748b" />
                    )}
                    <span className="media-badge">{a.type}</span>
                  </div>
                  <div className="media-card-footer">
                    <span className="media-name">{a.name}</span>
                    <button
                      className="add-clip-btn"
                      title="টাইমলাইনে যোগ করুন"
                      onClick={() => onAddVisualToTimeline(a)}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'video' && (
          <>
            <div className="panel-heading">AI ভিডিও ক্লিপ জেনারেটর</div>
            <div>
              <label className="field-label">ভিডিও দৃশ্যের বর্ণনা</label>
              <textarea
                rows={2}
                value={vidPrompt}
                onChange={(e) => setVidPrompt(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', resize: 'vertical' }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="field-label">স্টাইল</label>
                <select
                  value={vidStyle}
                  onChange={(e) => setVidStyle(e.target.value)}
                  style={{ width: '100%', padding: '7px 8px' }}
                >
                  <option value="tech">Neon Motion</option>
                  <option value="cinematic">Cinematic</option>
                  <option value="nature">Nature Flow</option>
                  <option value="sunset">Sunset Glow</option>
                </select>
              </div>
              <div>
                <label className="field-label">সময় (সেকেন্ড)</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={vidDuration}
                  onChange={(e) => setVidDuration(Number(e.target.value))}
                  style={{ width: '100%', padding: '7px 8px' }}
                />
              </div>
            </div>
            <button
              id="btn-generate-video"
              className="btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={handleGenerateVideo}
              disabled={vidLoading}
            >
              {vidLoading ? <Loader2 size={15} className="spin" /> : <Video size={15} />}
              {vidLoading ? 'মোশন ক্লিপ তৈরি হচ্ছে...' : 'ভিডিও ক্লিপ তৈরি করুন'}
            </button>

            <div className="media-grid">
              {visualAssets.map((a) => (
                <div key={a.id} className="media-card">
                  <div className="media-thumb">
                    {a.thumbnail ? (
                      <img src={a.thumbnail} alt={a.name} />
                    ) : (
                      <Video size={22} color="#64748b" />
                    )}
                    <span className="media-badge">{a.type}</span>
                  </div>
                  <div className="media-card-footer">
                    <span className="media-name">{a.name}</span>
                    <button
                      className="add-clip-btn"
                      onClick={() => onAddVisualToTimeline(a)}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'audio' && (
          <>
            <div className="panel-heading">অডিও, মিউজিক ও ভয়েসওভার</div>
            <div className="aspect-pill-group" style={{ width: '100%' }}>
              <button
                className={`aspect-pill ${audioMode === 'music' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setAudioMode('music')}
              >
                ব্যাকগ্রাউন্ড মিউজিক
              </button>
              <button
                className={`aspect-pill ${audioMode === 'voice' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setAudioMode('voice')}
              >
                ভয়েসওভার (TTS)
              </button>
            </div>

            {audioMode === 'music' ? (
              <div>
                <label className="field-label">মিউজিক মুড</label>
                <select
                  value={audioMood}
                  onChange={(e) => setAudioMood(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px' }}
                >
                  <option value="cinematic">Cinematic Pad (সিনেম্যাটিক)</option>
                  <option value="upbeat">Upbeat Tech (দ্রুত ও এনার্জেটিক)</option>
                  <option value="calm">Calm Ambient (শান্ত)</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="field-label">ভয়েস স্ক্রিপ্ট</label>
                <textarea
                  rows={3}
                  value={voiceScript}
                  onChange={(e) => setVoiceScript(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px' }}
                />
                <button
                  className="btn-secondary"
                  style={{ marginTop: 6, width: '100%', justifyContent: 'center' }}
                  onClick={handleSpeakPreview}
                >
                  <Volume2 size={14} /> ব্রাউজারে ভয়েস শুনুন
                </button>
              </div>
            )}

            <div>
              <label className="field-label">দৈর্ঘ্য (সেকেন্ড): {audioDuration}s</label>
              <input
                type="range"
                min={4}
                max={20}
                value={audioDuration}
                onChange={(e) => setAudioDuration(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <button
              id="btn-generate-audio"
              className="btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={handleGenerateAudio}
              disabled={audioLoading}
            >
              {audioLoading ? <Loader2 size={15} className="spin" /> : <Music size={15} />}
              {audioLoading ? 'অডিও তৈরি হচ্ছে...' : 'অডিও ট্র্যাক তৈরি করুন'}
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {audioAssets.map((a) => (
                <div
                  key={a.id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="media-name" style={{ fontWeight: 500 }}>
                      {a.name}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      {a.duration.toFixed(1)}s
                    </div>
                  </div>
                  <button className="add-clip-btn" onClick={() => onAddAudioToTimeline(a)}>
                    + টাইমলাইন
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'text' && (
          <>
            <div className="panel-heading">টেক্সট ও ক্যাপশন</div>
            <div>
              <label className="field-label">ক্যাপশন বা টাইটেল লিখুন</label>
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                style={{ width: '100%', padding: '8px 10px' }}
              />
            </div>
            <button
              className="btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={() => onAddTextToTimeline(customText, 'bottom')}
            >
              <Plus size={15} /> টাইমলাইনে টেক্সট যোগ করুন
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              <span className="field-label">কুইক প্রিসেট</span>
              {[
                { label: 'চ্যানেল ইন্ট্রো টাইটেল', text: 'স্বাগতম আমাদের চ্যানেলে!', pos: 'center' as const },
                { label: 'সাবস্ক্রাইব ক্যাপশন', text: 'লাইক, শেয়ার ও সাবস্ক্রাইব করুন 🔔', pos: 'bottom' as const },
                { label: 'টপ হেডলাইন ব্যানার', text: 'আজকের বিশেষ প্রতিবেদন', pos: 'top' as const },
              ].map((preset) => (
                <button
                  key={preset.label}
                  className="btn-secondary"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => onAddTextToTimeline(preset.text, preset.pos)}
                >
                  <span>{preset.label}</span>
                  <Plus size={13} />
                </button>
              ))}
            </div>
          </>
        )}

        {activeTab === 'stickers' && (
          <>
            <div className="panel-heading">স্টিকার ও চ্যানেল ব্যাজ</div>
            <p style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              যেকোনো স্টিকারে ক্লিক করলে প্লেহেডের অবস্থানে যুক্ত হবে:
            </p>
            <div className="media-grid">
              {[
                { emoji: '🔔', label: 'Subscribe' },
                { emoji: '👍', label: 'Like' },
                { emoji: '🔥', label: 'Trending' },
                { emoji: '⭐', label: 'Top Pick' },
                { emoji: '🎬', label: 'Action' },
                { emoji: '❤️', label: 'Love' },
                { emoji: '✨', label: 'Sparkle' },
                { emoji: '🚀', label: 'Boost' },
              ].map((st) => (
                <button
                  key={st.label}
                  className="btn-secondary"
                  style={{
                    flexDirection: 'column',
                    padding: '12px 8px',
                    gap: 4,
                    justifyContent: 'center',
                  }}
                  onClick={() => onAddStickerToTimeline(st.emoji, st.label)}
                >
                  <span style={{ fontSize: 26 }}>{st.emoji}</span>
                  <span style={{ fontSize: 11 }}>{st.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {activeTab === 'upload' && (
          <>
            <div className="panel-heading">নিজের মিডিয়া আপলোড করুন</div>
            <label
              style={{
                border: '1.5px dashed var(--border-strong)',
                borderRadius: 10,
                padding: '24px 14px',
                textAlign: 'center',
                cursor: 'pointer',
                background: 'var(--bg-surface)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Upload size={24} color="var(--accent)" />
              <span style={{ fontWeight: 500 }}>ইমেজ, ভিডিও বা অডিও সিলেক্ট করুন</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                PNG, JPG, MP4, WebM, MP3, WAV
              </span>
              <input
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
            </label>
          </>
        )}
      </div>
    </aside>
  );
};
