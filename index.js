const appBase = new URL("./", document.currentScript.src);

document.addEventListener("DOMContentLoaded", async () => {
    const appUrl = path => new URL(path.replace(/^\/+/, ""), appBase).toString();
    const isCustomerPage = document.body.classList.contains("customer-page");
    let currentUser = null;
    if (isCustomerPage) {
        try {
            const response = await fetch(appUrl("/api/me"), { credentials: "same-origin" });
            if (!response.ok) {
                if (response.status === 401) {
                    window.location.replace(appUrl("Auth%20index/login.html"));
                    return;
                }
                const saveStatus = document.getElementById("save-status");
                if (saveStatus) saveStatus.textContent = "The server is unavailable. Please try again later.";
            }
            if (response.ok) currentUser = await response.json();
        } catch (error) {
            const saveStatus = document.getElementById("save-status");
            if (saveStatus) saveStatus.textContent = "The server is unavailable. Please try again later.";
        }
    }
    const requestApi = async (endpoint, options = {}) => {
        let response;
        try {
            response = await fetch(appUrl(endpoint), { credentials: "same-origin", ...options });
        } catch {
            throw new Error("The server is unavailable. Please try again later.");
        }

        let result = {};
        if (response.status !== 204) {
            try {
                result = await response.json();
            } catch {
                throw new Error("The server returned an invalid response.");
            }
        }
        if (response.status === 401) {
            window.location.replace(appUrl("Auth%20index/login.html"));
            throw new Error("Please log in to continue.");
        }
        if (!response.ok) {
            throw new Error(result.error || "The request could not be completed.");
        }
        return result;
    };

    const catalogView = document.getElementById("product-catalog");
    const customizationStudio = document.getElementById("customization-studio");
    const selectButtons = document.querySelectorAll(".select-product-btn");
    const backButton = document.getElementById("back-to-catalog");
    const garmentContainer = document.getElementById("garment-container") || document.querySelector(".studio-preview-area");

    let modelViewer = document.getElementById("garment-3d-model");
    if (!modelViewer && garmentContainer) {
        modelViewer = document.createElement("model-viewer");
        modelViewer.id = "garment-3d-model";
        modelViewer.setAttribute("camera-controls", "");
        modelViewer.setAttribute("auto-rotate", "");
        modelViewer.setAttribute("interaction-prompt", "auto");
        modelViewer.style.width = "100%";
        modelViewer.style.height = "100%";
        modelViewer.style.minHeight = "400px";
        modelViewer.style.backgroundColor = "transparent";
        garmentContainer.appendChild(modelViewer);
    }
    if (modelViewer) modelViewer.setAttribute("camera-controls", "");

    let garment2dPreview = document.getElementById("garment-2d-preview");
    if (!garment2dPreview && garmentContainer) {
        garment2dPreview = document.createElement("img");
        garment2dPreview.id = "garment-2d-preview";
        garment2dPreview.alt = "2D garment preview";
        garment2dPreview.hidden = true;
        garmentContainer.insertBefore(garment2dPreview, modelViewer || null);
    }

    const currentPriceElem = document.getElementById("current-price");
    const basePriceElem = document.getElementById("base-price");
    const sizePriceElem = document.getElementById("size-price");
    const colorPriceElem = document.getElementById("color-price");
    const textPriceElem = document.getElementById("text-price");
    const graphicPriceElem = document.getElementById("graphic-price");
    const totalPriceElem = document.getElementById("total-price");

    let summaryApparel = document.getElementById("summary-apparel");
    let summarySize = document.getElementById("summary-size");
    let summaryColor = document.getElementById("summary-color");
    let summaryText = document.getElementById("summary-text");
    let summaryGraphic = document.getElementById("summary-graphic");
    let summaryPrice = document.getElementById("summary-price");
    let summaryPosition = document.getElementById("summary-position");
    let summaryDrawing = document.getElementById("summary-drawing");

    const rotateBtn = document.getElementById("rotate-btn");
    const view2dBtn = document.getElementById("view-2d-btn");
    const view3dBtn = document.getElementById("view-3d-btn");
    const previewHint = document.getElementById("preview-hint");
    const saveStatusElem = document.getElementById("save-status");
    const clearSaveStatus = () => {
        if (!saveStatusElem) return;
        saveStatusElem.textContent = "";
        saveStatusElem.removeAttribute("data-state");
    };

    const sizeButtons = document.querySelectorAll(".size-card-btn");
    const colorButtons = document.querySelectorAll(".color-option");
    const graphicButtons = document.querySelectorAll(".graphic-option");
    const customTextInput = document.getElementById("custom-text");
    const customTextCounter = document.getElementById("custom-text-counter");
    const textPositionSelect = document.getElementById("text-position");
    const removeGraphicBtn = document.getElementById("remove-graphic");

    const drawingCanvas = document.getElementById("drawing-canvas");
    const drawingCtx = drawingCanvas ? drawingCanvas.getContext("2d") : null;
    const brushSizeInput = document.getElementById("brush-size");
    const brushSizeValue = document.getElementById("brush-size-value");
    const clearDrawingBtn = document.getElementById("clear-drawing");
    const undoDrawingBtn = document.getElementById("undo-drawing");
    const setSelection = (buttons, selected) => buttons.forEach(button => {
        const isSelected = button === selected;
        button.classList.toggle("active", isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
    });
    const updateTextCounter = () => {
        if (customTextInput && customTextCounter) {
            customTextCounter.textContent = `${customTextInput.value.length} / ${customTextInput.maxLength} characters`;
        }
    };
    const updateBrushSizeValue = () => {
        if (brushSizeInput && brushSizeValue) brushSizeValue.textContent = `${brushSizeInput.value} px`;
    };

    let overlayContainer = document.getElementById("model-overlay-container");
    if (!overlayContainer && garmentContainer) {
        garmentContainer.style.position = "relative";
        overlayContainer = document.createElement("div");
        overlayContainer.id = "model-overlay-container";
        overlayContainer.style.cssText = "position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:180px; height:240px; pointer-events:none; z-index:10; text-align:center;";
        overlayContainer.innerHTML = `
            <div id="overlay-text"></div>
            <img id="overlay-graphic" alt="Selected graphic" style="display:none;" />
            <img id="overlay-custom-picture" alt="Your custom picture" style="display:none;" />
            <img id="overlay-drawing" alt="Your freehand drawing" style="display:none;" />
        `;
        garmentContainer.appendChild(overlayContainer);
    }

    let customization2DCanvas = document.getElementById("customization-2d-overlay");
    if (!customization2DCanvas && garmentContainer) {
        customization2DCanvas = document.createElement("canvas");
        customization2DCanvas.id = "customization-2d-overlay";
        customization2DCanvas.setAttribute("aria-hidden", "true");
        garmentContainer.insertBefore(customization2DCanvas, overlayContainer || null);
    }
    const customizationArtworkCanvas = document.createElement("canvas");

    const reportRenderingError = reason => {
        if (!currentUser) return;
        requestApi("/api/logs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category: "RENDERING", reason })
        }).catch(error => console.error("Could not report rendering error:", error));
    };
    if (modelViewer) {
        modelViewer.addEventListener("error", () => reportRenderingError("The 3D apparel preview failed to load."));
    }
    if (garment2dPreview) {
        garment2dPreview.addEventListener("error", () => reportRenderingError("The 2D apparel preview failed to load."));
    }

    const overlayText = document.getElementById("overlay-text");
    const overlayGraphic = document.getElementById("overlay-graphic");
    const overlayCustomPicture = document.getElementById("overlay-custom-picture");
    const overlayDrawing = document.getElementById("overlay-drawing");
    const customPictureInput = document.getElementById("custom-picture-input");
    const uploadCustomPictureBtn = document.getElementById("upload-custom-picture");
    const removeCustomPictureBtn = document.getElementById("remove-custom-picture");
    const customPictureError = document.getElementById("custom-picture-error");
    const customPictureNotice = document.getElementById("custom-picture-notice");
    const customPictureProgress = document.getElementById("custom-picture-progress");
    const customPictureProgressBar = document.getElementById("custom-picture-progress-bar");
    const customPictureProgressLabel = document.getElementById("custom-picture-progress-label");

    const saveDesignBtn = document.getElementById("save-design");
    const loadDesignBtn = document.getElementById("load-design");
    const resetDesignBtn = document.getElementById("reset-design");

    let savedPanel = document.getElementById("saved-panel") || document.getElementById("saved-designs-panel");
    let savedList = document.getElementById("saved-list") || document.getElementById("saved-designs-list");
    let closeSavedBtn = document.getElementById("close-saved") || document.getElementById("close-saved-panel");
    const cartBtn = document.getElementById("cart-btn") || document.querySelector(".cart-btn");
    const logoutBtn = document.getElementById("logout-btn") || document.querySelector(".logout-btn");

    let designHistory = [];

    let drawingHistory = [];
    let isDrawing = false;

    const isCanvasBlank = (canvas) => {
        if (!canvas || !canvas.width || !canvas.height) return true;
        const blank = document.createElement("canvas");
        blank.width = canvas.width;
        blank.height = canvas.height;
        return canvas.toDataURL() === blank.toDataURL();
    };

    const saveDrawingState = () => {
        if (!drawingCanvas || !drawingCtx) return;
        if (drawingHistory.length > 20) drawingHistory.shift();
        drawingHistory.push(drawingCtx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height));
    };

    const syncDrawingToOverlay = () => {
        if (!drawingCanvas || !overlayDrawing) return;
        const isEmpty = isCanvasBlank(drawingCanvas);
        if (isEmpty) {
            overlayDrawing.style.display = "none";
            overlayDrawing.removeAttribute("src");
        } else {
            overlayDrawing.style.display = "block";
            overlayDrawing.src = drawingCanvas.toDataURL("image/png");
        }
        render2DCustomization();
        if (summaryDrawing) summaryDrawing.textContent = isEmpty ? "None" : "Included";
    };

    if (drawingCanvas && drawingCtx) {
        drawingCanvas.width = 350;
        drawingCanvas.height = 200;
        drawingCtx.lineCap = "round";
        drawingCtx.lineJoin = "round";
        saveDrawingState();

        let keyboardDrawPosition = { x: drawingCanvas.width / 2, y: drawingCanvas.height / 2 };

        const getPos = (e) => {
            const rect = drawingCanvas.getBoundingClientRect();
            const scaleX = rect.width ? drawingCanvas.width / rect.width : 1;
            const scaleY = rect.height ? drawingCanvas.height / rect.height : 1;
            return {
                x: (e.clientX - rect.left) * scaleX,
                y: (e.clientY - rect.top) * scaleY
            };
        };

        const startDraw = (e) => {
            e.preventDefault();
            isDrawing = true;
            const pos = getPos(e);
            drawingCtx.beginPath();
            drawingCtx.moveTo(pos.x, pos.y);
            if (drawingCanvas.setPointerCapture) drawingCanvas.setPointerCapture(e.pointerId);
        };

        const draw = (e) => {
            if (!isDrawing) return;
            e.preventDefault();
            const pos = getPos(e);
            drawingCtx.lineWidth = brushSizeInput ? brushSizeInput.value : 5;
            drawingCtx.strokeStyle = "#1E232A";
            drawingCtx.lineTo(pos.x, pos.y);
            drawingCtx.stroke();
        };

        const stopDraw = () => {
            if (isDrawing) {
                isDrawing = false;
                saveDrawingState();
                syncDrawingToOverlay();
            }
        };

        drawingCanvas.addEventListener("pointerdown", startDraw);
        drawingCanvas.addEventListener("pointermove", draw);
        drawingCanvas.addEventListener("pointerup", stopDraw);
        drawingCanvas.addEventListener("pointercancel", stopDraw);
        drawingCanvas.addEventListener("lostpointercapture", stopDraw);
        drawingCanvas.addEventListener("keydown", event => {
            const movement = {
                ArrowUp: { x: 0, y: -1 },
                ArrowDown: { x: 0, y: 1 },
                ArrowLeft: { x: -1, y: 0 },
                ArrowRight: { x: 1, y: 0 }
            }[event.key];
            if (!movement) return;

            event.preventDefault();
            const step = event.shiftKey ? 20 : 10;
            const next = {
                x: Math.max(0, Math.min(drawingCanvas.width, keyboardDrawPosition.x + movement.x * step)),
                y: Math.max(0, Math.min(drawingCanvas.height, keyboardDrawPosition.y + movement.y * step))
            };
            drawingCtx.beginPath();
            drawingCtx.moveTo(keyboardDrawPosition.x, keyboardDrawPosition.y);
            drawingCtx.lineTo(next.x, next.y);
            drawingCtx.lineWidth = brushSizeInput ? Number(brushSizeInput.value) : 5;
            drawingCtx.strokeStyle = "#1E232A";
            drawingCtx.stroke();
            keyboardDrawPosition = next;
            saveDrawingState();
            syncDrawingToOverlay();
        });

        if (clearDrawingBtn) {
            clearDrawingBtn.addEventListener("click", () => {
                drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
                keyboardDrawPosition = { x: drawingCanvas.width / 2, y: drawingCanvas.height / 2 };
                saveDrawingState();
                syncDrawingToOverlay();
            });
        }

        if (undoDrawingBtn) {
            undoDrawingBtn.addEventListener("click", () => {
                if (drawingHistory.length > 1) {
                    drawingHistory.pop();
                    const prevImage = drawingHistory[drawingHistory.length - 1];
                    drawingCtx.putImageData(prevImage, 0, 0);
                } else if (drawingHistory.length === 1) {
                    drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
                    saveDrawingState();
                }
                syncDrawingToOverlay();
            });
        }
    }
    if (brushSizeInput) {
        brushSizeInput.addEventListener("input", updateBrushSizeValue);
        updateBrushSizeValue();
    }

    const prices = { tshirt: 350.00, hoodie: 650.00 };
    const sizePrices = { S: 0.00, M: 15.00, L: 25.00, XL: 30.00, "2XL": 50.00 };
    const colorPrices = { white: 0.00, black: 0.00, red: 15.00, blue: 15.00, green: 15.00, yellow: 20.00, purple: 20.00 };

    const modelPaths = {
        tshirt: "3d model t-shirt/base_basic_shaded.glb",
        hoodie: "3d model hoodie/base_basic_shaded.glb"
    };

    let currentProductType = "tshirt";
    let currentSize = "S";
    let currentColor = "white";
    let currentCustomization = { text: "", position: "center", graphic: "", graphicSrc: "", customPicture: null };
    let is3DView = true;
    const directions2D = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
    let current2DDirectionIndex = directions2D.indexOf("south");

    const colorFiltersMap = {
        white: "brightness(1) saturate(1)",
        black: "brightness(0.25) grayscale(100%)",
        red: "brightness(0.25) sepia(1) hue-rotate(310deg) saturate(7)",
        blue: "brightness(0.25) sepia(1) hue-rotate(170deg) saturate(6)",
        green: "brightness(0.25) sepia(1) hue-rotate(75deg) saturate(6)",
        yellow: "brightness(0.25) sepia(1) hue-rotate(10deg) saturate(7)",
        purple: "brightness(0.25) sepia(1) hue-rotate(240deg) saturate(6)"
    };

    if (garment2dPreview) {
        garment2dPreview.style.cssText = [
            "position:absolute",
            "inset:0",
            "width:100%",
            "height:100%",
            "object-fit:contain",
            "pointer-events:none",
            "z-index:5"
        ].join(";");
    }

    if (customization2DCanvas) {
        customization2DCanvas.style.cssText = [
            "position:absolute",
            "inset:0",
            "width:100%",
            "height:100%",
            "object-fit:contain",
            "pointer-events:none",
            "z-index:6"
        ].join(";");
    }

    const getDrawingBounds = () => {
        if (!drawingCanvas || !drawingCtx) return null;
        const pixels = drawingCtx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height).data;
        let minX = drawingCanvas.width;
        let minY = drawingCanvas.height;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < drawingCanvas.height; y++) {
            for (let x = 0; x < drawingCanvas.width; x++) {
                if (pixels[(y * drawingCanvas.width + x) * 4 + 3] === 0) continue;
                minX = Math.min(minX, x);
                minY = Math.min(minY, y);
                maxX = Math.max(maxX, x);
                maxY = Math.max(maxY, y);
            }
        }
        return maxX < minX ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
    };

    // Nakaharap sa gitna ng dibdib sa south, south-east, at south-west
    const frontAnglesLayout = {
        "south": {
            tshirt: { offsetX: 0, scaleX: 1, centerY: 0.48 },
            hoodie: { offsetX: 0, scaleX: 1, centerY: 0.51 }
        },
        "south-east": {
            tshirt: { offsetX: 0.015, scaleX: 0.95, centerY: 0.38 },
            hoodie: { offsetX: 0.015, scaleX: 0.95, centerY: 0.48 }
        },
        "south-west": {
            tshirt: { offsetX: -0.015, scaleX: 0.95, centerY: 0.38 },
            hoodie: { offsetX: -0.015, scaleX: 0.95, centerY: 0.48 }
        }
    };

    const render2DCustomization = () => {
        if (!garment2dPreview || !customization2DCanvas) return;
        if (!garment2dPreview.complete || !garment2dPreview.naturalWidth) return;

        const width = garment2dPreview.naturalWidth;
        const height = garment2dPreview.naturalHeight;
        if (customization2DCanvas.width !== width || customization2DCanvas.height !== height) {
            customization2DCanvas.width = width;
            customization2DCanvas.height = height;
        }

        const outputContext = customization2DCanvas.getContext("2d");
        outputContext.clearRect(0, 0, width, height);

        const direction = directions2D[current2DDirectionIndex];
        const angleConfig = frontAnglesLayout[direction];
        if (!angleConfig) return;

        const garmentKey = currentProductType === "hoodie" ? "hoodie" : "tshirt";
        const layout = angleConfig[garmentKey];

        if (customizationArtworkCanvas.width !== width || customizationArtworkCanvas.height !== height) {
            customizationArtworkCanvas.width = width;
            customizationArtworkCanvas.height = height;
        }
        const context = customizationArtworkCanvas.getContext("2d");
        context.clearRect(0, 0, width, height);

        const items = [];
        if (currentCustomization.graphic && overlayGraphic && overlayGraphic.complete && overlayGraphic.naturalWidth) {
            items.push({ image: overlayGraphic, maxWidth: width * 0.16, maxHeight: height * 0.08 });
        }
        const text = (currentCustomization.text || "").trim();
        if (text) {
            items.push({ text });
        }
        const pictureSrc = currentCustomization.customPicture && currentCustomization.customPicture.src;
        if (pictureSrc && overlayCustomPicture && overlayCustomPicture.complete && overlayCustomPicture.naturalWidth) {
            items.push({ image: overlayCustomPicture, maxWidth: width * 0.16, maxHeight: height * 0.10 });
        }
        const drawingBounds = getDrawingBounds();
        if (drawingBounds && drawingCanvas && !isCanvasBlank(drawingCanvas)) {
            items.push({ image: drawingCanvas, sourceRect: drawingBounds, maxWidth: width * 0.18, maxHeight: height * 0.08 });
        }

        if (!items.length) return;

        const anchorX = width * (0.5 + layout.offsetX);
        const printWidth = width * 0.22;
        const lineHeight = height * 0.038;
        const fontSize = Math.max(12, Math.round(height * 0.03));
        context.font = `bold ${fontSize}px "Plus Jakarta Sans", sans-serif`;

        const imageHeights = items.map(item => {
            if (item.text) {
                const lines = Math.max(1, Math.ceil(context.measureText(item.text).width / printWidth));
                return lineHeight * lines;
            }
            const sourceWidth = item.sourceRect ? item.sourceRect.width : item.image.naturalWidth;
            const sourceHeight = item.sourceRect ? item.sourceRect.height : item.image.naturalHeight;
            const scale = Math.min(item.maxWidth / sourceWidth, item.maxHeight / sourceHeight, item.sourceRect ? Infinity : 1);
            return sourceHeight * scale;
        });

        const totalHeight = imageHeights.reduce((sum, itemHeight) => sum + itemHeight, 0) + (items.length - 1) * height * 0.008;
        const maxPrintHeight = height * (garmentKey === "hoodie" ? 0.16 : 0.20);
        const compositionScale = Math.min(1, maxPrintHeight / totalHeight);
        const posRatioY = currentCustomization.position === "top"
            ? layout.centerY - 0.07
            : currentCustomization.position === "bottom"
                ? layout.centerY + 0.07
                : layout.centerY;
        const centerY = height * posRatioY;

        const isDarkGarment = currentColor === "black";
        let currentY = centerY - totalHeight / 2;

        context.save();
        context.translate(anchorX, centerY);
        context.scale(layout.scaleX * compositionScale, compositionScale);
        context.translate(-anchorX, -centerY);

        for (let index = 0; index < items.length; index++) {
            const item = items[index];
            const itemHeight = imageHeights[index];

            if (item.text) {
                context.save();
                context.textAlign = "center";
                context.textBaseline = "middle";
                context.fillStyle = isDarkGarment ? "#F8FAFC" : "#1E232A";
                context.strokeStyle = isDarkGarment ? "rgba(15, 23, 42, 0.75)" : "rgba(255, 255, 255, 0.85)";
                context.lineWidth = Math.max(1.5, height * 0.003);
                context.strokeText(item.text, anchorX, currentY + itemHeight / 2, printWidth);
                context.fillText(item.text, anchorX, currentY + itemHeight / 2, printWidth);
                context.restore();
            } else {
                const sourceRect = item.sourceRect || {
                    x: 0,
                    y: 0,
                    width: item.image.naturalWidth,
                    height: item.image.naturalHeight
                };
                const scale = Math.min(
                    item.maxWidth / sourceRect.width,
                    item.maxHeight / sourceRect.height,
                    item.sourceRect ? Infinity : 1
                );
                const imageWidth = sourceRect.width * scale;
                const imageHeight = sourceRect.height * scale;
                const drawX = anchorX - imageWidth / 2;
                const drawY = currentY + (itemHeight - imageHeight) / 2;

                if (isDarkGarment && item.sourceRect) {
                    const tempCanvas = document.createElement("canvas");
                    tempCanvas.width = sourceRect.width;
                    tempCanvas.height = sourceRect.height;
                    const tempCtx = tempCanvas.getContext("2d");
                    tempCtx.drawImage(
                        item.image,
                        sourceRect.x,
                        sourceRect.y,
                        sourceRect.width,
                        sourceRect.height,
                        0,
                        0,
                        sourceRect.width,
                        sourceRect.height
                    );
                    tempCtx.globalCompositeOperation = "source-in";
                    tempCtx.fillStyle = "#F8FAFC";
                    tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                    context.drawImage(tempCanvas, drawX, drawY, imageWidth, imageHeight);
                } else {
                    context.drawImage(
                        item.image,
                        sourceRect.x,
                        sourceRect.y,
                        sourceRect.width,
                        sourceRect.height,
                        drawX,
                        drawY,
                        imageWidth,
                        imageHeight
                    );
                }
            }
            currentY += itemHeight + height * 0.008;
        }

        context.restore();

        context.globalCompositeOperation = "destination-in";
        context.drawImage(garment2dPreview, 0, 0, width, height);
        context.globalCompositeOperation = "source-over";

        outputContext.drawImage(customizationArtworkCanvas, 0, 0);
    };

    const update2DPreview = () => {
        if (!garment2dPreview) return;
        const garmentName = currentProductType === "hoodie" ? "hoodie" : "t-shirt";
        const direction = directions2D[current2DDirectionIndex];
        const nextSrc = `image/${garmentName}/${garmentName}_${direction}.png`;

        const filter = colorFiltersMap[currentColor] || "none";
        garment2dPreview.style.filter = filter;
        if (customization2DCanvas) customization2DCanvas.style.filter = "none";

        garment2dPreview.alt = `${currentProductType === "hoodie" ? "Pullover hoodie" : "Classic T-shirt"} ${direction.replace("-", " ")} view`;

        if (garment2dPreview.getAttribute("src") !== nextSrc) {
            garment2dPreview.onload = () => render2DCustomization();
            garment2dPreview.src = nextSrc;
        } else if (garment2dPreview.complete && garment2dPreview.naturalWidth) {
            render2DCustomization();
        }
    };

    const updatePriceDisplay = () => {
        const base = prices[currentProductType] || 350;
        const sizeAddon = sizePrices[currentSize] || 0;
        const colorAddon = colorPrices[currentColor] || 0;
        const textAddon = currentCustomization.text && currentCustomization.text.trim().length > 0 ? 50.00 : 0.00;
        const graphicAddon = currentCustomization.graphic ? 75.00 : 0.00;
        const total = base + sizeAddon + colorAddon + textAddon + graphicAddon;
        const formatCurrency = amount => `₱${amount.toFixed(2)}`;

        if (currentPriceElem) currentPriceElem.textContent = formatCurrency(total);
        if (basePriceElem) basePriceElem.textContent = formatCurrency(base);
        if (sizePriceElem) sizePriceElem.textContent = formatCurrency(sizeAddon);
        if (colorPriceElem) colorPriceElem.textContent = formatCurrency(colorAddon);
        if (textPriceElem) textPriceElem.textContent = formatCurrency(textAddon);
        if (graphicPriceElem) graphicPriceElem.textContent = formatCurrency(graphicAddon);
        if (totalPriceElem) totalPriceElem.textContent = formatCurrency(total);
        if (summaryPrice) summaryPrice.textContent = formatCurrency(total);
    };

    const syncUIWithCurrentView = () => {
        if (customTextInput && customTextInput.value !== currentCustomization.text) {
            customTextInput.value = currentCustomization.text;
        }
        updateTextCounter();

        if (overlayText) {
            overlayText.textContent = currentCustomization.text;
        }

        if (textPositionSelect && overlayText) {
            if (textPositionSelect.value !== (currentCustomization.position || "center")) {
                textPositionSelect.value = currentCustomization.position || "center";
            }
            currentCustomization.position = textPositionSelect.value;
            overlayText.style.order = currentCustomization.position === "top" ? "0"
                : currentCustomization.position === "bottom" ? "4"
                    : "2";
        }

        if (overlayGraphic) {
            if (currentCustomization.graphic && currentCustomization.graphicSrc) {
                overlayGraphic.style.display = "block";
                if (overlayGraphic.getAttribute("src") !== currentCustomization.graphicSrc) {
                    overlayGraphic.onload = () => render2DCustomization();
                    overlayGraphic.src = currentCustomization.graphicSrc;
                }
            } else {
                overlayGraphic.style.display = "none";
                overlayGraphic.removeAttribute("src");
            }
        }

        if (overlayCustomPicture) {
            const pictureSrc = currentCustomization.customPicture && currentCustomization.customPicture.src;
            if (pictureSrc) {
                overlayCustomPicture.style.display = "block";
                if (overlayCustomPicture.getAttribute("src") !== pictureSrc) {
                    overlayCustomPicture.crossOrigin = "anonymous";
                    overlayCustomPicture.onload = () => render2DCustomization();
                    overlayCustomPicture.src = pictureSrc;
                }
            } else {
                overlayCustomPicture.style.display = "none";
                overlayCustomPicture.removeAttribute("src");
            }
        }

        render2DCustomization();

        if (summaryText) {
            summaryText.textContent = !currentCustomization.text || currentCustomization.text.trim() === ""
                ? "None"
                : currentCustomization.text;
        }
        if (summaryGraphic) {
            const graphic = currentCustomization.graphic ? `Design ${currentCustomization.graphic.replace("design_", "")}` : "";
            const picture = currentCustomization.customPicture ? "Custom picture" : "";
            summaryGraphic.textContent = [graphic, picture].filter(Boolean).join(" + ") || "None";
        }
        if (summaryPosition) {
            summaryPosition.textContent = currentCustomization.position
                ? currentCustomization.position.charAt(0).toUpperCase() + currentCustomization.position.slice(1)
                : "Center";
        }
        if (summaryDrawing) {
            summaryDrawing.textContent = drawingCanvas && !isCanvasBlank(drawingCanvas) ? "Included" : "None";
        }
        if (removeCustomPictureBtn) {
            removeCustomPictureBtn.hidden = !currentCustomization.customPicture;
        }
    };

    const applyGarmentStyles = () => {
        const modelSrc = modelPaths[currentProductType] || modelPaths.tshirt;
        if (modelViewer) {
            modelViewer.setAttribute("src", modelSrc);
            modelViewer.style.filter = colorFiltersMap[currentColor] || "none";
        }
        update2DPreview();
        syncUIWithCurrentView();
    };

    const getDesignHistory = () => designHistory;

    const updateCartCount = () => {
        const badge = document.getElementById("cart-count") || (cartBtn ? cartBtn.querySelector("span") : null);
        if (badge) badge.textContent = getDesignHistory().length;
    };

    const catalogProducts = [
        { type: "tshirt", name: "Classic T-Shirt", price: 350, image: "image/product/2D_product_plain_white_tshirt.png" },
        { type: "hoodie", name: "Pullover Hoodie", price: 650, image: "image/product/2D_product_plain_white_hoodie.png" }
    ];

    let catalogType = "all";
    let activeSavedTab = "history";

    const catalogToolbar = document.createElement("div");
    catalogToolbar.className = "catalog-toolbar";
    catalogToolbar.innerHTML = `
        <div class="catalog-type-switch" aria-label="Garment type">
            <button type="button" data-catalog-type="all" class="active">All</button>
            <button type="button" data-catalog-type="tshirt">T-Shirt</button>
            <button type="button" data-catalog-type="hoodie">Hoodie</button>
        </div>
        <input type="search" id="catalog-search" placeholder="Search products by name" aria-label="Search products">
        <select id="catalog-price-filter" aria-label="Filter by price">
            <option value="all">All prices</option>
            <option value="under500">Under ₱500</option>
            <option value="500to700">₱500–₱700</option>
        </select>
        <button type="button" id="clear-catalog-filter" class="clear-filter-btn">Clear filters</button>
    `;
    const catalogGridContainer = document.querySelector(".catalog-grid-container");
    if (catalogGridContainer) catalogGridContainer.prepend(catalogToolbar);

    const productGrid = document.querySelector(".catalog-grid-container .product-grid");
    const catalogSearch = document.getElementById("catalog-search");
    const catalogPriceFilter = document.getElementById("catalog-price-filter");
    const clearCatalogFilter = document.getElementById("clear-catalog-filter");

    const openCustomization = (type) => {
        currentProductType = type === "hoodie" ? "hoodie" : "tshirt";
        catalogType = currentProductType;
        clearSaveStatus();
        catalogToolbar.querySelectorAll("[data-catalog-type]").forEach(button => {
            button.classList.toggle("active", button.dataset.catalogType === currentProductType);
        });
        if (catalogView) catalogView.classList.add("studio-hidden");
        if (customizationStudio) customizationStudio.classList.remove("studio-hidden");
        const garmentSwitch = document.getElementById("garment-switch-btn");
        if (garmentSwitch) garmentSwitch.textContent = currentProductType === "hoodie" ? "Switch to T-Shirt" : "Switch to Hoodie";
        if (summaryApparel) summaryApparel.textContent = currentProductType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt";
        applyGarmentStyles();
        updatePriceDisplay();
    };

    const productModal = document.createElement("div");
    productModal.id = "product-detail-modal";
    productModal.className = "modal-hidden";
    productModal.innerHTML = `<div class="product-detail-card" role="dialog" aria-modal="true">
        <button type="button" id="close-product-detail" aria-label="Close product details">×</button>
        <div id="product-detail-content"></div>
    </div>`;
    document.body.appendChild(productModal);

    const openProductDetails = (type) => {
        const product = catalogProducts.find(item => item.type === type);
        if (!product) return;
        document.getElementById("product-detail-content").innerHTML = `
            <img src="${product.image}" alt="${product.name}">
            <h2>${product.name}</h2>
            <p class="product-detail-price">₱${product.price.toFixed(2)}</p>
            <button type="button" id="detail-customize-btn" class="select-product-btn" data-type="${product.type}">Customize</button>`;
        productModal.classList.remove("modal-hidden");
        document.getElementById("detail-customize-btn").addEventListener("click", () => {
            productModal.classList.add("modal-hidden");
            openCustomization(type);
        });
    };

    document.getElementById("close-product-detail").addEventListener("click", () => productModal.classList.add("modal-hidden"));
    productModal.addEventListener("click", event => {
        if (event.target === productModal) productModal.classList.add("modal-hidden");
    });

    const renderCatalog = () => {
        if (!productGrid) return;
        const query = catalogSearch ? catalogSearch.value.trim().toLowerCase() : "";
        const priceFilter = catalogPriceFilter ? catalogPriceFilter.value : "all";
        let visibleCount = 0;

        productGrid.querySelectorAll(".product-card").forEach(card => {
            const type = card.dataset.product || card.getAttribute("data-type");
            const product = catalogProducts.find(item => item.type === type);
            if (!product) {
                card.hidden = true;
                return;
            }

            const nameMatches = !query || product.name.toLowerCase().includes(query);
            const priceMatches = priceFilter === "all"
                || (priceFilter === "under500" && product.price < 500)
                || (priceFilter === "500to700" && product.price >= 500 && product.price <= 700);
            const typeMatches = catalogType === "all" || type === catalogType;
            const visible = typeMatches && nameMatches && priceMatches;
            card.hidden = !visible;
            if (visible) visibleCount++;

            if (!card.querySelector(".view-product-btn")) {
                const viewButton = document.createElement("button");
                viewButton.type = "button";
                viewButton.className = "view-product-btn";
                viewButton.dataset.type = type;
                viewButton.textContent = "View";
                const customizeButton = card.querySelector(".select-product-btn");
                if (customizeButton && card.querySelector(".product-info")) {
                    card.querySelector(".product-info").insertBefore(viewButton, customizeButton);
                }
            }
        });

        let emptyMessage = productGrid.querySelector(".catalog-empty");
        if (visibleCount === 0) {
            if (!emptyMessage) {
                emptyMessage = document.createElement("p");
                emptyMessage.className = "catalog-empty";
                productGrid.appendChild(emptyMessage);
            }
            emptyMessage.textContent = "No products found";
            emptyMessage.hidden = false;
        } else if (emptyMessage) {
            emptyMessage.hidden = true;
        }

        productGrid.querySelectorAll(".view-product-btn").forEach(btn => {
            if (btn.dataset.bound !== "true") {
                btn.dataset.bound = "true";
                btn.addEventListener("click", () => openProductDetails(btn.dataset.type));
            }
        });
    };

    catalogToolbar.querySelectorAll("[data-catalog-type]").forEach(button => {
        button.addEventListener("click", () => {
            catalogType = button.dataset.catalogType;
            catalogToolbar.querySelectorAll("[data-catalog-type]").forEach(item => item.classList.toggle("active", item === button));
            renderCatalog();
        });
    });
    if (catalogSearch) catalogSearch.addEventListener("input", renderCatalog);
    if (catalogPriceFilter) catalogPriceFilter.addEventListener("change", renderCatalog);
    if (clearCatalogFilter) {
        clearCatalogFilter.addEventListener("click", () => {
            catalogType = "all";
            if (catalogSearch) catalogSearch.value = "";
            if (catalogPriceFilter) catalogPriceFilter.value = "all";
            catalogToolbar.querySelectorAll("[data-catalog-type]").forEach(item => {
                item.classList.toggle("active", item.dataset.catalogType === "all");
            });
            renderCatalog();
        });
    }
    renderCatalog();

    const previewHeader = document.getElementById("preview-header");
    if (previewHeader) {
        const garmentSwitch = document.createElement("button");
        garmentSwitch.type = "button";
        garmentSwitch.id = "garment-switch-btn";
        garmentSwitch.textContent = currentProductType === "hoodie" ? "Switch to T-Shirt" : "Switch to Hoodie";
        garmentSwitch.addEventListener("click", () => openCustomization(currentProductType === "hoodie" ? "tshirt" : "hoodie"));
        previewHeader.appendChild(garmentSwitch);
    }

    const renderSavedDesigns = () => {
        if (!savedList) return;
        let designs = getDesignHistory();
        if (activeSavedTab === "favorites") designs = designs.filter(design => design.favorite);

        if (designs.length === 0) {
            savedList.innerHTML = activeSavedTab === "favorites"
                ? "<p>No favorite designs yet.</p>"
                : "<p>No design history yet.</p>";
            return;
        }

        const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            "\"": "&quot;",
            "'": "&#39;"
        })[character]);
        savedList.innerHTML = designs.map((d) => {
            const designName = d.productType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt";
            const favoriteAction = d.favorite
                ? `Remove ${designName} from favorites`
                : `Add ${designName} to favorites`;
            return `
            <div class="saved-item" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #ddd; padding-bottom:8px;">
                <div>
                    <strong>${designName}</strong>
                    <p style="margin:4px 0; font-size:14px;">Size: ${escapeHtml(d.size)} | Color: ${escapeHtml(d.color)} | <strong>${escapeHtml(d.price || d.totalPrice || "")}</strong></p>
                    ${d.createdAt ? `<small>${escapeHtml(new Date(d.createdAt).toLocaleString())}</small>` : ""}
                </div>
                <div class="saved-item-actions">
                    <button type="button" class="favorite-btn" data-id="${escapeHtml(d.id)}" title="${favoriteAction}" aria-label="${favoriteAction}" aria-pressed="${d.favorite ? "true" : "false"}">${d.favorite ? "♥" : "♡"}</button>
                    <button type="button" class="saved-open-btn" data-id="${escapeHtml(d.id)}" style="margin-right:4px; padding:4px 8px; cursor:pointer;">Open</button>
                    <button type="button" class="saved-delete-btn" data-id="${escapeHtml(d.id)}" style="padding:4px 8px; background:#A12A22; color:white; border:none; border-radius:4px; cursor:pointer;">Delete</button>
                </div>
            </div>
        `; }).join("");

        savedList.querySelectorAll(".saved-open-btn").forEach(btn => {
            btn.addEventListener("click", () => openSavedDesign(btn.dataset.id));
        });

        savedList.querySelectorAll(".favorite-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                const target = getDesignHistory().find(item => item.id === btn.dataset.id);
                if (!target) return;
                try {
                    const result = await requestApi(`/api/designs/${encodeURIComponent(target.id)}/favorite`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ favorite: !target.favorite })
                    });
                    target.favorite = result.favorite;
                    renderSavedDesigns();
                } catch (error) {
                    showToast(error.message);
                }
            });
        });

        savedList.querySelectorAll(".saved-delete-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                try {
                    await requestApi(`/api/designs/${encodeURIComponent(btn.dataset.id)}`, { method: "DELETE" });
                    designHistory = designHistory.filter(item => item.id !== btn.dataset.id);
                    updateCartCount();
                    renderSavedDesigns();
                } catch (error) {
                    showToast(error.message);
                }
            });
        });
    };

    if (!savedPanel) {
        savedPanel = document.createElement("div");
        savedPanel.id = "saved-panel";
        savedPanel.className = "studio-hidden";
        savedPanel.innerHTML = `
            <div class="saved-panel-card">
                <div class="saved-panel-header">
                    <h3>My Saved Designs</h3>
                    <button type="button" id="close-saved" aria-label="Close saved designs">&times;</button>
                </div>
                <div class="saved-tabs">
                    <button type="button" data-saved-tab="history" class="active">History</button>
                    <button type="button" data-saved-tab="favorites">Favorites</button>
                </div>
                <div id="saved-list"></div>
            </div>`;
        document.body.appendChild(savedPanel);
        savedList = document.getElementById("saved-list");
        closeSavedBtn = document.getElementById("close-saved");
        closeSavedBtn.addEventListener("click", () => savedPanel.classList.add("studio-hidden"));
        savedPanel.querySelectorAll("[data-saved-tab]").forEach(tab => {
            tab.addEventListener("click", () => {
                activeSavedTab = tab.dataset.savedTab;
                savedPanel.querySelectorAll("[data-saved-tab]").forEach(item => item.classList.toggle("active", item === tab));
                openSavedPanel(activeSavedTab);
            });
        });
    }

    const openSavedDesign = (indexOrId) => {
        const designs = getDesignHistory();
        const state = typeof indexOrId === "string"
            ? designs.find(design => design.id === indexOrId)
            : designs[indexOrId];
        if (!state) return;

        clearSaveStatus();
        currentProductType = state.productType === "hoodie" ? "hoodie" : "tshirt";
        currentSize = state.size || "S";
        currentColor = state.color || "white";
        currentCustomization = {
            text: "",
            position: "center",
            graphic: "",
            graphicSrc: "",
            customPicture: null,
            ...(state.customization || {})
        };

        setSelection(sizeButtons, Array.from(sizeButtons).find(button => button.dataset.size === currentSize));
        setSelection(colorButtons, Array.from(colorButtons).find(button => button.dataset.color === currentColor));
        setSelection(graphicButtons, Array.from(graphicButtons).find(button => button.dataset.graphic === currentCustomization.graphic));

        if (summaryApparel) summaryApparel.textContent = currentProductType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt";
        if (summarySize) summarySize.textContent = currentSize;
        if (summaryColor) {
            summaryColor.textContent = currentColor.charAt(0).toUpperCase() + currentColor.slice(1);
        }

        const savedDrawing = state.drawingData || state.drawingDataUrl;
        if (drawingCanvas && drawingCtx) {
            drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
            drawingHistory = [];
            if (savedDrawing) {
                const img = new Image();
                img.onload = () => {
                    drawingCtx.drawImage(img, 0, 0);
                    saveDrawingState();
                    syncDrawingToOverlay();
                };
                img.src = savedDrawing;
            } else {
                saveDrawingState();
                syncDrawingToOverlay();
            }
        }

        if (catalogView) catalogView.classList.add("studio-hidden");
        if (customizationStudio) customizationStudio.classList.remove("studio-hidden");
        if (savedPanel) savedPanel.classList.add("studio-hidden");

        applyGarmentStyles();
        updatePriceDisplay();
        showToast("Design loaded.");
    };

    const configurationSection = document.getElementById("configuration");
    if (configurationSection) {
        const summary = document.createElement("div");
        summary.id = "design-summary";
        summary.innerHTML = `
            <h4>Design Summary</h4>
            <dl>
                <div><dt>Garment</dt><dd id="summary-apparel">Classic T-Shirt</dd></div>
                <div><dt>Size</dt><dd id="summary-size">S</dd></div>
                <div><dt>Color</dt><dd id="summary-color">White</dd></div>
                <div><dt>Text</dt><dd id="summary-text">None</dd></div>
                <div><dt>Text position</dt><dd id="summary-position">Center</dd></div>
                <div><dt>Graphic/Picture</dt><dd id="summary-graphic">None</dd></div>
                <div><dt>Drawing</dt><dd id="summary-drawing">None</dd></div>
                <div><dt>Total price</dt><dd id="summary-price">₱350.00</dd></div>
            </dl>`;
        configurationSection.prepend(summary);

        const exportButton = document.createElement("button");
        exportButton.type = "button";
        exportButton.id = "export-design";
        exportButton.textContent = "Export Design (JSON)";
        configurationSection.appendChild(exportButton);

        exportButton.addEventListener("click", () => {
            const summaryData = buildDesignSummary();
            const blob = new Blob([JSON.stringify(summaryData, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `threadcraft-design-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        });
    }

    summaryApparel = document.getElementById("summary-apparel");
    summarySize = document.getElementById("summary-size");
    summaryColor = document.getElementById("summary-color");
    summaryText = document.getElementById("summary-text");
    summaryGraphic = document.getElementById("summary-graphic");
    summaryPrice = document.getElementById("summary-price");
    summaryPosition = document.getElementById("summary-position");
    summaryDrawing = document.getElementById("summary-drawing");

    const buildDesignSummary = () => ({
        garmentType: currentProductType,
        garmentName: currentProductType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt",
        size: currentSize,
        color: currentColor,
        text: currentCustomization.text || "",
        textPosition: currentCustomization.position || "center",
        graphic: currentCustomization.graphic || "",
        picture: currentCustomization.customPicture ? currentCustomization.customPicture.src : "",
        drawing: drawingCanvas && !isCanvasBlank(drawingCanvas) ? drawingCanvas.toDataURL("image/png") : "",
        patternStyle: "",
        totalPrice: totalPriceElem ? totalPriceElem.textContent : `₱${(prices[currentProductType] || 350).toFixed(2)}`
    });

    const showToast = (message) => {
        let toast = document.getElementById("toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "toast";
            document.body.appendChild(toast);
        }
        toast.style.cssText = "position:fixed; bottom:30px; right:30px; background:#A9432C; color:#FDFBF7; padding:14px 24px; border-radius:8px; z-index:9999; font-weight:600; font-size:15px; box-shadow:0 6px 16px rgba(0,0,0,0.2); transition:opacity 0.3s ease;";
        toast.textContent = message;
        toast.style.display = "block";
        toast.style.opacity = "1";
        setTimeout(() => {
            toast.style.opacity = "0";
            setTimeout(() => { toast.style.display = "none"; }, 300);
        }, 3500);
    };

    const setCustomPictureError = (message) => {
        if (customPictureError) customPictureError.textContent = message;
    };

    const uploadCustomPicture = (file) => new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        const formData = new FormData();
        formData.append("picture", file, file.name);
        request.open("POST", appUrl("/api/images"));
        request.withCredentials = true;
        request.upload.addEventListener("progress", (event) => {
            if (!event.lengthComputable) return;
            const percent = Math.round((event.loaded / event.total) * 100);
            if (customPictureProgressBar) customPictureProgressBar.value = percent;
            if (customPictureProgressLabel) customPictureProgressLabel.textContent = `Uploading ${percent}%`;
        });
        request.addEventListener("load", () => {
            let result = {};
            try {
                result = JSON.parse(request.responseText);
            } catch {
                reject(new Error("Unable to upload this image right now."));
                return;
            }
            if (!result || typeof result !== "object" || request.status !== 201 || typeof result.url !== "string") {
                reject(new Error(result && result.error || "Unable to upload this image right now."));
                return;
            }
            resolve(result);
        });
        request.addEventListener("error", () => reject(new Error("Unable to connect to the server.")));
        request.addEventListener("abort", () => reject(new Error("The image upload was cancelled.")));
        request.send(formData);
    });

    if (uploadCustomPictureBtn && customPictureInput) {
        uploadCustomPictureBtn.addEventListener("click", () => customPictureInput.click());
        customPictureInput.addEventListener("change", async () => {
            const file = customPictureInput.files && customPictureInput.files[0];
            customPictureInput.value = "";
            if (!file) return;

            setCustomPictureError("");
            if (customPictureNotice) customPictureNotice.textContent = "";
            if (customPictureProgress) customPictureProgress.hidden = true;
            uploadCustomPictureBtn.disabled = true;
            if (removeCustomPictureBtn) removeCustomPictureBtn.disabled = true;

            try {
                if (customPictureProgress) customPictureProgress.hidden = false;
                if (customPictureProgressBar) customPictureProgressBar.value = 0;
                if (customPictureProgressLabel) customPictureProgressLabel.textContent = "Uploading picture";
                const uploadedPicture = await uploadCustomPicture(file);
                currentCustomization.customPicture = { src: uploadedPicture.url };
                syncUIWithCurrentView();
                if (customPictureNotice) customPictureNotice.textContent = "This picture is private to your account.";
                if (customPictureProgressBar) customPictureProgressBar.value = 100;
                if (customPictureProgressLabel) customPictureProgressLabel.textContent = "Upload complete";
            } catch (error) {
                setCustomPictureError(error.message || "Unable to upload this image.");
                if (customPictureProgress) customPictureProgress.hidden = true;
            } finally {
                uploadCustomPictureBtn.disabled = false;
                if (removeCustomPictureBtn) removeCustomPictureBtn.disabled = false;
            }
        });
    }

    if (removeCustomPictureBtn) {
        removeCustomPictureBtn.addEventListener("click", () => {
            currentCustomization.customPicture = null;
            if (customPictureProgress) customPictureProgress.hidden = true;
            setCustomPictureError("");
            if (customPictureNotice) customPictureNotice.textContent = "";
            syncUIWithCurrentView();
        });
    }

    selectButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const type = btn.getAttribute("data-type") || btn.dataset.product || "tshirt";
            openCustomization(type);
        });
    });

    sizeButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            const targetBtn = e.currentTarget;
            currentSize = targetBtn.getAttribute("data-size") || "S";
            setSelection(sizeButtons, targetBtn);
            if (summarySize) summarySize.textContent = currentSize;
            updatePriceDisplay();
        });
    });

    colorButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            setSelection(colorButtons, btn);
            currentColor = btn.getAttribute("data-color") || "white";
            if (summaryColor) {
                summaryColor.textContent = btn.textContent.trim()
                    || (currentColor.charAt(0).toUpperCase() + currentColor.slice(1));
            }
            applyGarmentStyles();
            updatePriceDisplay();
        });
    });

    if (customTextInput) {
        customTextInput.addEventListener("input", (e) => {
            currentCustomization.text = e.target.value;
            updateTextCounter();
            syncUIWithCurrentView();
            updatePriceDisplay();
        });
    }

    if (textPositionSelect) {
        textPositionSelect.addEventListener("change", (e) => {
            currentCustomization.position = e.target.value || "center";
            syncUIWithCurrentView();
        });
    }

    graphicButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const graphicType = btn.getAttribute("data-graphic");
            if (!graphicType) return;
            const imgElem = btn.querySelector("img");
            const path = btn.dataset.graphicSrc || (imgElem ? imgElem.getAttribute("src") : "");

            currentCustomization.graphic = graphicType;
            currentCustomization.graphicSrc = path;

            setSelection(graphicButtons, btn);

            syncUIWithCurrentView();
            updatePriceDisplay();
        });
    });

    if (removeGraphicBtn) {
        removeGraphicBtn.addEventListener("click", () => {
            currentCustomization.graphic = "";
            currentCustomization.graphicSrc = "";
            setSelection(graphicButtons, null);
            syncUIWithCurrentView();
            updatePriceDisplay();
        });
    }

    const setPreviewMode = (use3D) => {
        is3DView = use3D;
        if (modelViewer) modelViewer.hidden = !use3D;
        if (garment2dPreview) garment2dPreview.hidden = use3D;
        if (customization2DCanvas) customization2DCanvas.hidden = use3D;
        if (overlayContainer) overlayContainer.hidden = !use3D;

        if (view2dBtn) {
            view2dBtn.classList.toggle("active", !use3D);
            view2dBtn.setAttribute("aria-pressed", String(!use3D));
        }
        if (view3dBtn) {
            view3dBtn.classList.toggle("active", use3D);
            view3dBtn.setAttribute("aria-pressed", String(use3D));
        }

        if (rotateBtn) {
            rotateBtn.disabled = false;
            rotateBtn.title = use3D ? "Toggle Auto-Rotate" : "Rotate 2D view clockwise";
            rotateBtn.setAttribute("aria-label", use3D ? "Toggle auto-rotate" : "Rotate 2D view clockwise");
            if (use3D && modelViewer) {
                rotateBtn.setAttribute("aria-pressed", String(modelViewer.hasAttribute("auto-rotate")));
            } else {
                rotateBtn.removeAttribute("aria-pressed");
            }
        }

        if (previewHint) {
            previewHint.textContent = use3D
                ? "Drag the garment or use the arrow keys. Use Rotate to toggle auto-rotation."
                : "Use Rotate or the left/right arrow keys to cycle through all 8 angles.";
        }

        if (!use3D) {
            update2DPreview();
        }
        syncUIWithCurrentView();
    };

    const rotate2DPreview = (steps) => {
        current2DDirectionIndex = (current2DDirectionIndex + steps + directions2D.length) % directions2D.length;
        update2DPreview();
        syncUIWithCurrentView();
    };

    const rotatePreview = (horizontal, vertical) => {
        if (!is3DView || !modelViewer) return;
        const orbit = typeof modelViewer.getCameraOrbit === "function"
            ? modelViewer.getCameraOrbit()
            : { theta: 0, phi: Math.PI / 2, radius: 1.7 };
        const theta = Number.isFinite(orbit.theta) ? orbit.theta : 0;
        const phi = Number.isFinite(orbit.phi) ? orbit.phi : Math.PI / 2;
        const radius = Number.isFinite(orbit.radius) ? orbit.radius : 1.7;
        const nextPhi = Math.max(0.1, Math.min(Math.PI - 0.1, phi + vertical));
        modelViewer.setAttribute("camera-orbit", `${theta + horizontal}rad ${nextPhi}rad ${radius}m`);
        modelViewer.removeAttribute("auto-rotate");
        if (rotateBtn) rotateBtn.setAttribute("aria-pressed", "false");
    };

    if (view2dBtn) view2dBtn.addEventListener("click", () => setPreviewMode(false));
    if (view3dBtn) view3dBtn.addEventListener("click", () => setPreviewMode(true));

    if (garmentContainer) {
        garmentContainer.tabIndex = 0;
        garmentContainer.setAttribute("aria-label", "Garment preview. Use arrow keys to rotate.");
        garmentContainer.addEventListener("keydown", event => {
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
            event.preventDefault();
            if (!is3DView) {
                if (event.key === "ArrowLeft") rotate2DPreview(-1);
                if (event.key === "ArrowRight") rotate2DPreview(1);
                return;
            }
            const turn = Math.PI / 12;
            if (event.key === "ArrowLeft") rotatePreview(-turn, 0);
            if (event.key === "ArrowRight") rotatePreview(turn, 0);
            if (event.key === "ArrowUp") rotatePreview(0, -turn);
            if (event.key === "ArrowDown") rotatePreview(0, turn);
        });
    }

    if (rotateBtn && modelViewer) {
        rotateBtn.setAttribute("aria-pressed", String(modelViewer.hasAttribute("auto-rotate")));
        rotateBtn.addEventListener("click", () => {
            if (!is3DView) {
                rotate2DPreview(1);
                return;
            }
            const isAutoRotating = modelViewer.hasAttribute("auto-rotate");
            if (isAutoRotating) {
                modelViewer.removeAttribute("auto-rotate");
                rotateBtn.setAttribute("aria-pressed", "false");
                showToast("Auto-rotate disabled. Drag to rotate manually.");
            } else {
                modelViewer.setAttribute("auto-rotate", "");
                rotateBtn.setAttribute("aria-pressed", "true");
                showToast("Auto-rotate enabled.");
            }
        });
    }

    if (backButton) {
        backButton.addEventListener("click", () => {
            clearSaveStatus();
            if (customizationStudio) customizationStudio.classList.add("studio-hidden");
            if (catalogView) catalogView.classList.remove("studio-hidden");
            renderCatalog();
        });
    }

    const openSavedPanel = async (tab = activeSavedTab) => {
        if (!savedPanel) return;
        activeSavedTab = tab;
        savedPanel.querySelectorAll("[data-saved-tab]").forEach(item => {
            item.classList.toggle("active", item.dataset.savedTab === activeSavedTab);
        });
        try {
            const result = await requestApi(`/api/designs?tab=${encodeURIComponent(activeSavedTab)}`);
            designHistory = result.designs;
            updateCartCount();
            renderSavedDesigns();
            savedPanel.classList.remove("studio-hidden");
        } catch (error) {
            showToast(error.message);
        }
    };

    if (saveDesignBtn) {
        saveDesignBtn.addEventListener("click", async () => {
            const summary = buildDesignSummary();
            const drawingData = drawingCanvas && !isCanvasBlank(drawingCanvas)
                ? drawingCanvas.toDataURL("image/png")
                : "";

            const design = {
                productType: currentProductType,
                size: currentSize,
                color: currentColor,
                price: summary.totalPrice,
                totalPrice: summary.totalPrice,
                customization: { ...currentCustomization },
                drawingData,
                drawingDataUrl: drawingData
            };

            try {
                const result = await requestApi("/api/designs", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(design)
                });
                designHistory.unshift(result.design);
                updateCartCount();
                if (saveStatusElem) {
                    saveStatusElem.textContent = "Saved to your account.";
                    saveStatusElem.setAttribute("data-state", "saved");
                }
                showToast("Design saved to your account.");
            } catch (error) {
                if (saveStatusElem) saveStatusElem.textContent = error.message;
                showToast(error.message);
            }
        });
    }

    if (loadDesignBtn) {
        loadDesignBtn.addEventListener("click", () => openSavedPanel("history"));
    }

    if (cartBtn) {
        cartBtn.addEventListener("click", () => openSavedPanel("history"));
    }

    if (closeSavedBtn && savedPanel) {
        closeSavedBtn.addEventListener("click", () => savedPanel.classList.add("studio-hidden"));
    }

    if (resetDesignBtn) {
        resetDesignBtn.addEventListener("click", () => {
            currentSize = "S";
            currentColor = "white";
            currentCustomization = { text: "", position: "center", graphic: "", graphicSrc: "", customPicture: null };

            setSelection(sizeButtons, Array.from(sizeButtons).find(button => button.dataset.size === "S"));
            setSelection(colorButtons, Array.from(colorButtons).find(button => button.dataset.color === "white"));
            setSelection(graphicButtons, null);

            if (summaryApparel) {
                summaryApparel.textContent = currentProductType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt";
            }
            if (summarySize) summarySize.textContent = "S";
            if (summaryColor) summaryColor.textContent = "White";
            if (customPictureProgress) customPictureProgress.hidden = true;
            setCustomPictureError("");
            if (customPictureNotice) customPictureNotice.textContent = "";

            if (drawingCanvas && drawingCtx) {
                drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
                drawingHistory = [];
                saveDrawingState();
                syncDrawingToOverlay();
            }

            clearSaveStatus();
            applyGarmentStyles();
            updatePriceDisplay();
            showToast("Design reset.");
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            try {
                await requestApi("/api/logout", { method: "POST" });
                window.location.replace(appUrl("index.php"));
            } catch (error) {
                showToast(error.message);
            }
        });
    }

    setPreviewMode(true);
    updateCartCount();
    applyGarmentStyles();
    updatePriceDisplay();

    if (currentUser) {
        try {
            const result = await requestApi("/api/designs");
            designHistory = result.designs;
            updateCartCount();
        } catch (error) {
            if (saveStatusElem) saveStatusElem.textContent = error.message;
        }
    }

    if (isCustomerPage) {
        window.addEventListener("pageshow", async event => {
            if (!event.persisted) return;
            try {
                await requestApi("/api/me");
            } catch (error) {
                if (saveStatusElem) saveStatusElem.textContent = error.message;
            }
        });
    }
});