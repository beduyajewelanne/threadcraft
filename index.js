document.addEventListener("DOMContentLoaded", async () => {
    const isCustomerPage = document.body.classList.contains("customer-page");
    let currentUser = null;
    try {
        currentUser = JSON.parse(localStorage.getItem("threadcraft_current_user"));
    } catch {
        localStorage.removeItem("threadcraft_current_user");
    }

    if (isCustomerPage) {
        try {
            const response = await fetch("/api/me");
            if (!response.ok) {
                localStorage.removeItem("threadcraft_current_user");
                window.location.href = "index.html";
                return;
            }
            currentUser = await response.json();
            localStorage.setItem("threadcraft_current_user", JSON.stringify(currentUser));
        } catch {
            window.location.href = "index.html";
            return;
        }
    }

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
    const sizeButtons = document.querySelectorAll(".size-card-btn");
    const colorButtons = document.querySelectorAll(".color-option");
    const customTextInput = document.getElementById("custom-text");
    const textPositionSelect = document.getElementById("text-position");
    const graphicButtons = document.querySelectorAll(".graphic-option");
    const removeGraphicBtn = document.getElementById("remove-graphic");

    const drawingCanvas = document.getElementById("drawing-canvas");
    const drawingCtx = drawingCanvas ? drawingCanvas.getContext("2d") : null;
    const brushSizeInput = document.getElementById("brush-size");
    const clearDrawingBtn = document.getElementById("clear-drawing");
    const undoDrawingBtn = document.getElementById("undo-drawing");

    let overlayContainer = document.getElementById("model-overlay-container");
    if (!overlayContainer && garmentContainer) {
        garmentContainer.style.position = "relative";
        overlayContainer = document.createElement("div");
        overlayContainer.id = "model-overlay-container";
        overlayContainer.style.cssText = "position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:180px; height:240px; pointer-events:none; display:flex; flex-direction:column; justify-content:center; align-items:center; z-index:10; text-align:center;";
        
        overlayContainer.innerHTML = `
            <div id="overlay-text" style="position:absolute; width:100%; font-weight:bold; font-size:16px; color:#1E232A; text-shadow:0 1px 2px rgba(255,255,255,0.9); word-break:break-all; top:50%; transform:translateY(-50%); transition: top 0.2s ease;"></div>
            <img id="overlay-graphic" src="" style="max-width:90px; max-height:90px; object-fit:contain; display:none; position:absolute; top:40%; transform:translateY(-50%);" />
            <img id="overlay-custom-picture" src="" alt="Your custom picture" style="max-width:90px; max-height:90px; object-fit:contain; display:none; position:absolute; top:50%; transform:translateY(-50%);" />
            <img id="overlay-drawing" src="" style="max-width:90px; max-height:90px; object-fit:contain; display:none; position:absolute; top:65%; transform:translateY(-50%);" />
        `;
        garmentContainer.appendChild(overlayContainer);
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

    const designsKey = currentUser ? `threadcraft_designs_${currentUser.email}` : "threadcraft_guest_cart";

    let drawingHistory = [];
    let isDrawing = false;

    const saveDrawingState = () => {
        if (!drawingCanvas || !drawingCtx) return;
        if (drawingHistory.length > 20) drawingHistory.shift();
        drawingHistory.push(drawingCtx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height));
    };

    const syncDrawingToOverlay = () => {
        if (!drawingCanvas || !overlayDrawing) return;
        const dataURL = drawingCanvas.toDataURL("image/png");
        const isEmpty = isCanvasBlank(drawingCanvas);
        if (isEmpty) {
            overlayDrawing.style.display = "none";
            overlayDrawing.src = "";
        } else {
            overlayDrawing.style.display = "block";
            overlayDrawing.src = dataURL;
        }
    };

    const isCanvasBlank = (canvas) => {
        const blank = document.createElement('canvas');
        blank.width = canvas.width;
        blank.height = canvas.height;
        return canvas.toDataURL() === blank.toDataURL();
    };

    if (drawingCanvas && drawingCtx) {
        drawingCanvas.width = 350;
        drawingCanvas.height = 200;
        drawingCtx.lineCap = "round";
        drawingCtx.lineJoin = "round";
        saveDrawingState();

        const getPos = (e) => {
            const rect = drawingCanvas.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            return {
                x: clientX - rect.left,
                y: clientY - rect.top
            };
        };

        const startDraw = (e) => {
            isDrawing = true;
            const pos = getPos(e);
            drawingCtx.beginPath();
            drawingCtx.moveTo(pos.x, pos.y);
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

        drawingCanvas.addEventListener("mousedown", startDraw);
        drawingCanvas.addEventListener("mousemove", draw);
        drawingCanvas.addEventListener("mouseup", stopDraw);
        drawingCanvas.addEventListener("mouseleave", stopDraw);

        drawingCanvas.addEventListener("touchstart", startDraw, { passive: false });
        drawingCanvas.addEventListener("touchmove", draw, { passive: false });
        drawingCanvas.addEventListener("touchend", stopDraw);

        if (clearDrawingBtn) {
            clearDrawingBtn.addEventListener("click", () => {
                drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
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

    const prices = { tshirt: 350.00, hoodie: 650.00 };
    const sizePrices = { S: 0.00, M: 15.00, L: 25.00, XL: 30.00, "2XL": 50.00 };
    const colorPrices = { white: 0.00, black: 0.00, red: 15.00, blue: 15.00, green: 15.00, yellow: 20.00, purple: 20.00 };

    const modelPaths = {
        tshirt: "3d model t-shirt/base_basic_shaded.glb",
        hoodie: "3d model hoodie/base_basic_shaded.glb"
    };

    let currentProductType = 'tshirt';
    let currentSize = 'S';
    let currentColor = 'white';
    let currentCustomization = { text: '', position: 'center', graphic: '', graphicSrc: '', customPicture: null };

    const updatePriceDisplay = () => {
        const base = prices[currentProductType] || 350;
        const sizeAddon = sizePrices[currentSize] || 0;
        const colorAddon = colorPrices[currentColor] || 0;
        
        let textAddon = currentCustomization.text && currentCustomization.text.trim().length > 0 ? 50.00 : 0.00;
        let graphicAddon = currentCustomization.graphic ? 75.00 : 0.00;

        const total = base + sizeAddon + colorAddon + textAddon + graphicAddon;

        if (currentPriceElem) currentPriceElem.textContent = `₱${total.toFixed(2)}`;
        if (basePriceElem) basePriceElem.textContent = `₱${base.toFixed(2)}`;
        if (sizePriceElem) sizePriceElem.textContent = `₱${sizeAddon.toFixed(2)}`;
        if (colorPriceElem) colorPriceElem.textContent = `₱${colorAddon.toFixed(2)}`;
        if (textPriceElem) textPriceElem.textContent = `₱${textAddon.toFixed(2)}`;
        if (graphicPriceElem) graphicPriceElem.textContent = `₱${graphicPriceElem.textContent = `₱${graphicAddon.toFixed(2)}`}`;
        if (totalPriceElem) totalPriceElem.textContent = `₱${total.toFixed(2)}`;
        if (summaryPrice) summaryPrice.textContent = `₱${total.toFixed(2)}`;
    };

    const applyGarmentStyles = () => {
    if (modelViewer) {
        const modelSrc = modelPaths[currentProductType] || modelPaths['tshirt'];
        modelViewer.setAttribute("src", modelSrc);

        const colorFiltersMap = {
            white: "brightness(1) saturate(1)",
            black: "brightness(0.25) grayscale(100%)",
            red: "brightness(0.25) sepia(1) hue-rotate(310deg) saturate(7)",
            blue: "brightness(0.25) sepia(1) hue-rotate(170deg) saturate(6)",
            green: "brightness(0.25) sepia(1) hue-rotate(75deg) saturate(6)",
            yellow: "brightness(0.25) sepia(1) hue-rotate(10deg) saturate(7)",
            purple: "brightness(0.25) sepia(1) hue-rotate(240deg) saturate(6)"
        };

        modelViewer.style.filter = colorFiltersMap[currentColor] || "none";
    }

    syncUIWithCurrentView();
};

    const syncUIWithCurrentView = () => {
        if (customTextInput) customTextInput.value = currentCustomization.text;
        
        if (overlayText) {
            overlayText.textContent = currentCustomization.text;
        }

        if (textPositionSelect && overlayText) {
            if (textPositionSelect.value !== currentCustomization.position) {
                textPositionSelect.value = currentCustomization.position || "center";
            }
            currentCustomization.position = textPositionSelect.value;
            if (currentCustomization.position === 'top') {
                overlayText.style.top = "20%";
            } else if (currentCustomization.position === 'bottom') {
                overlayText.style.top = "80%";
            } else {
                overlayText.style.top = "50%";
            }
        }

        if (overlayGraphic) {
            if (currentCustomization.graphic && currentCustomization.graphicSrc) {
                overlayGraphic.style.display = "block";
                overlayGraphic.src = currentCustomization.graphicSrc;
            } else {
                overlayGraphic.style.display = "none";
                overlayGraphic.src = "";
            }
        }

        if (overlayCustomPicture) {
            const pictureSrc = currentCustomization.customPicture && currentCustomization.customPicture.src;
            overlayCustomPicture.style.display = pictureSrc ? "block" : "none";
            overlayCustomPicture.src = pictureSrc || "";
        }

        if (summaryText) summaryText.textContent = !currentCustomization.text || currentCustomization.text.trim() === "" ? "None" : currentCustomization.text;
        if (summaryGraphic) {
            const graphic = currentCustomization.graphic ? `Design ${currentCustomization.graphic.replace('design_', '')}` : "";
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

    const getSavedDesigns = () => {
        try {
            return JSON.parse(localStorage.getItem(designsKey)) || [];
        } catch {
            return [];
        }
    };

    const updateCartCount = () => {
        const badge = document.getElementById("cart-count") || (cartBtn ? cartBtn.querySelector("span") : null);
        if (badge) badge.textContent = getDesignHistory().length;
    };

    const historyKey = currentUser ? `threadcraft_history_${currentUser.email}` : "threadcraft_guest_history";

    const getDesignHistory = () => {
        try {
            return JSON.parse(localStorage.getItem(historyKey)) || [];
        } catch {
            return [];
        }
    };

    const persistDesignHistory = (history) => {
        const serializedHistory = JSON.stringify(history);
        localStorage.setItem(historyKey, serializedHistory);
        localStorage.setItem(designsKey, serializedHistory);
    };

    const saveDesignHistory = (design) => {
        const history = getDesignHistory();
        const entry = {
            ...design,
            id: design.id || crypto.randomUUID(),
            createdAt: design.createdAt || new Date().toISOString(),
            favorite: Boolean(design.favorite)
        };
        const existingIndex = history.findIndex(item => item.id === entry.id);
        if (existingIndex >= 0) history[existingIndex] = entry;
        else history.unshift(entry);
        persistDesignHistory(history);
        return entry;
    };

    const hasDesignHistory = localStorage.getItem(historyKey) !== null;
    const legacyCartDesigns = hasDesignHistory ? [] : getSavedDesigns();
    if (legacyCartDesigns.length > 0) {
        const history = getDesignHistory();
        legacyCartDesigns.forEach(design => {
            const alreadyInHistory = design.id && history.some(entry => entry.id === design.id);
            if (!alreadyInHistory) {
                history.push({
                    ...design,
                    id: design.id || `${Date.now()}-${Math.random()}`,
                    createdAt: design.createdAt || new Date().toISOString(),
                    favorite: Boolean(design.favorite)
                });
            }
        });
        persistDesignHistory(history);
    } else if (hasDesignHistory) {
        persistDesignHistory(getDesignHistory());
    }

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

    const renderCatalog = () => {
        if (!productGrid) return;
        const query = catalogSearch ? catalogSearch.value.trim().toLowerCase() : "";
        const priceFilter = catalogPriceFilter ? catalogPriceFilter.value : "all";
        let visibleCount = 0;

        productGrid.querySelectorAll(".product-card").forEach(card => {
            const type = card.dataset.product;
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
                if (customizeButton) card.querySelector(".product-info").insertBefore(viewButton, customizeButton);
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

    const openCustomization = (type) => {
        currentProductType = type;
        catalogType = type;
        catalogToolbar.querySelectorAll("[data-catalog-type]").forEach(button => {
            button.classList.toggle("active", button.dataset.catalogType === type);
        });
        if (catalogView) catalogView.classList.add("studio-hidden");
        if (customizationStudio) customizationStudio.classList.remove("studio-hidden");
        const garmentSwitch = document.getElementById("garment-switch-btn");
        if (garmentSwitch) garmentSwitch.textContent = type === "hoodie" ? "Switch to T-Shirt" : "Switch to Hoodie";
        if (summaryApparel) summaryApparel.textContent = type === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt";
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
            if (catalogSearch) catalogSearch.value = "";
            if (catalogPriceFilter) catalogPriceFilter.value = "all";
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

    if (!savedPanel) {
        savedPanel = document.createElement("div");
        savedPanel.id = "saved-panel";
        savedPanel.className = "studio-hidden";
        savedPanel.innerHTML = `
            <div class="saved-panel-card">
                <h3>Your Designs</h3>
                <div class="saved-tabs">
                    <button type="button" data-saved-tab="history" class="active">History</button>
                    <button type="button" data-saved-tab="favorites">Favorites</button>
                </div>
                <div id="saved-list"></div>
                <button type="button" id="close-saved">Close</button>
            </div>`;
        document.body.appendChild(savedPanel);
        savedList = document.getElementById("saved-list");
        closeSavedBtn = document.getElementById("close-saved");
        closeSavedBtn.addEventListener("click", () => savedPanel.classList.add("studio-hidden"));
        savedPanel.querySelectorAll("[data-saved-tab]").forEach(tab => {
            tab.addEventListener("click", () => {
                activeSavedTab = tab.dataset.savedTab;
                savedPanel.querySelectorAll("[data-saved-tab]").forEach(item => item.classList.toggle("active", item === tab));
                renderSavedDesigns();
            });
        });
    }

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
        totalPrice: totalPriceElem ? totalPriceElem.textContent : `₱${((prices[currentProductType] || 350)).toFixed(2)}`
    });

    const showToast = (message) => {
        let toast = document.getElementById("toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "toast";
            document.body.appendChild(toast);
        }
        toast.style.cssText = "position:fixed; bottom:30px; right:30px; background:#E06D53; color:#FDFBF7; padding:14px 24px; border-radius:8px; z-index:9999; font-weight:600; font-size:15px; box-shadow:0 6px 16px rgba(0,0,0,0.2); transition:opacity 0.3s ease;";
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
        request.open("POST", "/api/images");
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
            currentProductType = btn.getAttribute("data-type");
            
            if (catalogView) catalogView.classList.add("studio-hidden");
            if (customizationStudio) customizationStudio.classList.remove("studio-hidden");

            applyGarmentStyles();
            updatePriceDisplay();

            if (summaryApparel) {
                summaryApparel.textContent = currentProductType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt";
            }
        });
    });

    sizeButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            const targetBtn = e.currentTarget;
            currentSize = targetBtn.getAttribute("data-size");

            sizeButtons.forEach(b => b.classList.remove("active"));
            targetBtn.classList.add("active");

            if (summarySize) summarySize.textContent = currentSize;
            updatePriceDisplay();
        });
    });

    colorButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            colorButtons.forEach(b => b.style.borderColor = "transparent");
            btn.style.borderColor = "#E06D53";
            
            currentColor = btn.getAttribute("data-color") || "white";
            if (summaryColor) summaryColor.textContent = btn.textContent.trim();

            applyGarmentStyles();
            updatePriceDisplay();
        });
    });

    if (customTextInput) {
        customTextInput.addEventListener("input", (e) => {
            currentCustomization.text = e.target.value;
            syncUIWithCurrentView();
            updatePriceDisplay();
        });
    }

    if (textPositionSelect) {
        textPositionSelect.addEventListener("change", (e) => {
            currentCustomization.position = e.target.value;
            syncUIWithCurrentView();
        });
    }

    graphicButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const graphicType = btn.getAttribute("data-graphic");
            if (graphicType) {
                const imgElem = btn.querySelector("img");
                const path = imgElem ? imgElem.getAttribute("src") : '';

                currentCustomization.graphic = graphicType;
                currentCustomization.graphicSrc = path;
                
                graphicButtons.forEach(b => {
                    b.classList.remove("active");
                    b.style.borderColor = "transparent";
                });
                btn.classList.add("active");
                btn.style.borderColor = "#E06D53";

                syncUIWithCurrentView();
                updatePriceDisplay();
            }
        });
    });

    if (removeGraphicBtn) {
        removeGraphicBtn.addEventListener("click", () => {
            currentCustomization.graphic = '';
            currentCustomization.graphicSrc = '';

            graphicButtons.forEach(b => {
                b.classList.remove("active");
                b.style.borderColor = "transparent";
            });

            syncUIWithCurrentView();
            updatePriceDisplay();
        });
    }

    if (rotateBtn && modelViewer) {
        rotateBtn.addEventListener('click', () => {
            const isAutoRotating = modelViewer.hasAttribute("auto-rotate");
            if (isAutoRotating) {
                modelViewer.removeAttribute("auto-rotate");
                showToast("Auto-rotate disabled. You can now freely drag to inspect.");
            } else {
                modelViewer.setAttribute("auto-rotate", "");
                showToast("Auto-rotate enabled.");
            }
        });
    }

    if (backButton) {
        backButton.addEventListener("click", () => {
            if (customizationStudio) customizationStudio.classList.add("studio-hidden");
            if (catalogView) catalogView.classList.remove("studio-hidden");
        });
    }

    const openSavedDesign = (index) => {
        const designs = getDesignHistory();
        const state = typeof index === "string"
            ? getDesignHistory().find(design => design.id === index)
            : designs[index];
        if (!state) return;

        currentProductType = state.productType;
        currentSize = state.size;
        currentColor = state.color;
        currentCustomization = {
            text: '',
            position: 'center',
            graphic: '',
            graphicSrc: '',
            customPicture: null,
            ...(state.customization || {})
        };

        sizeButtons.forEach(b => {
            if (b.getAttribute("data-size") === currentSize) b.classList.add("active");
            else b.classList.remove("active");
        });

        colorButtons.forEach(b => {
            if (b.getAttribute("data-color") === currentColor) b.style.borderColor = "#E06D53";
            else b.style.borderColor = "transparent";
        });

        if (drawingCanvas && drawingCtx) {
            drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
            if (state.drawingData) {
                const img = new Image();
                img.onload = () => {
                    drawingCtx.drawImage(img, 0, 0);
                    saveDrawingState();
                    syncDrawingToOverlay();
                };
                img.src = state.drawingData;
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

    const openSavedDesignById = (id) => openSavedDesign(id);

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

        savedList.innerHTML = designs.map((d, index) => `
            <div class="saved-item" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #ddd; padding-bottom:8px;">
                <div>
                    <strong>${d.productType === "hoodie" ? "Pullover Hoodie" : "Classic T-Shirt"}</strong>
                    <p style="margin:4px 0; font-size:14px;">Size: ${d.size} | Color: ${d.color} | <strong>${d.price}</strong></p>
                    ${d.createdAt ? `<small>${new Date(d.createdAt).toLocaleString()}</small>` : ""}
                </div>
                <div class="saved-item-actions">
                    <button type="button" class="favorite-btn" data-id="${d.id}" title="Toggle favorite">${d.favorite ? "♥" : "♡"}</button>
                    <button type="button" class="saved-open-btn" data-id="${d.id}" style="margin-right:4px; padding:4px 8px; cursor:pointer;">Open</button>
                    <button type="button" class="saved-delete-btn" data-id="${d.id}" style="padding:4px 8px; background:#e74c3c; color:white; border:none; border-radius:4px; cursor:pointer;">Delete</button>
                </div>
            </div>
        `).join("");

        savedList.querySelectorAll(".saved-open-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                openSavedDesignById(btn.dataset.id);
            });
        });

        savedList.querySelectorAll(".favorite-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const history = getDesignHistory();
                const design = history.find(item => item.id === btn.dataset.id);
                if (!design) return;
                design.favorite = !design.favorite;
                persistDesignHistory(history);
                renderSavedDesigns();
                showToast(design.favorite ? "Added to Favorites." : "Removed from Favorites.");
            });
        });

        savedList.querySelectorAll(".saved-delete-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const history = getDesignHistory().filter(item => item.id !== btn.dataset.id);
                persistDesignHistory(history);
                renderSavedDesigns();
                updateCartCount();
                showToast("Design deleted.");
            });
        });
    };

    if (cartBtn && savedPanel) {
        cartBtn.addEventListener("click", () => {
            renderSavedDesigns();
            savedPanel.classList.toggle("studio-hidden");
        });
    }

    if (closeSavedBtn && savedPanel) {
        closeSavedBtn.addEventListener("click", () => {
            savedPanel.classList.add("studio-hidden");
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            try {
                const response = await fetch("/api/logout", { method: "POST" });
                if (!response.ok) throw new Error("Unable to log out. Please try again.");
                localStorage.removeItem("threadcraft_current_user");
                window.location.href = "index.html";
            } catch (error) {
                showToast(error.message || "Unable to log out. Please try again.");
            }
        });
    }

    if (saveDesignBtn) {
        saveDesignBtn.addEventListener("click", () => {
            const design = {
                id: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
                productType: currentProductType,
                size: currentSize,
                color: currentColor,
                price: totalPriceElem ? totalPriceElem.textContent : "₱350.00",
                customization: currentCustomization,
                drawingData: drawingCanvas ? drawingCanvas.toDataURL() : null,
                createdAt: new Date().toISOString(),
                favorite: false
            };
            saveDesignHistory(design);
            updateCartCount();
            alert("Design saved and added to your dashboard history.");
            renderSavedDesigns();
            if (savedPanel) savedPanel.classList.remove("studio-hidden");
        });
    }

    if (loadDesignBtn) {
        loadDesignBtn.addEventListener("click", () => {
            renderSavedDesigns();
            if (savedPanel) savedPanel.classList.remove("studio-hidden");
        });
    }

    updateCartCount();

    if (resetDesignBtn) {
        resetDesignBtn.addEventListener("click", () => {
            currentSize = 'S';
            currentColor = 'white';
            currentCustomization = { text: '', position: 'center', graphic: '', graphicSrc: '', customPicture: null };

            if (drawingCanvas && drawingCtx) {
                drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
                saveDrawingState();
                syncDrawingToOverlay();
            }

            sizeButtons.forEach((b, idx) => {
                if (idx === 0) b.classList.add("active");
                else b.classList.remove("active");
            });

            colorButtons.forEach(b => {
                if (b.getAttribute("data-color") === "white") b.style.borderColor = "#E06D53";
                else b.style.borderColor = "transparent";
            });

            graphicButtons.forEach(b => {
                b.classList.remove("active");
                b.style.borderColor = "transparent";
            });

            applyGarmentStyles();
            updatePriceDisplay();
            showToast("Design reset to default.");
        });
    }

    applyGarmentStyles();
    updatePriceDisplay();
});