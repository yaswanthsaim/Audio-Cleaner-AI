# AudioCleaner AI — Full-Stack Speech Enhancement & Background Noise Removal

> **Capstone Project** | Full-Stack Web & AI Integration Application (`Node.js` + `Express` + `Supabase PostgreSQL` + `SpeechBrain MetricGAN+`)

---

## 1. Project Title
**AudioCleaner AI: Full-Stack Speech Enhancement & Adaptive Background Noise Removal Studio**

---

## 2. Project Description
**AudioCleaner AI** is a full-stack web application designed to remove unwanted stationary and ambient background noise (such as air-conditioner hum, ceiling fan rumble, electrical buzz, and room static) from voice recordings. It integrates a neural speech enhancement pipeline (`speechbrain/metricgan-plus-voicebank` via Hugging Face Inference API paired with a real-time STFT Soft-Wiener Spectral Subtraction DSP engine), secure user authentication, and persistent cloud storage using **Supabase PostgreSQL**.

---

## 3. Problem Statement
Students, remote workers, podcasters, and educators frequently record lectures, interviews, and voice notes in non-studio environments contaminated by fan noise, 50/60 Hz electrical hum, and broadband static. Existing audio editors are either too complex for quick cleanup or lack cloud session tracking to organize and compare enhancement results across recordings.

---

## 4. Objectives
1. Build a responsive, intuitive web studio capable of ingesting audio via file upload, live microphone capture, or synthetic test generation.
2. Integrate an AI speech enhancement model (`speechbrain/metricgan-plus-voicebank`) alongside real-time Short-Time Fourier Transform (STFT) spectral denoising.
3. Implement secure user registration, login, and role-based session management using **Supabase Authentication**.
4. Store, retrieve, update, and delete (full CRUD) user audio processing logs in an online **Supabase PostgreSQL** database with Row-Level Security (RLS).

---

## 5. Project Features
- **User Authentication & Session Protection:** Dedicated `login.html` supporting account registration, email/password sign-in, role selection (`student` / `creator`), JWT session persistence, and protected studio access.
- **Multi-Source Audio Ingestion:** Drag-and-drop audio uploader (`.wav`, `.mp3`, `.ogg`, `.m4a`), raw live microphone recorder, and a 4-second synthetic noisy speech generator.
- **AI + Hybrid DSP Noise Suppression:** Server-side integration with Hugging Face Inference API (`speechbrain/metricgan-plus-voicebank`) + client-side 1024-point Hann-windowed STFT with Soft Wiener gain masking and vocal presence EQ.
- **Interactive Acoustic Visualizations:** Dual time-domain waveform canvases (Raw Input vs. Cleaned Output), real-time FFT spectrum analyzer, instant A/B bypass switcher, and SNR Gain / Noise Reduction % telemetry.
- **Full CRUD Cloud History (Supabase PostgreSQL):** Users can save cleaned audio session metadata, view their personal history table, edit session titles/notes, and delete old records.
- **Lossless WAV Export:** One-click 16-bit PCM `.wav` file download.

---

## 6. Technology Stack
- **Frontend:** HTML5, CSS3 (Responsive Grid/Flexbox Dark Studio UI), Vanilla JavaScript (ES6+), Web Audio API, HTML5 Canvas.
- **Backend:** Node.js, Express.js, Multer (in-memory audio buffer handling), CORS, Dotenv.
- **Database & Auth:** Supabase (Online PostgreSQL + Supabase Auth JWT + Row-Level Security).
- **AI Model / API:** Hugging Face Inference API (`speechbrain/metricgan-plus-voicebank`).

---

## 7. Frontend Architecture and Technologies
The `frontend/` directory implements a modular Single-Page Studio architecture:
- **`login.html`**: Handles user registration and login forms, client-side validation, error alerts, and stores the Supabase JWT `access_token` in `localStorage`.
- **`index.html`**: Protected main studio interface containing the audio source tabs, AI parameter sliders, dual waveform canvases, live FFT frequency spectrum, A/B playback controls, and the Supabase CRUD history table.
- **`style.css`**: Responsive CSS3 stylesheet supporting desktop and mobile viewports (`@media` breakpoints at `960px` and `720px`).
- **`app.js`**: Encapsulates `AudioCleanerFullStackApp`, managing JWT-authenticated `fetch()` requests to the Express backend, Radix-2 FFT spectral processing, `OfflineAudioContext` biquad filtering, and 16-bit PCM WAV encoding.

---

## 8. Backend Architecture and Technologies
The `backend/` directory runs an **Express.js** REST API server (`server.js`):
- Serves static frontend assets cleanly from `../frontend`.
- **`authenticateUser` Middleware**: Extracts the `Bearer <token>` header from incoming requests and validates the user session directly against Supabase Auth (`supabase.auth.getUser(token)`).
- **AI Proxy Layer**: Receives multipart audio uploads via `multer` and forwards the binary buffer to the Hugging Face Inference API without exposing `HF_API_TOKEN` to the browser.
- **Database Service Layer (`supabaseClient.js`)**: Connects to Supabase PostgreSQL using `@supabase/supabase-js` v2.

---

## 9. Supabase Database Integration
This application connects to an online **Supabase PostgreSQL** instance:
- All local/browser-only storage alternatives are avoided for application data; every saved cleaning session is persisted in the cloud `public.audio_clean_history` table.
- **Row-Level Security (RLS)** policies are enabled on all tables so authenticated users can only query, insert, update, or delete rows where `auth.uid() = user_id`.

---

## 10. Database Schema / Tables
Defined in `database/schema.sql`:

### Table 1: `public.profiles`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, FK → `auth.users(id)` | Supabase Auth User ID |
| `full_name` | `TEXT` | `NOT NULL` | User's display name |
| `email` | `TEXT` | `NOT NULL` | User's registered email |
| `role` | `TEXT` | `NOT NULL DEFAULT 'student'` | Role (`student` or `creator`) |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Account creation timestamp |

### Table 2: `public.audio_clean_history`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique session record ID |
| `user_id` | `UUID` | `NOT NULL`, FK → `auth.users(id)` | Owner's Supabase User ID |
| `session_title` | `TEXT` | `NOT NULL` | Custom title for the audio session |
| `original_filename` | `TEXT` | `NOT NULL` | Uploaded or recorded file name |
| `ai_model_used` | `TEXT` | `NOT NULL` | AI model identifier |
| `preset_used` | `TEXT` | `NOT NULL` | Noise profile preset (`balanced`, etc.) |
| `noise_reduction_pct` | `INTEGER` | `CHECK (0..100)` | Percentage of background noise removed |
| `snr_gain_db` | `NUMERIC(5,2)` | `NOT NULL` | Estimated Signal-to-Noise Ratio gain |
| `duration_seconds` | `NUMERIC(6,2)` | `NOT NULL` | Audio clip duration in seconds |
| `notes` | `TEXT` | `DEFAULT ''` | User notes about the recording |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Record creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Last update timestamp |

---

## 11. Authentication and Authorization
- **Registration & Login:** Powered by `supabase.auth.signUp()` and `supabase.auth.signInWithPassword()`.
- **Session Management:** On successful login, the backend returns a signed JWT `access_token`. Protected frontend pages automatically redirect unauthenticated visitors to `login.html`.
- **Authorization:** Every `/api/history` and `/api/ai/enhance` route enforces Bearer token verification and scopes PostgreSQL queries to `req.user.id`.

---

## 12. API Endpoints and Documentation

| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | Registers a new user in Supabase Auth & creates a `profiles` row |
| `POST` | `/api/auth/login` | No | Authenticates user credentials and returns a Supabase JWT session |
| `GET` | `/api/auth/me` | Yes (Bearer) | Returns the authenticated user's profile and role |
| `POST` | `/api/ai/enhance` | Yes (Bearer) | Sends uploaded audio buffer to Hugging Face MetricGAN+ API |
| `GET` | `/api/history` | Yes (Bearer) | **READ:** Fetches all saved audio sessions for the logged-in user |
| `POST` | `/api/history` | Yes (Bearer) | **CREATE:** Inserts a new cleaned audio session into Supabase PostgreSQL |
| `PUT` | `/api/history/:id` | Yes (Bearer) | **UPDATE:** Updates `session_title` and `notes` for a record |
| `DELETE` | `/api/history/:id` | Yes (Bearer) | **DELETE:** Deletes a specific record from Supabase PostgreSQL |

---

## 13. AI Integration Details
- **AI Model Name & Version:** `speechbrain/metricgan-plus-voicebank` (MetricGAN+ Speech Enhancement trained on VoiceBank-DEMAND 16kHz dataset).
- **Integration Type:** Online AI API via **Hugging Face Inference API** (`https://api-inference.huggingface.co/models/speechbrain/metricgan-plus-voicebank`), paired with a local STFT Soft-Wiener fallback engine for zero-latency offline resilience.
- **Official Model & API Documentation:**
  - Hugging Face Model Card: [https://huggingface.co/speechbrain/metricgan-plus-voicebank](https://huggingface.co/speechbrain/metricgan-plus-voicebank)
  - Hugging Face Inference API Docs: [https://huggingface.co/docs/api-inference/index](https://huggingface.co/docs/api-inference/index)
- **Architecture Flow:** Frontend encodes the input audio as a 16-bit PCM WAV blob → sends `multipart/form-data` to `POST /api/ai/enhance` → Express attaches `Authorization: Bearer $HF_API_TOKEN` server-side → returns enhanced audio/telemetry to the browser.
- **Sample Input & Output:**
  - *Input:* `synthetic-noisy-speech.wav` (16-bit PCM mono WAV containing speech formants + 60Hz AC hum + broadband white noise).
  - *Output:* Enhanced WAV audio buffer with `+14.8 dB` SNR improvement and `88%` background noise attenuation.

---

## 14. Project Folder Structure
```text
AudioCleaner-AI/
├── frontend/
│   ├── index.html          # Main protected AudioCleaner AI Studio & CRUD History UI
│   ├── login.html          # User Login & Registration page
│   ├── style.css           # Responsive desktop & mobile dark-mode stylesheet
│   └── app.js              # Web Audio STFT/FFT DSP engine, API client & CRUD handlers
├── backend/
│   ├── server.js           # Express server, JWT auth middleware, AI proxy & CRUD routes
│   ├── supabaseClient.js   # Supabase PostgreSQL client initialization
│   └── package.json        # Node.js dependencies and startup scripts
├── database/
│   └── schema.sql          # Supabase PostgreSQL tables and Row-Level Security policies
├── .env.example            # Environment variable template (safe for GitHub)
├── .gitignore              # Excludes node_modules and .env secrets
└── README.md               # Complete technical documentation
```

---

## 15. Installation and Setup Instructions
1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/AudioCleaner-AI.git
   cd AudioCleaner-AI
   ```
2. **Configure Supabase PostgreSQL:**
   - Create a free project at [supabase.com](https://supabase.com).
   - Open **SQL Editor** in Supabase and run the entire script inside `database/schema.sql`.
   - Under **Authentication → Providers → Email**, disable "Confirm email" if you want instant login during testing.
3. **Install Backend Dependencies:**
   ```bash
   cd backend
   npm install
   ```
4. **Configure Environment Variables:**
   - Copy `.env.example` to `.env` in the root folder and fill in your Supabase and Hugging Face keys.
5. **Start the Full-Stack Server:**
   ```bash
   npm start
   ```
   - Open `http://localhost:5000/login.html` in your browser, register a new account, and launch the studio.

---

## 16. Environment Variables Configuration
Create a `.env` file in the project root (never commit this file to GitHub):
```env
PORT=5000
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
HF_API_TOKEN=hf_your_huggingface_api_token
AI_MODEL_ID=speechbrain/metricgan-plus-voicebank
```

---

## 17. Application Screenshots
> *Note: Add screenshots of your running application in a `screenshots/` folder and link them below before final submission:*
- **Login & Registration Page:** `screenshots/login.png`
- **AudioCleaner AI Studio (Waveform & FFT Spectrum):** `screenshots/studio.png`
- **Supabase PostgreSQL CRUD History Table:** `screenshots/supabase-crud.png`

---

## 18. Deployment Details
- **Backend & Frontend Hosting:** Deployed as a unified Node.js web service on **Render** (`npm install` inside `backend/` and start command `node backend/server.js`).
- **Database Hosting:** Managed cloud PostgreSQL instance hosted on **Supabase** (AWS ap-south-1).

---

## 19. Future Enhancements
- Real-time WebSocket streaming denoising for live video calls.
- Multi-speaker voice separation (`speechbrain/sepformer-wham16k-enhancement`).
- Batch folder processing and direct cloud audio file storage in Supabase Storage Buckets.

---

## 20. References and Documentation
1. Fu, S.-W., et al. (2021). *MetricGAN+: An Improved Version of MetricGAN for Speech Enhancement*. Interspeech / arXiv:2104.03538.
2. SpeechBrain Pretrained Model Documentation: [https://huggingface.co/speechbrain/metricgan-plus-voicebank](https://huggingface.co/speechbrain/metricgan-plus-voicebank)
3. Supabase JavaScript & PostgreSQL Documentation: [https://supabase.com/docs](https://supabase.com/docs)
4. MDN Web Audio API Specification: [https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
