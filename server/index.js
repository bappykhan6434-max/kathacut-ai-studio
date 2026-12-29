import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import ffmpegPath from 'ffmpeg-static';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const EXPORT_ROOT = path.join(os.tmpdir(), 'kathacut-exports');
fs.mkdirSync(EXPORT_ROOT, { recursive: true });

const upload = multer({
  dest: path.join(EXPORT_ROOT, 'uploads'),
  limits: { fileSize: 100 * 1024 * 1024 },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'KathaCut MP4 Export Engine' });
});

// 1. Start export job
app.post('/api/export/start', (req, res) => {
  const { fps = 24, width = 1280, height = 720, filename = 'kathacut-video.mp4' } = req.body || {};
  const jobId = crypto.randomUUID();
  const jobDir = path.join(EXPORT_ROOT, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  fs.writeFileSync(
    path.join(jobDir, 'meta.json'),
    JSON.stringify({ fps, width, height, filename, frameIndex: 0 })
  );

  res.json({ jobId });
});

const isValidJobId = (id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

// 2. Upload packed JPEG frames: [uint32LE count][uint32LE len1][bytes1]...
app.post(
  '/api/export/:jobId/frames',
  express.raw({ type: 'application/octet-stream', limit: '80mb' }),
  (req, res) => {
    const { jobId } = req.params;
    if (!isValidJobId(jobId)) {
      return res.status(400).json({ error: 'Invalid job ID' });
    }
    const jobDir = path.join(EXPORT_ROOT, jobId);
    const metaPath = path.join(jobDir, 'meta.json');

    if (!fs.existsSync(metaPath)) {
      return res.status(404).json({ error: 'Export job not found' });
    }

    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 4) {
      return res.status(400).json({ error: 'Invalid frame payload' });
    }

    let offset = 0;
    const count = buf.readUInt32LE(offset);
    offset += 4;

    for (let i = 0; i < count; i++) {
      if (offset + 4 > buf.length) break;
      const len = buf.readUInt32LE(offset);
      offset += 4;
      if (offset + len > buf.length) break;
      const frameBuf = buf.subarray(offset, offset + len);
      offset += len;

      const frameName = `frame_${String(meta.frameIndex).padStart(5, '0')}.jpg`;
      fs.writeFileSync(path.join(jobDir, frameName), frameBuf);
      meta.frameIndex += 1;
    }

    fs.writeFileSync(metaPath, JSON.stringify(meta));
    res.json({ received: count, totalFrames: meta.frameIndex });
  }
);

// 3. Finish export: optional audio.wav -> FFmpeg encode -> stream MP4
app.post('/api/export/:jobId/finish', upload.single('audio'), (req, res) => {
  const { jobId } = req.params;
  if (!isValidJobId(jobId)) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Invalid job ID' });
  }
  const jobDir = path.join(EXPORT_ROOT, jobId);
  const metaPath = path.join(jobDir, 'meta.json');

  if (!fs.existsSync(metaPath)) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(404).json({ error: 'Export job not found' });
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const audioFile = req.file;
  if (!meta.frameIndex || meta.frameIndex <= 0) {
    if (audioFile && fs.existsSync(audioFile.path)) fs.unlinkSync(audioFile.path);
    fs.rmSync(jobDir, { recursive: true, force: true });
    return res.status(400).json({ error: 'No frames uploaded for export' });
  }

  const outputPath = path.join(jobDir, 'output.mp4');

  const args = [
    '-y',
    '-framerate',
    String(meta.fps || 24),
    '-i',
    path.join(jobDir, 'frame_%05d.jpg'),
  ];

  if (audioFile) {
    args.push('-i', audioFile.path);
  }

  args.push(
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p'
  );

  if (audioFile) {
    args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  } else {
    args.push('-an');
  }

  args.push('-movflags', '+faststart', outputPath);

  const ff = spawn(ffmpegPath || 'ffmpeg', args);
  let stderr = '';
  ff.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  ff.on('close', (code) => {
    if (audioFile && fs.existsSync(audioFile.path)) {
      fs.unlinkSync(audioFile.path);
    }

    if (code !== 0 || !fs.existsSync(outputPath)) {
      console.error('FFmpeg failed:', stderr);
      fs.rmSync(jobDir, { recursive: true, force: true });
      return res.status(500).json({ error: 'FFmpeg encoding failed', details: stderr.slice(-500) });
    }

    const safeName = (meta.filename || 'kathacut-video.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);

    const cleanup = () => fs.rmSync(jobDir, { recursive: true, force: true });
    const stream = fs.createReadStream(outputPath);
    stream.pipe(res);
    stream.on('close', cleanup);
    stream.on('error', cleanup);
  });
});

app.listen(PORT, () => {
  console.log(`KathaCut MP4 Export Server running on http://localhost:${PORT}`);
});
