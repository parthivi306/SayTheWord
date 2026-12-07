// --- Simulator Elements (present on index.html) ---
const commandInput = document.getElementById("commandInput");
const targetAppSelect = document.getElementById("targetAppSelect");
const customAppInput = document.getElementById("customAppInput");
const outreachTemplateInput = document.getElementById("outreachTemplateInput");
const autoPilotToggle = document.getElementById("autoPilotToggle");
const micBtn = document.getElementById("micBtn");

const DEFAULT_OUTREACH_TEMPLATE =
  "Hi {first_name}, I came across your recent work and would love to connect and exchange ideas!";

if (outreachTemplateInput) {
  outreachTemplateInput.value =
    localStorage.getItem("outreach_template") || DEFAULT_OUTREACH_TEMPLATE;
  outreachTemplateInput.addEventListener("input", () => {
    localStorage.setItem("outreach_template", outreachTemplateInput.value);
  });
}

document.querySelectorAll(".template-preset").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!outreachTemplateInput) return;
    outreachTemplateInput.value = btn.dataset.tpl;
    localStorage.setItem("outreach_template", outreachTemplateInput.value);
  });
});

const demoModePill = document.getElementById("demoModePill");
function refreshDemoModePill() {
  if (!demoModePill) return;
  const hasKey = !!(localStorage.getItem("gemini_api_key") || "").trim();
  if (hasKey) {
    demoModePill.textContent = `Mode: Live Gemini Connected (${getEffectiveModel()})`;
    demoModePill.classList.add("live");
  } else {
    demoModePill.textContent = "Mode: Interactive Simulation (Add API Key below for Live Gemini)";
    demoModePill.classList.remove("live");
  }
}
refreshDemoModePill();

if (targetAppSelect) {
  targetAppSelect.value = localStorage.getItem("connected_app") || "linkedin";
  if (customAppInput) {
    customAppInput.value = localStorage.getItem("custom_app_name") || "";
    customAppInput.classList.toggle("hidden", targetAppSelect.value !== "custom");
    customAppInput.addEventListener("input", () => {
      localStorage.setItem("custom_app_name", customAppInput.value.trim());
      updatePhoneMockupForCommand(commandInput?.value || "");
    });
  }
  targetAppSelect.addEventListener("change", () => {
    localStorage.setItem("connected_app", targetAppSelect.value);
    customAppInput?.classList.toggle("hidden", targetAppSelect.value !== "custom");
    updatePhoneMockupForCommand(commandInput?.value || "");
  });
}
const runBtn = document.getElementById("runBtn");
const confirmCard = document.getElementById("confirmCard");
const planSummary = document.getElementById("planSummary");
const draftBox = document.getElementById("draftBox");
const confirmRunBtn = document.getElementById("confirmRunBtn");
const cancelBtn = document.getElementById("cancelBtn");

const floatingHud = document.getElementById("floatingHud");
const hudText = document.getElementById("hudText");
const hudStopBtn = document.getElementById("hudStopBtn");
const mockAppHeader = document.getElementById("mockAppHeader");
const mockAvatar = document.getElementById("mockAvatar");
const mockName = document.getElementById("mockName");
const mockRole = document.getElementById("mockRole");
const mockConnectBtn = document.getElementById("mockConnectBtn");
const mockNoteBox = document.getElementById("mockNoteBox");
const mockNoteText = document.getElementById("mockNoteText");
const mockSendBtn = document.getElementById("mockSendBtn");
const phoneStatus = document.getElementById("phoneStatus");

const ephemeralToast = document.getElementById("ephemeralToast");
const ephemeralCountdown = document.getElementById("ephemeralCountdown");
const wipeNowBtn = document.getElementById("wipeNowBtn");
let purgeTimerId = null;

function startEphemeralCountdown() {
  if (!ephemeralToast || !ephemeralCountdown) return;
  clearInterval(purgeTimerId);
  let remainingSec = 24 * 60 * 60 - 1;
  ephemeralToast.classList.remove("hidden");

  const render = () => {
    const h = String(Math.floor(remainingSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((remainingSec % 3600) / 60)).padStart(2, "0");
    const s = String(remainingSec % 60).padStart(2, "0");
    ephemeralCountdown.textContent = `Sent! Auto-purging in ${h}:${m}:${s}`;
  };
  render();
  purgeTimerId = setInterval(() => {
    if (remainingSec > 0) remainingSec -= 1;
    render();
  }, 1000);
}

if (wipeNowBtn) {
  wipeNowBtn.addEventListener("click", () => {
    clearInterval(purgeTimerId);
    ephemeralToast?.classList.add("hidden");
    mockNoteBox?.classList.add("hidden");
    if (mockNoteText) mockNoteText.textContent = "";
    if (draftBox) draftBox.value = "";
    if (phoneStatus) phoneStatus.textContent = "Wiped cleanly! Zero session trace remains.";
  });
}

let cancelled = false;

// Pre-fill simulator from URL query (?cmd=...)
if (commandInput) {
  const params = new URLSearchParams(window.location.search);
  const presetCmd = params.get("cmd");
  if (presetCmd) {
    commandInput.value = presetCmd;
    setTimeout(() => scrollToSection("simulator"), 250);
  }
}

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    if (commandInput) commandInput.value = chip.dataset.cmd;
  });
});

if (micBtn && commandInput) {
  const micSvgHtml = micBtn.innerHTML;
  micBtn.addEventListener("click", () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Please type your command.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    micBtn.textContent = "...";
    recognition.onresult = (event) => {
      commandInput.value = event.results[0][0].transcript;
      micBtn.innerHTML = micSvgHtml;
    };
    recognition.onerror = () => {
      micBtn.innerHTML = micSvgHtml;
    };
    recognition.start();
  });
}

if (runBtn && commandInput) {
  runBtn.addEventListener("click", async () => {
    const cmd = commandInput.value.trim();
    if (!cmd) return;

    updatePhoneMockupForCommand(cmd);
    const tone = getEffectiveTone();
    const geminiKey = localStorage.getItem("gemini_api_key");

    if (geminiKey) {
      phoneStatus.textContent = "Gemini is drafting...";
      const aiDraft = await draftWithGemini(geminiKey, cmd, tone);
      planSummary.textContent = aiDraft.summary;
      draftBox.value = aiDraft.draft;
    } else {
      planSummary.textContent = `Plan (${tone}): Open target app → locate recipient → paste personalized message.`;
      draftBox.value = generateDraft(cmd, tone);
    }

    if (autoPilotToggle && autoPilotToggle.checked) {
      confirmCard.classList.add("hidden");
      confirmRunBtn.click();
    } else {
      confirmCard.classList.remove("hidden");
      phoneStatus.textContent = "Waiting for your confirmation...";
    }
  });
}

if (cancelBtn) {
  cancelBtn.addEventListener("click", () => {
    confirmCard.classList.add("hidden");
    phoneStatus.textContent = "Cancelled";
  });
}

if (hudStopBtn) {
  hudStopBtn.addEventListener("click", () => {
    cancelled = true;
    floatingHud.classList.add("hidden");
    phoneStatus.textContent = "Stopped by user";
  });
}

if (confirmRunBtn) {
  confirmRunBtn.addEventListener("click", async () => {
    cancelled = false;
    confirmCard.classList.add("hidden");
    mockNoteBox.classList.add("hidden");
    mockNoteText.textContent = "";
    floatingHud.classList.remove("hidden");

    await step("Opening target app...", 650);
    if (cancelled) return;

    mockConnectBtn.classList.add("highlight");
    await step(`Tapping ${mockConnectBtn.textContent}...`, 750);
    mockConnectBtn.classList.remove("highlight");
    if (cancelled) return;

    mockNoteBox.classList.remove("hidden");
    hudText.textContent = "Typing personalized message...";
    await typeText(draftBox.value);
    if (cancelled) return;

    mockSendBtn.classList.add("highlight");
    await step(`Sending via ${mockAppHeader.textContent.split("•")[0].trim()}...`, 750);
    mockSendBtn.classList.remove("highlight");
    if (cancelled) return;

    floatingHud.classList.add("hidden");
    phoneStatus.textContent = "Action completed";
    startEphemeralCountdown();
  });
}

function extractTargetPerson(cmd) {
  const match = cmd.match(/\bto\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (match && match[1]) {
    const parts = match[1].trim().split(/\s+/);
    const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    const last = parts[1] ? parts[1].charAt(0).toUpperCase() + parts[1].slice(1) : "";
    return { firstName: first, fullName: last ? `${first} ${last}` : first };
  }
  return { firstName: "Alex", fullName: "Alex Rivera" };
}

function updatePhoneMockupForCommand(cmd) {
  if (!mockAppHeader) return;
  const lower = cmd.toLowerCase();
  const chosenApp = targetAppSelect?.value || "linkedin";
  const isWhatsapp = lower.includes("whatsapp") || (!lower.includes("linkedin") && !lower.includes("email") && chosenApp === "whatsapp");
  const isEmail = lower.includes("email") || lower.includes("gmail") || (!lower.includes("linkedin") && !lower.includes("whatsapp") && chosenApp === "gmail");
  const isCustomApp = chosenApp === "custom" && !lower.includes("linkedin") && !lower.includes("whatsapp") && !lower.includes("email");

  if (isCustomApp) {
    const appName = (customAppInput?.value || "Custom App").trim();
    const person = extractTargetPerson(cmd);
    mockAppHeader.textContent = `${appName} • Direct Message`;
    mockAvatar.textContent = person.firstName.slice(0, 2).toUpperCase();
    mockName.textContent = person.fullName;
    mockRole.textContent = `Custom Intent in ${appName}`;
    mockConnectBtn.textContent = "Connect";
    mockSendBtn.textContent = `Send via ${appName}`;
  } else if (isWhatsapp) {
    mockAppHeader.textContent = "WhatsApp • Chat";
    mockAvatar.textContent = "SC";
    mockName.textContent = "Sarah Chen";
    mockRole.textContent = "Online";
    mockConnectBtn.textContent = "Reply";
    mockSendBtn.textContent = "Send Message";
  } else if (isEmail) {
    mockAppHeader.textContent = "Gmail • Compose";
    mockAvatar.textContent = "JM";
    mockName.textContent = "Jordan Miles";
    mockRole.textContent = "jordan@novatech.io";
    mockConnectBtn.textContent = "Compose";
    mockSendBtn.textContent = "Send Email";
  } else {
    const person = extractTargetPerson(cmd);
    const initials = person.fullName
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    mockAppHeader.textContent = "LinkedIn • Profile";
    mockAvatar.textContent = initials || "AR";
    mockName.textContent = person.fullName;
    mockRole.textContent = "Content Creator & Partner";
    mockConnectBtn.textContent = "Connect";
    mockSendBtn.textContent = "Send Invitation";
  }
}

function generateDraft(cmd, tone) {
  const lower = cmd.toLowerCase();
  if (lower.includes("whatsapp")) {
    return tone === "Concise"
      ? "Running 10 mins late, see you soon!"
      : "Hey Sarah! Running about 10 mins behind, see you shortly!";
  }
  if (lower.includes("email") || lower.includes("gmail")) {
    return tone === "Concise"
      ? "Hi Jordan, following up on the Q4 design deck. Let me know your thoughts."
      : "Hi Jordan, hope you're doing well! Following up on the Q4 design deck, let me know your thoughts when you have a moment.";
  }
  const person = extractTargetPerson(cmd);
  const template =
    (outreachTemplateInput?.value || localStorage.getItem("outreach_template") || DEFAULT_OUTREACH_TEMPLATE).trim();
  return template.replace(/\{first_name\}/gi, person.firstName);
}

function getEffectiveEndpoint(model, apiKey) {
  const savedModel = localStorage.getItem("ai_model") || "gemini-2.5-flash";
  const customUrl = (localStorage.getItem("custom_ai_endpoint") || "").trim();
  if (savedModel === "custom" && customUrl && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1))/.test(customUrl)) {
    return customUrl;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

async function draftWithGemini(apiKey, cmd, tone) {
  const model = getEffectiveModel();
  const template =
    (outreachTemplateInput?.value || localStorage.getItem("outreach_template") || DEFAULT_OUTREACH_TEMPLATE).trim();
  const person = extractTargetPerson(cmd);
  try {
    const res = await fetch(
      getEffectiveEndpoint(model, apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `You are SayTheWord's mobile planner. Tone: ${tone}. Target First Name: ${person.firstName}. If this is a LinkedIn connection request, fill "{first_name}" in this exact template: "${template}". Command: "${cmd}". Return ONLY JSON: {"summary": "short 1-line plan", "draft": "personalized message"}.`
            }]
          }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        summary: parsed.summary || `Plan (${tone}): Execute workflow`,
        draft: (parsed.draft || generateDraft(cmd, tone)).replace(/\{first_name\}/gi, person.firstName)
      };
    }
  } catch (_) {}
  return {
    summary: `Plan (${tone}): Open LinkedIn → ${person.fullName} → Add personalized note.`,
    draft: generateDraft(cmd, tone)
  };
}

function step(label, ms) {
  hudText.textContent = label;
  phoneStatus.textContent = label;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function typeText(text) {
  for (let i = 0; i <= text.length; i++) {
    if (cancelled) return;
    mockNoteText.textContent = text.slice(0, i);
    await new Promise((r) => setTimeout(r, 16));
  }
}

// --- Mobile Responsive Navbar ---
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const navLinksContainer = document.getElementById("navLinks");
if (mobileMenuBtn && navLinksContainer) {
  mobileMenuBtn.addEventListener("click", () => {
    const isOpen = navLinksContainer.classList.toggle("open");
    mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
  });
}

// --- Sticky Nav Smooth Anchor Links & Scroll-Spy ---
const navLinks = document.querySelectorAll(".nav-link");
const trackedSections = ["home", "features", "workflows", "simulator", "privacy-section", "faq-section", "settings-section", "problem-solution", "contact"]
  .map((id) => document.getElementById(id))
  .filter(Boolean);

navLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    navLinksContainer?.classList.remove("open");
    mobileMenuBtn?.setAttribute("aria-expanded", "false");
    const targetId = link.getAttribute("data-section");
    if (!targetId) return;
    e.preventDefault();
    if (targetId === "home") {
      smoothScrollTo(0, 700);
    } else {
      scrollToSection(targetId);
    }
  });
});

if (trackedSections.length > 0) {
  window.addEventListener("scroll", () => {
    const scrollPos = window.scrollY + 150;
    let currentId = "home";
    for (const sec of trackedSections) {
      if (sec.offsetTop <= scrollPos) {
        currentId = sec.id;
      }
    }
    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("data-section") === currentId);
    });
  });
}

function smoothScrollTo(targetY, duration = 700) {
  const startY = window.scrollY;
  const diff = targetY - startY;
  let startTime = null;

  function stepScroll(timestamp) {
    if (!startTime) startTime = timestamp;
    const progress = Math.min((timestamp - startTime) / duration, 1);
    const ease = progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    window.scrollTo(0, startY + diff * ease);
    if (progress < 1) requestAnimationFrame(stepScroll);
  }

  requestAnimationFrame(stepScroll);
}

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - 76;
  smoothScrollTo(Math.max(0, y), 750);
}

// --- Global Gemini-Level Voice Assistant + Live Captions ---
const siteVoiceBtn = document.getElementById("siteVoiceBtn");
const siteVoiceLabel = document.getElementById("siteVoiceLabel");
const captionDock = document.getElementById("captionDock");
const userCaptionEl = document.getElementById("userCaption");
const aiCaptionEl = document.getElementById("aiCaption");
const aiTextInput = document.getElementById("aiTextInput");
const aiTextSendBtn = document.getElementById("aiTextSendBtn");

if (aiTextSendBtn && aiTextInput) {
  const sendTypedQuestion = () => {
    const q = aiTextInput.value.trim();
    if (!q) return;
    aiTextInput.value = "";
    handleSiteVoiceCommand(q);
  };
  aiTextSendBtn.addEventListener("click", sendTypedQuestion);
  aiTextInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendTypedQuestion();
  });
}

let siteRecognition = null;
let siteListening = false;
let isSpeaking = false;
let currentAiSpokenText = "";
let processedResultCount = 0;

function showCaptions(userText, aiText) {
  if (!captionDock) return;
  captionDock.classList.remove("hidden");
  if (userText !== null && userCaptionEl) {
    userCaptionEl.textContent = userText || "...";
  }
  if (aiText !== null && aiCaptionEl) {
    aiCaptionEl.textContent = aiText;
  }
}

if (siteVoiceBtn) {
  siteVoiceBtn.addEventListener("click", () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice assistant is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    if (siteListening) {
      siteListening = false;
      window.speechSynthesis?.cancel();
      try { siteRecognition?.stop(); } catch (_) {}
      siteVoiceBtn.classList.remove("listening");
      siteVoiceLabel.textContent = "AI Voice: Off";
      captionDock?.classList.add("hidden");
      return;
    }

    startVoiceRecognition(SpeechRecognition);
  });
}

let echoCooldownUntil = 0;

function isEchoFromSpeaker(transcriptLower) {
  if (!currentAiSpokenText) return false;
  if (currentAiSpokenText.includes(transcriptLower)) return true;
  const words = transcriptLower.split(/\s+/).filter((w) => w.length > 1);
  if (words.length === 0) return true;
  const matched = words.filter((w) => currentAiSpokenText.includes(w));
  return matched.length / words.length >= 0.4;
}

function startVoiceRecognition(SpeechRecognition) {
  siteRecognition = new SpeechRecognition();
  siteRecognition.lang = "en-US";
  siteRecognition.continuous = true;
  siteRecognition.interimResults = true;
  siteRecognition.maxAlternatives = 1;
  processedResultCount = 0;

  let settleTimer = null;
  let lastHeardText = "";

  siteRecognition.onresult = (event) => {
    const idx = event.results.length - 1;
    if (idx < processedResultCount) return;

    const result = event.results[idx];
    const transcript = result[0].transcript.trim();
    if (!transcript) return;

    const lower = transcript.toLowerCase();
    const isInterruptWord = /^(stop|wait|pause|quiet|shut up|hey|go to|scroll)\b/.test(lower);

    // Prevent AI from recording its own speaker output while still allowing intentional interruption
    if (isSpeaking || Date.now() < echoCooldownUntil) {
      if (!isInterruptWord && isEchoFromSpeaker(lower)) return;
      if (!isInterruptWord && isSpeaking && lower.split(/\s+/).length < 2) return;
      if (isSpeaking) {
        window.speechSynthesis?.cancel();
        isSpeaking = false;
        currentAiSpokenText = "";
      }
    }

    lastHeardText = transcript;
    showCaptions(transcript, null);

    if (result.isFinal) {
      clearTimeout(settleTimer);
      processedResultCount = idx + 1;
      lastHeardText = "";
      handleSiteVoiceCommand(transcript);
    } else {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (!lastHeardText) return;
        const cmdToRun = lastHeardText;
        processedResultCount = idx + 1;
        lastHeardText = "";
        handleSiteVoiceCommand(cmdToRun);
      }, 900);
    }
  };

  siteRecognition.onerror = (event) => {
    if (event.error === "no-speech" && siteListening && !isSpeaking) {
      showCaptions("...", "I didn't catch any audio, speak whenever you're ready.");
    } else if (event.error === "not-allowed") {
      siteListening = false;
      siteVoiceBtn?.classList.remove("listening");
      if (siteVoiceLabel) siteVoiceLabel.textContent = "Mic Blocked";
    }
  };

  siteRecognition.onend = () => {
    if (siteListening) {
      processedResultCount = 0;
      setTimeout(() => {
        if (siteListening) {
          try { siteRecognition.start(); } catch (_) {}
        }
      }, 150);
    }
  };

  siteListening = true;
  siteVoiceBtn.classList.add("listening");
  siteVoiceLabel.textContent = "Listening...";
  showCaptions("Listening...", "Ask me anything or say where to go.");
  try { siteRecognition.start(); } catch (_) {}
}

let selectedVoice = null;

function pickNaturalVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const preferredPatterns = [
    /Natural/i,
    /Aria/i,
    /Jenny/i,
    /Guy/i,
    /Google US English/i,
    /Google UK English/i,
    /Samantha/i,
    /Online/i,
    /Neural/i
  ];

  for (const pattern of preferredPatterns) {
    const match = voices.find((v) => v.lang.startsWith("en") && pattern.test(v.name));
    if (match) return match;
  }
  return voices.find((v) => v.lang.startsWith("en")) || voices[0];
}

if ("speechSynthesis" in window) {
  selectedVoice = pickNaturalVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    selectedVoice = pickNaturalVoice();
  };
}

function speakAndMove(text, moveAction) {
  showCaptions(null, text);

  if (!("speechSynthesis" in window)) {
    if (moveAction) moveAction();
    return;
  }

  window.speechSynthesis.cancel();
  isSpeaking = true;
  currentAiSpokenText = text.toLowerCase();

  const utter = new SpeechSynthesisUtterance(text);
  const voice = selectedVoice || pickNaturalVoice();
  if (voice) utter.voice = voice;
  utter.rate = 1.0;
  utter.pitch = 1.0;

  let moved = false;
  const triggerMove = () => {
    if (!moved && moveAction) {
      moved = true;
      moveAction();
    }
  };

  utter.onstart = triggerMove;
  utter.onend = () => {
    isSpeaking = false;
    echoCooldownUntil = Date.now() + 600;
    setTimeout(() => {
      if (!isSpeaking) currentAiSpokenText = "";
    }, 650);
    if (siteListening && siteVoiceLabel) {
      siteVoiceLabel.textContent = "Listening...";
    }
  };
  utter.onerror = () => {
    isSpeaking = false;
    currentAiSpokenText = "";
    triggerMove();
  };

  window.speechSynthesis.speak(utter);
  setTimeout(triggerMove, 120);
}

async function handleSiteVoiceCommand(rawCmd) {
  const cmd = rawCmd.toLowerCase().trim();

  // Explicit voice stop/interrupt command
  if (cmd === "stop" || cmd === "quiet" || cmd === "shut up" || cmd === "be quiet" || cmd === "pause") {
    window.speechSynthesis?.cancel();
    isSpeaking = false;
    currentAiSpokenText = "";
    showCaptions(rawCmd, "Listening...");
    return;
  }

  const wantsExplanation =
    cmd.includes("explain") ||
    cmd.includes("read") ||
    cmd.includes("tell me") ||
    cmd.includes("what is") ||
    cmd.includes("what are") ||
    cmd.includes("describe") ||
    cmd.includes("how does") ||
    cmd.includes("how do") ||
    cmd.includes("why");

  // Silent navigation when user asks to go/scroll/open a section without asking to explain/read it
  if (!wantsExplanation) {
    if (cmd.includes("faq") || cmd.includes("question")) {
      navigateByAction("faq");
      return;
    }
    if (cmd.includes("guide") || cmd.includes("quick start")) {
      window.location.href = "guide.html";
      return;
    }
    if (cmd.includes("architecture") || cmd.includes("tech")) {
      window.location.href = "architecture.html";
      return;
    }
    if (cmd.includes("download") || cmd.includes("apk") || cmd.includes("install")) {
      window.location.href = "download.html";
      return;
    }
    if (cmd.includes("use case")) {
      window.location.href = "use-cases.html";
      return;
    }
    if (cmd.includes("supported") || cmd.includes("apps")) {
      window.location.href = "supported-apps.html";
      return;
    }
    if (cmd.includes("safety") || cmd.includes("guardrail")) {
      window.location.href = "safety.html";
      return;
    }
    if (cmd.includes("api") || cmd.includes("sdk") || cmd.includes("docs")) {
      window.location.href = "api-docs.html";
      return;
    }
    if (cmd.includes("roadmap")) {
      window.location.href = "roadmap.html";
      return;
    }
    if (cmd.includes("feature")) {
      navigateByAction("features");
      return;
    }
    if (cmd.includes("workflow")) {
      navigateByAction("workflows");
      return;
    }
    if (cmd.includes("demo") || cmd.includes("simulator")) {
      navigateByAction("simulator");
      return;
    }
    if (cmd.includes("privacy") || cmd.includes("24")) {
      navigateByAction("privacy");
      return;
    }
    if (cmd.includes("setting")) {
      navigateByAction("settings");
      return;
    }
    if (cmd.includes("contact") || cmd.includes("email") || cmd.includes("linkedin")) {
      navigateByAction("contact");
      return;
    }
    if (cmd.includes("home") || cmd.includes("top")) {
      navigateByAction("home");
      return;
    }
    if (cmd.includes("scroll up") || cmd.includes("go up")) {
      smoothScrollTo(Math.max(0, window.scrollY - 500), 650);
      return;
    }
    if (cmd.includes("scroll") || cmd.includes("down")) {
      smoothScrollTo(window.scrollY + 500, 650);
      return;
    }
  }

  // Conversational & Gemini Brain
  const geminiKey = localStorage.getItem("gemini_api_key");
  showCaptions(rawCmd, "Thinking...");
  const result = await askGeminiBrain(geminiKey, rawCmd);
  const moveAction = result.action ? () => navigateByAction(result.action) : null;
  speakAndMove(result.reply, moveAction);
}

function navigateByAction(action) {
  const onHome = !!document.getElementById("simulator");
  if (onHome) {
    if (action === "features") scrollToSection("features");
    else if (action === "workflows") scrollToSection("workflows");
    else if (action === "simulator") scrollToSection("simulator");
    else if (action === "privacy") scrollToSection("privacy-section");
    else if (action === "faq") scrollToSection("faq-section");
    else if (action === "settings") scrollToSection("settings-section");
    else if (action === "contact") scrollToSection("contact");
    else if (action === "home") smoothScrollTo(0, 750);
    else {
      const pageMap = {
        guide: "guide.html",
        architecture: "architecture.html",
        download: "download.html",
        "use-cases": "use-cases.html",
        "supported-apps": "supported-apps.html",
        safety: "safety.html",
        "api-docs": "api-docs.html",
        roadmap: "roadmap.html"
      };
      if (pageMap[action]) window.location.href = pageMap[action];
    }
    return;
  }
  const pageMap = {
    guide: "guide.html",
    faq: "faq.html",
    architecture: "architecture.html",
    download: "download.html",
    "use-cases": "use-cases.html",
    "supported-apps": "supported-apps.html",
    safety: "safety.html",
    "api-docs": "api-docs.html",
    roadmap: "roadmap.html"
  };
  if (pageMap[action]) {
    window.location.href = pageMap[action];
    return;
  }
  if (action === "features") window.location.href = "features.html";
  else if (action === "workflows") window.location.href = "workflows.html";
  else if (action === "simulator") window.location.href = "index.html#simulator";
  else if (action === "privacy") window.location.href = "privacy.html";
  else if (action === "settings") window.location.href = "settings.html";
  else if (action === "contact") window.location.href = "index.html#contact";
  else if (action === "home") window.location.href = "index.html";
}

// --- FAQ Accordion & Search ---
document.querySelectorAll(".faq-question").forEach((btn) => {
  btn.addEventListener("click", () => {
    btn.parentElement.classList.toggle("open");
  });
});

const faqSearch = document.getElementById("faqSearch");
if (faqSearch) {
  faqSearch.addEventListener("input", () => {
    const q = faqSearch.value.toLowerCase().trim();
    document.querySelectorAll(".faq-item").forEach((item) => {
      const text = item.innerText.toLowerCase();
      item.style.display = text.includes(q) ? "block" : "none";
    });
  });
}

// --- Inline Settings Form (works on index.html & settings.html) ---
const keyInput = document.getElementById("geminiKeyInput");
const modelSel = document.getElementById("aiModelSelect");
const customModelInput = document.getElementById("customModelInput");
const customEndpointInput = document.getElementById("customEndpointInput");
const toneSel = document.getElementById("toneSelect");
const customToneInput = document.getElementById("customToneInput");
const saveBanner = document.getElementById("saveBanner");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const clearKeyBtn = document.getElementById("clearKeyBtn");
const toggleKeyVisibility = document.getElementById("toggleKeyVisibility");

if (toggleKeyVisibility && keyInput) {
  toggleKeyVisibility.addEventListener("click", () => {
    keyInput.type = keyInput.type === "password" ? "text" : "password";
  });
}

function getEffectiveModel() {
  const saved = localStorage.getItem("ai_model") || "gemini-2.5-flash";
  if (saved === "custom") {
    return localStorage.getItem("custom_ai_model") || "gemini-2.5-flash";
  }
  return saved;
}

function getEffectiveTone() {
  const saved = localStorage.getItem("message_tone") || "Professional & Warm";
  if (saved === "custom") {
    return localStorage.getItem("custom_tone") || "Professional & Warm";
  }
  return saved;
}

if (keyInput && modelSel && toneSel) {
  keyInput.value = localStorage.getItem("gemini_api_key") || "";
  modelSel.value = localStorage.getItem("ai_model") || "gemini-2.5-flash";
  toneSel.value = localStorage.getItem("message_tone") || "Professional & Warm";

  if (customModelInput) customModelInput.value = localStorage.getItem("custom_ai_model") || "";
  if (customEndpointInput) customEndpointInput.value = localStorage.getItem("custom_ai_endpoint") || "";
  if (customToneInput) customToneInput.value = localStorage.getItem("custom_tone") || "";

  const toggleCustomFields = () => {
    const isCustomModel = modelSel.value === "custom";
    customModelInput?.classList.toggle("hidden", !isCustomModel);
    customEndpointInput?.classList.toggle("hidden", !isCustomModel);
    customToneInput?.classList.toggle("hidden", toneSel.value !== "custom");
  };
  toggleCustomFields();
  modelSel.addEventListener("change", toggleCustomFields);
  toneSel.addEventListener("change", toggleCustomFields);

  saveSettingsBtn?.addEventListener("click", () => {
    const k = keyInput.value.trim();
    if (k) localStorage.setItem("gemini_api_key", k);
    else localStorage.removeItem("gemini_api_key");
    localStorage.setItem("ai_model", modelSel.value);
    localStorage.setItem("message_tone", toneSel.value);
    if (customModelInput) localStorage.setItem("custom_ai_model", customModelInput.value.trim());
    if (customEndpointInput) localStorage.setItem("custom_ai_endpoint", customEndpointInput.value.trim());
    if (customToneInput) localStorage.setItem("custom_tone", customToneInput.value.trim());
    if (saveBanner) {
      saveBanner.textContent = "Settings saved! Your live AI brain is ready.";
      saveBanner.classList.remove("hidden");
    }
    refreshDemoModePill();
  });

  clearKeyBtn?.addEventListener("click", () => {
    localStorage.removeItem("gemini_api_key");
    keyInput.value = "";
    if (saveBanner) {
      saveBanner.textContent = "API key cleared.";
      saveBanner.classList.remove("hidden");
    }
    refreshDemoModePill();
  });
}

// --- Smooth Scroll-Reveal Animations ---
const revealCards = document.querySelectorAll(".card");
if ("IntersectionObserver" in window && revealCards.length > 0) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  revealCards.forEach((card) => {
    card.classList.add("reveal");
    observer.observe(card);
  });
}

const conversationHistory = [];

async function askGeminiBrain(apiKey, question) {
  conversationHistory.push({ role: "user", parts: [{ text: question }] });
  if (conversationHistory.length > 14) conversationHistory.shift();

  if (apiKey) {
    const model = getEffectiveModel();
    try {
      const pageContent = (document.body?.innerText || "").slice(0, 2500);
      const systemInstruction =
        "You are SayTheWord's advanced, natural, human-like AI voice assistant (like Gemini Live). " +
        "Answer ANY question the user asks, whether about SayTheWord, tech, general knowledge, or casual conversation, warmly, clearly, and concisely in 1-3 spoken sentences. " +
        "Never tell the user 'you can ask me X' unless they ask what you can do. " +
        "Current page context: " + pageContent + "\n" +
        "Respond ONLY with valid JSON: {\"reply\": \"your spoken answer\", \"action\": \"none|home|features|workflows|simulator|privacy|faq|settings|contact\"}.";

      const res = await fetch(
        getEffectiveEndpoint(model, apiKey),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: conversationHistory,
            generationConfig: { responseMimeType: "application/json" }
          })
        }
      );
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (raw) {
        const parsed = JSON.parse(raw);
        const reply = parsed.reply || "Got it!";
        conversationHistory.push({ role: "model", parts: [{ text: reply }] });
        return { reply, action: parsed.action === "none" ? null : parsed.action };
      }
    } catch (err) {
      console.warn("Gemini API error:", err);
    }
  }

  // Intelligent conversational fallback when no Gemini key is saved yet
  const q = question.toLowerCase();
  if (/^(hi|hello|hey|hii|good morning|good afternoon|good evening)\b/.test(q)) {
    return { reply: "Hey there! How's it going? How can I help you today?", action: null };
  }
  if (q.includes("how are you")) {
    return { reply: "I'm doing great, thanks for asking! What's on your mind?", action: null };
  }
  if (q.includes("who are you") || q.includes("your name")) {
    return { reply: "I'm the SayTheWord AI assistant, here to answer your questions and guide you through the app.", action: null };
  }
  if (q.includes("thank")) {
    return { reply: "Anytime! Let me know whenever you need anything else.", action: null };
  }
  if (q.includes("privacy") || q.includes("24 hour") || q.includes("delete") || q.includes("safe")) {
    return {
      reply: "Every voice command, screen context, and drafted message is stamped with a 24-hour timer and wiped automatically, and sensitive screens like banking or 2FA are never captured.",
      action: "privacy"
    };
  }
  if (q.includes("workflow") || q.includes("linkedin") || q.includes("whatsapp") || q.includes("gmail")) {
    return {
      reply: "SayTheWord handles multi-step workflows like sending personalized LinkedIn requests, quick WhatsApp replies, and Gmail follow-ups, always pausing for your confirmation before sending.",
      action: "workflows"
    };
  }
  if (q.includes("feature")) {
    return {
      reply: "SayTheWord combines Hybrid UI Grounding, Context-Aware Drafting, a Floating HUD with a Stop button, Deep-Link Shortcuts, Tone Profiles, and 24-hour ephemeral privacy.",
      action: "features"
    };
  }
  if (q.includes("explain") || q.includes("website") || q.includes("what is this") || q.includes("about")) {
    return {
      reply: "SayTheWord is an AI voice assistant that turns spoken commands into real mobile actions across apps like LinkedIn, WhatsApp, and Gmail. It drafts personalized messages, asks before sending, and deletes all data after 24 hours.",
      action: null
    };
  }
  return {
    reply: "To answer open-ended questions outside the site, add your Gemini API key in Settings, then I can chat about anything like Gemini Live.",
    action: "settings"
  };
}
