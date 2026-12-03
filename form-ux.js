/* ============================================================================
   U.H.S. Kaparpura — Shared Smart Form UX & Photo/Signature Crop Studio
   Supports Admission & Registration Forms (No Draw Signature Pad)
   ============================================================================ */
(function (global) {
    "use strict";

    let toastTimer = null;
    const ifscCache = new Map();

    function showToast(message, type = "error") {
        const existing = document.getElementById("uxToastBanner");
        if (existing) existing.remove();
        if (toastTimer) clearTimeout(toastTimer);

        const banner = document.createElement("div");
        banner.id = "uxToastBanner";
        banner.className = `ux-toast-banner ${type}`;
        const icon = type === "success" ? "✅" : (type === "info" ? "ℹ️" : "⚠️");
        banner.innerHTML = `<span>${icon}</span><span>${String(message || "").replace(/\n/g, "<br>")}</span>`;
        banner.onclick = () => banner.remove();
        document.body.appendChild(banner);

        toastTimer = setTimeout(() => {
            if (banner.parentNode) banner.remove();
        }, 5000);
    }

    function getFieldHintEl(el) {
        if (!el || !el.parentElement) return null;
        let container = el.parentElement;
        if (container.style && container.style.display === "flex" && container.parentElement) {
            container = container.parentElement;
        }
        let hint = container.querySelector(":scope > .ux-field-hint");
        if (!hint) {
            hint = document.createElement("div");
            hint.className = "ux-field-hint";
            container.appendChild(hint);
        }
        return hint;
    }

    function scrollToInvalidField(el, message) {
        if (message) showToast(message, "error");
        if (!el) return;

        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.remove("ux-input-valid");
        el.classList.add("ux-input-invalid", "ux-pulse-error");
        setTimeout(() => el.classList.remove("ux-pulse-error"), 1400);

        const tag = el.tagName;
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
            try { el.focus({ preventScroll: true }); } catch (_) {}
            const hint = getFieldHintEl(el);
            if (hint && message) {
                hint.className = "ux-field-hint invalid";
                hint.textContent = message.split("\n")[0];
            }
        }
    }

    function attachInlineValidation(fieldId, validatorFn) {
        const el = document.getElementById(fieldId);
        if (!el || typeof validatorFn !== "function") return;
        const hint = getFieldHintEl(el);

        const runCheck = (isBlur) => {
            const val = String(el.value || "").trim();
            if (!val) {
                el.classList.remove("ux-input-valid", "ux-input-invalid");
                if (hint) { hint.className = "ux-field-hint"; hint.textContent = ""; }
                return;
            }
            const res = validatorFn(val, isBlur);
            if (!res || res.state === "neutral") {
                el.classList.remove("ux-input-valid", "ux-input-invalid");
                if (hint) { hint.className = "ux-field-hint"; hint.textContent = (res && res.text) || ""; }
                return;
            }
            if (res.state === "valid") {
                el.classList.remove("ux-input-invalid");
                el.classList.add("ux-input-valid");
                if (hint) { hint.className = "ux-field-hint valid"; hint.textContent = res.text || ""; }
            } else if (res.state === "invalid") {
                el.classList.remove("ux-input-valid");
                el.classList.add("ux-input-invalid");
                if (hint) { hint.className = "ux-field-hint invalid"; hint.textContent = res.text || ""; }
            }
        };

        el.addEventListener("input", () => runCheck(false));
        el.addEventListener("blur", () => runCheck(true));
        return () => runCheck(true);
    }

    function setupIfscLookup({ ifscInputId, bankNameInputId, uppercaseBankName = false }) {
        const ifscEl = document.getElementById(ifscInputId);
        const bankEl = document.getElementById(bankNameInputId);
        if (!ifscEl || !bankEl) return;

        const container = ifscEl.parentElement;
        let badge = container.querySelector(".ux-ifsc-badge");
        if (!badge) {
            badge = document.createElement("div");
            badge.className = "ux-ifsc-badge";
            container.appendChild(badge);
        }

        let lastQueried = "";

        const lookup = async () => {
            const code = String(ifscEl.value || "").trim().toUpperCase();
            if (!code) {
                badge.className = "ux-ifsc-badge";
                badge.textContent = "";
                return;
            }
            if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
                if (code.length === 11) {
                    badge.className = "ux-ifsc-badge warn";
                    badge.textContent = "⚠️ सही IFSC प्रारूप: जैसे SBIN0001234 (5वाँ अक्षर 0 होना चाहिए)";
                } else {
                    badge.className = "ux-ifsc-badge";
                    badge.textContent = "";
                }
                return;
            }

            if (ifscCache.has(code)) {
                const cached = ifscCache.get(code);
                if (cached) {
                    const bankText = uppercaseBankName ? String(cached.BANK || "").toUpperCase() : String(cached.BANK || "");
                    if (bankText && (!bankEl.value.trim() || lastQueried === code)) {
                        bankEl.value = bankText;
                        bankEl.dispatchEvent(new Event("input", { bubbles: true }));
                    }
                    badge.className = "ux-ifsc-badge ok";
                    badge.textContent = `✅ ${cached.BANK}${cached.BRANCH ? " — " + cached.BRANCH : ""}`;
                }
                return;
            }

            lastQueried = code;
            badge.className = "ux-ifsc-badge loading";
            badge.textContent = "⏳ बैंक विवरण जाँचा जा रहा है...";

            try {
                const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`);
                if (!res.ok) throw new Error("Not found");
                const data = await res.json();
                if (!data || !data.BANK) throw new Error("Invalid IFSC data");

                ifscCache.set(code, data);
                const bankText = uppercaseBankName ? String(data.BANK).toUpperCase() : String(data.BANK);
                bankEl.value = bankText;
                bankEl.dispatchEvent(new Event("input", { bubbles: true }));
                ifscEl.classList.remove("ux-input-invalid");
                ifscEl.classList.add("ux-input-valid");

                badge.className = "ux-ifsc-badge ok";
                badge.textContent = `✅ ${data.BANK}${data.BRANCH ? " — " + data.BRANCH : ""}`;
            } catch (_) {
                ifscCache.set(code, null);
                badge.className = "ux-ifsc-badge warn";
                badge.textContent = "⚠️ IFSC सत्यापित नहीं हुआ — कृपया बैंक का नाम स्वयं दर्ज करें";
            }
        };

        ifscEl.addEventListener("input", () => {
            const code = String(ifscEl.value || "").trim().toUpperCase();
            if (code.length === 11) lookup();
            else if (code.length < 11) { badge.className = "ux-ifsc-badge"; badge.textContent = ""; }
        });
        ifscEl.addEventListener("blur", lookup);
    }

    /**
     * Converts grey/shadowed paper photos to crisp black ink on bright white paper.
     */
    function applyAutoCleanPaper(ctx, w, h) {
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if (lum > 158) {
                d[i] = 255;
                d[i + 1] = 255;
                d[i + 2] = 255;
            } else {
                // Darken ink slightly for crisp scan look
                d[i] = Math.max(0, Math.round(r * 0.72));
                d[i + 1] = Math.max(0, Math.round(g * 0.72));
                d[i + 2] = Math.max(0, Math.round(b * 0.72));
            }
        }
        ctx.putImageData(imgData, 0, 0);
    }

    /**
     * Compresses a canvas cleanly inside BSEB minKB..maxKB limits (JPEG only).
     */
    function exportCanvasToBsebJpeg(sourceCanvas, minKB, maxKB) {
        const trySize = (w, h) => {
            const c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            const ctx = c.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(sourceCanvas, 0, 0, w, h);

            let bestUrl = "";
            let bestKB = 0;
            // Search quality from 0.94 down to 0.28
            for (let q = 0.94; q >= 0.28; q -= 0.05) {
                const url = c.toDataURL("image/jpeg", Number(q.toFixed(2)));
                const b64 = url.split(",")[1] || "";
                const kb = (b64.length * 3) / 4 / 1024;
                bestUrl = url;
                bestKB = kb;
                if (kb <= maxKB && kb >= minKB) {
                    return { dataUrl: url, pureBase64: b64, sizeKB: kb, width: w, height: h };
                }
            }
            const b64 = bestUrl.split(",")[1] || "";
            return { dataUrl: bestUrl, pureBase64: b64, sizeKB: bestKB, width: w, height: h };
        };

        let result = trySize(sourceCanvas.width, sourceCanvas.height);

        // If still above maxKB even at low quality, scale down dimensions slightly
        if (result.sizeKB > maxKB) {
            result = trySize(Math.round(sourceCanvas.width * 0.8), Math.round(sourceCanvas.height * 0.8));
        }

        // If very bright/simple image fell below minKB (e.g. signature < 5KB), bump resolution
        if (result.sizeKB < minKB) {
            const upscaled = trySize(Math.round(sourceCanvas.width * 1.5), Math.round(sourceCanvas.height * 1.5));
            if (upscaled.sizeKB <= maxKB && upscaled.sizeKB >= result.sizeKB) {
                result = upscaled;
            }
        }
        return result;
    }

    function openCropStudioModal({ type, imgElement, onApply }) {
        const isPhoto = (type === "photo");
        const targetW = isPhoto ? 300 : 350;
        const targetH = isPhoto ? 350 : 100;
        const displayScale = isPhoto ? 0.9 : 1.15;
        const previewW = Math.round(targetW * displayScale);
        const previewH = Math.round(targetH * displayScale);

        const minKB = isPhoto ? 40 : 5;
        const maxKB = isPhoto ? 96 : 19;

        const overlay = document.createElement("div");
        overlay.className = "ux-crop-overlay";
        overlay.innerHTML = `
            <div class="ux-crop-modal">
                <div class="ux-crop-header">
                    <h3>${isPhoto ? "📸 पासपोर्ट फोटो क्रॉप एवं सेट करें (3 × 3.5)" : "✍️ हस्ताक्षर क्रॉप एवं साफ़ करें (3.5 × 1)"}</h3>
                    <button type="button" class="ux-crop-close" aria-label="Close">✕</button>
                </div>
                <div class="ux-crop-stage">
                    <div class="ux-crop-canvas-wrap" style="width:${previewW}px;height:${previewH}px;">
                        <canvas width="${targetW}" height="${targetH}" style="width:${previewW}px;height:${previewH}px;"></canvas>
                        ${isPhoto ? `
                            <div class="ux-crop-guide-photo">
                                <svg viewBox="0 0 300 350" width="100%" height="100%">
                                    <ellipse cx="150" cy="130" rx="68" ry="84" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/>
                                    <path d="M55,345 Q55,245 150,245 Q245,245 245,345" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/>
                                </svg>
                            </div>
                        ` : ""}
                    </div>
                    <div class="ux-crop-tip">
                        उंगली या माउस से खींचकर सही जगह सेट करें • नीचे से ज़ूम / घुमाएं (Rotate)
                    </div>
                </div>
                <div class="ux-crop-controls">
                    <div class="ux-zoom-row">
                        <span>🔍 ज़ूम (Zoom):</span>
                        <input type="range" class="ux-zoom-slider" min="0.4" max="3.2" step="0.02" value="1">
                    </div>
                    <div class="ux-rotate-row">
                        <button type="button" class="ux-ctrl-btn ux-rot-left">↺ बाएं घुमाएं (90°)</button>
                        <button type="button" class="ux-ctrl-btn ux-rot-right">↻ दाएं घुमाएं (90°)</button>
                        <button type="button" class="ux-ctrl-btn ux-reset-crop">⟲ रीसेट</button>
                    </div>
                    ${!isPhoto ? `
                        <label class="ux-clean-toggle">
                            <input type="checkbox" class="ux-clean-chk" checked>
                            ✨ सफेद बैकग्राउंड साफ़ करें (Auto Clean Paper Background)
                        </label>
                    ` : ""}
                </div>
                <div class="ux-crop-footer">
                    <button type="button" class="ux-btn-cancel">रद्द करें (Cancel)</button>
                    <button type="button" class="ux-btn-apply">✅ क्रॉप और सेव करें (Apply &amp; Save)</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const canvas = overlay.querySelector("canvas");
        const ctx = canvas.getContext("2d");
        const wrap = overlay.querySelector(".ux-crop-canvas-wrap");
        const zoomSlider = overlay.querySelector(".ux-zoom-slider");
        const cleanChk = overlay.querySelector(".ux-clean-chk");

        let rotation = 0; // degrees (0, 90, 180, 270)
        let panX = 0;
        let panY = 0;

        // Calculate fit-cover initial zoom
        const getBaseScale = () => {
            const rotated = (Math.abs(rotation) % 180) === 90;
            const iw = rotated ? imgElement.naturalHeight : imgElement.naturalWidth;
            const ih = rotated ? imgElement.naturalWidth : imgElement.naturalHeight;
            return isPhoto
                ? Math.max(targetW / iw, targetH / ih)
                : Math.min(targetW / iw, targetH / ih);
        };

        let zoom = 1;
        zoomSlider.value = "1";

        const draw = () => {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, targetW, targetH);

            const scale = getBaseScale() * zoom;
            ctx.save();
            ctx.translate(targetW / 2 + panX, targetH / 2 + panY);
            ctx.rotate((rotation * Math.PI) / 180);
            ctx.scale(scale, scale);
            ctx.drawImage(imgElement, -imgElement.naturalWidth / 2, -imgElement.naturalHeight / 2);
            ctx.restore();

            if (!isPhoto && cleanChk && cleanChk.checked) {
                applyAutoCleanPaper(ctx, targetW, targetH);
            }
        };

        draw();

        // Pointer drag (mouse & mobile touch)
        let dragging = false;
        let startX = 0, startY = 0, startPanX = 0, startPanY = 0;

        wrap.addEventListener("pointerdown", (e) => {
            dragging = true;
            startX = e.clientX;
            startY = e.clientY;
            startPanX = panX;
            startPanY = panY;
            try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
        });

        wrap.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            panX = startPanX + (e.clientX - startX) / displayScale;
            panY = startPanY + (e.clientY - startY) / displayScale;
            draw();
        });

        const stopDrag = () => { dragging = false; };
        wrap.addEventListener("pointerup", stopDrag);
        wrap.addEventListener("pointercancel", stopDrag);

        zoomSlider.addEventListener("input", () => {
            zoom = parseFloat(zoomSlider.value) || 1;
            draw();
        });

        overlay.querySelector(".ux-rot-left").addEventListener("click", () => {
            rotation = (rotation - 90 + 360) % 360;
            panX = 0; panY = 0;
            draw();
        });

        overlay.querySelector(".ux-rot-right").addEventListener("click", () => {
            rotation = (rotation + 90) % 360;
            panX = 0; panY = 0;
            draw();
        });

        overlay.querySelector(".ux-reset-crop").addEventListener("click", () => {
            rotation = 0; panX = 0; panY = 0; zoom = 1;
            zoomSlider.value = "1";
            draw();
        });

        if (cleanChk) {
            cleanChk.addEventListener("change", draw);
        }

        const closeModal = () => overlay.remove();
        overlay.querySelector(".ux-crop-close").addEventListener("click", closeModal);
        overlay.querySelector(".ux-btn-cancel").addEventListener("click", closeModal);

        overlay.querySelector(".ux-btn-apply").addEventListener("click", () => {
            draw();
            const out = exportCanvasToBsebJpeg(canvas, minKB, maxKB);
            closeModal();
            if (typeof onApply === "function") onApply(out);
        });
    }

    /**
     * Enhances a Photo or Signature box with Gallery + Camera + Interactive Crop + Auto JPEG Compression.
     * Explicitly does NOT include an on-screen Draw Signature Pad.
     */
    function setupSmartImageUpload({ type, fileInputId, previewElId, onReady, onClear }) {
        const fileInput = document.getElementById(fileInputId);
        const previewEl = document.getElementById(previewElId);
        if (!fileInput || !previewEl) return null;

        const box = fileInput.closest(".photo-box") || fileInput.parentElement;
        const defaultPlaceholder = previewEl.innerHTML;
        const isPhoto = (type === "photo");

        // Remove required on hidden native input so browsers never throw focusability errors
        fileInput.required = false;
        fileInput.accept = "image/*";
        fileInput.style.display = "none";

        // Create dedicated camera input
        const cameraInput = document.createElement("input");
        cameraInput.type = "file";
        cameraInput.accept = "image/*";
        cameraInput.setAttribute("capture", isPhoto ? "user" : "environment");
        cameraInput.style.display = "none";
        box.appendChild(cameraInput);

        // Create touch-friendly action buttons + badge
        const actions = document.createElement("div");
        actions.className = "ux-upload-actions";

        const galleryBtn = document.createElement("button");
        galleryBtn.type = "button";
        galleryBtn.className = "ux-upload-btn";
        galleryBtn.innerHTML = "📁 गैलरी से चुनें";

        const cameraBtn = document.createElement("button");
        cameraBtn.type = "button";
        cameraBtn.className = "ux-upload-btn ux-upload-btn-camera";
        cameraBtn.innerHTML = "📷 कैमरा से खींचें";

        const recropBtn = document.createElement("button");
        recropBtn.type = "button";
        recropBtn.className = "ux-upload-btn ux-upload-btn-recrop";
        recropBtn.style.display = "none";
        recropBtn.innerHTML = "✂️ क्रॉप बदलें";

        actions.appendChild(galleryBtn);
        actions.appendChild(cameraBtn);
        actions.appendChild(recropBtn);

        const badge = document.createElement("div");
        badge.className = "ux-upload-badge";
        badge.textContent = isPhoto ? "किसी भी साइज की फोटो चुनें (स्वतः 40–100KB JPG)" : "कागज पर हस्ताक्षर की फोटो चुनें (स्वतः 5–20KB JPG)";

        box.appendChild(actions);
        box.appendChild(badge);

        let lastSourceImg = null;

        const applyProcessed = (out) => {
            if (isPhoto) {
                previewEl.innerHTML = `<img src="${out.dataUrl}" alt="Photo" style="width:100%;height:100%;object-fit:cover;">`;
            } else {
                previewEl.innerHTML = `<img src="${out.dataUrl}" alt="Signature" style="max-width:100%;max-height:100%;object-fit:contain;">`;
            }
            badge.className = "ux-upload-badge ready";
            badge.textContent = `✅ तैयार: ${out.sizeKB.toFixed(1)} KB • JPG (${out.width}×${out.height})`;
            recropBtn.style.display = "inline-flex";
            if (typeof onReady === "function") onReady(out.pureBase64, out.dataUrl, out);
        };

        const handleFile = (file, inputEl) => {
            if (!file) return;
            if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|bmp|heic)$/i.test(file.name)) {
                showToast("कृपया केवल इमेज फाइल (JPG, PNG, WebP) चुनें।", "error");
                inputEl.value = "";
                return;
            }
            if (file.size > 15 * 1024 * 1024) {
                showToast("फाइल का आकार 15 MB से कम होना चाहिए।", "error");
                inputEl.value = "";
                return;
            }

            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    lastSourceImg = img;
                    openCropStudioModal({
                        type,
                        imgElement: img,
                        onApply: applyProcessed
                    });
                };
                img.onerror = () => {
                    showToast("यह इमेज फाइल खुल नहीं रही है। कृपया दूसरी फोटो चुनें।", "error");
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
            inputEl.value = "";
        };

        galleryBtn.addEventListener("click", () => fileInput.click());
        cameraBtn.addEventListener("click", () => cameraInput.click());
        recropBtn.addEventListener("click", () => {
            if (lastSourceImg) {
                openCropStudioModal({ type, imgElement: lastSourceImg, onApply: applyProcessed });
            }
        });

        fileInput.addEventListener("change", () => handleFile(fileInput.files[0], fileInput));
        cameraInput.addEventListener("change", () => handleFile(cameraInput.files[0], cameraInput));

        return {
            reset() {
                lastSourceImg = null;
                fileInput.value = "";
                cameraInput.value = "";
                previewEl.innerHTML = defaultPlaceholder;
                recropBtn.style.display = "none";
                badge.className = "ux-upload-badge";
                badge.textContent = isPhoto ? "किसी भी साइज की फोटो चुनें (स्वतः 40–100KB JPG)" : "कागज पर हस्ताक्षर की फोटो चुनें (स्वतः 5–20KB JPG)";
                if (typeof onClear === "function") onClear();
            },
            focusContainer() {
                box.scrollIntoView({ behavior: "smooth", block: "center" });
                badge.className = "ux-upload-badge error";
                badge.textContent = isPhoto ? "⚠️ कृपया छात्र का फोटो अपलोड करें" : "⚠️ कृपया छात्र का हस्ताक्षर अपलोड करें";
            }
        };
    }

    /**
     * Auto-save form draft to localStorage with safe restore banner.
     */
    function setupAutoDraft({ storageKey, formSelector, fieldIds, mountBeforeSelector, onlyFillEmpty = false, onRestore }) {
        const formEl = document.querySelector(formSelector);
        if (!formEl || !storageKey) return null;

        let saveTimer = null;

        const saveNow = () => {
            try {
                const payload = {};
                let hasAny = false;
                fieldIds.forEach((id) => {
                    const el = document.getElementById(id);
                    if (!el) return;
                    const val = el.type === "checkbox" ? el.checked : String(el.value || "");
                    if (val !== "" && val !== false) {
                        payload[id] = val;
                        hasAny = true;
                    }
                });
                if (hasAny) {
                    localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), fields: payload }));
                }
            } catch (_) {}
        };

        const scheduleSave = () => {
            if (saveTimer) clearTimeout(saveTimer);
            saveTimer = setTimeout(saveNow, 300);
        };

        fieldIds.forEach((id) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener("input", scheduleSave);
            el.addEventListener("change", scheduleSave);
        });

        const clearDraft = () => {
            try { localStorage.removeItem(storageKey); } catch (_) {}
            const bar = document.getElementById(`uxDraftBar_${storageKey}`);
            if (bar) bar.remove();
        };

        const showDraftBanner = () => {
            const barId = `uxDraftBar_${storageKey}`;
            if (document.getElementById(barId)) return;
            const anchor = document.querySelector(mountBeforeSelector) || formEl;
            const bar = document.createElement("div");
            bar.id = barId;
            bar.className = "ux-draft-bar";
            bar.innerHTML = `
                <span>💾 आपका पिछला अधूरा ड्राफ्ट सुरक्षित रूप से बहाल कर दिया गया है (Draft Auto-Restored)</span>
                <button type="button" class="ux-draft-clear-btn">🗑️ नया फॉर्म शुरू करें (Clear Draft)</button>
            `;
            bar.querySelector(".ux-draft-clear-btn").addEventListener("click", () => {
                clearDraft();
                showToast("ड्राफ्ट हटा दिया गया।", "info");
            });
            anchor.parentNode.insertBefore(bar, anchor);
        };

        const restore = () => {
            try {
                const raw = localStorage.getItem(storageKey);
                if (!raw) return false;
                const parsed = JSON.parse(raw);
                if (!parsed || !parsed.fields) return false;

                let restoredCount = 0;
                fieldIds.forEach((id) => {
                    const el = document.getElementById(id);
                    if (!el || parsed.fields[id] === undefined) return;
                    if (onlyFillEmpty && el.type !== "checkbox" && String(el.value || "").trim() !== "") {
                        return;
                    }
                    if (el.type === "checkbox") {
                        el.checked = Boolean(parsed.fields[id]);
                    } else {
                        el.value = String(parsed.fields[id]);
                    }
                    restoredCount++;
                });

                if (restoredCount > 0) {
                    showDraftBanner();
                    if (typeof onRestore === "function") onRestore(parsed.fields);
                    return true;
                }
            } catch (_) {}
            return false;
        };

        return { saveNow, clearDraft, restore };
    }

    function attachCopyIdButton(targetContainer, idValue) {
        if (!targetContainer || !idValue) return;
        targetContainer.innerHTML = "";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ux-copy-id-btn";
        btn.innerHTML = "📋 Copy ID";
        btn.addEventListener("click", async () => {
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(String(idValue));
                } else {
                    const ta = document.createElement("textarea");
                    ta.value = String(idValue);
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand("copy");
                    document.body.removeChild(ta);
                }
                btn.innerHTML = "✅ कॉपी हो गया! (Copied)";
                setTimeout(() => { btn.innerHTML = "📋 Copy ID"; }, 2200);
            } catch (_) {
                showToast("ID कॉपी करने में समस्या आई। कृपया मैन्युअल रूप से नोट करें।", "info");
            }
        });
        targetContainer.appendChild(btn);
    }

    global.UhsFormUX = {
        showToast,
        scrollToInvalidField,
        attachInlineValidation,
        setupIfscLookup,
        setupSmartImageUpload,
        setupAutoDraft,
        attachCopyIdButton
    };
})(window);
