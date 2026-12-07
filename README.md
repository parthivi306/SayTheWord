# SayTheWord

<p align="center">
  <img src="website/logo.jpg" alt="SayTheWord Logo" width="96" />
</p>

**SayTheWord** is an AI-powered, privacy-first voice assistant that turns spoken instructions into automated, multi-step actions across mobile apps—with **24-hour ephemeral data privacy**.

- **Live Website:** https://parthivi306.github.io/SayTheWord/
- **Repository:** https://github.com/parthivi306/SayTheWord

---

## The Problem & Our Solution

- **The Problem:** Sending personalized LinkedIn connection notes, WhatsApp replies, or follow-up emails on mobile requires repetitive tapping, constant app switching, and manual copy-pasting. Existing voice assistants only answer basic questions while storing your voice history indefinitely.
- **Our Solution:** SayTheWord listens to your command, reads the active profile on your screen using **Android Accessibility Services** and **Gemini Screen-Share Vision**, extracts the recipient's `{first_name}` into your personalized outreach template, pauses for your confirmation (or runs in **Auto-Pilot**), executes the taps and typing, and **automatically deletes all session data after 24 hours**.

---

## Key Features

- **Personalized Outreach (`{first_name}` Auto-Extraction):** Automatically reads the visible profile name and fills your custom outreach template before sending.
- **Hybrid UI Grounding:** Combines fast Android Accessibility view-tree matching with `takeScreenshot()` multimodal Gemini Vision fallback.
- **Connected Apps Selector:** Works with LinkedIn, WhatsApp, Gmail, or any custom app package.
- **Human-in-the-Loop Safety:** Editable pre-send confirmation gate plus an always-on-top floating **Stop** HUD (`FloatingHudManager`).
- **24-Hour Ephemeral Privacy:** `EphemeralStorageManager` automatically purges all local session commands and drafts after 24 hours (with a 1-tap **Purge** option).
- **Gemini + Custom AI Support:** Supports **Gemini 2.5 Flash**, **Gemini 2.5 Pro**, and **Custom** AI models/tones.

---

## Project Structure

```text
SayTheWord/
├── app/                         # Native Android App (Kotlin + Jetpack Compose)
│   └── src/main/java/com/parth/voiceassistant/
│       ├── MainActivity.kt      # 3-tab UI (Voice, Workflows, Settings)
│       ├── ai/                  # AiPlanner interface & GeminiClient
│       ├── automation/          # VoiceAccessibilityService & FloatingHudManager
│       └── storage/             # EphemeralStorageManager (24h TTL auto-purge)
├── website/                     # 14-page Interactive Website + Voice AI Demo
│   ├── index.html               # Continuous scroll flow + Phone Simulator
│   ├── app.js                   # Gemini voice brain, live captions & Auto-Pilot
│   ├── styles.css               # Dark wine, cream & terracotta theme
│   └── ...                      # Features, Workflows, Privacy, FAQs, Settings, Docs
└── index.html                   # Root redirect to website/index.html
```

---

## Getting Started

### 1. Try the Website
Visit https://parthivi306.github.io/SayTheWord/ or open `website/index.html` locally in Chrome or Edge.
- To enable full live Gemini voice Q&A and drafting, get a free API key from [Google AI Studio](https://aistudio.google.com/apikey), paste it in **Settings**, and click **Save Settings**.

### 2. Build & Run the Android App
1. Install **Android Studio** and open the root `SayTheWord` folder.
2. Connect your Android phone with **USB Debugging** enabled and click **Run**.
3. Enable **Accessibility Service** and **Display over other apps** when prompted inside the app.
4. Paste your Gemini API key in the **Settings** tab.

---

## Contact

- **Email:** parthivigupta306@gmail.com
- **Location:** Kanpur, Uttar Pradesh, India
