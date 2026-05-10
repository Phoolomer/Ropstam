/**
 * curtain-pdp.js
 * ============================================================
 * Dynamic pricing + UI controller for the Curtain / London Blind PDP.
 *
 * PRICING LOGIC
 * ─────────────
 * 1. User selects a Width  →  look up Fabric Panel count in fabricPanelMap.
 * 2. User selects a Drop   →  use the Drop value as a key.
 * 3. Look up price in pricingTable[panelCount][drop].
 * 4. Display price on ATC button; inject panel count as a hidden line-item
 *    property so fulfilment knows how many panels to cut.
 *
 * DATA FORMAT (stored in Shopify metafields, injected via Liquid)
 * ───────────────────────────────────────────────────────────────
 * widthOptions:    Array<{ value: string, label: string }>
 *   e.g. [{ value: "60", label: "60cm" }, ...]
 *
 * fabricPanelMap:  Record<string, number>   width (cm) → panel count
 *   e.g. { "60": 1, "90": 1, "120": 2, "150": 2, "180": 3, "210": 3, "240": 4 }
 *
 * pricingTable:    Record<string, Record<string, number>>
 *   pricingTable[panelCount][drop] = price in pence (£0.01)
 *   e.g. { "1": { "100": 4500, "120": 5000, "150": 5500, "180": 6000 },
 *           "2": { "100": 7500, "120": 8000, ... }, ... }
 *
 * If metafields are absent (dev / demo mode) the script falls back to
 * hard-coded demo data so you can see the page working without a real
 * Shopify store.
 * ============================================================
 */

(function () {
  'use strict';

  /* ─────────────────────────────────────────
     1. BOOT — wait for DOM ready
  ───────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', function () {
    const root = document.getElementById('curtain-pdp-' + window.__curtainSectionId);
    if (!root) {
      // Try the first PDP on the page
      const fallback = document.querySelector('[id^="curtain-pdp-"]');
      if (!fallback) return;
      init(fallback);
    } else {
      init(root);
    }
  });

  /* ─────────────────────────────────────────
     2. INIT
  ───────────────────────────────────────── */
  function init(root) {

    /* ------- Parse data attributes (injected by Liquid) ------- */
    let widthOptions   = safeParse(root.dataset.widthOptions);
    let fabricPanelMap = safeParse(root.dataset.fabricPanelMap);
    let pricingTable   = safeParse(root.dataset.pricingTable);

    /* ------- Fallback demo data (used when metafields are absent) ------- */
    if (!widthOptions || !widthOptions.length) {
      widthOptions = [
        { value: '60',  label: '60cm'  },
        { value: '90',  label: '90cm'  },
        { value: '120', label: '120cm' },
        { value: '150', label: '150cm' },
        { value: '180', label: '180cm' },
        { value: '210', label: '210cm' },
        { value: '240', label: '240cm' },
      ];
    }

    if (!fabricPanelMap || !Object.keys(fabricPanelMap).length) {
      fabricPanelMap = {
        '60':  1,
        '90':  1,
        '120': 2,
        '150': 2,
        '180': 3,
        '210': 3,
        '240': 4,
      };
    }

    if (!pricingTable || !Object.keys(pricingTable).length) {
      /* Price in pence. pricingTable[panels][drop] */
      pricingTable = {
        '1': { '100': 4500,  '120': 5000,  '150': 5500,  '160': 5800,  '180': 6000,  '210': 6600,  '240': 7200  },
        '2': { '100': 7500,  '120': 8000,  '150': 8800,  '160': 9200,  '180': 9600,  '210': 10600, '240': 11600 },
        '3': { '100': 10500, '120': 11200, '150': 12000, '160': 12600, '180': 13200, '210': 14400, '240': 15800 },
        '4': { '100': 13500, '120': 14400, '150': 15600, '160': 16400, '180': 17200, '210': 18800, '240': 20600 },
      };
    }

    /* ------- DOM references ------- */
    const selectWidth    = root.querySelector('#select-width');
    const selectDrop     = root.querySelector('#select-drop');
    const hiddenPanels   = root.querySelector('#hidden-panel-count');
    const hiddenVariant  = root.querySelector('#curtain-variant-id');
    const priceEl        = root.querySelector('#dynamic-price');
    const atcBtn         = root.querySelector('#curtain-atc-btn');

    /* ------- Gallery ------- */
    initGallery(root);

    /* ------- Modal ------- */
    initModal(root);

    /* ------- Add-on buttons ------- */
    root.querySelectorAll('.curtain-form__addon-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.classList.toggle('is-active');
      });
    });

    /* ------- Pricing update ------- */
    function updatePrice() {
      const width  = selectWidth  ? selectWidth.value  : '180';
      const drop   = selectDrop   ? selectDrop.value   : '180';

      const panels = fabricPanelMap[width];

      if (!panels) {
        console.warn('[CurtainPDP] No panel mapping for width:', width);
        return;
      }

      /* Persist panel count for fulfilment */
      if (hiddenPanels) hiddenPanels.value = panels;

      /* Look up price */
      const panelPrices = pricingTable[String(panels)];
      if (!panelPrices) {
        console.warn('[CurtainPDP] No prices for panel count:', panels);
        return;
      }

      const price = panelPrices[String(drop)];
      if (price === undefined) {
        /* Nearest drop fallback */
        const fallback = findNearestPrice(panelPrices, Number(drop));
        renderPrice(priceEl, fallback);
      } else {
        renderPrice(priceEl, price);
      }

      /* Update hidden variant — match Drop variant if products are set up */
      updateVariant(drop);
    }

    /* Initial render */
    updatePrice();

    /* Listen for changes */
    if (selectWidth) selectWidth.addEventListener('change', updatePrice);
    if (selectDrop)  selectDrop.addEventListener('change',  updatePrice);

    /* ------- Variant matching ------- */
    function updateVariant(drop) {
      if (!hiddenVariant) return;

      /* Try to find a variant whose option1 matches the drop value */
      const opts = selectDrop ? Array.from(selectDrop.options) : [];
      for (const opt of opts) {
        if (opt.value === drop && opt.dataset.variantId) {
          hiddenVariant.value = opt.dataset.variantId;
          return;
        }
      }
      /* If no match (e.g. demo mode) leave as-is */
    }
  }

  /* ─────────────────────────────────────────
     3. GALLERY LOGIC
  ───────────────────────────────────────── */
  function initGallery(root) {
    const mainImg = root.querySelector('#gallery-main-img');
    const thumbs  = root.querySelectorAll('.curtain-pdp__thumb');

    if (!mainImg || !thumbs.length) return;

    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        const src = thumb.dataset.src;
        if (!src) return;

        mainImg.style.opacity = '0';
        setTimeout(function () {
          mainImg.src = src;
          mainImg.style.opacity = '1';
        }, 150);

        thumbs.forEach(function (t) { t.classList.remove('is-active'); });
        thumb.classList.add('is-active');
      });
    });

    mainImg.style.transition = 'opacity 150ms ease';
  }

  /* ─────────────────────────────────────────
     4. MODAL LOGIC
  ───────────────────────────────────────── */
  function initModal(root) {
    const overlay       = document.getElementById('curtain-modal-overlay');
    const closeBtn      = document.getElementById('curtain-modal-close');
    const confirmBtn    = document.getElementById('curtain-modal-confirm');
    const openFabricBtn = root.querySelector('#btn-open-fabric');
    const openColourBtn = root.querySelector('#btn-open-colour');
    const selectedFabricEl  = root.querySelector('#selected-fabric');
    const selectedColourEl  = root.querySelector('#selected-colour');

    if (!overlay) return;

    /* Temp selections inside the modal */
    let pendingFabric = selectedFabricEl ? selectedFabricEl.textContent : '';
    let pendingColour = selectedColourEl ? selectedColourEl.textContent : '';

    function openModal(focusType) {
      overlay.removeAttribute('hidden');
      requestAnimationFrame(function () {
        overlay.classList.add('is-visible');
      });
      document.body.style.overflow = 'hidden';

      /* Highlight currently selected swatch */
      highlightSwatch('fabric', pendingFabric);
      highlightSwatch('colour', pendingColour);
    }

    function closeModal() {
      overlay.classList.remove('is-visible');
      overlay.addEventListener('transitionend', function handler() {
        overlay.setAttribute('hidden', '');
        overlay.removeEventListener('transitionend', handler);
      });
      document.body.style.overflow = '';
    }

    if (openFabricBtn) openFabricBtn.addEventListener('click', function () { openModal('fabric'); });
    if (openColourBtn) openColourBtn.addEventListener('click', function () { openModal('colour'); });
    if (closeBtn)      closeBtn.addEventListener('click', closeModal);

    /* Close on overlay click */
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });

    /* Close on Escape */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !overlay.hasAttribute('hidden')) closeModal();
    });

    /* Swatch selection */
    overlay.addEventListener('click', function (e) {
      const btn = e.target.closest('.swatch-btn');
      if (!btn) return;

      const type  = btn.dataset.type;
      const value = btn.dataset.value;

      /* Deselect siblings */
      overlay.querySelectorAll(`.swatch-btn[data-type="${type}"]`).forEach(function (b) {
        b.classList.remove('is-selected');
      });
      btn.classList.add('is-selected');

      if (type === 'fabric') pendingFabric = value;
      if (type === 'colour') pendingColour = value;
    });

    /* Confirm */
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function () {
        if (selectedFabricEl) selectedFabricEl.textContent = pendingFabric;
        if (selectedColourEl) selectedColourEl.textContent = pendingColour;
        closeModal();
      });
    }

    function highlightSwatch(type, value) {
      overlay.querySelectorAll(`.swatch-btn[data-type="${type}"]`).forEach(function (b) {
        b.classList.toggle('is-selected', b.dataset.value === value);
      });
    }
  }

  /* ─────────────────────────────────────────
     5. HELPERS
  ───────────────────────────────────────── */

  /**
   * Renders a price (in pence) to the price element with a flash animation.
   * @param {HTMLElement} el
   * @param {number} pence
   */
  function renderPrice(el, pence) {
    if (!el) return;
    const formatted = formatMoney(pence);
    el.textContent = formatted;

    /* Trigger animation */
    el.classList.remove('price-updated');
    void el.offsetWidth; /* reflow */
    el.classList.add('price-updated');
  }

  /**
   * Format pence as £X.XX  (UK locale, no fractional pence displayed).
   * Extend/replace with Shopify's money_format if available.
   */
  function formatMoney(pence) {
    if (typeof window.Shopify !== 'undefined' && window.Shopify.formatMoney) {
      return window.Shopify.formatMoney(pence, '£{{amount}}');
    }
    const pounds = pence / 100;
    return '£' + pounds.toFixed(2).replace(/\.00$/, '');
  }

  /**
   * Find the nearest drop key in a price table when an exact match is missing.
   */
  function findNearestPrice(panelPrices, targetDrop) {
    const keys = Object.keys(panelPrices).map(Number).sort(function (a, b) { return a - b; });
    if (!keys.length) return 0;

    let nearest = keys[0];
    let minDiff = Math.abs(targetDrop - keys[0]);

    keys.forEach(function (k) {
      const diff = Math.abs(targetDrop - k);
      if (diff < minDiff) {
        minDiff = diff;
        nearest = k;
      }
    });

    return panelPrices[String(nearest)];
  }

  /**
   * Safely parse a JSON string; return null on failure.
   */
  function safeParse(str) {
    if (!str) return null;
    try {
      return JSON.parse(str);
    } catch (e) {
      console.warn('[CurtainPDP] JSON parse error:', e);
      return null;
    }
  }

})();
