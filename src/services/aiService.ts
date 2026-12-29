import type { AspectRatio, MediaAsset, StoryboardScene } from '../types/editor';
import { audioBufferToWavBlob, extractWaveform } from '../utils/audioWav';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: number) {
  let s = seed || 12345;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getDimensionsForAspect(ratio: AspectRatio, scale = 1): { width: number; height: number } {
  if (ratio === '9:16') return { width: Math.round(720 * scale), height: Math.round(1280 * scale) };
  if (ratio === '1:1') return { width: Math.round(1080 * scale), height: Math.round(1080 * scale) };
  return { width: Math.round(1280 * scale), height: Math.round(720 * scale) };
}

const STYLE_PALETTES: Record<string, [string, string, string, string]> = {
  cinematic: ['#0b132b', '#1c2541', '#3a506b', '#f59e0b'],
  nature: ['#062c22', '#0b4f3a', '#1d7874', '#f4d35e'],
  tech: ['#090d16', '#101d35', '#0077b6', '#00f5d4'],
  sunset: ['#1a0b1c', '#6a1b4d', '#d84315', '#ffb74d'],
  documentary: ['#121417', '#2b303a', '#4f5d75', '#ef8354'],
};

function drawArtScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  prompt: string,
  style: string,
  timeOffset = 0
) {
  const seed = hashString(prompt + ':' + style);
  const rand = seededRandom(seed);
  const palette = STYLE_PALETTES[style] || STYLE_PALETTES.cinematic;

  // Sky / Backdrop gradient
  const grad = ctx.createLinearGradient(0, 0, w * 0.3, h);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(0.5, palette[1]);
  grad.addColorStop(1, palette[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Glowing celestial orb / focal light
  const orbX = w * (0.3 + rand() * 0.4) + Math.sin(timeOffset * 0.7) * (w * 0.03);
  const orbY = h * (0.25 + rand() * 0.2) + Math.cos(timeOffset * 0.5) * (h * 0.02);
  const orbRadius = Math.min(w, h) * (0.14 + rand() * 0.08);

  const glow = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.1, orbX, orbY, orbRadius * 3.2);
  glow.addColorStop(0, palette[3] + 'dd');
  glow.addColorStop(0.35, palette[3] + '44');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  ctx.arc(orbX, orbY, orbRadius, 0, Math.PI * 2);
  ctx.fillStyle = palette[3];
  ctx.fill();

  // Atmospheric aurora / light ribbons
  for (let r = 0; r < 3; r++) {
    ctx.save();
    ctx.beginPath();
    const baseY = h * (0.35 + r * 0.14);
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= w; x += w / 12) {
      const wave = Math.sin(x * 0.005 + timeOffset * (1 + r * 0.4) + r * 2) * (h * 0.06);
      ctx.lineTo(x, baseY + wave);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = palette[3] + (r === 0 ? '14' : r === 1 ? '0f' : '0a');
    ctx.fill();
    ctx.restore();
  }

  // Layered silhouettes (mountains / horizon / skyline)
  for (let layer = 0; layer < 3; layer++) {
    ctx.beginPath();
    const horizonY = h * (0.58 + layer * 0.12);
    ctx.moveTo(0, h);
    ctx.lineTo(0, horizonY);
    const segments = 10;
    const parallax = timeOffset * (layer + 1) * 18;
    for (let i = 0; i <= segments; i++) {
      const x = (w / segments) * i;
      const peak =
        Math.sin((i + layer * 3) * 1.3 + rand() * 4 + parallax * 0.01) * (h * (0.09 - layer * 0.02)) +
        Math.cos(i * 2.1 + layer) * (h * 0.03);
      ctx.lineTo(x, horizonY - Math.abs(peak));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    const alpha = layer === 0 ? '66' : layer === 1 ? 'aa' : 'ee';
    ctx.fillStyle = palette[0] + alpha;
    ctx.fill();
  }

  // Floating bokeh / particles
  const particleCount = 28;
  for (let i = 0; i < particleCount; i++) {
    const px = ((rand() * w + timeOffset * (15 + rand() * 35)) % (w + 40)) - 20;
    const py = ((rand() * h - timeOffset * (10 + rand() * 20) + h * 10) % (h + 40)) - 20;
    const pr = 1.5 + rand() * 4.5;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? palette[3] + '88' : '#ffffff44';
    ctx.fill();
  }
}

export async function generateStoryboardFromIdea(idea: string): Promise<{
  scenes: StoryboardScene[];
  musicMood: string;
}> {
  await new Promise((r) => setTimeout(r, 500));
  const cleanIdea = idea.trim() || 'একটি দারুণ ভিডিও গল্প';
  const isBengali = /[\u0980-\u09FF]/.test(cleanIdea);

  if (isBengali) {
    return {
      musicMood: 'cinematic',
      scenes: [
        {
          id: crypto.randomUUID(),
          title: 'দৃশ্য ১ — সূচনা (Hook)',
          visualPrompt: `${cleanIdea} - dramatic opening wide shot, golden hour`,
          narration: `${cleanIdea} — চলুন শুরু করা যাক আজকের গল্প!`,
          duration: 3.5,
          motion: 'zoom-in',
        },
        {
          id: crypto.randomUUID(),
          title: 'দৃশ্য ২ — মূল অংশ',
          visualPrompt: `${cleanIdea} - detailed atmospheric scene, rich lighting`,
          narration: 'প্রতিটি মুহূর্তে লুকিয়ে থাকে নতুন কিছু জানার রোমাঞ্চ।',
          duration: 4.0,
          motion: 'pan-right',
        },
        {
          id: crypto.randomUUID(),
          title: 'দৃশ্য ৩ — গভীরতা ও অনুভূতি',
          visualPrompt: `${cleanIdea} - cinematic close up, glowing particles`,
          narration: 'সঠিক ভিজ্যুয়াল আর অডিও আপনার গল্পকে জীবন্ত করে তোলে।',
          duration: 4.0,
          motion: 'zoom-out',
        },
        {
          id: crypto.randomUUID(),
          title: 'দৃশ্য ৪ — সমাপ্তি (Outro)',
          visualPrompt: `${cleanIdea} - inspiring sunset horizon finale`,
          narration: 'ভালো লাগলে চ্যানেলটি সাবস্ক্রাইব করতে ভুলবেন না!',
          duration: 3.5,
          motion: 'pan-left',
        },
      ],
    };
  }

  return {
    musicMood: 'cinematic',
    scenes: [
      {
        id: crypto.randomUUID(),
        title: 'Scene 1 — Opening Hook',
        visualPrompt: `${cleanIdea} - dramatic wide establishing shot`,
        narration: `${cleanIdea} — Here is the story you need to see.`,
        duration: 3.5,
        motion: 'zoom-in',
      },
      {
        id: crypto.randomUUID(),
        title: 'Scene 2 — The Core Idea',
        visualPrompt: `${cleanIdea} - vibrant atmospheric detail`,
        narration: 'Every frame brings your creative vision closer to life.',
        duration: 4.0,
        motion: 'pan-right',
      },
      {
        id: crypto.randomUUID(),
        title: 'Scene 3 — Visual Climax',
        visualPrompt: `${cleanIdea} - glowing particles and depth`,
        narration: 'Combine motion, music, and captions effortlessly.',
        duration: 4.0,
        motion: 'zoom-out',
      },
      {
        id: crypto.randomUUID(),
        title: 'Scene 4 — Channel Outro',
        visualPrompt: `${cleanIdea} - inspiring horizon finale`,
        narration: 'Subscribe for more stories like this!',
        duration: 3.5,
        motion: 'pan-left',
      },
    ],
  };
}

export async function generateImageAsset(
  prompt: string,
  style = 'cinematic',
  aspectRatio: AspectRatio = '16:9'
): Promise<MediaAsset> {
  await new Promise((r) => setTimeout(r, 350));
  const { width, height } = getDimensionsForAspect(aspectRatio, 0.75);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  drawArtScene(ctx, width, height, prompt, style, 0);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.92)
  );
  const url = URL.createObjectURL(blob);

  return {
    id: crypto.randomUUID(),
    type: 'image',
    name: prompt.slice(0, 28) || 'AI Image',
    url,
    thumbnail: url,
    duration: 4,
    prompt,
    source: 'ai',
  };
}

export async function generateVideoAsset(
  prompt: string,
  style = 'tech',
  duration = 3,
  aspectRatio: AspectRatio = '16:9'
): Promise<MediaAsset> {
  const { width, height } = getDimensionsForAspect(aspectRatio, 0.55);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Draw first frame for thumbnail
  drawArtScene(ctx, width, height, prompt, style, 0);
  const thumbUrl = canvas.toDataURL('image/jpeg', 0.8);

  const stream = canvas.captureStream(24);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
    ? 'video/webm;codecs=vp8'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  recorder.start();
  const start = performance.now();
  const totalMs = Math.max(1500, duration * 1000);

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      const t = elapsed / 1000;
      drawArtScene(ctx, width, height, prompt, style, t * 1.4);
      if (elapsed < totalMs) {
        requestAnimationFrame(tick);
      } else {
        recorder.stop();
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });

  const videoBlob = await done;
  const url = URL.createObjectURL(videoBlob);

  return {
    id: crypto.randomUUID(),
    type: 'video',
    name: `AI Clip: ${prompt.slice(0, 20) || 'Motion'}`,
    url,
    thumbnail: thumbUrl,
    duration,
    prompt,
    source: 'ai',
  };
}

export async function generateAudioAsset(options: {
  mode: 'music' | 'voice';
  prompt: string;
  mood?: string;
  duration?: number;
}): Promise<MediaAsset> {
  const duration = Math.max(3, Math.min(20, options.duration || 10));
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);

  const master = offline.createGain();
  master.gain.value = 0.65;
  master.connect(offline.destination);

  if (options.mode === 'music') {
    const mood = options.mood || 'cinematic';
    const chords =
      mood === 'upbeat'
        ? [
            [261.63, 329.63, 392.0, 493.88],
            [293.66, 369.99, 440.0, 523.25],
            [220.0, 261.63, 329.63, 392.0],
            [246.94, 293.66, 392.0, 493.88],
          ]
        : [
            [220.0, 261.63, 329.63, 392.0],
            [174.61, 220.0, 261.63, 329.63],
            [196.0, 246.94, 293.66, 392.0],
            [164.81, 196.0, 246.94, 329.63],
          ];

    const stepDur = duration / chords.length;
    chords.forEach((chord, idx) => {
      const start = idx * stepDur;
      chord.forEach((freq) => {
        const osc = offline.createOscillator();
        const gain = offline.createGain();
        const filter = offline.createBiquadFilter();

        osc.type = mood === 'upbeat' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(mood === 'upbeat' ? 1800 : 950, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, start + stepDur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);

        osc.start(start);
        osc.stop(start + stepDur + 0.05);
      });
    });

    // Gentle rhythmic pulse
    const beatInterval = mood === 'upbeat' ? 0.5 : 1.0;
    for (let t = 0; t < duration; t += beatInterval) {
      const osc = offline.createOscillator();
      const g = offline.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(95, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  } else {
    // AI Voiceover cadence placeholder + gentle intro chime
    const words = Math.max(4, Math.min(20, options.prompt.split(/\s+/).length));
    const syllableDur = (duration - 0.4) / words;
    for (let i = 0; i < words; i++) {
      const t = 0.2 + i * syllableDur;
      const osc = offline.createOscillator();
      const g = offline.createGain();
      const filter = offline.createBiquadFilter();
      osc.type = 'sawtooth';
      const baseFreq = 135 + ((i * 29) % 55);
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.linearRampToValueAtTime(baseFreq * 1.12, t + syllableDur * 0.5);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, t);
      filter.Q.setValueAtTime(2.5, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + syllableDur * 0.85);
      osc.connect(filter);
      filter.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + syllableDur);
    }
  }

  const rendered = await offline.startRendering();
  const wavBlob = audioBufferToWavBlob(rendered);
  const url = URL.createObjectURL(wavBlob);
  const waveform = extractWaveform(rendered, 64);

  return {
    id: crypto.randomUUID(),
    type: 'audio',
    name:
      options.mode === 'music'
        ? `Music (${options.mood || 'cinematic'})`
        : `Voice: ${options.prompt.slice(0, 18) || 'Narration'}`,
    url,
    duration,
    prompt: options.prompt,
    source: 'ai',
    waveform,
  };
}
