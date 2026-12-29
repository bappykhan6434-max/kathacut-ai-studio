# KathaCut AI Studio — Windows One-Click Setup (বাংলা)

## একবারের সেটআপ
1. GitHub থেকে KathaCut AI Studio ZIP ডাউনলোড করে Windows PC-তে একটি স্থায়ী ফোল্ডারে Extract করুন (যেমন `Documents\KathaCut AI Studio`)।
2. Windows-এ Node.js 22 LTS (22.12 বা নতুন) ইনস্টল থাকতে হবে: https://nodejs.org/
3. Extract করা ফোল্ডারের ভেতরে `Install-KathaCut-Desktop.bat`-এ ডাবল-ক্লিক করুন।
4. Desktop-এ **KathaCut AI Studio** শর্টকাট তৈরি হবে।

## প্রতিদিন ব্যবহার
- Desktop-এর **KathaCut AI Studio** আইকনে ডাবল-ক্লিক করুন।
- প্রথমবার চালু হলে প্রয়োজনীয় npm package স্বয়ংক্রিয়ভাবে ইনস্টল হবে; ইন্টারনেট সংযোগ লাগবে।
- অ্যাপ প্রস্তুত হলে Chrome app window-তে খুলবে। Chrome না থাকলে default browser-এ খুলবে।
- সব কাজ শেষ হলে প্রজেক্ট ফোল্ডারের `KathaCut-Stop.bat`-এ ডাবল-ক্লিক করুন।

## সমস্যা হলে
- Node.js না থাকলে Node.js 22 LTS ইনস্টল করে আবার চালান।
- startup log: `%LOCALAPPDATA%\KathaCutAIStudio\server.log`
- dependency install log: `%LOCALAPPDATA%\KathaCutAIStudio\install.log`
- 3001 বা 5173 port অন্য অ্যাপ ব্যবহার করলে সেই অ্যাপ বন্ধ করে আবার চেষ্টা করুন।

## নিরাপত্তা ও সীমাবদ্ধতা
- কোনো paid API বা hosting ব্যবহার করা হয় না।
- এটি local app; PC চালু থাকতে হবে।
- Export-এর জন্য server-এর bundled `ffmpeg-static` binary ব্যবহার করা হবে।
