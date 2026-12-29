# KathaCut AI Studio

আইডিয়া থেকে ইমেজ, ভিডিও ও অডিও তৈরি এবং CapCut-এর মতো টাইমলাইনে এডিট করে MP4 ডাউনলোড করার ওয়েব অ্যাপ।

## নিজের কম্পিউটারে চালানোর নিয়ম (Setup)

১. আপনার কম্পিউটারে **Node.js (v18+)** এবং **FFmpeg** ইনস্টল থাকতে হবে:
   - Node.js: https://nodejs.org
   - FFmpeg (Windows): `winget install Gyan.FFmpeg` অথবা https://ffmpeg.org/download.html
   - FFmpeg (Mac): `brew install ffmpeg`
   - FFmpeg (Linux/Ubuntu): `sudo apt install ffmpeg`

২. এই ফোল্ডারের ভেতরে টার্মিনাল খুলে নিচের কমান্ডগুলো চালান:
```bash
npm install
npm run dev:all
```

৩. এরপর ব্রাউজারে খুলুন:
`http://localhost:5173`
