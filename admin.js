/* ==========================================================================
   ZIMMERSTIMMUNG — Admin CMS Controller
   Shared Schema Key: localStorage["zimmerstimmung_cms_v1"]
   PIN Key:           localStorage["zimmerstimmung_admin_pin"] (default "2026")
   Session Key:       sessionStorage["zimmerstimmung_admin_auth"]
   ========================================================================== */

(function () {
  "use strict";

  const CMS_STORAGE_KEY = "zimmerstimmung_cms_v1";
  const PIN_STORAGE_KEY = "zimmerstimmung_admin_pin";
  const SESSION_AUTH_KEY = "zimmerstimmung_admin_auth";
  const GH_CONFIG_KEY = "zimmerstimmung_github_cfg";
  const DEFAULT_PIN = "2026";

  const FALLBACK_TEXTS = {
    heroSubline: "Pauline Huettner · Ölmalerei · München",
    exhibitionNote: "Ausstellung 08.–12.12.26 · Werkstatt Galerie",
    manifestoQuote: "„Ich male Menschen, die mir nah sind. Freunde, Begegnungen und Momente, die mir etwas bedeuten.“",
    manifestoParagraphs: [
      "Es sind Szenen aus meinem Leben, die ich festhalten möchte – nicht unbedingt, weil sie außergewöhnlich sind, sondern weil sie für mich besonders sind.",
      "Meine Ölbilder entstehen meist auf Grundlage von Fotografien. Doch das Foto ist für mich nur der Ausgangspunkt. Auf der Leinwand entwickle ich daraus meine eigene Interpretation.",
      "Meine Bilder sind für mich eine Art visuelles Tagebuch. Ein Tagebuch aus Freundschaften, gemeinsamen Erlebnissen und Erinnerungen. So wird jedes Bild zu mehr als einem Porträt."
    ],
    auctionSubline: "Unverbindliche Gebots- & Werk-Anfrage · Keine Direktbestellung",
    impressumExtra: ""
  };

  // Application State
  let cmsData = null;
  let selectedArtId = null;
  let activeCategoryFilter = "all";
  let isDirty = false;
  let pendingNewArtImage = "";
  let toastTimer = null;

  // Helpers
  const $ = (id) => document.getElementById(id);

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function padTwo(n) {
    return String(n).padStart(2, "0");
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
    return String(str || "werk")
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "werk";
  }

  function showToast(msg) {
    const el = $("adminToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function normalizeArtwork(art, idx) {
    const widthCm = Number(art.widthCm) || 60;
    const heightCm = Number(art.heightCm) || 80;
    const rawPrice = art.price;
    const price =
      rawPrice !== null && rawPrice !== undefined && rawPrice !== "" && Number.isFinite(Number(rawPrice))
        ? Number(rawPrice)
        : null;

    const num = art.num || padTwo(idx + 1);
    const lot = art.lot || `LOT ${num}`;
    const validCategories = ["oel", "acryl", "kohle"];
    const category = validCategories.includes(art.category) ? art.category : "oel";

    return {
      id: art.id || `${slugify(art.title)}-${idx + 1}`,
      num,
      lot,
      title: art.title || "Ohne Titel",
      medium: art.medium || "Öl auf Leinwand",
      category,
      widthCm,
      heightCm,
      dimLabel: formatDimLabel(widthCm, heightCm),
      image: art.image || "",
      description: typeof art.description === "string" ? art.description : "",
      price,
      allowBid: typeof art.allowBid === "boolean" ? art.allowBid : true,
      allowBuy: typeof art.allowBuy === "boolean" ? art.allowBuy : true,
      sold: Boolean(art.sold)
    };
  }

  function buildBaseData() {
    const base = window.ZIMMER_DATA ? deepClone(window.ZIMMER_DATA) : {};
    const baseArtist = base.artist || {};
    const baseTexts = base.texts || {};
    const baseParagraphs = Array.isArray(baseTexts.manifestoParagraphs) && baseTexts.manifestoParagraphs.length >= 3
      ? baseTexts.manifestoParagraphs.slice(0, 3)
      : FALLBACK_TEXTS.manifestoParagraphs.slice();

    return {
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
        auctionSubline: baseTexts.auctionSubline ?? FALLBACK_TEXTS.auctionSubline,
        impressumExtra: baseTexts.impressumExtra ?? FALLBACK_TEXTS.impressumExtra
      },
      artworks: (Array.isArray(base.artworks) ? base.artworks : []).map(normalizeArtwork),
      instagramItems: Array.isArray(base.instagramItems) ? deepClone(base.instagramItems) : []
    };
  }

  function loadCmsData() {
    const base = buildBaseData();
    try {
      const raw = localStorage.getItem(CMS_STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return base;

      const merged = {
        artist: Object.assign({}, base.artist, saved.artist || {}),
        texts: Object.assign({}, base.texts, saved.texts || {}),
        artworks: Array.isArray(saved.artworks)
          ? saved.artworks.map(normalizeArtwork)
          : base.artworks,
        instagramItems: Array.isArray(saved.instagramItems)
          ? deepClone(saved.instagramItems)
          : base.instagramItems
      };

      if (!Array.isArray(merged.texts.manifestoParagraphs) || merged.texts.manifestoParagraphs.length < 3) {
        const savedP = Array.isArray(merged.texts.manifestoParagraphs) ? merged.texts.manifestoParagraphs : [];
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
      art.lot = `LOT ${art.num}`;
    });
  }

  function setDirty(dirty) {
    isDirty = dirty;
    const badge = $("saveStateBadge");
    if (!badge) return;
    if (dirty) {
      badge.textContent = "Ungespeichert";
      badge.classList.add("dirty");
    } else {
      badge.textContent = "Gespeichert";
      badge.classList.remove("dirty");
    }
  }

  function saveCmsToLocalStorage(silent) {
    try {
      const payload = JSON.stringify(cmsData);
      localStorage.setItem(CMS_STORAGE_KEY, payload);
      setDirty(false);
      updateStorageStats();
      if (!silent) {
        showToast("Gespeichert — Live-Vorschau ist aktiv");
      }
      return true;
    } catch (err) {
      console.error("LocalStorage Fehler:", err);
      showToast("Fehler: Speicher voll (Bilder ggf. zu groß)");
      return false;
    }
  }

  function updateStorageStats() {
    const el = $("storageStats");
    if (!el) return;
    const bytes = new Blob([JSON.stringify(cmsData)]).size;
    const kb = (bytes / 1024).toFixed(1);
    el.textContent = `Aktuelle Datengröße: ${kb} KB (${cmsData.artworks.length} Werke · ${cmsData.instagramItems.length} Explore-Einträge)`;
  }

  function updateTabCounts() {
    const artCount = $("tabCountArtworks");
    const expCount = $("tabCountExplore");
    if (artCount) artCount.textContent = `(${cmsData.artworks.length})`;
    if (expCount) expCount.textContent = `(${cmsData.instagramItems.length})`;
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
  // PIN GATE
  // ==========================================================================
  function getStoredPin() {
    return localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
  }

  function unlockAdmin() {
    sessionStorage.setItem(SESSION_AUTH_KEY, "1");
    $("pinGate").hidden = true;
    $("adminShell").hidden = false;
    initAdminWorkspace();
  }

  function lockAdmin() {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    $("adminShell").hidden = true;
    $("pinGate").hidden = false;
    $("pinInput").value = "";
    $("pinError").textContent = "";
    $("pinInput").focus();
  }

  function initPinGate() {
    const form = $("pinForm");
    const input = $("pinInput");
    const errorEl = $("pinError");

    if (sessionStorage.getItem(SESSION_AUTH_KEY) === "1") {
      unlockAdmin();
      return;
    }

    input.focus();

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const entered = input.value.trim();
      if (entered === getStoredPin()) {
        errorEl.textContent = "";
        unlockAdmin();
      } else {
        errorEl.textContent = "Falscher PIN. Standard-PIN ist 2026.";
        input.select();
      }
    });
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
    }
  }

  // ==========================================================================
  // TAB 1: ARTWORKS LIST & EDITOR
  // ==========================================================================
  function getSelectedArtwork() {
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
          if (art.allowBid) modeTags.push(`<span class="flag-tag">Bieten</span>`);
          if (art.allowBuy) modeTags.push(`<span class="flag-tag">Kauf</span>`);
          if (!art.allowBid && !art.allowBuy) modeTags.push(`<span class="flag-tag">Archiv</span>`);
        }

        return `
          <div class="art-row ${isSelected ? "selected" : ""}" data-art-id="${escapeHtml(art.id)}" role="option" aria-selected="${isSelected}">
            <div class="art-row-thumb">
              <img src="${escapeHtml(art.image)}" alt="${escapeHtml(art.title)}" loading="lazy" />
            </div>
            <div class="art-row-info">
              <div class="art-row-top">
                <span class="mono dim">${escapeHtml(art.lot)}</span>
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
    $("editLotLabel").textContent = `${art.lot} · #${art.num}`;
    $("editHeading").textContent = art.title;
    $("editImgPreview").src = art.image || "";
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
    $("editAllowBid").checked = Boolean(art.allowBid);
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
    const mode = art.allowBid
      ? "Gebot & Anfrage offen"
      : art.allowBuy
        ? "Nur Kaufanfrage offen"
        : "Archiv / nicht verkäuflich";
    el.textContent = `${priceText} · ${mode}`;
  }

  function moveArtwork(id, direction) {
    const idx = cmsData.artworks.findIndex((a) => a.id === id);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= cmsData.artworks.length) return;

    const [item] = cmsData.artworks.splice(idx, 1);
    cmsData.artworks.splice(targetIdx, 0, item);
    renumberArtworks();
    setDirty(true);
    renderArtworkList();
    renderArtworkEditor();
    populateExploreArtworkSelect();
  }

  function deleteArtwork(id) {
    const art = cmsData.artworks.find((a) => a.id === id);
    if (!art) return;
    const confirmed = window.confirm(`Werk „${art.title}“ (${art.lot}) wirklich löschen?`);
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

    setDirty(true);
    updateTabCounts();
    renderArtworkList();
    renderArtworkEditor();
    populateExploreArtworkSelect();
    showToast(`„${art.title}“ gelöscht — bitte speichern`);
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
        selectedArtId = row.dataset.artId;
        renderArtworkList();
        renderArtworkEditor();
        if (window.innerWidth <= 1080) {
          $("artworkEditorCol").scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });

    // Editor live field updates
    function syncSelectedFromInputs() {
      const art = getSelectedArtwork();
      if (!art) return;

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
      art.allowBid = $("editAllowBid").checked;
      art.allowBuy = $("editAllowBuy").checked;
      art.sold = $("editSold").checked;

      $("editHeading").textContent = art.title || "Ohne Titel";
      $("editImgPreview").src = art.image || "";
      updateEditorStatusLine(art);
      setDirty(true);
      renderArtworkList();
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
      $(id).addEventListener("input", syncSelectedFromInputs);
      $(id).addEventListener("change", syncSelectedFromInputs);
    });

    ["editAllowBid", "editAllowBuy", "editSold"].forEach((id) => {
      $(id).addEventListener("change", syncSelectedFromInputs);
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
    $("editorSaveBtn").addEventListener("click", () => saveCmsToLocalStorage(false));

    // Dropzone to replace image of selected artwork
    wireDropzone($("editDropzone"), $("editFileInput"), ({ dataUrl, width, height, approxKb }) => {
      const art = getSelectedArtwork();
      if (!art) return;
      art.image = dataUrl;
      $("editImagePath").value = dataUrl;
      $("editImgPreview").src = dataUrl;
      $("editCompressionInfo").textContent = `Komprimiert: ${width} × ${height} px · ca. ${approxKb} KB`;
      setDirty(true);
      renderArtworkList();
      showToast(`Bild optimiert (${width}×${height} px, ~${approxKb} KB)`);
    });
  }

  // ==========================================================================
  // MODAL: NEW ARTWORK UPLOAD
  // ==========================================================================
  function openNewArtModal() {
    pendingNewArtImage = "";
    const nextNum = padTwo(cmsData.artworks.length + 1);
    $("newArtLotPreview").textContent = `NEUES WERK · LOT ${nextNum}`;
    $("newArtForm").reset();
    $("newArtMedium").value = "Öl auf Leinwand";
    $("newArtWidth").value = "80";
    $("newArtHeight").value = "100";
    $("newArtAllowBid").checked = true;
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
      const url = $("newArtImageUrl").value.trim();
      if (url) {
        $("newArtPreviewImg").src = url;
        $("newArtPreviewWrap").hidden = false;
      } else if (!pendingNewArtImage) {
        $("newArtPreviewWrap").hidden = true;
      }
    });

    $("newArtForm").addEventListener("submit", (e) => {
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
      const price = rawPrice === "" ? null : (Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null);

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
        lot: `LOT ${nextNum}`,
        title,
        medium: $("newArtMedium").value.trim() || "Öl auf Leinwand",
        category: $("newArtCategory").value || "oel",
        widthCm,
        heightCm,
        dimLabel: formatDimLabel(widthCm, heightCm),
        image,
        description: $("newArtDesc").value.trim(),
        price,
        allowBid: $("newArtAllowBid").checked,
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
      saveCmsToLocalStorage(true);
      showToast(`„${newArt.title}“ (${newArt.lot}) hinzugefügt & gespeichert`);
    });
  }

  // ==========================================================================
  // TAB 2: TEXTS & ARTIST CONTENT
  // ==========================================================================
  function renderTextsForm() {
    $("txtHeroSubline").value = cmsData.texts.heroSubline || "";
    $("txtExhibitionNote").value = cmsData.texts.exhibitionNote || "";
    $("txtAuctionSubline").value = cmsData.texts.auctionSubline || "";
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
  }

  function bindTextsFormEvents() {
    function syncTextsFromInputs() {
      cmsData.texts.heroSubline = $("txtHeroSubline").value;
      cmsData.texts.exhibitionNote = $("txtExhibitionNote").value;
      cmsData.texts.auctionSubline = $("txtAuctionSubline").value;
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

      setDirty(true);
    }

    [
      "txtHeroSubline",
      "txtExhibitionNote",
      "txtAuctionSubline",
      "txtManifestoQuote",
      "txtManifestoP1",
      "txtManifestoP2",
      "txtManifestoP3",
      "txtImpressumExtra",
      "artEmail",
      "artPhone",
      "artAddress",
      "artIgHandle",
      "artIgUrl"
    ].forEach((id) => {
      $(id).addEventListener("input", syncTextsFromInputs);
    });
  }

  // ==========================================================================
  // TAB 3: INSTAGRAM EXPLORE MANAGEMENT
  // ==========================================================================
  function parseInstagramUrl(urlStr) {
    const clean = String(urlStr || "").trim();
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
        (a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.lot)} — ${escapeHtml(a.title)}</option>`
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
        const coverSrc = item.cover || (cmsData.artworks[0] ? cmsData.artworks[0].image : "");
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
              <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="Auf Instagram öffnen">↗</a>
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
        parseStatus.textContent = "Kein gültiger /reel/CODE/ oder /p/CODE/ Link erkannt";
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

    $("addIgForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const parsed = parseInstagramUrl(urlInput.value);
      if (!parsed) {
        showToast("Bitte eine gültige Instagram Reel- oder Post-URL eingeben");
        return;
      }

      const relatedArtworkId = artSelect.value || (cmsData.artworks[0] ? cmsData.artworks[0].id : "");
      const linkedArt = cmsData.artworks.find((a) => a.id === relatedArtworkId);
      const cover = coverInput.value.trim() || (linkedArt ? linkedArt.image : "assets/img/abhaengen.jpg");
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
      setDirty(true);
      showToast(`Instagram ${newItem.type.toUpperCase()} hinzugefügt — bitte speichern`);
    });

    $("exploreAdminList").addEventListener("click", (e) => {
      const delBtn = e.target.closest("[data-ig-del]");
      if (delBtn) {
        const idx = Number(delBtn.dataset.igDel);
        const item = cmsData.instagramItems[idx];
        if (!item) return;
        if (!window.confirm(`Instagram-Eintrag „${item.title}“ entfernen?`)) return;
        cmsData.instagramItems.splice(idx, 1);
        updateTabCounts();
        renderExploreAdminList();
        setDirty(true);
        showToast("Explore-Eintrag entfernt");
        return;
      }

      const upBtn = e.target.closest("[data-ig-up]");
      if (upBtn) {
        const idx = Number(upBtn.dataset.igUp);
        if (idx > 0) {
          const [it] = cmsData.instagramItems.splice(idx, 1);
          cmsData.instagramItems.splice(idx - 1, 0, it);
          renderExploreAdminList();
          setDirty(true);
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
          setDirty(true);
        }
      }
    });
  }

  // ==========================================================================
  // TAB 4: EXPORT data.js, GITHUB API PUBLISH, PIN & RESET
  // ==========================================================================
  function generateDataJsSource() {
    const exportPayload = {
      artist: cmsData.artist,
      texts: cmsData.texts,
      artworks: cmsData.artworks,
      instagramItems: cmsData.instagramItems
    };

    const header = [
      "// ==========================================================================",
      "// ZIMMERSTIMMUNG — Artwork, Texts & Instagram Data",
      `// Artist: ${cmsData.artist.name} · Generiert via admin.html`,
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

  function loadGithubConfig() {
    try {
      const raw = localStorage.getItem(GH_CONFIG_KEY);
      if (!raw) return;
      const cfg = JSON.parse(raw);
      if (cfg.owner) $("ghOwner").value = cfg.owner;
      if (cfg.repo) $("ghRepo").value = cfg.repo;
      if (cfg.branch) $("ghBranch").value = cfg.branch;
      if (cfg.token) $("ghToken").value = cfg.token;
      $("ghRemember").checked = Boolean(cfg.remember);
    } catch (_) {
      // ignore invalid saved config
    }
  }

  function persistGithubConfig() {
    if ($("ghRemember").checked) {
      const cfg = {
        owner: $("ghOwner").value.trim(),
        repo: $("ghRepo").value.trim(),
        branch: $("ghBranch").value.trim() || "main",
        token: $("ghToken").value.trim(),
        remember: true
      };
      localStorage.setItem(GH_CONFIG_KEY, JSON.stringify(cfg));
    } else {
      localStorage.removeItem(GH_CONFIG_KEY);
    }
  }

  async function publishToGithub(e) {
    e.preventDefault();
    const owner = $("ghOwner").value.trim();
    const repo = $("ghRepo").value.trim();
    const branch = $("ghBranch").value.trim() || "main";
    const token = $("ghToken").value.trim();
    const message = $("ghCommitMsg").value.trim() || "CMS Update via zimmerstimmung admin";
    const statusBox = $("ghStatusBox");
    const btn = $("ghPublishBtn");

    if (!owner || !repo || !token) {
      showToast("Bitte Owner, Repo und GitHub Token ausfüllen");
      return;
    }

    persistGithubConfig();
    saveCmsToLocalStorage(true);

    statusBox.hidden = false;
    statusBox.className = "gh-status mono";
    statusBox.textContent = "Verbinde mit GitHub API und lese bestehende data.js ...";
    btn.disabled = true;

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
        throw new Error(`GitHub GET Fehler (${getRes.status}): ${errJson.message || getRes.statusText}`);
      }

      statusBox.textContent = "Übertrage aktualisierte data.js zu GitHub ...";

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
        throw new Error(`GitHub PUT Fehler (${putRes.status}): ${errJson.message || putRes.statusText}`);
      }

      const result = await putRes.json();
      const commitSha = result.commit && result.commit.sha ? result.commit.sha.slice(0, 7) : "OK";
      const commitUrl = result.commit && result.commit.html_url ? result.commit.html_url : "";

      statusBox.className = "gh-status mono ok";
      statusBox.innerHTML = commitUrl
        ? `Erfolgreich veröffentlicht (Commit ${escapeHtml(commitSha)}). <a href="${escapeHtml(commitUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Commit auf GitHub ansehen ↗</a>`
        : `Erfolgreich veröffentlicht (Commit ${escapeHtml(commitSha)}). GitHub Pages aktualisiert sich automatisch.`;

      showToast("data.js erfolgreich auf GitHub veröffentlicht");
    } catch (err) {
      statusBox.className = "gh-status mono error";
      statusBox.textContent = err.message || "Veröffentlichung fehlgeschlagen.";
      showToast("GitHub-Veröffentlichung fehlgeschlagen");
    } finally {
      btn.disabled = false;
    }
  }

  function bindPublishAndSettingsEvents() {
    $("topSaveBtn").addEventListener("click", () => saveCmsToLocalStorage(false));
    $("publishSaveBtn").addEventListener("click", () => saveCmsToLocalStorage(false));
    document.querySelectorAll(".save-trigger").forEach((btn) => {
      btn.addEventListener("click", () => saveCmsToLocalStorage(false));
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
    $("ghSaveCfgBtn").addEventListener("click", () => {
      $("ghRemember").checked = true;
      persistGithubConfig();
      showToast("GitHub-Einstellungen lokal gespeichert");
    });

    // Change PIN
    $("changePinForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const current = $("pinCurrent").value.trim();
      const next = $("pinNew").value.trim();
      const confirm = $("pinConfirm").value.trim();

      if (current !== getStoredPin()) {
        showToast("Aktueller PIN ist nicht korrekt");
        return;
      }
      if (next.length < 4) {
        showToast("Neuer PIN muss mindestens 4 Zeichen lang sein");
        return;
      }
      if (next !== confirm) {
        showToast("Neue PINs stimmen nicht überein");
        return;
      }

      localStorage.setItem(PIN_STORAGE_KEY, next);
      $("changePinForm").reset();
      showToast("Admin-PIN erfolgreich geändert");
    });

    $("lockAdminBtn").addEventListener("click", lockAdmin);

    // Reset to factory defaults
    $("resetDefaultsBtn").addEventListener("click", () => {
      const ok = window.confirm(
        "Alle lokal gespeicherten CMS-Änderungen (Preise, Texte, neue Werke) unwiderruflich verwerfen und auf data.js Werkseinstellungen zurücksetzen?"
      );
      if (!ok) return;

      localStorage.removeItem(CMS_STORAGE_KEY);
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
      updateStorageStats();
      showToast("Auf Werkseinstellungen zurückgesetzt");
    });
  }

  // ==========================================================================
  // INITIALIZATION
  // ==========================================================================
  let initialized = false;

  function initAdminWorkspace() {
    cmsData = loadCmsData();
    selectedArtId = cmsData.artworks.length ? cmsData.artworks[0].id : null;

    if (!initialized) {
      initialized = true;

      document.querySelectorAll(".admin-tab").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      });

      document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          saveCmsToLocalStorage(false);
        }
        if (e.key === "Escape") {
          closeNewArtModal();
        }
      });

      bindArtworkEditorEvents();
      bindNewArtModalEvents();
      bindTextsFormEvents();
      bindExploreEvents();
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
    updateStorageStats();
  }

  document.addEventListener("DOMContentLoaded", initPinGate);
})();
