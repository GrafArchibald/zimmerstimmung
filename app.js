// ==========================================================================
// ZIMMERSTIMMUNG — Minimalist Noir Gallery Engine (CMS-Synced)
// ==========================================================================

(function () {
  const CMS_STORAGE_KEY = "zimmerstimmung_cms_v1";
  const DEFAULT_DATA = JSON.parse(JSON.stringify(window.ZIMMER_DATA));

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback) {
    const fb = fallback || "#";
    if (typeof url !== "string") return fb;
    const trimmed = url.trim();
    if (!trimmed) return fb;
    if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
    if (/^(\/|\.\.?\/|assets\/)/i.test(trimmed) && !/^\/\//.test(trimmed)) return trimmed;
    return fb;
  }

  function safeImageSrc(src) {
    if (typeof src !== "string") return "";
    const trimmed = src.trim();
    if (!trimmed) return "";
    if (/^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,/i.test(trimmed)) return trimmed;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^\/\//.test(trimmed)) return trimmed;
    return "";
  }

  function isValidIgCode(code) {
    return typeof code === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(code.trim());
  }

  function normalizeArtwork(art, index) {
    const w = Number(art.widthCm) || 60;
    const h = Number(art.heightCm) || 80;
    const numStr = art.num || String(index + 1).padStart(2, "0");
    const rawPrice = art.price;
    const parsedPrice =
      rawPrice === null || rawPrice === undefined || String(rawPrice).trim() === ""
        ? null
        : Number(rawPrice);

    return {
      id: art.id || `werk-${index + 1}`,
      num: numStr,
      lot: art.lot || `LOT ${numStr}`,
      title: art.title || "Ohne Titel",
      medium: art.medium || "Öl auf Leinwand",
      category: art.category || "oel",
      widthCm: w,
      heightCm: h,
      dimLabel: art.dimLabel || `${w} × ${h} cm`,
      image: art.image || "",
      description: typeof art.description === "string" ? art.description : "",
      price: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null,
      allowBid: typeof art.allowBid === "boolean" ? art.allowBid : true,
      allowBuy: typeof art.allowBuy === "boolean" ? art.allowBuy : true,
      sold: typeof art.sold === "boolean" ? art.sold : false
    };
  }

  function loadActiveData() {
    const base = JSON.parse(JSON.stringify(DEFAULT_DATA));
    try {
      const raw = localStorage.getItem(CMS_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && typeof saved === "object") {
          const baseTs = base.updatedAt ? Date.parse(base.updatedAt) : NaN;
          const savedTs = saved.updatedAt ? Date.parse(saved.updatedAt) : NaN;
          const savedIsStale = Number.isFinite(baseTs) && Number.isFinite(savedTs) && baseTs > savedTs;

          if (!savedIsStale) {
            if (saved.artist && typeof saved.artist === "object") {
              base.artist = Object.assign({}, base.artist, saved.artist);
            }
            if (saved.texts && typeof saved.texts === "object") {
              const mergedTexts = Object.assign({}, base.texts, saved.texts);
              if (Array.isArray(saved.texts.manifestoParagraphs)) {
                mergedTexts.manifestoParagraphs = saved.texts.manifestoParagraphs.slice();
              }
              base.texts = mergedTexts;
            }
            if (Array.isArray(saved.artworks)) {
              base.artworks = saved.artworks.map(normalizeArtwork);
            }
            if (Array.isArray(saved.instagramItems)) {
              base.instagramItems = saved.instagramItems.slice();
            }
          }
        }
      }
    } catch (err) {
      console.warn("CMS data could not be loaded, falling back to defaults:", err);
    }

    base.artworks = (base.artworks || []).map(normalizeArtwork);
    return base;
  }

  let DATA = loadActiveData();

  const state = {
    view: "start",
    catalogFilter: "all",
    exploreFilter: "all",
    activeIgCode: (DATA.instagramItems[0] && DATA.instagramItems[0].code) || "",
    inquiredIds: new Set(),
    openArtworkId: null,
    fullscreenId: null,
    fullscreenZoomed: false
  };

  function getArtwork(id) {
    return DATA.artworks.find((a) => a.id === id);
  }

  function formatPrice(price) {
    if (price === null || price === undefined || String(price).trim() === "") return null;
    const num = Number(price);
    if (!Number.isFinite(num) || num <= 0) return null;
    return `€ ${num.toLocaleString("de-DE")}`;
  }

  function getArtworkAvailability(art, inquired) {
    const priceFormatted = formatPrice(art.price);
    const priceDisplay = priceFormatted || "Preis auf Anfrage";

    if (art.sold) {
      return {
        priceFormatted,
        priceDisplay,
        cardPriceText: "Verkauft",
        cardPriceClass: "is-sold",
        statusText: "Verkauft",
        ctaLabel: "Verkauft",
        canInquire: false,
        mode: "sold"
      };
    }

    if (art.allowBid && art.allowBuy) {
      return {
        priceFormatted,
        priceDisplay,
        cardPriceText: priceDisplay,
        cardPriceClass: priceFormatted ? "" : "is-muted",
        statusText: inquired
          ? "Anfrage vorgemerkt · Persönliche Rückmeldung"
          : `${priceDisplay} · Gebot & Kaufanfrage offen`,
        ctaLabel: "Gebot / Anfrage →",
        canInquire: true,
        mode: "bid-buy"
      };
    }

    if (art.allowBid && !art.allowBuy) {
      return {
        priceFormatted,
        priceDisplay,
        cardPriceText: priceDisplay,
        cardPriceClass: priceFormatted ? "" : "is-muted",
        statusText: inquired
          ? "Anfrage vorgemerkt · Persönliche Rückmeldung"
          : `${priceDisplay} · Freies Gebot offen`,
        ctaLabel: "Gebot / Anfrage →",
        canInquire: true,
        mode: "bid"
      };
    }

    if (!art.allowBid && art.allowBuy) {
      return {
        priceFormatted,
        priceDisplay,
        cardPriceText: priceDisplay,
        cardPriceClass: priceFormatted ? "" : "is-muted",
        statusText: inquired
          ? "Anfrage vorgemerkt · Persönliche Rückmeldung"
          : `${priceDisplay} · Kaufanfrage offen`,
        ctaLabel: "Kaufanfrage →",
        canInquire: true,
        mode: "buy"
      };
    }

    return {
      priceFormatted,
      priceDisplay,
      cardPriceText: `${priceDisplay} · Archiv`,
      cardPriceClass: "is-muted",
      statusText: "Nicht verkäuflich / Archiv",
      ctaLabel: "Nicht verkäuflich / Archiv",
      canInquire: false,
      mode: "archive"
    };
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  // ========================================================================
  // SYNC CMS TEXTS & ARTIST INFO
  // ========================================================================
  function syncTextsAndMeta() {
    const artist = DATA.artist || {};
    const texts = DATA.texts || {};

    const brand = artist.brand || "zimmerstimmung.";
    const artistName = artist.name || "Pauline Huettner";
    const email = artist.email || "zimmerstimmung@gmail.com";
    const igHandle = artist.instagramHandle || "@zimmerstimmung";
    const igUrl = artist.instagramUrl || "https://www.instagram.com/zimmerstimmung/";

    document.title = `${brand} — ${artistName}`;

    const setElText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const setElHref = (id, href, text) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.href = safeUrl(href, "#");
      if (text !== undefined) el.textContent = text;
    };

    setElText("headerBrand", brand);
    setElText("heroWordmark", brand);
    setElText("heroSubline", texts.heroSubline || "");
    setElText("heroExhibitionNote", texts.exhibitionNote || "");
    setElText("auctionSubline", texts.auctionSubline || "");
    setElText("exploreHandle", igHandle);
    setElText("atelierQuote", texts.manifestoQuote || "");
    setElText("footerArtistName", artistName);
    setElText(
      "bidDisclaimer",
      `Keine Direktbestellung — unverbindliche Anfrage an ${email}.`
    );

    setElHref("headerIgLink", igUrl, "Instagram ↗");
    setElHref("mobileIgLink", igUrl, "Instagram ↗");
    setElHref("contactEmailLink", `mailto:${email}`, email);
    setElHref("contactIgLink", igUrl, `${igHandle} ↗`);
    setElHref("footerEmailLink", `mailto:${email}`, email);
    setElHref("footerIgLink", igUrl, "Instagram");

    // Portrait
    const portraitEl = document.getElementById("atelierPortraitImg");
    if (portraitEl && artist.portrait) {
      const safePortrait = safeImageSrc(artist.portrait);
      if (safePortrait) portraitEl.src = safePortrait;
      portraitEl.alt = artistName;
    }

    // Manifesto paragraphs
    const paraContainer = document.getElementById("atelierParagraphs");
    if (paraContainer) {
      const paragraphs = Array.isArray(texts.manifestoParagraphs)
        ? texts.manifestoParagraphs.filter((p) => p && p.trim())
        : [];
      paraContainer.innerHTML =
        paragraphs.map((p) => `<p>${esc(p)}</p>`).join("") +
        `<p class="atelier-signature">${esc(artistName)}</p>`;
    }

    // Featured hero work (first artwork in active list)
    const heroArt = DATA.artworks[0];
    const heroBox = document.getElementById("heroStageBox");
    const heroImg = document.getElementById("heroStageImg");
    const heroCaptionBar = document.querySelector(".hero-caption-bar");
    if (heroArt && heroBox && heroImg) {
      heroBox.style.display = "";
      if (heroCaptionBar) heroCaptionBar.style.display = "";
      heroBox.dataset.openArt = heroArt.id;
      heroImg.src = safeImageSrc(heroArt.image);
      heroImg.alt = `${heroArt.title} — ${heroArt.medium}, ${heroArt.dimLabel}`;
      setElText("heroCaptionLeft", `${heroArt.num} / ${heroArt.title} — ${heroArt.medium}`);
      setElText("heroCaptionRight", heroArt.dimLabel);
    } else if (heroBox) {
      heroBox.style.display = "none";
      if (heroCaptionBar) heroCaptionBar.style.display = "none";
    }

    // Update filter tab counts dynamically
    const allCount = DATA.artworks.length;
    const oelCount = DATA.artworks.filter((a) => a.category === "oel").length;
    const acrylCount = DATA.artworks.filter((a) => a.category === "acryl").length;
    const kohleCount = DATA.artworks.filter((a) => a.category === "kohle").length;

    const filterCounts = {
      all: `Alle (${allCount})`,
      oel: `Öl (${oelCount})`,
      acryl: `Acryl (${acrylCount})`,
      kohle: `Kohle (${kohleCount})`
    };
    document.querySelectorAll("#catalogFilterBar [data-filter]").forEach((btn) => {
      const key = btn.dataset.filter;
      if (filterCounts[key]) btn.textContent = filterCounts[key];
    });

    // Exhibition labels
    setElText("exhibitionTopMeta", `Maßstab 1:1 · ${allCount} Werke`);
    setElText("exhibitionScaleLabel", `1:1 · ${allCount} Werke`);

    // Explore filter counts
    const igAll = DATA.instagramItems.length;
    const igReels = DATA.instagramItems.filter((i) => i.type === "reel").length;
    const igPosts = DATA.instagramItems.filter((i) => i.type === "post").length;
    const eCounts = {
      all: `Alle (${igAll})`,
      reel: `Reels (${igReels})`,
      post: `Posts (${igPosts})`
    };
    document.querySelectorAll("#exploreFilterBar [data-efilter]").forEach((btn) => {
      const key = btn.dataset.efilter;
      if (eCounts[key]) btn.textContent = eCounts[key];
    });
  }

  function syncAllUI() {
    syncTextsAndMeta();
    renderCatalog();
    renderAuction();
    renderExploreGrid();
    if (state.view === "ausstellung") {
      renderExhibition();
    }
    if (state.openArtworkId && document.getElementById("artworkModal").classList.contains("open")) {
      if (getArtwork(state.openArtworkId)) {
        openArtworkModal(state.openArtworkId);
      } else {
        closeModals();
      }
    }
    if (state.fullscreenId && document.getElementById("fullscreenViewer").classList.contains("open")) {
      if (getArtwork(state.fullscreenId)) {
        renderFullscreenArtwork(state.fullscreenId);
      } else {
        closeFullscreenViewer();
      }
    }
  }

  // Live sync across tabs & bfcache navigation
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === CMS_STORAGE_KEY) {
      DATA = loadActiveData();
      if (!DATA.instagramItems.some((i) => i.code === state.activeIgCode) && DATA.instagramItems[0]) {
        state.activeIgCode = DATA.instagramItems[0].code;
      }
      syncAllUI();
    }
  });

  window.addEventListener("pageshow", () => {
    const fresh = loadActiveData();
    DATA = fresh;
    syncAllUI();
  });

  // ========================================================================
  // NAVIGATION & MOBILE MENU
  // ========================================================================
  function setMobileMenuOpen(isOpen) {
    const nav = document.getElementById("mainNav");
    const toggle = document.getElementById("mobileToggle");
    nav.classList.toggle("open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.textContent = isOpen ? "Schließen ×" : "Menü";
  }

  function switchView(viewId) {
    if (!document.getElementById("view-" + viewId)) return;
    state.view = viewId;

    document.querySelectorAll(".view-section").forEach((s) => {
      s.classList.toggle("active", s.id === "view-" + viewId);
    });
    document.querySelectorAll(".nav-link[data-nav]").forEach((b) => {
      b.classList.toggle("active", b.dataset.nav === viewId);
    });

    setMobileMenuOpen(false);

    if (viewId === "ausstellung") {
      renderExhibition();
    }
    if (viewId === "auktion") renderAuction();
    if (viewId === "explore") {
      renderExploreGrid();
      if (state.activeIgCode) loadIgEmbed(state.activeIgCode);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      switchView(nav.dataset.nav);
      return;
    }

    const bidBtn = e.target.closest("[data-open-bid]");
    if (bidBtn) {
      e.stopPropagation();
      if (!bidBtn.disabled) openBidModal(bidBtn.dataset.openBid);
      return;
    }

    const roomBtn = e.target.closest("[data-jump-room]");
    if (roomBtn) {
      e.stopPropagation();
      jumpToRoomArtwork(roomBtn.dataset.jumpRoom);
      return;
    }

    const artEl = e.target.closest("[data-open-art]");
    if (artEl) {
      openArtworkModal(artEl.dataset.openArt);
    }
  });

  document.getElementById("mobileToggle").addEventListener("click", () => {
    const nav = document.getElementById("mainNav");
    setMobileMenuOpen(!nav.classList.contains("open"));
  });

  const headerBrand = document.getElementById("headerBrand");
  if (headerBrand) {
    headerBrand.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        switchView(headerBrand.dataset.nav || "start");
      }
    });
  }

  // Hidden Admin CMS Trigger: triple-click on "©2026 zimmerstimmung" in footer
  (function initSecretAdminTrigger() {
    const trigger = document.getElementById("secretAdminTrigger");
    if (!trigger) return;
    let clicks = 0;
    let timer = null;
    trigger.addEventListener("click", () => {
      clicks += 1;
      clearTimeout(timer);
      if (clicks >= 3) {
        clicks = 0;
        window.location.href = "admin.html";
        return;
      }
      timer = setTimeout(() => {
        clicks = 0;
      }, 750);
    });
  })();

  // ========================================================================
  // 1. WERKE GRID (MINIMALIST NOIR)
  // ========================================================================
  function renderCatalog() {
    const grid = document.getElementById("catalogGrid");
    const items = DATA.artworks.filter((a) =>
      state.catalogFilter === "all" ? true : a.category === state.catalogFilter
    );

    if (!items.length) {
      grid.innerHTML = `<div class="empty-state mono">Aktuell keine Werke in dieser Kategorie.</div>`;
      return;
    }

    grid.innerHTML = items
      .map((art) => {
        const avail = getArtworkAvailability(art, state.inquiredIds.has(art.id));
        return `
          <article class="noir-card" data-open-art="${esc(art.id)}">
            <div class="noir-card-media">
              <img src="${esc(safeImageSrc(art.image))}" alt="${esc(art.title)}" loading="lazy" decoding="async" />
            </div>
            <div class="noir-card-meta">
              <div>
                <div class="noir-card-title">${esc(art.title)}</div>
                <div class="noir-card-sub">${esc(art.medium)} · ${esc(art.dimLabel)}</div>
                <div class="noir-card-price ${avail.cardPriceClass}">${esc(avail.cardPriceText)}</div>
              </div>
              <span class="mono" style="color: var(--ink-dim);">${esc(art.num)}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  document.getElementById("catalogFilterBar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.catalogFilter = btn.dataset.filter;
    document.querySelectorAll("#catalogFilterBar .tab-text").forEach((t) => t.classList.remove("active"));
    btn.classList.add("active");
    renderCatalog();
  });

  // ========================================================================
  // 2. VIRTUELLE AUSSTELLUNG — EIN DURCHGEHENDER RAUM (MASSSTAB 1:1)
  //    Kein Browser-Scrollbar — stattdessen minimalistischer Progress-Balken
  // ========================================================================
  let progressRaf = null;

  function updateExhibitionProgress() {
    const scroller = document.getElementById("galleryScroll");
    const thumb = document.getElementById("exhibitionThumb");
    const track = document.getElementById("exhibitionTrack");
    if (!scroller || !thumb || !track) return;

    const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const ratio = scroller.scrollWidth > 0 ? scroller.clientWidth / scroller.scrollWidth : 1;
    const thumbPct = Math.max(10, Math.min(100, ratio * 100));
    const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scroller.scrollLeft / maxScroll)) : 0;
    const leftPct = progress * (100 - thumbPct);

    thumb.style.width = `${thumbPct.toFixed(2)}%`;
    thumb.style.left = `${leftPct.toFixed(2)}%`;
    track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
  }

  function initExhibition() {
    const scroller = document.getElementById("galleryScroll");
    const track = document.getElementById("exhibitionTrack");

    document.getElementById("wallPrev").addEventListener("click", () => {
      const step = window.innerWidth <= 760 ? 280 : 440;
      scroller.scrollBy({ left: -step, behavior: "smooth" });
    });
    document.getElementById("wallNext").addEventListener("click", () => {
      const step = window.innerWidth <= 760 ? 280 : 440;
      scroller.scrollBy({ left: step, behavior: "smooth" });
    });

    // Update custom progress bar smoothly while scrolling
    scroller.addEventListener(
      "scroll",
      () => {
        if (progressRaf) return;
        progressRaf = requestAnimationFrame(() => {
          progressRaf = null;
          updateExhibitionProgress();
        });
      },
      { passive: true }
    );

    // Click & Pointer-Drag scrubbing on the custom architectural progress track
    function scrubToClientX(clientX) {
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      scroller.scrollLeft = pct * maxScroll;
      updateExhibitionProgress();
    }

    let scrubbing = false;
    track.addEventListener("pointerdown", (e) => {
      scrubbing = true;
      track.classList.add("is-scrubbing");
      track.setPointerCapture?.(e.pointerId);
      scrubToClientX(e.clientX);
    });
    track.addEventListener("pointermove", (e) => {
      if (!scrubbing) return;
      scrubToClientX(e.clientX);
    });
    const endScrub = (e) => {
      if (!scrubbing) return;
      scrubbing = false;
      track.classList.remove("is-scrubbing");
      if (e && e.pointerId !== undefined) {
        try {
          track.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
    };
    track.addEventListener("pointerup", endScrub);
    track.addEventListener("pointercancel", endScrub);

    // Smooth Mouse Drag Walking on the dark wall (clicks on paintings still open modal)
    let dragging = false;
    let draggedMoved = false;
    let startX = 0;
    let scrollLeftStart = 0;

    scroller.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      draggedMoved = false;
      startX = e.pageX;
      scrollLeftStart = scroller.scrollLeft;
    });

    window.addEventListener("mouseup", () => {
      dragging = false;
      if (draggedMoved) {
        setTimeout(() => {
          draggedMoved = false;
        }, 40);
      }
    });

    scroller.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const dx = e.pageX - startX;
      if (Math.abs(dx) > 6) {
        draggedMoved = true;
      }
      if (!draggedMoved) return;
      e.preventDefault();
      scroller.scrollLeft = scrollLeftStart - dx * 1.2;
    });

    // Prevent accidental modal open immediately after dragging the wall
    scroller.addEventListener(
      "click",
      (e) => {
        if (draggedMoved) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    // Keyboard Walking (ArrowLeft / ArrowRight)
    window.addEventListener("keydown", (e) => {
      if (state.view !== "ausstellung") return;
      if (document.querySelector(".modal-backdrop.open")) return;
      if (document.getElementById("fullscreenViewer").classList.contains("open")) return;
      if (e.key === "ArrowRight") scroller.scrollBy({ left: 340, behavior: "smooth" });
      if (e.key === "ArrowLeft") scroller.scrollBy({ left: -340, behavior: "smooth" });
    });

    // Re-scale cleanly on meaningful viewport resize, preserving scroll position
    let lastResizeW = window.innerWidth;
    let lastResizeH = scroller.clientHeight;
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      if (state.view !== "ausstellung") return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const curW = window.innerWidth;
        const curH = scroller.clientHeight;
        if (Math.abs(curW - lastResizeW) <= 24 && Math.abs(curH - lastResizeH) <= 24) {
          updateExhibitionProgress();
          return;
        }
        const prevMax = Math.max(1, scroller.scrollWidth - scroller.clientWidth);
        const scrollRatio = scroller.scrollLeft / prevMax;
        lastResizeW = curW;
        lastResizeH = curH;
        renderExhibition();
        requestAnimationFrame(() => {
          const nextMax = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
          scroller.scrollLeft = scrollRatio * nextMax;
          updateExhibitionProgress();
        });
      }, 160);
    });
  }

  function renderExhibition() {
    const wall = document.getElementById("galleryWall");
    const scroller = document.getElementById("galleryScroll");
    if (!wall || !scroller) return;

    const isMobile = window.innerWidth <= 760;
    const floorH = isMobile ? 44 : 60;
    const availWallH = Math.max(isMobile ? 310 : 420, scroller.clientHeight - floorH);
    const captionSpace = isMobile ? 44 : 50;

    // Find tallest artwork height in cm (at least 100cm baseline so proportions remain consistent)
    const maxHeightCm = Math.max(
      100,
      ...DATA.artworks.map((a) => Number(a.heightCm) || 80)
    );
    const minPxPerCm = isMobile ? 1.55 : 2.1;
    const maxPxPerCm = isMobile ? 2.35 : 3.05;
    const idealPxPerCm = Math.min(maxPxPerCm, Math.max(minPxPerCm, (availWallH * 0.54) / maxHeightCm));
    const maxFitPxPerCm = Math.max(0.5, (availWallH - captionSpace - 48) / maxHeightCm);
    const pxPerCm = Math.min(idealPxPerCm, maxFitPxPerCm);
    const centerLineFromFloor = Math.round(availWallH * 0.53);

    const count = DATA.artworks.length;
    const brand = (DATA.artist && DATA.artist.brand) || "zimmerstimmung.";

    let html = `
      <div class="wall-title-block">
        <div class="mono">AUSSTELLUNG</div>
        <h3>${esc(brand)}</h3>
        <div class="mono wall-title-sub">1:1 Maßstab · ${count} Werke</div>
      </div>
    `;

    DATA.artworks.forEach((art) => {
      const wPx = Math.round(art.widthCm * pxPerCm);
      const hPx = Math.round(art.heightCm * pxPerCm);
      const bottomOffset = Math.max(captionSpace + 14, Math.round(centerLineFromFloor - hPx / 2));

      html += `
        <div class="wall-slot" id="slot-${esc(art.id)}" style="padding-bottom: ${Math.max(14, bottomOffset - captionSpace)}px;">
          <div class="wall-painting" data-open-art="${esc(art.id)}" style="width: ${wPx}px; height: ${hPx}px;">
            <img src="${esc(safeImageSrc(art.image))}" alt="${esc(art.title)} (${esc(art.dimLabel)})" decoding="async" />
          </div>
          <div class="wall-caption" data-open-art="${esc(art.id)}">
            <div class="wall-caption-title">${esc(art.title)}</div>
            <div class="wall-caption-cm">${esc(art.dimLabel)}</div>
          </div>
        </div>
      `;
    });

    html += `<div style="flex-shrink:0; width:${isMobile ? 48 : 110}px;"></div>`;
    wall.innerHTML = html;

    requestAnimationFrame(updateExhibitionProgress);
  }

  function jumpToRoomArtwork(artworkId) {
    const art = getArtwork(artworkId);
    if (!art) return;
    closeModals();
    switchView("ausstellung");
    setTimeout(() => {
      const slot = document.getElementById("slot-" + artworkId);
      const scroller = document.getElementById("galleryScroll");
      if (slot && scroller) {
        scroller.scrollTo({
          left: Math.max(0, slot.offsetLeft - scroller.clientWidth / 2 + slot.clientWidth / 2),
          behavior: "smooth"
        });
        setTimeout(updateExhibitionProgress, 260);
      }
    }, 90);
  }

  // ========================================================================
  // 3. AUKTION & ANFRAGEN
  // ========================================================================
  function renderAuction() {
    const list = document.getElementById("auctionList");
    const countLabel = document.getElementById("auctionCountLabel");

    const visibleLots = DATA.artworks.filter((a) => a.allowBid || a.allowBuy || a.sold);
    if (countLabel) {
      const openCount = visibleLots.filter((a) => !a.sold).length;
      countLabel.textContent = `${visibleLots.length} Originale · ${openCount} verfügbar`;
    }

    list.innerHTML = visibleLots
      .map((art) => {
        const inquired = state.inquiredIds.has(art.id);
        const avail = getArtworkAvailability(art, inquired);
        const descHtml =
          art.description && art.description.trim()
            ? `<p class="lot-desc">${esc(art.description.trim())}</p>`
            : "";

        return `
          <article class="lot-row">
            <div class="lot-thumb" data-open-art="${esc(art.id)}">
              <img src="${esc(safeImageSrc(art.image))}" alt="${esc(art.title)}" loading="lazy" decoding="async" />
            </div>
            <div class="lot-body">
              <div>
                <div class="mono" style="color: var(--ink-dim);">${esc(art.lot)} · ${esc(art.dimLabel)}</div>
                <h3 class="lot-title">${esc(art.title)}</h3>
                <div class="mono" style="color: var(--ink-dim);">${esc(art.medium)}</div>
                ${descHtml}
              </div>

              <div class="lot-status-line">
                ${
                  avail.mode === "sold"
                    ? "<strong>Verkauft</strong>"
                    : avail.priceFormatted
                    ? `<strong>${esc(avail.priceFormatted)}</strong> · ${esc(
                        avail.statusText.replace(`${avail.priceFormatted} · `, "")
                      )}`
                    : esc(avail.statusText)
                }
              </div>

              <div class="lot-actions">
                <button
                  class="action-btn ${avail.canInquire ? "" : "is-disabled"}"
                  ${avail.canInquire ? `data-open-bid="${esc(art.id)}"` : "disabled"}
                >${esc(avail.ctaLabel)}</button>
                <button class="text-link" data-jump-room="${esc(art.id)}">Ausstellung</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ========================================================================
  // 4. MINIMALIST INSTAGRAM EXPLORE
  // ========================================================================
  function renderExploreGrid() {
    const grid = document.getElementById("exploreGrid");
    const items = DATA.instagramItems.filter((item) =>
      state.exploreFilter === "all" ? true : item.type === state.exploreFilter
    );

    if (!items.length) {
      grid.innerHTML = `<div class="empty-state mono">Aktuell keine Beiträge in dieser Ansicht.</div>`;
      return;
    }

    grid.innerHTML = items
      .map(
        (item) => `
        <article class="ig-tile ${item.code === state.activeIgCode ? "active" : ""}" data-ig="${esc(item.code)}">
          <div class="ig-tile-img">
            <img src="${esc(safeImageSrc(item.cover))}" alt="${esc(item.title)}" loading="lazy" decoding="async" />
            ${item.type === "reel" ? '<span class="ig-play-glyph">▶ REEL</span>' : ""}
          </div>
          <div class="ig-tile-meta">
            <span class="ig-tile-title">${esc(item.title)}</span>
            <span class="mono" style="color: var(--ink-dim);">${esc(item.date)}</span>
          </div>
        </article>
      `
      )
      .join("");
  }

  function loadIgEmbed(code) {
    const item = DATA.instagramItems.find((i) => i.code === code) || DATA.instagramItems[0];
    const container = document.getElementById("igFrameContainer");
    if (!item) {
      document.getElementById("stageTitle").textContent = "Explore";
      document.getElementById("stageDate").textContent = "";
      document.getElementById("stageJumpArt").style.display = "none";
      if (container) {
        container.innerHTML = `<div class="empty-state mono" style="border:none;">Keine Instagram-Beiträge vorhanden.</div>`;
      }
      return;
    }
    state.activeIgCode = item.code;

    document.getElementById("stageTitle").textContent = item.title;
    document.getElementById("stageDate").textContent = item.date;
    document.getElementById("stageIgLink").href = safeUrl(
      item.url,
      (DATA.artist && DATA.artist.instagramUrl) || "https://www.instagram.com/zimmerstimmung/"
    );
    const jumpBtn = document.getElementById("stageJumpArt");
    if (item.relatedArtworkId && getArtwork(item.relatedArtworkId)) {
      jumpBtn.style.display = "";
      jumpBtn.onclick = () => jumpToRoomArtwork(item.relatedArtworkId);
    } else {
      jumpBtn.style.display = "none";
    }

    if (isValidIgCode(item.code)) {
      const cleanCode = item.code.trim();
      const path = item.type === "reel" ? `reel/${cleanCode}/embed/` : `p/${cleanCode}/embed/`;
      container.innerHTML = `<iframe src="https://www.instagram.com/${esc(path)}" title="${esc(item.title)}" allowfullscreen="true" scrolling="yes" loading="lazy"></iframe>`;
    } else {
      container.innerHTML = `<div class="empty-state mono" style="border:none;">Vorschau nicht verfügbar — direkt auf Instagram öffnen.</div>`;
    }
    renderExploreGrid();
  }

  document.getElementById("exploreGrid").addEventListener("click", (e) => {
    const tile = e.target.closest("[data-ig]");
    if (!tile) return;
    loadIgEmbed(tile.dataset.ig);
  });

  document.getElementById("exploreFilterBar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-efilter]");
    if (!btn) return;
    state.exploreFilter = btn.dataset.efilter;
    document.querySelectorAll("#exploreFilterBar .tab-text").forEach((t) => t.classList.remove("active"));
    btn.classList.add("active");
    renderExploreGrid();
  });

  // ========================================================================
  // 5. MODALS
  // ========================================================================
  function closeModals() {
    document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.remove("open"));
    state.openArtworkId = null;
  }

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.remove("open");
      if (btn.dataset.close === "artworkModal") state.openArtworkId = null;
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m) {
        m.classList.remove("open");
        if (m.id === "artworkModal") state.openArtworkId = null;
      }
    });
  });

  window.addEventListener("keydown", (e) => {
    const fsViewer = document.getElementById("fullscreenViewer");
    if (fsViewer && fsViewer.classList.contains("open")) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeFullscreenViewer();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepFullscreen(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepFullscreen(-1);
      }
      return;
    }
    if (e.key === "Escape") closeModals();
  });

  // ========================================================================
  // 5b. FULLSCREEN ARTWORK VIEWER (MUSEUM VIEW + DETAIL ZOOM)
  // ========================================================================
  function setFullscreenZoom(zoomed) {
    const stage = document.getElementById("fsStage");
    const zoomBtn = document.getElementById("fsZoomBtn");
    if (!stage || !zoomBtn) return;

    state.fullscreenZoomed = Boolean(zoomed);
    stage.classList.toggle("is-zoomed", state.fullscreenZoomed);
    zoomBtn.textContent = state.fullscreenZoomed ? "ZOOM −" : "ZOOM +";

    if (state.fullscreenZoomed) {
      requestAnimationFrame(() => {
        stage.scrollLeft = Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
        stage.scrollTop = Math.max(0, (stage.scrollHeight - stage.clientHeight) / 2);
      });
    } else {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
  }

  function renderFullscreenArtwork(id) {
    const idx = DATA.artworks.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const art = DATA.artworks[idx];
    const total = DATA.artworks.length;
    const avail = getArtworkAvailability(art, state.inquiredIds.has(art.id));

    state.fullscreenId = art.id;
    setFullscreenZoom(false);

    const img = document.getElementById("fsImg");
    img.src = safeImageSrc(art.image);
    img.alt = `${art.title} — ${art.dimLabel}`;

    const numDisplay = String(idx + 1).padStart(2, "0");
    document.getElementById("fsCounter").textContent = `${numDisplay} / ${String(total).padStart(2, "0")}`;
    document.getElementById("fsCaption").innerHTML =
      `<strong>${esc(art.num)} / ${esc(art.title)}</strong> — ${esc(art.dimLabel)} · ${esc(art.medium)}`;

    const inquireBtn = document.getElementById("fsInquireBtn");
    if (avail.canInquire) {
      inquireBtn.style.display = "";
      inquireBtn.textContent = art.allowBid ? "Anfragen →" : "Kaufanfrage →";
      inquireBtn.onclick = () => {
        closeFullscreenViewer();
        openBidModal(art.id);
      };
    } else {
      inquireBtn.style.display = "none";
      inquireBtn.onclick = null;
    }
  }

  function openFullscreenViewer(id) {
    if (!getArtwork(id)) return;
    closeModals();
    renderFullscreenArtwork(id);
    document.getElementById("fullscreenViewer").classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeFullscreenViewer() {
    const viewer = document.getElementById("fullscreenViewer");
    if (!viewer) return;
    viewer.classList.remove("open");
    setFullscreenZoom(false);
    document.body.style.overflow = "";
    state.fullscreenId = null;
  }

  function stepFullscreen(delta) {
    if (!DATA.artworks.length || !state.fullscreenId) return;
    const idx = DATA.artworks.findIndex((a) => a.id === state.fullscreenId);
    const nextIdx = (idx + delta + DATA.artworks.length) % DATA.artworks.length;
    renderFullscreenArtwork(DATA.artworks[nextIdx].id);
  }

  (function initFullscreenViewer() {
    const closeBtn = document.getElementById("fsCloseBtn");
    const prevBtn = document.getElementById("fsPrevBtn");
    const nextBtn = document.getElementById("fsNextBtn");
    const zoomBtn = document.getElementById("fsZoomBtn");
    const stage = document.getElementById("fsStage");
    const img = document.getElementById("fsImg");
    if (!stage || !img) return;

    closeBtn.addEventListener("click", closeFullscreenViewer);
    prevBtn.addEventListener("click", () => stepFullscreen(-1));
    nextBtn.addEventListener("click", () => stepFullscreen(1));
    zoomBtn.addEventListener("click", () => setFullscreenZoom(!state.fullscreenZoomed));

    // Pan by dragging when zoomed; short click on image toggles zoom; click backdrop closes
    let panning = false;
    let panMoved = false;
    let panStartX = 0;
    let panStartY = 0;
    let scrollStartX = 0;
    let scrollStartY = 0;

    stage.addEventListener("mousedown", (e) => {
      if (!state.fullscreenZoomed || e.button !== 0) return;
      panning = true;
      panMoved = false;
      panStartX = e.clientX;
      panStartY = e.clientY;
      scrollStartX = stage.scrollLeft;
      scrollStartY = stage.scrollTop;
    });

    window.addEventListener("mousemove", (e) => {
      if (!panning) return;
      const dx = e.clientX - panStartX;
      const dy = e.clientY - panStartY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) panMoved = true;
      if (!panMoved) return;
      stage.scrollLeft = scrollStartX - dx;
      stage.scrollTop = scrollStartY - dy;
    });

    window.addEventListener("mouseup", () => {
      if (!panning) return;
      panning = false;
      if (panMoved) {
        setTimeout(() => {
          panMoved = false;
        }, 40);
      }
    });

    img.addEventListener("click", (e) => {
      e.stopPropagation();
      if (panMoved) return;
      setFullscreenZoom(!state.fullscreenZoomed);
    });

    stage.addEventListener("click", (e) => {
      if (panMoved) return;
      if (e.target === stage) {
        closeFullscreenViewer();
      }
    });
  })();

  function openArtworkModal(id) {
    const art = getArtwork(id);
    if (!art) return;
    state.openArtworkId = art.id;

    const avail = getArtworkAvailability(art, state.inquiredIds.has(art.id));

    document.getElementById("artModalImg").src = safeImageSrc(art.image);
    document.getElementById("artModalImg").alt = art.title;
    document.getElementById("artModalLot").textContent = `${art.lot} · ${art.num}/${DATA.artworks.length}`;
    document.getElementById("artModalTitle").textContent = art.title;
    document.getElementById("artModalSpecs").textContent = `${art.medium} · ${art.dimLabel}`;

    const descEl = document.getElementById("artModalDesc");
    if (art.description && art.description.trim()) {
      descEl.textContent = art.description.trim();
      descEl.style.display = "block";
    } else {
      descEl.textContent = "";
      descEl.style.display = "none";
    }

    document.getElementById("artModalStatus").textContent = avail.statusText;

    const bidBtn = document.getElementById("artModalBidBtn");
    bidBtn.textContent = avail.ctaLabel;
    bidBtn.disabled = !avail.canInquire;
    bidBtn.classList.toggle("is-disabled", !avail.canInquire);
    bidBtn.onclick = avail.canInquire
      ? () => {
          closeModals();
          openBidModal(art.id);
        }
      : null;

    const fsBtn = document.getElementById("artModalFullscreenBtn");
    if (fsBtn) {
      fsBtn.onclick = () => openFullscreenViewer(art.id);
    }

    const frameEl = document.getElementById("artModalFrame");
    if (frameEl) {
      frameEl.onclick = () => openFullscreenViewer(art.id);
      frameEl.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openFullscreenViewer(art.id);
        }
      };
    }

    document.getElementById("artModalRoomBtn").onclick = () => jumpToRoomArtwork(art.id);
    document.getElementById("artworkModal").classList.add("open");
  }

  function openBidModal(id) {
    const art = getArtwork(id);
    if (!art) return;
    const avail = getArtworkAvailability(art, state.inquiredIds.has(art.id));
    if (!avail.canInquire) return;

    const isBuyOnly = !art.allowBid && art.allowBuy;

    document.getElementById("bidArtworkId").value = art.id;
    document.getElementById("bidModalLot").textContent = isBuyOnly
      ? `${art.lot} · UNVERBINDLICHE KAUFANFRAGE`
      : `${art.lot} · UNVERBINDLICHE ANFRAGE`;
    document.getElementById("bidModalTitle").textContent = art.title;
    document.getElementById("bidModalSpecs").textContent = `${art.medium} · ${art.dimLabel}${
      avail.priceFormatted ? ` · ${avail.priceFormatted}` : ""
    }`;

    document.getElementById("bidForm").reset();
    document.getElementById("bidArtworkId").value = art.id;
    document.getElementById("bidAmountField").style.display = isBuyOnly ? "none" : "";
    const bidSubmitBtn = document.getElementById("bidSubmitBtn");
    bidSubmitBtn.disabled = false;
    bidSubmitBtn.textContent = isBuyOnly
      ? "Kaufanfrage senden →"
      : "Anfrage senden →";
    document.getElementById("bidConfirm").style.display = "none";
    document.getElementById("bidModal").classList.add("open");
  }

  async function copyTextToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) {
        showToast(successMsg);
        return;
      }
    } catch (_) {}
    showToast("Kopieren nicht möglich — bitte E-Mail-Link nutzen");
  }

  async function sendFormSubmit(recipientEmail, payload) {
    const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(recipientEmail)}`;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      });
      let result = null;
      try {
        result = await response.json();
      } catch (_) {}
      if (!response.ok || (result && String(result.success) === "false")) {
        throw new Error((result && result.message) || `HTTP ${response.status}`);
      }
      return result;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  document.getElementById("bidForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const art = getArtwork(document.getElementById("bidArtworkId").value);
    if (!art) return;

    const isBuyOnly = !art.allowBid && art.allowBuy;
    const amountVal = isBuyOnly ? "" : document.getElementById("bidAmount").value.trim();
    const name = document.getElementById("bidName").value.trim();
    const email = document.getElementById("bidEmail").value.trim();
    const note = document.getElementById("bidNote").value.trim();
    const recipientEmail = (DATA.artist && DATA.artist.email) || "zimmerstimmung@gmail.com";

    if (!name) {
      showToast("Bitte gib deinen Namen an");
      document.getElementById("bidName").focus();
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast("Bitte gib eine gültige E-Mail-Adresse an");
      document.getElementById("bidEmail").focus();
      return;
    }
    if (amountVal) {
      const parsedAmount = Number(amountVal);
      if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
        showToast("Bitte gib einen gültigen Gebotsbetrag ein");
        document.getElementById("bidAmount").focus();
        return;
      }
    }

    const priceFormatted = formatPrice(art.price);
    const bidDisplay = amountVal ? `€ ${Number(amountVal).toLocaleString("de-DE")}` : "";
    const bidLine = amountVal ? `Mein unverbindliches Gebot: ${bidDisplay}\n` : "";
    const subject = amountVal
      ? `Gebots-Anfrage ${art.lot}: ${art.title} (${bidDisplay})`
      : isBuyOnly
      ? `Kaufanfrage ${art.lot}: ${art.title}`
      : `Werk-Anfrage ${art.lot}: ${art.title}`;
    const body =
      `Hallo Pauline,\n\n` +
      `ich interessiere mich für das Werk „${art.title}“ (${art.lot}, ${art.dimLabel}, ${art.medium}${
        priceFormatted ? `, ${priceFormatted}` : ""
      }).\n` +
      bidLine +
      (note ? `Nachricht: ${note}\n` : "") +
      `\nName: ${name}\nE-Mail: ${email}`;

    const mailtoHref = `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const submitBtn = document.getElementById("bidSubmitBtn");
    const confirmBox = document.getElementById("bidConfirm");
    const confirmText = document.getElementById("bidConfirmText");
    const mailtoLink = document.getElementById("bidMailto");
    const copyBtn = document.getElementById("bidCopy");

    mailtoLink.href = mailtoHref;
    copyBtn.onclick = () => copyTextToClipboard(body, "Anfragetext kopiert");

    submitBtn.disabled = true;
    submitBtn.textContent = "Wird gesendet …";

    const payload = {
      name,
      email,
      _subject: subject,
      _template: "table",
      _captcha: "false",
      Werk: art.title,
      Lot: art.lot,
      "Maße": art.dimLabel,
      Gebot: bidDisplay || (isBuyOnly ? "Kaufanfrage" : "Reine Werk-Anfrage"),
      Nachricht: note || "—"
    };

    try {
      await sendFormSubmit(recipientEmail, payload);
      state.inquiredIds.add(art.id);
      form.reset();
      document.getElementById("bidArtworkId").value = art.id;
      if (state.view === "auktion") renderAuction();

      confirmText.style.color = "var(--ink)";
      confirmText.textContent = `Anfrage wurde erfolgreich an ${recipientEmail} übermittelt. Pauline meldet sich persönlich.`;
      mailtoLink.className = "action-btn ghost";
      mailtoLink.textContent = "Per E-Mail-Programm öffnen ↗";
      confirmBox.style.display = "block";
      showToast("Anfrage erfolgreich übermittelt");
    } catch (err) {
      console.warn("FormSubmit bid inquiry failed, showing mailto fallback:", err);
      confirmText.style.color = "var(--ink)";
      confirmText.textContent = `Der direkte Versand war gerade nicht möglich. Öffne deine vorausgefüllte Anfrage direkt im E-Mail-Programm oder kopiere den Text — deine Anfrage an ${recipientEmail} geht nicht verloren.`;
      mailtoLink.className = "action-btn";
      mailtoLink.textContent = "Per E-Mail-Programm öffnen ↗";
      confirmBox.style.display = "block";
      mailtoLink.focus();
      showToast("Bitte über dein E-Mail-Programm absenden");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = isBuyOnly ? "Kaufanfrage senden →" : "Anfrage senden →";
    }
  });

  document.getElementById("contactForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = document.getElementById("cName").value.trim();
    const email = document.getElementById("cEmail").value.trim();
    const msg = document.getElementById("cMsg").value.trim();
    const recipientEmail = (DATA.artist && DATA.artist.email) || "zimmerstimmung@gmail.com";

    if (!name) {
      showToast("Bitte gib deinen Namen an");
      document.getElementById("cName").focus();
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast("Bitte gib eine gültige E-Mail-Adresse an");
      document.getElementById("cEmail").focus();
      return;
    }
    if (!msg) {
      showToast("Bitte gib eine Nachricht ein");
      document.getElementById("cMsg").focus();
      return;
    }

    const subject = "Kontakt-Anfrage zimmerstimmung.de";
    const body = `Hallo Pauline,\n\n${msg}\n\nName: ${name}\nE-Mail: ${email}`;
    const mailtoHref = `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    const submitBtn = document.getElementById("contactSubmitBtn");
    const confirmBox = document.getElementById("contactConfirm");
    const confirmText = document.getElementById("contactConfirmText");
    const mailtoLink = document.getElementById("contactMailto");
    const copyBtn = document.getElementById("contactCopy");

    mailtoLink.href = mailtoHref;
    copyBtn.onclick = () => copyTextToClipboard(body, "Nachrichtentext kopiert");

    submitBtn.disabled = true;
    submitBtn.textContent = "Wird gesendet …";

    const payload = {
      name,
      email,
      _subject: subject,
      _template: "table",
      _captcha: "false",
      Nachricht: msg
    };

    try {
      await sendFormSubmit(recipientEmail, payload);
      form.reset();
      confirmText.style.color = "var(--ink)";
      confirmText.textContent = `Anfrage wurde erfolgreich an ${recipientEmail} übermittelt. Pauline meldet sich persönlich.`;
      mailtoLink.className = "action-btn ghost";
      mailtoLink.textContent = "Per E-Mail-Programm öffnen ↗";
      confirmBox.style.display = "block";
      showToast("Anfrage erfolgreich übermittelt");
    } catch (err) {
      console.warn("FormSubmit contact message failed, showing mailto fallback:", err);
      confirmText.style.color = "var(--ink)";
      confirmText.textContent = `Der direkte Versand war gerade nicht möglich. Öffne deine vorausgefüllte Nachricht direkt im E-Mail-Programm oder kopiere den Text — deine Anfrage an ${recipientEmail} geht nicht verloren.`;
      mailtoLink.className = "action-btn";
      mailtoLink.textContent = "Per E-Mail-Programm öffnen ↗";
      confirmBox.style.display = "block";
      mailtoLink.focus();
      showToast("Bitte über dein E-Mail-Programm absenden");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Anfrage senden →";
    }
  });

  document.getElementById("openImpressumBtn").addEventListener("click", () => {
    const a = DATA.artist;
    const extra = (DATA.texts && DATA.texts.impressumExtra) || "";
    document.getElementById("legalContent").innerHTML = `
      <div class="mono" style="color: var(--ink-dim); margin-bottom: 0.5rem;">Rechtliches</div>
      <h3 class="section-heading" style="font-size: 1.8rem; margin-bottom: 1.25rem;">Impressum.</h3>
      <p style="color: var(--ink-dim); margin-bottom: 1rem;">
        ${esc(a.name)} — Zimmerstimmung<br/>
        ${esc(a.address)}<br/>
        Telefon: ${esc(a.phone)}<br/>
        E-Mail: ${esc(a.email)}
      </p>
      <p style="color: var(--ink-dim); font-size: 0.88rem;">
        ${esc(extra)}
      </p>
    `;
    document.getElementById("legalModal").classList.add("open");
  });

  document.getElementById("openDatenschutzBtn").addEventListener("click", () => {
    const a = DATA.artist;
    document.getElementById("legalContent").innerHTML = `
      <div class="mono" style="color: var(--ink-dim); margin-bottom: 0.5rem;">Privatsphäre</div>
      <h3 class="section-heading" style="font-size: 1.8rem; margin-bottom: 1.25rem;">Datenschutz.</h3>
      <p style="color: var(--ink-dim); margin-bottom: 1rem;">
        Verantwortliche Stelle gemäß DSGVO: ${esc(a.name)}, ${esc(a.address)} (${esc(a.email)}).
      </p>
      <p style="color: var(--ink-dim); font-size: 0.9rem;">
        Auf der Explore-Seite werden offizielle Instagram-Embeds geladen. Angaben aus Werk- oder Gebotsanfragen werden ausschließlich zur persönlichen Beantwortung genutzt.
      </p>
    `;
    document.getElementById("legalModal").classList.add("open");
  });

  // Bootstrap
  syncTextsAndMeta();
  renderCatalog();
  initExhibition();
  renderAuction();
  renderExploreGrid();
})();
