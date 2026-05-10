# Curtain PDP — Shopify Custom Section

A fully custom **Product Detail Page** (PDP) for London Blind / Curtain products.  
Prices update in real time based on the customer's selected **Width** and **Drop**, with the **Fabric Panel** count calculated automatically in the background — never visible to the shopper.

---

## Table of Contents

1. [Project Structure](#project-structure)
2. [Quick Start](#quick-start)
3. [Shopify Setup](#shopify-setup)
   - [Product Variants](#product-variants)
   - [Metafields](#metafields)
4. [Pricing Logic](#pricing-logic)
5. [File Reference](#file-reference)
6. [Customisation](#customisation)
7. [Browser Support](#browser-support)

---

## Project Structure

```
shopify-curtain-pdp/
├── sections/
│   └── curtain-pdp.liquid          # Main section — rendered on the product page
├── snippets/
│   └── curtain-modal.liquid        # Fabric + Colour picker modal
├── assets/
│   ├── curtain-pdp.css             # All styles (CSS custom properties, responsive)
│   └── curtain-pdp.js              # Dynamic pricing + gallery + modal logic
├── config/
│   └── curtain-metafields-setup.json  # Reference for metafield definitions
└── README.md
```

---

## Shopify Setup

### Product Variants

Create the product with **two options**:

| Option | Name | Values | Visible in storefront? |
|---|---|---|---|
| Option 1 | `Drop` | `100cm`, `120cm`, `150cm`, `160cm`, `180cm`, `210cm`, `240cm` | ✅ Yes (dropdown) |
| Option 2 | `Fabric Panels (Internal)` | `1 Panel`, `2 Panels`, `3 Panels`, `4 Panels` | ❌ Hidden (JS only) |

> **Tip:** You can set all variant prices to £0 in Shopify admin — the displayed price is always driven by the JavaScript pricing table, not the stored variant price.

### Metafields

Go to **Admin → Settings → Custom data → Products** and create the following metafields.

All are in the `curtain` namespace with type **JSON**:

#### `curtain.width_options`
Width dropdown options.
```json
[
  { "value": "60",  "label": "60cm"  },
  { "value": "90",  "label": "90cm"  },
  { "value": "120", "label": "120cm" },
  { "value": "150", "label": "150cm" },
  { "value": "180", "label": "180cm" },
  { "value": "210", "label": "210cm" },
  { "value": "240", "label": "240cm" }
]
```

#### `curtain.fabric_panel_map`
Maps each width (cm, as a string key) to the number of Fabric Panels.
```json
{
  "60":  1,
  "90":  1,
  "120": 2,
  "150": 2,
  "180": 3,
  "210": 3,
  "240": 4
}
```

#### `curtain.pricing_table`
2-D price map: `pricingTable[panelCount][drop]` = price **in pence**.
```json
{
  "1": { "100": 4500, "120": 5000, "150": 5500, "160": 5800, "180": 6000, "210": 6600, "240": 7200  },
  "2": { "100": 7500, "120": 8000, "150": 8800, "160": 9200, "180": 9600, "210": 10600,"240": 11600 },
  "3": { "100": 10500,"120": 11200,"150": 12000,"160": 12600,"180": 13200,"210": 14400,"240": 15800 },
  "4": { "100": 13500,"120": 14400,"150": 15600,"160": 16400,"180": 17200,"210": 18800,"240": 20600 }
}
```

#### `curtain.fabric_options` *(JSON)*
```json
[
  { "name": "Cotton",  "hex": "#f5ede4" },
  { "name": "Linen",   "hex": "#e8dccf" },
  { "name": "Velvet",  "hex": "#9c7b6a" }
]
```
> Optionally add `"swatch_image_url"` for a real fabric texture image.

#### `curtain.colour_options` *(JSON)*
```json
[
  { "name": "White",     "hex": "#f8f6f2" },
  { "name": "Powder",    "hex": "#e8a598" },
  { "name": "Forest",    "hex": "#1a5c3c" }
]
```

#### Single-line text fields
| Key | Example value | Purpose |
|---|---|---|
| `curtain.default_fabric` | `Cotton` | Pre-selected fabric label |
| `curtain.default_colour` | `White` | Pre-selected colour label |
| `curtain.chain_side_options` | `["Left","Right"]` | Chain side dropdown |
| `curtain.chain_colour_options` | `["Chrome","White","Brown"]` | Chain colour dropdown |
| `curtain.installation_height_options` | `["100cm (min)","150cm","200cm"]` | Height dropdown |

---

## Pricing Logic

```
User selects Width (e.g. 180cm)
          │
          ▼
fabricPanelMap["180"] = 3 panels
          │
          ▼
User selects Drop (e.g. 150cm)
          │
          ▼
pricingTable["3"]["150"] = 12000 pence = £120
          │
          ▼
Display "£120 – Add to cart"
Panel count "3" stored as hidden line item property → fulfilment
```

### Nearest-drop fallback
If the customer's drop value has no exact match in the pricing table (e.g. a custom input), the script picks the nearest defined drop key automatically.

### Line item properties sent to Shopify
When the customer clicks **Add to cart**, the cart receives:

| Property | Example value | Visible to customer? |
|---|---|---|
| `Width` | `180cm` | ✅ |
| `Drop` | `150cm` | ✅ |
| `Chain Side` | `Left` | ✅ |
| `Chain Colour` | `Chrome` | ✅ |
| `Installation Height` | `100cm (min)` | ✅ |
| `Fabric Panels` | `3` | ❌ (hidden — used by fulfilment) |

> To hide `Fabric Panels` in order confirmation emails, prefix it with `_`:  
> Change `name="properties[Fabric Panels]"` → `name="properties[_Fabric Panels]"` in the Liquid.

---

## File Reference

### `sections/curtain-pdp.liquid`
- Renders the two-column layout (gallery + form).
- Injects metafield JSON into `data-*` attributes consumed by JS.
- Contains the `{% schema %}` block for Theme Customiser settings.
- Renders the `curtain-modal` snippet.

### `snippets/curtain-modal.liquid`
- Full-screen overlay with Fabric and Colour swatch pickers.
- Swatches are generated from metafields; falls back to hard-coded demo swatches.
- Accessible: `role="dialog"`, `aria-modal`, keyboard-dismissible.

### `assets/curtain-pdp.css`
- CSS custom properties for easy theming (`--pdp-*`).
- Fully responsive (desktop grid → mobile stack).
- Google Fonts: Cormorant Garamond (display) + DM Sans (body).
- Smooth price flash animation on update.

### `assets/curtain-pdp.js`
- Pure vanilla JS (no jQuery dependency).
- `init()` reads metafield data from DOM `data-*` attributes.
- `updatePrice()` — runs on every Width or Drop change.
- `renderPrice()` — formats pence → £X.XX and animates.
- `initGallery()` — thumbnail switching with fade.
- `initModal()` — open/close/confirm with swatch state.
- Full fallback demo data so the page works without metafields.

---

## Customisation

### Change colours / fonts
Edit the `:root` block at the top of `curtain-pdp.css`:
```css
:root {
  --pdp-accent: #1a1814;       /* ATC button background */
  --pdp-font-display: 'Your Font', serif;
}
```

### Add more widths or drops
Update the `curtain.width_options`, `curtain.fabric_panel_map`, and `curtain.pricing_table` metafields — no code changes needed.

### Currency
The `formatMoney()` helper in JS defaults to `£`. Replace with:
```js
return window.Shopify.formatMoney(pence, window.Shopify.money_format);
```
to honour the store's currency setting.

### Hide Fabric Panels from order emails
Rename the property to `_Fabric Panels` (underscore prefix) in the Liquid `<input>` element.

---
