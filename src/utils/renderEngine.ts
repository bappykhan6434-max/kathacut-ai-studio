import type { AudioClip, FilterPreset, MediaAsset, StickerClip, TextClip, VisualClip } from '../types/editor';
import { audioBufferToWavBlob } from './audioWav';

const FILTER_CSS: Record<FilterPreset, string> = {
  none: 'none',
  vivid: 'saturate(1.45) contrast(1.1)',
  warm: 'sepia(0.28) saturate(1.25) brightness(1.04)',
  cool: 'hue-rotate(15deg) saturate(1.1) contrast(1.05)',
  bw: 'grayscale(1) contrast(1.15)',
  vintage: 'sepia(0.55) contrast(0.95) brightness(0.95)',
};

export function renderFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  visualClips: VisualClip[],
  textClips: TextClip[],
  mediaCache: Map<string, HTMLImageElement | HTMLVideoElement>,
  stickerClips: StickerClip[] = []
) {
  ctx.save();
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, width, height);

  // Active visual clip(s)
  const activeVisuals = visualClips.filter(
    (c) => time >= c.startTime && time < c.startTime + c.duration
  );

  for (const clip of activeVisuals) {
    const el = mediaCache.get(clip.assetId);
    if (!el) continue;

    const isVideo = el instanceof HTMLVideoElement;
    const natW = isVideo ? el.videoWidth : el.naturalWidth;
    const natH = isVideo ? el.videoHeight : el.naturalHeight;
    if (!natW || !natH) continue;

    const localTime = time - clip.startTime;
    const progress = Math.max(0, Math.min(1, localTime / Math.max(0.01, clip.duration)));

    // Transition In (first 0.5s)
    const transDur = Math.min(0.5, clip.duration * 0.4);
    const transProgress = transDur > 0 ? Math.min(1, localTime / transDur) : 1;

    let alpha = clip.opacity;
    let offsetX = 0;
    let transScale = 1;

    if (clip.transitionIn === 'fade') {
      alpha *= transProgress;
    } else if (clip.transitionIn === 'slide-left') {
      offsetX = (1 - transProgress) * width * 0.25;
      alpha *= transProgress;
    } else if (clip.transitionIn === 'slide-right') {
      offsetX = -(1 - transProgress) * width * 0.25;
      alpha *= transProgress;
    } else if (clip.transitionIn === 'zoom') {
      transScale = 0.88 + 0.12 * transProgress;
      alpha *= transProgress;
    }

    // Ken Burns / Motion
    let motionScale = 1;
    let motionX = 0;
    if (clip.motion === 'zoom-in') {
      motionScale = 1 + 0.14 * progress;
    } else if (clip.motion === 'zoom-out') {
      motionScale = 1.14 - 0.14 * progress;
    } else if (clip.motion === 'pan-left') {
      motionScale = 1.12;
      motionX = (0.5 - progress) * width * 0.08;
    } else if (clip.motion === 'pan-right') {
      motionScale = 1.12;
      motionX = (progress - 0.5) * width * 0.08;
    }

    const coverScale = Math.max(width / natW, height / natH);
    const finalScale = coverScale * clip.scale * motionScale * transScale;
    const drawW = natW * finalScale;
    const drawH = natH * finalScale;
    const drawX = (width - drawW) / 2 + offsetX + motionX;
    const drawY = (height - drawH) / 2;

    ctx.save();
    if (clip.transitionIn === 'wipe' && transProgress < 1) {
      ctx.beginPath();
      ctx.rect(0, 0, width * transProgress, height);
      ctx.clip();
    }

    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const baseFilter = FILTER_CSS[clip.filter] || '';
    const bVal = clip.brightness ?? 100;
    const cVal = clip.contrast ?? 100;
    const adjFilter =
      bVal !== 100 || cVal !== 100 ? `brightness(${bVal}%) contrast(${cVal}%)` : '';
    ctx.filter = [baseFilter === 'none' ? '' : baseFilter, adjFilter].filter(Boolean).join(' ') || 'none';

    if (clip.flipH) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(el, width - drawX - drawW, drawY, drawW, drawH);
    } else {
      ctx.drawImage(el, drawX, drawY, drawW, drawH);
    }
    ctx.restore();
  }

  // Active sticker / badge overlays
  const activeStickers = stickerClips.filter(
    (s) => time >= s.startTime && time < s.startTime + s.duration
  );
  for (const sClip of activeStickers) {
    const localT = time - sClip.startTime;
    ctx.save();
    const cx = sClip.x * width;
    const cy = sClip.y * height;
    let sScale = 1;
    let dy = 0;
    if (sClip.animation === 'pulse') {
      sScale = 1 + 0.12 * Math.sin(localT * 6);
    } else if (sClip.animation === 'bounce') {
      dy = -Math.abs(Math.sin(localT * 5)) * (height * 0.025);
    }

    const px = Math.round((sClip.size / 48) * (height * 0.09));
    ctx.translate(cx, cy + dy);
    ctx.scale(sScale, sScale);
    ctx.font = `${px}px "Noto Sans Bengali", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(sClip.emoji, 0, 0);
    ctx.restore();
  }

  // Active text overlays
  const activeTexts = textClips.filter(
    (t) => time >= t.startTime && time < t.startTime + t.duration
  );

  for (const tClip of activeTexts) {
    const localT = time - tClip.startTime;
    const animDur = Math.min(0.3, tClip.duration * 0.35);
    const animP = animDur > 0 ? Math.min(1, localT / animDur) : 1;

    ctx.save();
    let textScale = 1;
    let textAlpha = 1;
    if (tClip.animation === 'fade') {
      textAlpha = animP;
    } else if (tClip.animation === 'pop') {
      textScale = 0.75 + 0.25 * animP;
      textAlpha = animP;
    }

    const fontPx = Math.round((tClip.fontSize / 36) * (height * 0.055));
    const fontFamily = tClip.fontFamily || '"Noto Sans Bengali", "Inter", sans-serif';
    ctx.font = `700 ${fontPx}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const centerX = width / 2;
    const centerY =
      tClip.position === 'top'
        ? height * 0.14
        : tClip.position === 'center'
        ? height * 0.5
        : height * 0.84;

    ctx.translate(centerX, centerY);
    ctx.scale(textScale, textScale);
    ctx.globalAlpha = textAlpha;

    // Word wrap
    const maxLineW = width * 0.82;
    const words = tClip.text.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(test).width > maxLineW && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = fontPx * 1.35;
    const totalH = lines.length * lineHeight;
    const maxMeasuredW = Math.max(...lines.map((l) => ctx.measureText(l).width), 60);

    if (tClip.bgColor && tClip.bgColor !== 'transparent') {
      const padX = fontPx * 0.6;
      const padY = fontPx * 0.35;
      const boxW = maxMeasuredW + padX * 2;
      const boxH = totalH + padY * 2;
      ctx.fillStyle = tClip.bgColor;
      ctx.beginPath();
      ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 12);
      ctx.fill();
    }

    ctx.fillStyle = tClip.color || '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 8;
    lines.forEach((line, idx) => {
      const y = -totalH / 2 + lineHeight * (idx + 0.5);
      if (tClip.stroke) {
        ctx.lineWidth = Math.max(2, fontPx * 0.12);
        ctx.strokeStyle = '#000000';
        ctx.strokeText(line, 0, y);
      }
      ctx.fillText(line, 0, y);
    });

    ctx.restore();
  }

  ctx.restore();
}

export async function exportTimelineToMp4(options: {
  width: number;
  height: number;
  fps: number;
  totalDuration: number;
  filename: string;
  visualClips: VisualClip[];
  textClips: TextClip[];
  stickerClips?: StickerClip[];
  audioClips: AudioClip[];
  assets: MediaAsset[];
  mediaCache: Map<string, HTMLImageElement | HTMLVideoElement>;
  onProgress: (pct: number, status: string) => void;
}): Promise<Blob> {
  const {
    width,
    height,
    fps,
    totalDuration,
    filename,
    visualClips,
    textClips,
    stickerClips = [],
    audioClips,
    assets,
    mediaCache,
    onProgress,
  } = options;

  const duration = Math.max(1, totalDuration);
  const totalFrames = Math.ceil(duration * fps);

  onProgress(2, 'এক্সপোর্ট সেশন শুরু হচ্ছে...');
  const startRes = await fetch('/api/export/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fps, width, height, filename }),
  });
  if (!startRes.ok) throw new Error('Export server unavailable');
  const { jobId } = await startRes.json();

  // Render frames offscreen
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const CHUNK_SIZE = 20;
  let chunkBuffers: Uint8Array[] = [];

  const flushChunk = async () => {
    if (chunkBuffers.length === 0) return;
    let totalBytes = 4;
    for (const b of chunkBuffers) totalBytes += 4 + b.byteLength;
    const packed = new Uint8Array(totalBytes);
    const view = new DataView(packed.buffer);
    view.setUint32(0, chunkBuffers.length, true);
    let offset = 4;
    for (const b of chunkBuffers) {
      view.setUint32(offset, b.byteLength, true);
      offset += 4;
      packed.set(b, offset);
      offset += b.byteLength;
    }
    chunkBuffers = [];

    const res = await fetch(`/api/export/${jobId}/frames`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: packed,
    });
    if (!res.ok) throw new Error('Failed to upload frames');
  };

  for (let i = 0; i < totalFrames; i++) {
    const time = i / fps;

    // Seek any active video elements to exact timestamp
    const activeVideos = visualClips.filter(
      (c) => c.type === 'video' && time >= c.startTime && time < c.startTime + c.duration
    );
    for (const vc of activeVideos) {
      const el = mediaCache.get(vc.assetId);
      if (el instanceof HTMLVideoElement) {
        const speed = vc.speed ?? 1;
        const targetT = Math.min(el.duration || 10, (time - vc.startTime) * speed + vc.trimStart);
        if (Math.abs(el.currentTime - targetT) > 0.02) {
          await new Promise<void>((resolve) => {
            const onSeeked = () => {
              el.removeEventListener('seeked', onSeeked);
              resolve();
            };
            el.addEventListener('seeked', onSeeked);
            el.currentTime = targetT;
            setTimeout(resolve, 150);
          });
        }
      }
    }

    renderFrameToCanvas(ctx, width, height, time, visualClips, textClips, mediaCache, stickerClips);

    const jpgBlob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9)
    );
    const arr = new Uint8Array(await jpgBlob.arrayBuffer());
    chunkBuffers.push(arr);

    if (chunkBuffers.length >= CHUNK_SIZE) {
      await flushChunk();
    }

    const pct = Math.round(5 + (i / totalFrames) * 70);
    onProgress(pct, `ফ্রেম রেন্ডার হচ্ছে (${i + 1}/${totalFrames})...`);
  }

  await flushChunk();

  // Mix audio clips using OfflineAudioContext
  onProgress(78, 'অডিও মিক্স করা হচ্ছে...');
  let audioBlob: Blob | null = null;
  const activeAudioClips = audioClips.filter((c) => !c.muted && c.volume > 0);

  if (activeAudioClips.length > 0) {
    const sampleRate = 44100;
    const offline = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);

    for (const aClip of activeAudioClips) {
      const asset = assets.find((a) => a.id === aClip.assetId);
      if (!asset) continue;
      try {
        const resp = await fetch(asset.url);
        const arrayBuf = await resp.arrayBuffer();
        const decoded = await offline.decodeAudioData(arrayBuf);

        const src = offline.createBufferSource();
        src.buffer = decoded;
        const gain = offline.createGain();

        const start = Math.max(0, aClip.startTime);
        const clipDur = Math.min(aClip.duration, duration - start);
        if (clipDur <= 0) continue;

        gain.gain.setValueAtTime(aClip.fadeIn > 0 ? 0.001 : aClip.volume, start);
        if (aClip.fadeIn > 0) {
          gain.gain.linearRampToValueAtTime(aClip.volume, start + Math.min(aClip.fadeIn, clipDur));
        }
        if (aClip.fadeOut > 0) {
          const fadeOutStart = Math.max(start, start + clipDur - aClip.fadeOut);
          gain.gain.setValueAtTime(aClip.volume, fadeOutStart);
          gain.gain.linearRampToValueAtTime(0.001, start + clipDur);
        }

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(start, aClip.trimStart, clipDur);
      } catch (e) {
        console.warn('Skipping audio clip during mix:', e);
      }
    }

    const mixed = await offline.startRendering();
    audioBlob = audioBufferToWavBlob(mixed);
  }

  onProgress(88, 'FFmpeg দিয়ে MP4 এনকোড হচ্ছে...');
  const form = new FormData();
  if (audioBlob) {
    form.append('audio', audioBlob, 'audio.wav');
  }

  const finishRes = await fetch(`/api/export/${jobId}/finish`, {
    method: 'POST',
    body: form,
  });

  if (!finishRes.ok) {
    const errText = await finishRes.text();
    throw new Error(`MP4 encode failed: ${errText}`);
  }

  onProgress(100, 'MP4 তৈরি সম্পন্ন!');
  return await finishRes.blob();
}
