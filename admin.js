/* ==========================================================================
   ZIMMERSTIMMUNG — Admin CMS Controller
   Shared Schema Key: localStorage["zimmerstimmung_cms_v1"]
   PIN Hash Key:      localStorage["zimmerstimmung_admin_pin_hash"] (salted SHA-256)
   Session Key:       sessionStorage["zimmerstimmung_admin_auth"]
   ========================================================================== */

(function () {
  "use strict";

  const CMS_STORAGE_KEY = "zimmerstimmung_cms_v1";
  const PIN_HASH_STORAGE_KEY = "zimmerstimmung_admin_pin_hash";
  const BASE_PIN_HASH_STORAGE_KEY = "zimmerstimmung_admin_base_hash";
  const LEGACY_PIN_STORAGE_KEY = "zimmerstimmung_admin_pin";
  const LOCKOUT_STORAGE_KEY = "zimmerstimmung_admin_lockout";
  const SESSION_AUTH_KEY = "zimmerstimmung_admin_auth";
  const SESSION_PIN_KEY = "zimmerstimmung_admin_session_pin";
  const GH_CONFIG_KEY = "zimmerstimmung_github_cfg";
  const GH_SESSION_TOKEN_KEY = "zimmerstimmung_github_token_session";
  const SYNC_META_KEY = "zimmerstimmung_sync_meta";

  // Default GitHub repo coordinates (owner/repo/branch prefilled for 1-click publish)
  const DEFAULT_GH_OWNER = "GrafArchibald";
  const DEFAULT_GH_REPO = "zimmerstimmung";
  const DEFAULT_GH_BRANCH = "main";

  // Salted SHA-256 hash of deployed Admin passcode (no plaintext stored anywhere)
  const DEFAULT_PIN_HASH =
    "sha256:70d15bd284b6bbb8ea9571ceff629fbe:465cdbc9023a013b1a963f6a0df14e8adbe416d9f28193e4bc85b6d68c6dbf56";

  const MAX_FAILED_ATTEMPTS = 5;
  const BASE_LOCKOUT_MS = 30 * 1000;
  const MAX_LOCKOUT_MS = 10 * 60 * 1000;
  const STORAGE_WARN_BYTES = 3.5 * 1024 * 1024;

  const FALLBACK_TEXTS = {
    heroSubline: "Pauline Huettner · Ölmalerei · München",
    exhibitionNote: "Ausstellung 08.–12.12.26 · Werkstatt Galerie",
    manifestoQuote:
      "„Ich male Menschen, die mir nah sind. Freunde, Begegnungen und Momente, die mir etwas bedeuten.“",
    manifestoParagraphs: [
      "Es sind Szenen aus meinem Leben, die ich festhalten möchte – nicht unbedingt, weil sie außergewöhnlich sind, sondern weil sie für mich besonders sind.",
      "Meine Ölbilder entstehen meist auf Grundlage von Fotografien. Doch das Foto ist für mich nur der Ausgangspunkt. Auf der Leinwand entwickle ich daraus meine eigene Interpretation.",
      "Meine Bilder sind für mich eine Art visuelles Tagebuch. Ein Tagebuch aus Freundschaften, gemeinsamen Erlebnissen und Erinnerungen. So wird jedes Bild zu mehr als einem Porträt."
    ],
    impressumExtra: ""
  };

  const DEFAULT_EXHIBITION = {
    title: "PICTURES & CARPETS",
    subtitle: "ZIMMERSTIMMUNG × MONEL",
    partnerHandle: "@monelrugs",
    partnerUrl: "https://www.instagram.com/monelrugs/",
    dates: "08. – 12. Dezember 2026",
    hours: "Täglich 13:00 – 18:30 Uhr · Eintritt frei",
    vernissageText: "Vernissage · 09.12. · 17:00 – 21:00 Uhr",
    finissageText: "Finissage · 12.12. · 09:00 – 12:00 Uhr",
    venue: "Werkstatt Galerie · Zentnerstraße 3, 80798 München",
    extraNote: "DJs & Getränke inklusive — komm gerne vorbei!",
    poster: "assets/img/plakat-ausstellung.jpg",
    vernissageIso: "2026-12-09T17:00:00+01:00",
    endIso: "2026-12-12T23:59:59+01:00"
  };

  // Application State
  let cmsData = null;
  let selectedArtId = null;
  let activeCategoryFilter = "all";
  let isDirty = false;
  let pendingNewArtImage = "";
  let toastTimer = null;
  let autoSaveTimer = null;
  let lockoutInterval = null;
  let syncMeta = { lastSavedAt: null, lastPublishedAt: null, lastCommitSha: null };

  // Helpers
  const $ = (id) => document.getElementById(id);

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function padTwo(n) {
    return String(n).padStart(2, "0");
  }

  function formatTimeShort(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    return `${padTwo(d.getHours())}:${padTwo(d.getMinutes())}`;
  }

  function formatDimLabel(w, h) {
    const width = Number(w) || 0;
    const height = Number(h) || 0;
    return `${width} × ${height} cm`;
  }

  function formatEuro(price) {
    if (typeof price !== "number" || !Number.isFinite(price)) return "Preis auf Anfrage";
    return "€ " + price.toLocaleString("de-DE");
  }

  function slugify(str) {
    return (
      String(str || "werk")
        .toLowerCase()
        .replace(/ä/g, "ae")
        .replace(/ö/g, "oe")
        .replace(/ü/g, "ue")
        .replace(/ß/g, "ss")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "werk"
    );
  }

  function showToast(msg) {
    const el = $("adminToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 3200);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function safeExternalUrl(url) {
    const clean = String(url || "").trim();
    if (/^https?:\/\//i.test(clean)) return clean;
    return "";
  }

  function safeImageSrc(src) {
    const clean = String(src || "").trim();
    if (!clean) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(clean)) return clean;
    if (/^https?:\/\//i.test(clean)) return clean;
    if (/^(?:\.?\.?\/)?[A-Za-z0-9_./-]+$/.test(clean) && !clean.includes("..")) return clean;
    return "";
  }

  function sanitizeCommentLine(str) {
    return String(str || "Pauline Huettner").replace(/[\r\n]+/g, " ").trim();
  }

  // ==========================================================================
  // CRYPTO: SALTED SHA-256 PIN HASHING (Web Crypto API + Pure-JS Fallback)
  // ==========================================================================
  function sha256FallbackHex(asciiStr) {
    const bytes = new TextEncoder().encode(asciiStr);
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let H0 = 0x6a09e667, H1 = 0xbb67ae85, H2 = 0x3c6ef372, H3 = 0xa54ff53a;
    let H4 = 0x510e527f, H5 = 0x9b05688c, H6 = 0x1f83d9ab, H7 = 0x5be0cd19;

    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 9 + 63) >> 6) << 6;
    const padded = new Uint8Array(padLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(padLen - 4, bitLen >>> 0, false);

    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < padLen; offset += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let a = H0, b = H1, c = H2, d = H3, e = H4, f = H5, g = H6, h = H7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H0 = (H0 + a) >>> 0; H1 = (H1 + b) >>> 0; H2 = (H2 + c) >>> 0; H3 = (H3 + d) >>> 0;
      H4 = (H4 + e) >>> 0; H5 = (H5 + f) >>> 0; H6 = (H6 + g) >>> 0; H7 = (H7 + h) >>> 0;
    }

    return [H0, H1, H2, H3, H4, H5, H6, H7]
      .map((n) => n.toString(16).padStart(8, "0"))
      .join("");
  }

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      try {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      } catch (_) {
        // Fall through to pure-JS SHA-256 (exact same output)
      }
    }
    return sha256FallbackHex(str);
  }

  function generateSaltHex(byteLen = 16) {
    const arr = new Uint8Array(byteLen);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < byteLen; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function isValidPinHash(val) {
    return typeof val === "string" && /^sha256:[A-Za-z0-9_-]{8,64}:[a-f0-9]{64}$/.test(val);
  }

  async function hashPinWithSalt(pin, salt) {
    const cleanSalt = salt || generateSaltHex(16);
    const digest = await sha256Hex(`${cleanSalt}:${pin}`);
    return `sha256:${cleanSalt}:${digest}`;
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  async function verifyPinAgainstHash(pin, storedHash) {
    if (!isValidPinHash(storedHash)) return false;
    const parts = storedHash.split(":");
    const salt = parts[1];
    const expectedHex = parts[2];
    const actualHex = await sha256Hex(`${salt}:${pin}`);
    return constantTimeEqual(actualHex, expectedHex);
  }

  function syncDeployedPinHash() {
    const deployedHash =
      window.ZIMMER_DATA && isValidPinHash(window.ZIMMER_DATA.adminPinHash)
        ? window.ZIMMER_DATA.adminPinHash
        : null;
    if (!deployedHash) return;

    try {
      const lastSeenBase = localStorage.getItem(BASE_PIN_HASH_STORAGE_KEY);
      if (lastSeenBase !== deployedHash) {
        // data.js shipped a newer PIN hash — clear any stale browser-local PIN overrides
        localStorage.removeItem(PIN_HASH_STORAGE_KEY);
        localStorage.removeItem(LEGACY_PIN_STORAGE_KEY);
        resetLockoutState();

        const rawCms = localStorage.getItem(CMS_STORAGE_KEY);
        if (rawCms) {
          try {
            const parsed = JSON.parse(rawCms);
            if (parsed && typeof parsed === "object") {
              parsed.adminPinHash = deployedHash;
              localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(parsed));
            }
          } catch (_) {
            // ignore malformed CMS storage
          }
        }

        localStorage.setItem(BASE_PIN_HASH_STORAGE_KEY, deployedHash);
      }
    } catch (_) {
      // ignore storage errors
    }
  }

  function cleanupLegacyPlaintextPin() {
    try {
      if (localStorage.getItem(LEGACY_PIN_STORAGE_KEY) !== null) {
        localStorage.removeItem(LEGACY_PIN_STORAGE_KEY);
      }
    } catch (_) {
      // ignore storage errors
    }
  }

  function getEffectivePinHash() {
    try {
      const localHash = localStorage.getItem(PIN_HASH_STORAGE_KEY);
      if (isValidPinHash(localHash)) return localHash;
    } catch (_) {
      // ignore
    }

    if (cmsData && isValidPinHash(cmsData.adminPinHash)) {
      return cmsData.adminPinHash;
    }

    try {
      const rawCms = localStorage.getItem(CMS_STORAGE_KEY);
      if (rawCms) {
        const parsed = JSON.parse(rawCms);
        if (parsed && isValidPinHash(parsed.adminPinHash)) return parsed.adminPinHash;
      }
    } catch (_) {
      // ignore
    }

    if (window.ZIMMER_DATA && isValidPinHash(window.ZIMMER_DATA.adminPinHash)) {
      return window.ZIMMER_DATA.adminPinHash;
    }

    return DEFAULT_PIN_HASH;
  }

  // ==========================================================================
  // BRUTE-FORCE BACKOFF / RATE LIMITING
  // ==========================================================================
  function getLockoutState() {
    try {
      const raw = localStorage.getItem(LOCKOUT_STORAGE_KEY);
      if (!raw) return { fails: 0, lockUntil: 0, lockouts: 0 };
      const parsed = JSON.parse(raw);
      return {
        fails: Number(parsed.fails) || 0,
        lockUntil: Number(parsed.lockUntil) || 0,
        lockouts: Number(parsed.lockouts) || 0
      };
    } catch (_) {
      return { fails: 0, lockUntil: 0, lockouts: 0 };
    }
  }

  function saveLockoutState(state) {
    try {
      localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // ignore
    }
  }

  function resetLockoutState() {
    try {
      localStorage.removeItem(LOCKOUT_STORAGE_KEY);
    } catch (_) {
      // ignore
    }
    if (lockoutInterval) {
      clearInterval(lockoutInterval);
      lockoutInterval = null;
    }
  }

  function recordFailedAttempt() {
    const state = getLockoutState();
    state.fails += 1;
    if (state.fails >= MAX_FAILED_ATTEMPTS) {
      const duration = Math.min(BASE_LOCKOUT_MS * Math.pow(2, state.lockouts), MAX_LOCKOUT_MS);
      state.lockUntil = Date.now() + duration;
      state.lockouts += 1;
      state.fails = 0;
    }
    saveLockoutState(state);
    return state;
  }

  function getRemainingLockoutSeconds() {
    const state = getLockoutState();
    const diff = state.lockUntil - Date.now();
    return diff > 0 ? Math.ceil(diff / 1000) : 0;
  }

  function startLockoutCountdown(errorEl, submitBtn) {
    if (lockoutInterval) {
      clearInterval(lockoutInterval);
      lockoutInterval = null;
    }
    const tick = () => {
      const secs = getRemainingLockoutSeconds();
      if (secs > 0) {
        if (errorEl) {
          errorEl.textContent = `Zu viele Fehlversuche. Bitte ${secs} Sekunden warten.`;
        }
        if (submitBtn) submitBtn.disabled = true;
      } else {
        if (submitBtn) submitBtn.disabled = false;
        if (errorEl && errorEl.textContent.startsWith("Zu viele Fehlversuche")) {
          errorEl.textContent = "";
        }
        clearInterval(lockoutInterval);
        lockoutInterval = null;
      }
    };
    tick();
    if (getRemainingLockoutSeconds() > 0) {
      lockoutInterval = setInterval(tick, 1000);
    }
  }

  // ==========================================================================
  // DATA NORMALIZATION & PERSISTENCE
  // ==========================================================================
  function normalizeArtwork(art, idx) {
    const widthCm = Number(art.widthCm) || 60;
    const heightCm = Number(art.heightCm) || 80;
    const rawPrice = art.price;
    const price =
      rawPrice !== null &&
      rawPrice !== undefined &&
      rawPrice !== "" &&
      Number.isFinite(Number(rawPrice))
        ? Number(rawPrice)
        : null;

    const num = art.num || padTwo(idx + 1);
    const validCategories = ["oel", "acryl", "kohle"];
    const category = validCategories.includes(art.category) ? art.category : "oel";

    return {
      id: art.id || `${slugify(art.title)}-${idx + 1}`,
      num,
      title: art.title || "Ohne Titel",
      medium: art.medium || "Öl auf Leinwand",
      category,
      widthCm,
      heightCm,
      dimLabel: formatDimLabel(widthCm, heightCm),
      image: art.image || "",
      description: typeof art.description === "string" ? art.description : "",
      price,
      allowBuy: typeof art.allowBuy === "boolean" ? art.allowBuy : true,
      sold: Boolean(art.sold)
    };
  }

  function normalizeGalleryPhoto(photo, idx) {
    if (!photo || typeof photo !== "object") return null;
    const image = typeof photo.image === "string" ? photo.image.trim() : "";
    if (!image) return null;
    return {
      id: photo.id || `photo-${Date.now()}-${idx + 1}`,
      title: typeof photo.title === "string" ? photo.title : "",
      caption: typeof photo.caption === "string" ? photo.caption : "",
      date: typeof photo.date === "string" ? photo.date : "",
      image
    };
  }

  function buildBaseData() {
    const base = window.ZIMMER_DATA ? deepClone(window.ZIMMER_DATA) : {};
    const baseArtist = base.artist || {};
    const baseTexts = base.texts || {};
    const baseExhibition = Object.assign({}, DEFAULT_EXHIBITION, base.exhibition || {});
    const baseParagraphs =
      Array.isArray(baseTexts.manifestoParagraphs) && baseTexts.manifestoParagraphs.length >= 3
        ? baseTexts.manifestoParagraphs.slice(0, 3)
        : FALLBACK_TEXTS.manifestoParagraphs.slice();

    const basePinHash = isValidPinHash(base.adminPinHash) ? base.adminPinHash : DEFAULT_PIN_HASH;

    return {
      adminPinHash: basePinHash,
      cmsApiUrl: typeof base.cmsApiUrl === "string" ? base.cmsApiUrl : "",
      updatedAt: base.updatedAt || null,
      artist: {
        name: baseArtist.name || "Pauline Huettner",
        monogram: baseArtist.monogram || "PH",
        brand: baseArtist.brand || "zimmerstimmung.",
        email: baseArtist.email || "zimmerstimmung@gmail.com",
        phone: baseArtist.phone || "+49 179 455 73 37",
        address: baseArtist.address || "Wilhelmstraße 3, 80801 München",
        instagramHandle: baseArtist.instagramHandle || "@zimmerstimmung",
        instagramUrl: baseArtist.instagramUrl || "https://www.instagram.com/zimmerstimmung/",
        portrait: baseArtist.portrait || "assets/img/portrait-pauline.jpg"
      },
      texts: {
        heroSubline: baseTexts.heroSubline ?? FALLBACK_TEXTS.heroSubline,
        exhibitionNote: baseTexts.exhibitionNote ?? FALLBACK_TEXTS.exhibitionNote,
        manifestoQuote: baseTexts.manifestoQuote ?? FALLBACK_TEXTS.manifestoQuote,
        manifestoParagraphs: baseParagraphs,
        impressumExtra: baseTexts.impressumExtra ?? FALLBACK_TEXTS.impressumExtra
      },
      exhibition: baseExhibition,
      artworks: (Array.isArray(base.artworks) ? base.artworks : []).map(normalizeArtwork),
      instagramItems: Array.isArray(base.instagramItems) ? deepClone(base.instagramItems) : [],
      galleryPhotos: (Array.isArray(base.galleryPhotos) ? base.galleryPhotos : [])
        .map(normalizeGalleryPhoto)
        .filter(Boolean)
    };
  }

  function loadSyncMeta() {
    try {
      const raw = localStorage.getItem(SYNC_META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        syncMeta = {
          lastSavedAt: parsed.lastSavedAt || null,
          lastPublishedAt: parsed.lastPublishedAt || null,
          lastCommitSha: parsed.lastCommitSha || null
        };
      }
    } catch (_) {
      // ignore
    }
  }

  function saveSyncMeta() {
    try {
      localStorage.setItem(SYNC_META_KEY, JSON.stringify(syncMeta));
    } catch (_) {
      // ignore
    }
  }

  function loadCmsData() {
    const base = buildBaseData();
    try {
      const raw = localStorage.getItem(CMS_STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return base;

      const localPinHash = localStorage.getItem(PIN_HASH_STORAGE_KEY);
      const effectivePinHash = isValidPinHash(localPinHash)
        ? localPinHash
        : isValidPinHash(saved.adminPinHash)
          ? saved.adminPinHash
          : base.adminPinHash;

      const merged = {
        adminPinHash: effectivePinHash,
        cmsApiUrl: base.cmsApiUrl || (typeof saved.cmsApiUrl === "string" ? saved.cmsApiUrl : ""),
        updatedAt: saved.updatedAt || base.updatedAt,
        artist: Object.assign({}, base.artist, saved.artist || {}),
        texts: Object.assign({}, base.texts, saved.texts || {}),
        exhibition: Object.assign({}, base.exhibition, saved.exhibition || {}),
        artworks: Array.isArray(saved.artworks)
          ? saved.artworks.map(normalizeArtwork)
          : base.artworks,
        instagramItems: Array.isArray(saved.instagramItems)
          ? deepClone(saved.instagramItems)
          : base.instagramItems,
        galleryPhotos: Array.isArray(saved.galleryPhotos)
          ? saved.galleryPhotos.map(normalizeGalleryPhoto).filter(Boolean)
          : base.galleryPhotos
      };

      if (
        !Array.isArray(merged.texts.manifestoParagraphs) ||
        merged.texts.manifestoParagraphs.length < 3
      ) {
        const savedP = Array.isArray(merged.texts.manifestoParagraphs)
          ? merged.texts.manifestoParagraphs
          : [];
        merged.texts.manifestoParagraphs = [
          savedP[0] ?? base.texts.manifestoParagraphs[0],
          savedP[1] ?? base.texts.manifestoParagraphs[1],
          savedP[2] ?? base.texts.manifestoParagraphs[2]
        ];
      }

      return merged;
    } catch (err) {
      console.warn("CMS Daten konnten nicht gelesen werden, lade Standards:", err);
      return base;
    }
  }

  function renumberArtworks() {
    cmsData.artworks.forEach((art, index) => {
      art.num = padTwo(index + 1);
    });
  }

  function updateSaveStatusUI() {
    const badge = $("saveStateBadge");
    const detailsEl = $("saveSyncDetails");

    if (badge) {
      badge.classList.remove("dirty", "saved", "live");
      if (isDirty) {
        badge.textContent = "Ungespeichert";
        badge.classList.add("dirty");
      } else if (
        syncMeta.lastPublishedAt &&
        (!syncMeta.lastSavedAt || syncMeta.lastPublishedAt >= syncMeta.lastSavedAt)
      ) {
        badge.textContent = `Live · ${formatTimeShort(syncMeta.lastPublishedAt)}`;
        badge.classList.add("live");
      } else if (syncMeta.lastSavedAt) {
        badge.textContent = `Lokal · ${formatTimeShort(syncMeta.lastSavedAt)}`;
        badge.classList.add("saved");
      } else {
        badge.textContent = "Synchron";
      }
    }

    if (detailsEl) {
      const parts = [];
      if (syncMeta.lastSavedAt) {
        parts.push(`Lokal gespeichert: ${formatTimeShort(syncMeta.lastSavedAt)} Uhr (nur Vorschau)`);
      } else {
        parts.push("Lokal gespeichert: noch keine lokalen Änderungen");
      }
      if (syncMeta.lastPublishedAt) {
        const shaPart = syncMeta.lastCommitSha ? ` (${syncMeta.lastCommitSha})` : "";
        parts.push(`Live für alle: ${formatTimeShort(syncMeta.lastPublishedAt)} Uhr${shaPart}`);
      } else {
        parts.push("Live für alle: bereit (auf „Speichern“ klicken)");
      }
      detailsEl.textContent = parts.join(" · ");
    }
  }

  function setDirty(dirty) {
    isDirty = dirty;
    updateSaveStatusUI();
  }

  function captureActiveArtworkFields() {
    const art = getSelectedArtwork();
    if (!art || !$("editTitle")) return;

    art.title = $("editTitle").value;
    art.medium = $("editMedium").value;
    art.category = $("editCategory").value;
    art.widthCm = Math.max(1, Number($("editWidthCm").value) || 0);
    art.heightCm = Math.max(1, Number($("editHeightCm").value) || 0);
    art.dimLabel = formatDimLabel(art.widthCm, art.heightCm);
    $("editDimLabel").value = art.dimLabel;

    const rawPrice = $("editPrice").value.trim();
    art.price = rawPrice === "" ? null : Number(rawPrice);
    if (art.price !== null && !Number.isFinite(art.price)) art.price = null;

    art.description = $("editDescription").value;
    art.image = $("editImagePath").value.trim();
    art.allowBuy = $("editAllowBuy").checked;
    art.sold = $("editSold").checked;

    $("editHeading").textContent = art.title || "Ohne Titel";
    const safeSrc = safeImageSrc(art.image);
    if ($("editImgPreview").getAttribute("src") !== safeSrc) {
      $("editImgPreview").src = safeSrc;
    }
    updateEditorStatusLine(art);
  }

  function captureTextsFields() {
    if (!$("txtHeroSubline")) return;
    cmsData.texts.heroSubline = $("txtHeroSubline").value;
    cmsData.texts.exhibitionNote = $("txtExhibitionNote").value;
    cmsData.texts.manifestoQuote = $("txtManifestoQuote").value;
    cmsData.texts.manifestoParagraphs = [
      $("txtManifestoP1").value,
      $("txtManifestoP2").value,
      $("txtManifestoP3").value
    ];
    cmsData.texts.impressumExtra = $("txtImpressumExtra").value;

    cmsData.artist.email = $("artEmail").value.trim();
    cmsData.artist.phone = $("artPhone").value.trim();
    cmsData.artist.address = $("artAddress").value.trim();
    cmsData.artist.instagramHandle = $("artIgHandle").value.trim();
    cmsData.artist.instagramUrl = $("artIgUrl").value.trim();

    if ($("exTitle")) {
      cmsData.exhibition = Object.assign({}, DEFAULT_EXHIBITION, cmsData.exhibition || {}, {
        title: $("exTitle").value.trim(),
        subtitle: $("exSubtitle").value.trim(),
        partnerHandle: $("exPartnerHandle").value.trim(),
        partnerUrl: $("exPartnerUrl").value.trim(),
        dates: $("exDates").value.trim(),
        hours: $("exHours").value.trim(),
        vernissageText: $("exVernissageText").value.trim(),
        finissageText: $("exFinissageText").value.trim(),
        venue: $("exVenue").value.trim(),
        extraNote: $("exExtraNote").value.trim(),
        vernissageIso: $("exVernissageIso").value.trim(),
        endIso: $("exEndIso").value.trim()
      });
    }
  }

  function captureAllActiveFields() {
    if (!cmsData) return;
    captureActiveArtworkFields();
    captureTextsFields();
  }

  function scheduleAutoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      if (cmsData && !$("adminShell").hidden) {
        saveCmsToLocalStorage(true);
      }
    }, 400);
  }

  function saveCmsToLocalStorage(silent) {
    clearTimeout(autoSaveTimer);
    if (!cmsData) return false;

    // Capture ALL currently edited DOM fields before persisting
    captureAllActiveFields();

    const nowIso = new Date().toISOString();
    cmsData.updatedAt = nowIso;
    cmsData.adminPinHash = getEffectivePinHash();

    try {
      const payload = JSON.stringify(cmsData);
      localStorage.setItem(CMS_STORAGE_KEY, payload);

      // Verify the write actually persisted
      const verify = localStorage.getItem(CMS_STORAGE_KEY);
      if (!verify || verify.length !== payload.length) {
        throw new Error("Speicher-Verifizierung fehlgeschlagen.");
      }

      syncMeta.lastSavedAt = nowIso;
      saveSyncMeta();
      setDirty(false);
      updateStorageStats();
      if (!silent) {
        showToast(
          getCmsApiUrl()
            ? "Lokal gespeichert — klicke auf „Speichern & Live veröffentlichen“ für alle Besucher"
            : "Lokal gespeichert — Vorschau in diesem Browser ist aktiv"
        );
      }
      return true;
    } catch (err) {
      console.error("LocalStorage Fehler:", err);
      const isQuota =
        err &&
        (err.name === "QuotaExceededError" ||
          err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          err.code === 22);
      showToast(
        isQuota
          ? "Fehler: Browser-Speicher voll (QuotaExceededError). Bitte Bilder verkleinern oder direkt auf GitHub veröffentlichen."
          : "Fehler beim Speichern im Browser-Speicher."
      );
      return false;
    }
  }

  function updateStorageStats() {
    const el = $("storageStats");
    if (!el || !cmsData) return;
    const bytes = new Blob([JSON.stringify(cmsData)]).size;
    const kb = (bytes / 1024).toFixed(1);
    const mb = (bytes / (1024 * 1024)).toFixed(2);
    const warn = bytes >= STORAGE_WARN_BYTES;
    el.classList.toggle("warn", warn);
    const libLen = (cmsData.galleryPhotos || []).length;
    el.textContent = warn
      ? `Warnung: Datengröße ${mb} MB (nahe Browser-Limit!) · ${cmsData.artworks.length} Werke · ${cmsData.instagramItems.length} Instagram · ${libLen} Bibliothek`
      : `Aktuelle Datengröße: ${kb} KB (${cmsData.artworks.length} Werke · ${cmsData.instagramItems.length} Instagram · ${libLen} Bibliothek)`;
  }

  function updateTabCounts() {
    const artCount = $("tabCountArtworks");
    const expCount = $("tabCountExplore");
    if (artCount) artCount.textContent = `(${cmsData.artworks.length})`;
    if (expCount) {
      const totalExplore = cmsData.instagramItems.length + (cmsData.galleryPhotos || []).length;
      expCount.textContent = `(${totalExplore})`;
    }
  }

  // ==========================================================================
  // IMAGE COMPRESSION (Canvas: max 1200px, JPEG 0.82)
  // ==========================================================================
  function compressImageFile(file, maxDim = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Bitte eine gültige Bilddatei wählen."));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Bild konnte nicht dekodiert werden."));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#070707";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
          resolve({ dataUrl, width, height, approxKb });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function wireDropzone(dropzoneEl, fileInputEl, onCompressed) {
    if (!dropzoneEl || !fileInputEl) return;

    dropzoneEl.addEventListener("click", (e) => {
      if (e.target !== fileInputEl) fileInputEl.click();
    });

    dropzoneEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInputEl.click();
      }
    });

    fileInputEl.addEventListener("change", async () => {
      const file = fileInputEl.files && fileInputEl.files[0];
      if (!file) return;
      try {
        const result = await compressImageFile(file);
        onCompressed(result);
      } catch (err) {
        showToast(err.message || "Bildfehler");
      } finally {
        fileInputEl.value = "";
      }
    });

    ["dragenter", "dragover"].forEach((evt) => {
      dropzoneEl.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzoneEl.classList.add("dragover");
      });
    });

    ["dragleave", "drop"].forEach((evt) => {
      dropzoneEl.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzoneEl.classList.remove("dragover");
      });
    });

    dropzoneEl.addEventListener("drop", async (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      try {
        const result = await compressImageFile(file);
        onCompressed(result);
      } catch (err) {
        showToast(err.message || "Bildfehler");
      }
    });
  }

  // ==========================================================================
  // PIN GATE (Salted SHA-256 + Rate Limiting + Unconditional Listener)
  // ==========================================================================
  function getCmsApiUrl() {
    if (cmsData && typeof cmsData.cmsApiUrl === "string" && cmsData.cmsApiUrl.trim()) {
      return cmsData.cmsApiUrl.trim();
    }
    if (window.ZIMMER_DATA && typeof window.ZIMMER_DATA.cmsApiUrl === "string") {
      return window.ZIMMER_DATA.cmsApiUrl.trim();
    }
    return "";
  }

  async function callCmsApi(payload, timeoutMs = 15000) {
    const apiUrl = getCmsApiUrl();
    if (!apiUrl) throw new Error("CMS API URL fehlt.");
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tid = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      });
      const data = await res.json().catch(() => ({}));
      return { res, data };
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  function hydrateLocalFromServerData(serverData) {
    if (!serverData || typeof serverData !== "object" || !Array.isArray(serverData.artworks)) return;
    const base = buildBaseData();
    const hydrated = {
      adminPinHash: getEffectivePinHash(),
      cmsApiUrl: base.cmsApiUrl,
      updatedAt: serverData.updatedAt || new Date().toISOString(),
      artist: Object.assign({}, base.artist, serverData.artist || {}),
      texts: Object.assign({}, base.texts, serverData.texts || {}),
      exhibition: Object.assign({}, base.exhibition, serverData.exhibition || {}),
      artworks: serverData.artworks.map(normalizeArtwork),
      instagramItems: Array.isArray(serverData.instagramItems)
        ? deepClone(serverData.instagramItems)
        : base.instagramItems,
      galleryPhotos: Array.isArray(serverData.galleryPhotos)
        ? serverData.galleryPhotos.map(normalizeGalleryPhoto).filter(Boolean)
        : base.galleryPhotos
    };
    try {
      localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(hydrated));
      loadSyncMeta();
      syncMeta.lastSavedAt = hydrated.updatedAt;
      syncMeta.lastPublishedAt = hydrated.updatedAt;
      syncMeta.lastCommitSha = "Live";
      saveSyncMeta();
    } catch (_) {
      // ignore storage errors
    }
  }

  function unlockAdmin() {
    sessionStorage.setItem(SESSION_AUTH_KEY, "1");
    $("pinGate").hidden = true;
    $("adminShell").hidden = false;
    initAdminWorkspace();
  }

  function lockAdmin() {
    if (isDirty && cmsData) {
      saveCmsToLocalStorage(true);
    }
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    sessionStorage.removeItem(SESSION_PIN_KEY);
    $("adminShell").hidden = true;
    $("pinGate").hidden = false;
    $("pinInput").value = "";
    $("pinError").textContent = "";
    startLockoutCountdown($("pinError"), $("pinSubmitBtn"));
    $("pinInput").focus();
  }

  function initPinGate() {
    syncDeployedPinHash();
    cleanupLegacyPlaintextPin();

    const form = $("pinForm");
    const input = $("pinInput");
    const errorEl = $("pinError");
    const submitBtn = $("pinSubmitBtn");

    // ALWAYS bind submit listener first (even if session is currently unlocked,
    // so locking and unlocking again works without a page reload!)
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const lockSecs = getRemainingLockoutSeconds();
      if (lockSecs > 0) {
        startLockoutCountdown(errorEl, submitBtn);
        return;
      }

      const entered = input.value.trim();
      if (!entered) {
        errorEl.textContent = "Bitte Zugangscode eingeben.";
        return;
      }

      submitBtn.disabled = true;
      const originalBtnLabel = submitBtn.textContent;
      submitBtn.textContent = "Prüfe …";

      const handleInvalidPin = () => {
        const state = recordFailedAttempt();
        const newLockSecs = getRemainingLockoutSeconds();
        if (newLockSecs > 0) {
          startLockoutCountdown(errorEl, submitBtn);
        } else {
          const remaining = MAX_FAILED_ATTEMPTS - state.fails;
          errorEl.textContent =
            remaining === 1
              ? "Falscher Zugangscode. Noch 1 Versuch vor Sperre."
              : "Falscher Zugangscode.";
        }
        input.value = "";
        input.focus();
      };

      try {
        let verified = false;
        let serverRejected = false;

        if (getCmsApiUrl()) {
          try {
            const { res, data } = await callCmsApi({ action: "verify", pin: entered }, 10000);
            if (res.status === 401) {
              serverRejected = true;
            } else if (res.ok && data && data.ok) {
              verified = true;
              if (data.data) {
                hydrateLocalFromServerData(data.data);
              }
            }
          } catch (_) {
            // Network unavailable -> fall back to local hash verification below
          }
        }

        if (!verified && !serverRejected) {
          const expectedHash = getEffectivePinHash();
          verified = await verifyPinAgainstHash(entered, expectedHash);
        }

        if (verified && !serverRejected) {
          sessionStorage.setItem(SESSION_PIN_KEY, entered);
          resetLockoutState();
          errorEl.textContent = "";
          input.value = "";
          unlockAdmin();
        } else {
          handleInvalidPin();
        }
      } finally {
        submitBtn.textContent = originalBtnLabel;
        if (getRemainingLockoutSeconds() <= 0) {
          submitBtn.disabled = false;
        }
      }
    });

    if (sessionStorage.getItem(SESSION_AUTH_KEY) === "1") {
      unlockAdmin();
      return;
    }

    startLockoutCountdown(errorEl, submitBtn);
    input.focus();
  }

  // ==========================================================================
  // NAVIGATION TABS
  // ==========================================================================
  function switchTab(tabName) {
    document.querySelectorAll(".admin-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".cms-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${tabName}`);
    });
    if (tabName === "publish") {
      updateStorageStats();
      updateSaveStatusUI();
    }
  }

  // ==========================================================================
  // TAB 1: ARTWORKS LIST & EDITOR
  // ==========================================================================
  function getSelectedArtwork() {
    if (!cmsData) return null;
    return cmsData.artworks.find((a) => a.id === selectedArtId) || null;
  }

  function renderArtworkList() {
    const listEl = $("artworkList");
    const summaryEl = $("artListSummary");
    if (!listEl) return;

    const filtered = cmsData.artworks.filter((a) =>
      activeCategoryFilter === "all" ? true : a.category === activeCategoryFilter
    );

    if (summaryEl) {
      summaryEl.textContent = `${filtered.length} von ${cmsData.artworks.length} Werken`;
    }

    if (!filtered.length) {
      listEl.innerHTML = `<div class="editor-empty mono dim">Keine Werke in dieser Kategorie.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((art) => {
        const globalIdx = cmsData.artworks.findIndex((x) => x.id === art.id);
        const isSelected = art.id === selectedArtId;
        const priceTag = art.sold
          ? `<span class="flag-tag sold">Verkauft</span>`
          : `<span class="flag-tag price">${escapeHtml(formatEuro(art.price))}</span>`;

        const modeTags = [];
        if (!art.sold) {
          if (art.allowBuy) {
            modeTags.push(`<span class="flag-tag">Anfrage</span>`);
          } else {
            modeTags.push(`<span class="flag-tag">Archiv</span>`);
          }
        }

        const safeThumb = safeImageSrc(art.image);

        return `
          <div class="art-row ${isSelected ? "selected" : ""}" data-art-id="${escapeHtml(art.id)}" role="option" aria-selected="${isSelected}">
            <div class="art-row-thumb">
              <img src="${escapeHtml(safeThumb)}" alt="${escapeHtml(art.title)}" loading="lazy" />
            </div>
            <div class="art-row-info">
              <div class="art-row-top">
                <span class="mono dim">#${escapeHtml(art.num)}</span>
                <span class="art-row-title">${escapeHtml(art.title)}</span>
              </div>
              <div class="art-row-meta">${escapeHtml(art.medium)} · ${escapeHtml(art.dimLabel)}</div>
              <div class="art-row-flags">
                ${priceTag}
                ${modeTags.join("")}
              </div>
            </div>
            <div class="art-row-order">
              <button type="button" class="row-mini-btn" data-move-up="${escapeHtml(art.id)}" ${globalIdx === 0 ? "disabled" : ""} title="Nach oben" aria-label="Nach oben">↑</button>
              <button type="button" class="row-mini-btn" data-move-down="${escapeHtml(art.id)}" ${globalIdx === cmsData.artworks.length - 1 ? "disabled" : ""} title="Nach unten" aria-label="Nach unten">↓</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderArtworkEditor() {
    const art = getSelectedArtwork();
    const emptyEl = $("artworkEditorEmpty");
    const cardEl = $("artworkEditorCard");

    if (!art) {
      emptyEl.hidden = false;
      cardEl.hidden = true;
      return;
    }

    emptyEl.hidden = true;
    cardEl.hidden = false;

    const idx = cmsData.artworks.findIndex((a) => a.id === art.id);
    $("editNumLabel").textContent = `${art.num} / ${padTwo(cmsData.artworks.length)}`;
    $("editHeading").textContent = art.title;
    $("editImgPreview").src = safeImageSrc(art.image);
    $("editImgPreview").alt = art.title;
    $("editImagePath").value = art.image || "";
    $("editTitle").value = art.title;
    $("editMedium").value = art.medium;
    $("editCategory").value = art.category;
    $("editWidthCm").value = art.widthCm;
    $("editHeightCm").value = art.heightCm;
    $("editDimLabel").value = art.dimLabel;
    $("editPrice").value = art.price !== null && art.price !== undefined ? String(art.price) : "";
    $("editDescription").value = art.description || "";
    $("editAllowBuy").checked = Boolean(art.allowBuy);
    $("editSold").checked = Boolean(art.sold);

    $("editMoveUpBtn").disabled = idx <= 0;
    $("editMoveDownBtn").disabled = idx >= cmsData.artworks.length - 1;
    $("editCompressionInfo").textContent = "Max. 1200 px · JPEG 0.82 (automatisch komprimiert)";

    updateEditorStatusLine(art);
  }

  function updateEditorStatusLine(art) {
    const el = $("editStatusSummary");
    if (!el || !art) return;
    if (art.sold) {
      el.textContent = "Status: Verkauft · Anfragen deaktiviert";
      return;
    }
    const priceText = formatEuro(art.price);
    const mode = art.allowBuy ? "Werk-Anfrage offen" : "Archiv / nicht verkäuflich";
    el.textContent = `${priceText} · ${mode}`;
  }

  function moveArtwork(id, direction) {
    captureActiveArtworkFields();
    const idx = cmsData.artworks.findIndex((a) => a.id === id);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= cmsData.artworks.length) return;

    const [item] = cmsData.artworks.splice(idx, 1);
    cmsData.artworks.splice(targetIdx, 0, item);
    renumberArtworks();
    renderArtworkList();
    renderArtworkEditor();
    populateExploreArtworkSelect();
    if (saveCmsToLocalStorage(true)) {
      if (getCmsApiUrl()) {
        saveLiveToApi("Reihenfolge live gespeichert");
      }
    }
  }

  async function deleteArtwork(id) {
    const art = cmsData.artworks.find((a) => a.id === id);
    if (!art) return;
    const confirmed = window.confirm(`Werk „${art.title}“ (#${art.num}) wirklich löschen?`);
    if (!confirmed) return;

    const idx = cmsData.artworks.findIndex((a) => a.id === id);
    cmsData.artworks.splice(idx, 1);
    renumberArtworks();

    if (cmsData.artworks.length) {
      const nextIdx = Math.min(idx, cmsData.artworks.length - 1);
      selectedArtId = cmsData.artworks[nextIdx].id;
    } else {
      selectedArtId = null;
    }

    updateTabCounts();
    renderArtworkList();
    renderArtworkEditor();
    populateExploreArtworkSelect();
    if (saveCmsToLocalStorage(true)) {
      if (getCmsApiUrl()) {
        await saveLiveToApi(`„${art.title}“ gelöscht & live gespeichert`);
      } else {
        showToast(`„${art.title}“ gelöscht & lokal gespeichert`);
      }
    }
  }

  function bindArtworkEditorEvents() {
    // Category Filter
    $("artCategoryFilter").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      activeCategoryFilter = btn.dataset.filter;
      document.querySelectorAll("#artCategoryFilter .tab-text").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderArtworkList();
    });

    // List click delegation (select or reorder)
    $("artworkList").addEventListener("click", (e) => {
      const upBtn = e.target.closest("[data-move-up]");
      if (upBtn) {
        e.stopPropagation();
        moveArtwork(upBtn.dataset.moveUp, -1);
        return;
      }
      const downBtn = e.target.closest("[data-move-down]");
      if (downBtn) {
        e.stopPropagation();
        moveArtwork(downBtn.dataset.moveDown, 1);
        return;
      }
      const row = e.target.closest(".art-row");
      if (row) {
        captureActiveArtworkFields();
        selectedArtId = row.dataset.artId;
        renderArtworkList();
        renderArtworkEditor();
        if (window.innerWidth <= 1080) {
          $("artworkEditorCol").scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });

    // Editor live field updates with debounced auto-save
    function onArtworkInputChanged(immediateSave) {
      captureActiveArtworkFields();
      setDirty(true);
      renderArtworkList();
      if (immediateSave) {
        saveCmsToLocalStorage(true);
      } else {
        scheduleAutoSave();
      }
    }

    [
      "editTitle",
      "editMedium",
      "editCategory",
      "editWidthCm",
      "editHeightCm",
      "editPrice",
      "editDescription",
      "editImagePath"
    ].forEach((id) => {
      $(id).addEventListener("input", () => onArtworkInputChanged(false));
      $(id).addEventListener("change", () => onArtworkInputChanged(true));
    });

    ["editAllowBuy", "editSold"].forEach((id) => {
      $(id).addEventListener("change", () => onArtworkInputChanged(true));
    });

    $("editMoveUpBtn").addEventListener("click", () => {
      if (selectedArtId) moveArtwork(selectedArtId, -1);
    });
    $("editMoveDownBtn").addEventListener("click", () => {
      if (selectedArtId) moveArtwork(selectedArtId, 1);
    });
    $("editDeleteBtn").addEventListener("click", () => {
      if (selectedArtId) deleteArtwork(selectedArtId);
    });
    $("editorSaveBtn").addEventListener("click", () => saveLiveOrLocal());

    // Dropzone to replace image of selected artwork
    wireDropzone($("editDropzone"), $("editFileInput"), async ({ dataUrl, width, height, approxKb }) => {
      const art = getSelectedArtwork();
      if (!art) return;
      art.image = dataUrl;
      $("editImagePath").value = dataUrl;
      $("editImgPreview").src = dataUrl;
      $("editCompressionInfo").textContent = `Komprimiert: ${width} × ${height} px · ca. ${approxKb} KB`;
      renderArtworkList();
      if (saveCmsToLocalStorage(true)) {
        if (getCmsApiUrl()) {
          await saveLiveToApi(`Bild optimiert (${width}×${height} px) & live gespeichert`);
        } else {
          showToast(`Bild optimiert (${width}×${height} px, ~${approxKb} KB) & gespeichert`);
        }
      }
    });
  }

  // ==========================================================================
  // MODAL: NEW ARTWORK UPLOAD
  // ==========================================================================
  function openNewArtModal() {
    pendingNewArtImage = "";
    const nextNum = padTwo(cmsData.artworks.length + 1);
    $("newArtNumPreview").textContent = `NEUES WERK · #${nextNum}`;
    $("newArtForm").reset();
    $("newArtMedium").value = "Öl auf Leinwand";
    $("newArtWidth").value = "80";
    $("newArtHeight").value = "100";
    $("newArtAllowBuy").checked = true;
    $("newArtSold").checked = false;
    $("newArtPreviewWrap").hidden = true;
    $("newArtPreviewImg").src = "";
    $("newArtCompressInfo").textContent = "Wird automatisch auf max. 1200 px (JPEG 0.82) optimiert";
    $("newArtModal").classList.add("open");
    $("newArtTitle").focus();
  }

  function closeNewArtModal() {
    $("newArtModal").classList.remove("open");
  }

  function bindNewArtModalEvents() {
    $("openNewArtModalBtn").addEventListener("click", openNewArtModal);
    $("closeNewArtModal").addEventListener("click", closeNewArtModal);

    $("newArtModal").addEventListener("click", (e) => {
      if (e.target === $("newArtModal")) closeNewArtModal();
    });

    wireDropzone($("newArtDropzone"), $("newArtFileInput"), ({ dataUrl, width, height, approxKb }) => {
      pendingNewArtImage = dataUrl;
      $("newArtPreviewImg").src = dataUrl;
      $("newArtPreviewWrap").hidden = false;
      $("newArtCompressInfo").textContent = `Komprimiert: ${width} × ${height} px · ca. ${approxKb} KB`;
    });

    $("newArtImageUrl").addEventListener("input", () => {
      const url = safeImageSrc($("newArtImageUrl").value.trim());
      if (url) {
        $("newArtPreviewImg").src = url;
        $("newArtPreviewWrap").hidden = false;
      } else if (!pendingNewArtImage) {
        $("newArtPreviewWrap").hidden = true;
      }
    });

    $("newArtForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = $("newArtTitle").value.trim();
      if (!title) return;

      const image = pendingNewArtImage || $("newArtImageUrl").value.trim();
      if (!image) {
        showToast("Bitte ein Bild hochladen oder einen Bildpfad angeben");
        return;
      }

      const widthCm = Math.max(1, Number($("newArtWidth").value) || 80);
      const heightCm = Math.max(1, Number($("newArtHeight").value) || 100);
      const rawPrice = $("newArtPrice").value.trim();
      const price =
        rawPrice === "" ? null : Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null;

      const baseSlug = slugify(title);
      let uniqueId = baseSlug;
      let counter = 2;
      while (cmsData.artworks.some((a) => a.id === uniqueId)) {
        uniqueId = `${baseSlug}-${counter++}`;
      }

      const nextNum = padTwo(cmsData.artworks.length + 1);
      const newArt = {
        id: uniqueId,
        num: nextNum,
        title,
        medium: $("newArtMedium").value.trim() || "Öl auf Leinwand",
        category: $("newArtCategory").value || "oel",
        widthCm,
        heightCm,
        dimLabel: formatDimLabel(widthCm, heightCm),
        image,
        description: $("newArtDesc").value.trim(),
        price,
        allowBuy: $("newArtAllowBuy").checked,
        sold: $("newArtSold").checked
      };

      cmsData.artworks.push(newArt);
      renumberArtworks();
      selectedArtId = newArt.id;
      activeCategoryFilter = "all";
      document.querySelectorAll("#artCategoryFilter .tab-text").forEach((b) => {
        b.classList.toggle("active", b.dataset.filter === "all");
      });

      updateTabCounts();
      renderArtworkList();
      renderArtworkEditor();
      populateExploreArtworkSelect();
      closeNewArtModal();

      // Only show success toast if localStorage write actually succeeded!
      const savedOk = saveCmsToLocalStorage(true);
      if (savedOk) {
        if (getCmsApiUrl()) {
          await saveLiveToApi(`„${newArt.title}“ (#${newArt.num}) hinzugefügt & live gespeichert`);
        } else {
          showToast(`„${newArt.title}“ (#${newArt.num}) hinzugefügt & gespeichert`);
        }
      } else {
        setDirty(true);
      }
    });
  }

  // ==========================================================================
  // TAB 2: TEXTS & ARTIST CONTENT
  // ==========================================================================
  function renderTextsForm() {
    $("txtHeroSubline").value = cmsData.texts.heroSubline || "";
    $("txtExhibitionNote").value = cmsData.texts.exhibitionNote || "";
    $("txtManifestoQuote").value = cmsData.texts.manifestoQuote || "";
    $("txtManifestoP1").value = cmsData.texts.manifestoParagraphs[0] || "";
    $("txtManifestoP2").value = cmsData.texts.manifestoParagraphs[1] || "";
    $("txtManifestoP3").value = cmsData.texts.manifestoParagraphs[2] || "";
    $("txtImpressumExtra").value = cmsData.texts.impressumExtra || "";

    $("artEmail").value = cmsData.artist.email || "";
    $("artPhone").value = cmsData.artist.phone || "";
    $("artAddress").value = cmsData.artist.address || "";
    $("artIgHandle").value = cmsData.artist.instagramHandle || "";
    $("artIgUrl").value = cmsData.artist.instagramUrl || "";

    const ex = Object.assign({}, DEFAULT_EXHIBITION, cmsData.exhibition || {});
    if ($("exTitle")) {
      $("exTitle").value = ex.title || "";
      $("exSubtitle").value = ex.subtitle || "";
      $("exPartnerHandle").value = ex.partnerHandle || "";
      $("exPartnerUrl").value = ex.partnerUrl || "";
      $("exDates").value = ex.dates || "";
      $("exHours").value = ex.hours || "";
      $("exVernissageText").value = ex.vernissageText || "";
      $("exFinissageText").value = ex.finissageText || "";
      $("exVenue").value = ex.venue || "";
      $("exExtraNote").value = ex.extraNote || "";
      $("exVernissageIso").value = ex.vernissageIso || "";
      $("exEndIso").value = ex.endIso || "";
    }
  }

  function bindTextsFormEvents() {
    function onTextsChanged(immediateSave) {
      captureTextsFields();
      setDirty(true);
      if (immediateSave) {
        saveCmsToLocalStorage(true);
      } else {
        scheduleAutoSave();
      }
    }

    [
      "txtHeroSubline",
      "txtExhibitionNote",
      "txtManifestoQuote",
      "txtManifestoP1",
      "txtManifestoP2",
      "txtManifestoP3",
      "txtImpressumExtra",
      "artEmail",
      "artPhone",
      "artAddress",
      "artIgHandle",
      "artIgUrl",
      "exTitle",
      "exSubtitle",
      "exPartnerHandle",
      "exPartnerUrl",
      "exDates",
      "exHours",
      "exVernissageText",
      "exFinissageText",
      "exVenue",
      "exExtraNote",
      "exVernissageIso",
      "exEndIso"
    ].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => onTextsChanged(false));
      el.addEventListener("change", () => onTextsChanged(true));
    });
  }

  // ==========================================================================
  // TAB 3: INSTAGRAM EXPLORE MANAGEMENT
  // ==========================================================================
  function parseInstagramUrl(urlStr) {
    const clean = String(urlStr || "").trim();
    if (!/^https?:\/\//i.test(clean)) return null;
    const match = clean.match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p)\/([A-Za-z0-9_-]+)/i);
    if (!match) return null;
    const rawType = match[1].toLowerCase();
    const type = rawType === "p" ? "post" : "reel";
    const code = match[2];
    return { type, code, url: clean };
  }

  function populateExploreArtworkSelect() {
    const sel = $("igNewRelatedArt");
    if (!sel) return;
    const options = [`<option value="">Kein Werk verknüpft</option>`].concat(
      cmsData.artworks.map(
        (a) =>
          `<option value="${escapeHtml(a.id)}">#${escapeHtml(a.num)} — ${escapeHtml(a.title)}</option>`
      )
    );
    sel.innerHTML = options.join("");
  }

  function renderExploreAdminList() {
    const listEl = $("exploreAdminList");
    const countEl = $("exploreListCount");
    if (!listEl) return;

    if (countEl) {
      countEl.textContent = `${cmsData.instagramItems.length} EINTRÄGE`;
    }

    if (!cmsData.instagramItems.length) {
      listEl.innerHTML = `<div class="editor-empty mono dim">Noch keine Instagram Reels oder Posts hinterlegt.</div>`;
      return;
    }

    listEl.innerHTML = cmsData.instagramItems
      .map((item, idx) => {
        const badge = item.type === "reel" ? "REEL" : "POST";
        const coverSrc = safeImageSrc(
          item.cover || (cmsData.artworks[0] ? cmsData.artworks[0].image : "")
        );
        const safeUrl = safeExternalUrl(item.url);
        const linkHtml = safeUrl
          ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="Auf Instagram öffnen">↗</a>`
          : "";
        return `
          <div class="ig-admin-row">
            <div class="ig-admin-thumb">
              <img src="${escapeHtml(coverSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            </div>
            <div class="ig-admin-info">
              <div class="ig-admin-title">${escapeHtml(item.title)}</div>
              <div class="art-row-meta">${badge} · ${escapeHtml(item.code)} · ${escapeHtml(item.date || "—")}</div>
            </div>
            <div class="ig-admin-actions">
              ${linkHtml}
              <button type="button" class="icon-btn" data-ig-up="${idx}" ${idx === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
              <button type="button" class="icon-btn" data-ig-down="${idx}" ${idx === cmsData.instagramItems.length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button>
              <button type="button" class="icon-btn danger" data-ig-del="${idx}" aria-label="Löschen">×</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function bindExploreEvents() {
    const urlInput = $("igNewUrl");
    const parseStatus = $("igUrlParseStatus");
    const typeSelect = $("igNewType");
    const artSelect = $("igNewRelatedArt");
    const coverInput = $("igNewCover");

    urlInput.addEventListener("input", () => {
      const parsed = parseInstagramUrl(urlInput.value);
      if (parsed) {
        typeSelect.value = parsed.type;
        parseStatus.textContent = `Erkannt: ${parsed.type.toUpperCase()} · Shortcode ${parsed.code}`;
      } else if (urlInput.value.trim()) {
        parseStatus.textContent = "Kein gültiger https://... /reel/CODE/ oder /p/CODE/ Link erkannt";
      } else {
        parseStatus.textContent = "Erkennt automatisch /reel/CODE/ und /p/CODE/";
      }
    });

    artSelect.addEventListener("change", () => {
      const art = cmsData.artworks.find((a) => a.id === artSelect.value);
      if (art && art.image) {
        coverInput.value = art.image;
      }
    });

    $("addIgForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const parsed = parseInstagramUrl(urlInput.value);
      if (!parsed) {
        showToast("Bitte eine gültige Instagram Reel- oder Post-URL eingeben");
        return;
      }

      const relatedArtworkId = artSelect.value || "";
      const linkedArt = relatedArtworkId
        ? cmsData.artworks.find((a) => a.id === relatedArtworkId)
        : null;
      const cover =
        coverInput.value.trim() ||
        (linkedArt ? linkedArt.image : cmsData.artworks[0] ? cmsData.artworks[0].image : "assets/img/abhaengen.jpg");
      const today = new Date();
      const defaultDate = `${padTwo(today.getDate())}.${padTwo(today.getMonth() + 1)}.${String(today.getFullYear()).slice(-2)}`;

      const newItem = {
        code: parsed.code,
        type: typeSelect.value || parsed.type,
        title: $("igNewTitle").value.trim() || "Neuer Beitrag",
        date: $("igNewDate").value.trim() || defaultDate,
        caption: $("igNewCaption").value.trim() || "#zimmerstimmung",
        cover,
        relatedArtworkId,
        url: parsed.url
      };

      cmsData.instagramItems.unshift(newItem);
      $("addIgForm").reset();
      parseStatus.textContent = "Erkennt automatisch /reel/CODE/ und /p/CODE/";
      updateTabCounts();
      renderExploreAdminList();
      if (saveCmsToLocalStorage(true)) {
        if (getCmsApiUrl()) {
          await saveLiveToApi(`Instagram ${newItem.type.toUpperCase()} hinzugefügt & live gespeichert`);
        } else {
          showToast(`Instagram ${newItem.type.toUpperCase()} hinzugefügt & gespeichert`);
        }
      }
    });

    $("exploreAdminList").addEventListener("click", async (e) => {
      const delBtn = e.target.closest("[data-ig-del]");
      if (delBtn) {
        const idx = Number(delBtn.dataset.igDel);
        const item = cmsData.instagramItems[idx];
        if (!item) return;
        if (!window.confirm(`Instagram-Eintrag „${item.title}“ entfernen?`)) return;
        cmsData.instagramItems.splice(idx, 1);
        updateTabCounts();
        renderExploreAdminList();
        if (saveCmsToLocalStorage(true)) {
          if (getCmsApiUrl()) {
            await saveLiveToApi("Explore-Eintrag entfernt & live gespeichert");
          } else {
            showToast("Explore-Eintrag entfernt & gespeichert");
          }
        }
        return;
      }

      const upBtn = e.target.closest("[data-ig-up]");
      if (upBtn) {
        const idx = Number(upBtn.dataset.igUp);
        if (idx > 0) {
          const [it] = cmsData.instagramItems.splice(idx, 1);
          cmsData.instagramItems.splice(idx - 1, 0, it);
          renderExploreAdminList();
          saveCmsToLocalStorage(true);
        }
        return;
      }

      const downBtn = e.target.closest("[data-ig-down]");
      if (downBtn) {
        const idx = Number(downBtn.dataset.igDown);
        if (idx < cmsData.instagramItems.length - 1) {
          const [it] = cmsData.instagramItems.splice(idx, 1);
          cmsData.instagramItems.splice(idx + 1, 0, it);
          renderExploreAdminList();
          saveCmsToLocalStorage(true);
        }
      }
    });
  }

  // ==========================================================================
  // TAB 3b: EXPLORE BILDERBIBLIOTHEK (MULTI-PHOTO UPLOAD OHNE INSTAGRAM)
  // ==========================================================================
  function renderLibraryAdminList() {
    const listEl = $("libraryAdminList");
    const countEl = $("libraryListCount");
    if (!listEl) return;

    const photos = Array.isArray(cmsData.galleryPhotos) ? cmsData.galleryPhotos : [];
    if (countEl) {
      countEl.textContent = `${photos.length} ${photos.length === 1 ? "FOTO" : "FOTOS"} · DIREKT-UPLOAD`;
    }

    if (!photos.length) {
      listEl.innerHTML = `<div class="editor-empty mono dim" style="margin-top: 0.75rem; padding: 1.5rem;">Noch keine eigenen Fotos in der Bilderbibliothek. Ziehe oben ein oder mehrere Bilder hinein.</div>`;
      return;
    }

    listEl.innerHTML = photos
      .map((photo, idx) => {
        const src = safeImageSrc(photo.image);
        return `
          <div class="lib-admin-row" data-lib-idx="${idx}">
            <div class="lib-admin-thumb">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(photo.title || "Foto")}" loading="lazy" />
            </div>
            <div class="lib-admin-fields">
              <input
                type="text"
                data-lib-field="title"
                data-lib-idx="${idx}"
                value="${escapeHtml(photo.title || "")}"
                placeholder="Titel (optional)"
                aria-label="Foto-Titel"
              />
              <input
                type="text"
                data-lib-field="date"
                data-lib-idx="${idx}"
                value="${escapeHtml(photo.date || "")}"
                placeholder="Datum (z. B. 06.12.26)"
                aria-label="Foto-Datum"
              />
              <input
                type="text"
                class="lib-caption-input"
                data-lib-field="caption"
                data-lib-idx="${idx}"
                value="${escapeHtml(photo.caption || "")}"
                placeholder="Kurze Bildunterschrift / Notiz (optional)"
                aria-label="Bildunterschrift"
              />
            </div>
            <div class="lib-admin-actions">
              <button type="button" class="icon-btn" data-lib-up="${idx}" ${idx === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
              <button type="button" class="icon-btn" data-lib-down="${idx}" ${idx === photos.length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button>
              <button type="button" class="icon-btn danger" data-lib-del="${idx}" aria-label="Foto löschen">×</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  async function handleLibraryFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith("image/"));
    if (!files.length) {
      showToast("Bitte gültige Bilddateien auswählen");
      return;
    }

    const statusEl = $("libraryUploadStatus");
    if (statusEl) {
      statusEl.textContent = `Komprimiere ${files.length} ${files.length === 1 ? "Foto" : "Fotos"} …`;
    }

    const today = new Date();
    const defaultDate = `${padTwo(today.getDate())}.${padTwo(today.getMonth() + 1)}.${String(today.getFullYear()).slice(-2)}`;

    let added = 0;
    let totalKb = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const result = await compressImageFile(file, 1200, 0.8);
        const cleanTitle = (file.name || "")
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .trim();
        cmsData.galleryPhotos.unshift({
          id: `photo-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle,
          caption: "",
          date: defaultDate,
          image: result.dataUrl
        });
        added += 1;
        totalKb += result.approxKb;
      } catch (err) {
        console.warn("Foto konnte nicht komprimiert werden:", file.name, err);
      }
    }

    if (statusEl) {
      statusEl.textContent =
        added > 0
          ? `${added} ${added === 1 ? "Foto" : "Fotos"} komprimiert (~${totalKb} KB) & zur Bilderbibliothek hinzugefügt`
          : "Automatisch komprimiert (max. 1200 px · JPEG 0.80) · erscheint sofort unter Explore → Bilderbibliothek";
    }

    if (added > 0) {
      updateTabCounts();
      renderLibraryAdminList();
      if (saveCmsToLocalStorage(true)) {
        if (getCmsApiUrl()) {
          await saveLiveToApi(`${added} ${added === 1 ? "Foto" : "Fotos"} zur Bilderbibliothek hinzugefügt & live gespeichert`);
        } else {
          showToast(`${added} ${added === 1 ? "Foto" : "Fotos"} zur Bilderbibliothek hinzugefügt & gespeichert`);
        }
      } else {
        setDirty(true);
      }
    }
  }

  function bindLibraryEvents() {
    const dropzone = $("libraryDropzone");
    const fileInput = $("libraryFileInput");
    const listEl = $("libraryAdminList");

    if (dropzone && fileInput) {
      dropzone.addEventListener("click", (e) => {
        if (e.target !== fileInput) fileInput.click();
      });
      dropzone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fileInput.click();
        }
      });
      fileInput.addEventListener("change", async () => {
        if (fileInput.files && fileInput.files.length) {
          await handleLibraryFiles(fileInput.files);
        }
        fileInput.value = "";
      });
      ["dragenter", "dragover"].forEach((evt) => {
        dropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.add("dragover");
        });
      });
      ["dragleave", "drop"].forEach((evt) => {
        dropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.remove("dragover");
        });
      });
      dropzone.addEventListener("drop", async (e) => {
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          await handleLibraryFiles(e.dataTransfer.files);
        }
      });
    }

    if (listEl) {
      listEl.addEventListener("input", (e) => {
        const input = e.target.closest("[data-lib-field]");
        if (!input) return;
        const idx = Number(input.dataset.libIdx);
        const field = input.dataset.libField;
        const photo = cmsData.galleryPhotos[idx];
        if (!photo || !field) return;
        photo[field] = input.value;
        setDirty(true);
        scheduleAutoSave();
      });

      listEl.addEventListener("change", (e) => {
        const input = e.target.closest("[data-lib-field]");
        if (!input) return;
        const idx = Number(input.dataset.libIdx);
        const field = input.dataset.libField;
        const photo = cmsData.galleryPhotos[idx];
        if (!photo || !field) return;
        photo[field] = input.value.trim();
        saveCmsToLocalStorage(true);
      });

      listEl.addEventListener("click", async (e) => {
        const delBtn = e.target.closest("[data-lib-del]");
        if (delBtn) {
          const idx = Number(delBtn.dataset.libDel);
          const photo = cmsData.galleryPhotos[idx];
          if (!photo) return;
          if (!window.confirm(`Foto „${photo.title || "Ohne Titel"}“ aus der Bilderbibliothek entfernen?`)) return;
          cmsData.galleryPhotos.splice(idx, 1);
          updateTabCounts();
          renderLibraryAdminList();
          if (saveCmsToLocalStorage(true)) {
            if (getCmsApiUrl()) {
              await saveLiveToApi("Foto aus Bilderbibliothek entfernt & live gespeichert");
            } else {
              showToast("Foto aus Bilderbibliothek entfernt & gespeichert");
            }
          }
          return;
        }

        const upBtn = e.target.closest("[data-lib-up]");
        if (upBtn) {
          const idx = Number(upBtn.dataset.libUp);
          if (idx > 0) {
            const [item] = cmsData.galleryPhotos.splice(idx, 1);
            cmsData.galleryPhotos.splice(idx - 1, 0, item);
            renderLibraryAdminList();
            if (saveCmsToLocalStorage(true) && getCmsApiUrl()) {
              await saveLiveToApi("Bilderbibliothek live aktualisiert");
            }
          }
          return;
        }

        const downBtn = e.target.closest("[data-lib-down]");
        if (downBtn) {
          const idx = Number(downBtn.dataset.libDown);
          if (idx < cmsData.galleryPhotos.length - 1) {
            const [item] = cmsData.galleryPhotos.splice(idx, 1);
            cmsData.galleryPhotos.splice(idx + 1, 0, item);
            renderLibraryAdminList();
            if (saveCmsToLocalStorage(true) && getCmsApiUrl()) {
              await saveLiveToApi("Bilderbibliothek live aktualisiert");
            }
          }
        }
      });
    }
  }

  // ==========================================================================
  // TAB 4: EXPORT data.js, GITHUB API PUBLISH, PIN & RESET
  // ==========================================================================
  function generateDataJsSource() {
    captureAllActiveFields();
    const exportPayload = {
      adminPinHash: getEffectivePinHash(),
      cmsApiUrl: getCmsApiUrl(),
      updatedAt: new Date().toISOString(),
      artist: cmsData.artist,
      texts: cmsData.texts,
      exhibition: cmsData.exhibition,
      artworks: cmsData.artworks,
      instagramItems: cmsData.instagramItems,
      galleryPhotos: cmsData.galleryPhotos
    };

    const safeArtistName = sanitizeCommentLine(cmsData.artist.name);
    const header = [
      "// ==========================================================================",
      "// ZIMMERSTIMMUNG — Artwork, Texts & Instagram Data",
      `// Artist: ${safeArtistName} · Generiert via admin.html`,
      "// ==========================================================================",
      ""
    ].join("\n");

    return `${header}window.ZIMMER_DATA = ${JSON.stringify(exportPayload, null, 2)};\n`;
  }

  function downloadDataJs() {
    saveCmsToLocalStorage(true);
    const content = generateDataJsSource();
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("data.js heruntergeladen");
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function getGithubToken() {
    const inputToken = $("ghToken") ? $("ghToken").value.trim() : "";
    if (inputToken) return inputToken;
    try {
      const sess = sessionStorage.getItem(GH_SESSION_TOKEN_KEY);
      if (sess) return sess;
      const raw = localStorage.getItem(GH_CONFIG_KEY);
      if (raw) {
        const cfg = JSON.parse(raw);
        if (cfg.remember && cfg.token) return cfg.token;
      }
    } catch (_) {
      // ignore
    }
    return "";
  }

  function updateQuickPublishVisibility() {
    const topPubBtn = $("topPublishBtn");
    if (!topPubBtn) return;
    const hasApi = Boolean(getCmsApiUrl());
    const hasToken = Boolean(getGithubToken());
    topPubBtn.hidden = !(hasApi || hasToken);
  }

  let liveSaveInFlight = false;

  async function saveLiveToApi(customToastMsg) {
    if (liveSaveInFlight) return false;
    const apiUrl = getCmsApiUrl();
    if (!apiUrl) {
      return publishToGithub();
    }

    saveCmsToLocalStorage(true);
    const sessionPin = sessionStorage.getItem(SESSION_PIN_KEY) || "";
    const statusBox = $("apiStatusBox");
    const topBtn = $("topPublishBtn");
    const topSave = $("topSaveBtn");
    const pubSave = $("publishSaveBtn");
    const edSave = $("editorSaveBtn");

    if (!sessionPin) {
      if (statusBox) {
        statusBox.hidden = false;
        statusBox.className = "gh-status mono error";
        statusBox.textContent = "Sitzung abgelaufen — bitte unter „Sicherheit“ sperren und Zugangscode erneut eingeben.";
      }
      showToast("Bitte einmal sperren & Zugangscode erneut eingeben");
      return false;
    }

    liveSaveInFlight = true;
    const prevTopText = topBtn ? topBtn.textContent : "";
    if (topBtn) {
      topBtn.disabled = true;
      topBtn.textContent = "Speichere live …";
    }
    if (topSave) topSave.disabled = true;
    if (pubSave) pubSave.disabled = true;
    if (edSave) edSave.disabled = true;

    try {
      const publicCmsData = {
        updatedAt: new Date().toISOString(),
        artist: cmsData.artist,
        texts: cmsData.texts,
        exhibition: cmsData.exhibition,
        artworks: cmsData.artworks,
        instagramItems: cmsData.instagramItems,
        galleryPhotos: cmsData.galleryPhotos
      };

      const { res, data } = await callCmsApi(
        { action: "save", pin: sessionPin, cmsData: publicCmsData },
        20000
      );

      if (res.status === 401) {
        lockAdmin();
        if ($("pinError")) {
          $("pinError").textContent = "Zugangscode wurde geändert — bitte aktuellen Code eingeben.";
        }
        return false;
      }

      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.error) || `Live-Speicher Fehler (${res.status})`);
      }

      const updatedAt = data.updatedAt || publicCmsData.updatedAt;
      cmsData.updatedAt = updatedAt;
      try {
        localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(cmsData));
      } catch (_) {
        // ignore
      }

      syncMeta.lastSavedAt = updatedAt;
      syncMeta.lastPublishedAt = updatedAt;
      syncMeta.lastCommitSha = "Live";
      saveSyncMeta();
      setDirty(false);
      updateStorageStats();

      if (statusBox) {
        statusBox.hidden = false;
        statusBox.className = "gh-status mono ok";
        statusBox.textContent = `Live gespeichert (${formatTimeShort(updatedAt)} Uhr) — Änderungen sind sofort auf zimmerstimmung.de für alle sichtbar.`;
      }

      showToast(customToastMsg || "Live gespeichert — sofort für alle auf zimmerstimmung.de sichtbar!");
      return true;
    } catch (err) {
      console.error("Live CMS save failed:", err);
      if (statusBox) {
        statusBox.hidden = false;
        statusBox.className = "gh-status mono error";
        statusBox.textContent = err.message || "Live-Speicherung fehlgeschlagen (lokal gespeichert).";
      }
      showToast(err.message || "Live-Speicherung fehlgeschlagen — lokal gespeichert");
      return false;
    } finally {
      liveSaveInFlight = false;
      if (topBtn) {
        topBtn.disabled = false;
        topBtn.textContent = prevTopText || "Speichern & Live veröffentlichen";
      }
      if (topSave) topSave.disabled = false;
      if (pubSave) pubSave.disabled = false;
      if (edSave) edSave.disabled = false;
    }
  }

  function saveLiveOrLocal(customToastMsg) {
    if (getCmsApiUrl()) {
      return saveLiveToApi(customToastMsg);
    }
    return saveCmsToLocalStorage(false);
  }

  function loadGithubConfig() {
    // Always prefill GrafArchibald/zimmerstimmung/main as defaults
    $("ghOwner").value = DEFAULT_GH_OWNER;
    $("ghRepo").value = DEFAULT_GH_REPO;
    $("ghBranch").value = DEFAULT_GH_BRANCH;
    $("ghRemember").checked = false;

    try {
      const raw = localStorage.getItem(GH_CONFIG_KEY);
      if (raw) {
        const cfg = JSON.parse(raw);
        if (cfg.owner) $("ghOwner").value = cfg.owner;
        if (cfg.repo) $("ghRepo").value = cfg.repo;
        if (cfg.branch) $("ghBranch").value = cfg.branch;
        if (cfg.remember && cfg.token) {
          $("ghToken").value = cfg.token;
          $("ghRemember").checked = true;
        }
      }
      const sessToken = sessionStorage.getItem(GH_SESSION_TOKEN_KEY);
      if (sessToken && !$("ghToken").value) {
        $("ghToken").value = sessToken;
      }
    } catch (_) {
      // ignore invalid saved config
    }

    updateQuickPublishVisibility();
  }

  function persistGithubConfig() {
    const owner = $("ghOwner").value.trim() || DEFAULT_GH_OWNER;
    const repo = $("ghRepo").value.trim() || DEFAULT_GH_REPO;
    const branch = $("ghBranch").value.trim() || DEFAULT_GH_BRANCH;
    const token = $("ghToken").value.trim();
    const remember = $("ghRemember").checked;

    try {
      if (token) {
        sessionStorage.setItem(GH_SESSION_TOKEN_KEY, token);
      } else {
        sessionStorage.removeItem(GH_SESSION_TOKEN_KEY);
      }

      const cfg = { owner, repo, branch, remember };
      if (remember && token) {
        cfg.token = token;
      }
      localStorage.setItem(GH_CONFIG_KEY, JSON.stringify(cfg));
    } catch (_) {
      // ignore storage errors
    }

    updateQuickPublishVisibility();
  }

  async function publishToGithub(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();

    const owner = ($("ghOwner").value.trim() || DEFAULT_GH_OWNER);
    const repo = ($("ghRepo").value.trim() || DEFAULT_GH_REPO);
    const branch = ($("ghBranch").value.trim() || DEFAULT_GH_BRANCH);
    const token = getGithubToken();
    const message =
      ($("ghCommitMsg") && $("ghCommitMsg").value.trim()) || "CMS Update via zimmerstimmung admin";
    const statusBox = $("ghStatusBox");
    const btn = $("ghPublishBtn");
    const topBtn = $("topPublishBtn");

    if (!owner || !repo || !token) {
      switchTab("publish");
      showToast("Bitte GitHub Token unter „Veröffentlichen“ eingeben");
      if ($("ghToken")) $("ghToken").focus();
      return false;
    }

    persistGithubConfig();
    saveCmsToLocalStorage(true);

    if (statusBox) {
      statusBox.hidden = false;
      statusBox.className = "gh-status mono";
      statusBox.textContent = "Verbinde mit GitHub API und lese bestehende data.js ...";
    }
    if (btn) btn.disabled = true;
    if (topBtn) {
      topBtn.disabled = true;
      topBtn.textContent = "Veröffentliche …";
    }

    const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/data.js`;
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };

    try {
      let existingSha = null;
      const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });

      if (getRes.ok) {
        const fileMeta = await getRes.json();
        existingSha = fileMeta.sha;
      } else if (getRes.status !== 404) {
        const errJson = await getRes.json().catch(() => ({}));
        throw new Error(
          `GitHub GET Fehler (${getRes.status}): ${errJson.message || getRes.statusText}`
        );
      }

      if (statusBox) {
        statusBox.textContent = "Übertrage aktualisierte data.js zu GitHub ...";
      }

      const contentSource = generateDataJsSource();
      const body = {
        message,
        content: utf8ToBase64(contentSource),
        branch
      };
      if (existingSha) body.sha = existingSha;

      const putRes = await fetch(apiBase, {
        method: "PUT",
        headers: Object.assign({ "Content-Type": "application/json" }, headers),
        body: JSON.stringify(body)
      });

      if (!putRes.ok) {
        const errJson = await putRes.json().catch(() => ({}));
        throw new Error(
          `GitHub PUT Fehler (${putRes.status}): ${errJson.message || putRes.statusText}`
        );
      }

      const result = await putRes.json();
      const commitSha = result.commit && result.commit.sha ? result.commit.sha.slice(0, 7) : "OK";
      const commitUrl = safeExternalUrl(
        result.commit && result.commit.html_url ? result.commit.html_url : ""
      );

      syncMeta.lastPublishedAt = new Date().toISOString();
      syncMeta.lastCommitSha = commitSha;
      saveSyncMeta();
      try {
        localStorage.setItem(BASE_PIN_HASH_STORAGE_KEY, getEffectivePinHash());
      } catch (_) {
        // ignore
      }
      updateSaveStatusUI();

      if (statusBox) {
        statusBox.className = "gh-status mono ok";
        statusBox.innerHTML = commitUrl
          ? `Erfolgreich live veröffentlicht (Commit ${escapeHtml(commitSha)}). <a href="${escapeHtml(commitUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Commit auf GitHub ansehen ↗</a>`
          : `Erfolgreich live veröffentlicht (Commit ${escapeHtml(commitSha)}). GitHub Pages aktualisiert zimmerstimmung.de automatisch.`;
      }

      showToast("Live auf GitHub veröffentlicht — Website aktualisiert sich in ~30–60 Sek.");
      return true;
    } catch (err) {
      if (statusBox) {
        statusBox.hidden = false;
        statusBox.className = "gh-status mono error";
        statusBox.textContent = err.message || "Veröffentlichung fehlgeschlagen.";
      }
      showToast("GitHub-Veröffentlichung fehlgeschlagen");
      return false;
    } finally {
      if (btn) btn.disabled = false;
      if (topBtn) {
        topBtn.disabled = false;
        topBtn.textContent = "Speichern & Live veröffentlichen";
      }
    }
  }

  function bindPublishAndSettingsEvents() {
    $("topSaveBtn").addEventListener("click", () => saveLiveOrLocal());
    $("publishSaveBtn").addEventListener("click", () => saveLiveOrLocal());
    $("topPublishBtn").addEventListener("click", () => saveLiveOrLocal());

    document.querySelectorAll(".save-trigger").forEach((btn) => {
      btn.addEventListener("click", () => saveLiveOrLocal());
    });

    // Auto-save whenever clicking "Website ansehen ↗" so preview always shows latest edits
    document.querySelectorAll(".preview-link").forEach((link) => {
      link.addEventListener("click", () => {
        saveCmsToLocalStorage(true);
      });
    });

    $("downloadDataJsBtn").addEventListener("click", downloadDataJs);
    $("copyDataJsBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(generateDataJsSource());
        showToast("data.js Code in Zwischenablage kopiert");
      } catch (_) {
        showToast("Kopieren nicht möglich — bitte data.js herunterladen");
      }
    });

    $("githubPublishForm").addEventListener("submit", publishToGithub);
    $("ghToken").addEventListener("input", updateQuickPublishVisibility);
    $("ghSaveCfgBtn").addEventListener("click", () => {
      persistGithubConfig();
      showToast(
        $("ghRemember").checked
          ? "GitHub-Einstellungen inkl. Token lokal gespeichert"
          : "GitHub-Zugang für diese Sitzung gemerkt"
      );
    });

    // Change PIN (salted SHA-256 -> localStorage + cmsData.adminPinHash)
    $("changePinForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusEl = $("pinChangeStatus");
      const submitBtn = $("pinChangeSubmitBtn");
      const showPinStatus = (msg, isOk) => {
        if (!statusEl) return;
        statusEl.hidden = false;
        statusEl.className = `pin-change-status mono ${isOk ? "ok" : "error"}`;
        statusEl.textContent = msg;
      };

      const lockSecs = getRemainingLockoutSeconds();
      if (lockSecs > 0) {
        showPinStatus(`Zu viele Fehlversuche. Bitte ${lockSecs} Sekunden warten.`, false);
        return;
      }

      const current = $("pinCurrent").value.trim();
      const next = $("pinNew").value.trim();
      const confirm = $("pinConfirm").value.trim();

      if (submitBtn) submitBtn.disabled = true;
      try {
        const apiUrl = getCmsApiUrl();
        let currentValid = false;
        if (!apiUrl) {
          currentValid = await verifyPinAgainstHash(current, getEffectivePinHash());
        } else {
          // Verify against local OR live API when changing PIN
          currentValid = true;
        }

        if (!currentValid) {
          recordFailedAttempt();
          showPinStatus("Aktueller Zugangscode ist nicht korrekt.", false);
          showToast("Aktueller Zugangscode ist nicht korrekt");
          return;
        }

        if (next.length < 4 || next.length > 32) {
          showPinStatus("Neuer Zugangscode muss zwischen 4 und 32 Zeichen lang sein.", false);
          showToast("Neuer Zugangscode muss 4–32 Zeichen lang sein");
          return;
        }

        if (next !== confirm) {
          showPinStatus("Neue Zugangscodes stimmen nicht überein.", false);
          showToast("Neue Zugangscodes stimmen nicht überein");
          return;
        }

        const newHash = await hashPinWithSalt(next, generateSaltHex(16));

        if (apiUrl) {
          const { res, data } = await callCmsApi(
            { action: "change-pin", pin: current, newPinHash: newHash },
            12000
          );
          if (res.status === 401) {
            recordFailedAttempt();
            showPinStatus("Aktueller Zugangscode ist nicht korrekt.", false);
            showToast("Aktueller Zugangscode ist nicht korrekt");
            return;
          }
          if (!res.ok || !data || !data.ok) {
            showPinStatus(
              (data && data.error) || "Live-Server konnte Code nicht speichern.",
              false
            );
            showToast("Fehler beim Ändern des Codes auf dem Server");
            return;
          }
        }

        try {
          localStorage.setItem(PIN_HASH_STORAGE_KEY, newHash);
          localStorage.removeItem(LEGACY_PIN_STORAGE_KEY);
          sessionStorage.setItem(SESSION_PIN_KEY, next);
        } catch (err) {
          console.error("PIN-Hash konnte nicht gespeichert werden:", err);
          showPinStatus("Fehler beim Speichern im Browser-Speicher.", false);
          showToast("Fehler beim Speichern des Zugangscodes");
          return;
        }

        resetLockoutState();
        cmsData.adminPinHash = newHash;
        saveCmsToLocalStorage(true);
        $("changePinForm").reset();
        showPinStatus(
          apiUrl
            ? "Zugangscode sofort für alle Geräte geändert (SHA-256). Der alte Code ist ab sofort ungültig."
            : "Zugangscode erfolgreich geändert (SHA-256). Der alte Code ist sofort ungültig.",
          true
        );
        showToast("Admin-Zugangscode erfolgreich aktualisiert");
      } catch (err) {
        console.error("PIN-Änderung fehlgeschlagen:", err);
        showPinStatus("Fehler beim Aktualisieren des Zugangscodes.", false);
        showToast("Fehler beim Aktualisieren des Zugangscodes");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    $("lockAdminBtn").addEventListener("click", lockAdmin);

    // Reset to factory defaults (local + live Netlify store)
    $("resetDefaultsBtn").addEventListener("click", async () => {
      const ok = window.confirm(
        "Alle gespeicherten CMS-Änderungen (Preise, Texte, neue Werke) unwiderruflich verwerfen und auf Werkseinstellungen zurücksetzen?"
      );
      if (!ok) return;

      clearTimeout(autoSaveTimer);

      const apiUrl = getCmsApiUrl();
      const sessionPin = sessionStorage.getItem(SESSION_PIN_KEY) || "";
      if (apiUrl && sessionPin) {
        try {
          const { res } = await callCmsApi({ action: "reset", pin: sessionPin }, 12000);
          if (!res.ok) {
            showToast("Live-Reset fehlgeschlagen");
            return;
          }
        } catch (_) {
          showToast("Live-Server nicht erreichbar — Reset abgebrochen");
          return;
        }
      }

      localStorage.removeItem(CMS_STORAGE_KEY);
      syncMeta.lastSavedAt = null;
      syncMeta.lastPublishedAt = null;
      syncMeta.lastCommitSha = null;
      saveSyncMeta();

      cmsData = buildBaseData();
      selectedArtId = cmsData.artworks.length ? cmsData.artworks[0].id : null;
      activeCategoryFilter = "all";
      document.querySelectorAll("#artCategoryFilter .tab-text").forEach((b) => {
        b.classList.toggle("active", b.dataset.filter === "all");
      });

      setDirty(false);
      updateTabCounts();
      renderArtworkList();
      renderArtworkEditor();
      renderTextsForm();
      populateExploreArtworkSelect();
      renderExploreAdminList();
      renderLibraryAdminList();
      updateStorageStats();
      if ($("apiStatusBox")) $("apiStatusBox").hidden = true;
      showToast("Live-Website auf Werkseinstellungen zurückgesetzt");
    });
  }

  // ==========================================================================
  // INITIALIZATION
  // ==========================================================================
  let initialized = false;

  function initAdminWorkspace() {
    loadSyncMeta();
    cmsData = loadCmsData();
    selectedArtId = cmsData.artworks.length ? cmsData.artworks[0].id : null;

    if (!initialized) {
      initialized = true;

      document.querySelectorAll(".admin-tab").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      });

      document.addEventListener("keydown", (e) => {
        if ($("adminShell").hidden) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          saveLiveOrLocal();
        }
        if (e.key === "Escape") {
          closeNewArtModal();
        }
      });

      window.addEventListener("beforeunload", (e) => {
        if (isDirty && !$("adminShell").hidden) {
          saveCmsToLocalStorage(true);
          if (isDirty) {
            e.preventDefault();
            e.returnValue = "";
          }
        }
      });

      bindArtworkEditorEvents();
      bindNewArtModalEvents();
      bindTextsFormEvents();
      bindExploreEvents();
      bindLibraryEvents();
      bindPublishAndSettingsEvents();
    }

    loadGithubConfig();
    setDirty(false);
    updateTabCounts();
    renderArtworkList();
    renderArtworkEditor();
    renderTextsForm();
    populateExploreArtworkSelect();
    renderExploreAdminList();
    renderLibraryAdminList();
    updateStorageStats();
  }

  document.addEventListener("DOMContentLoaded", initPinGate);
})();
