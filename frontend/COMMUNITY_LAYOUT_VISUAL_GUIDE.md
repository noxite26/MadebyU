# Community Marketplace Layout - Visual Reference

## Three-Column Grid Layout

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        COMMUNITY HERO SECTION                               │
│                   (Full width featured design + credit)                      │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┬────────────────────────────────┬──────────────┐
│              │                                │              │
│   LEFT       │       CENTER FEED              │    RIGHT     │
│  SIDEBAR     │     (2-COLUMN GRID)            │   SIDEBAR    │
│  (280px)     │         (1fr elastic)          │   (320px)    │
│              │                                │              │
│              │                                │              │
│  FILTERS     │                                │  FEATURED    │
│  & SORT      │  ┌──────────────┬──────────┐   │  CREATORS    │
│              │  │              │          │   │              │
│              │  │  DESIGN      │ DESIGN   │   │  • Creator 1 │
│  • Category  │  │  CARD 1      │ CARD 2   │   │  • Creator 2 │
│  • Size      │  │              │          │   │  • Creator 3 │
│  • Price     │  │ [Large Image]│[Large I.]│   │  • Creator 4 │
│              │  │              │          │   │  • Creator 5 │
│  • Trending  │  │ Title        │ Title    │   │              │
│  • Newest    │  │ Creator Info │ Creator  │   │  TRENDING    │
│  • Top Rated │  │ Stats        │ Info     │   │  CREATORS    │
│              │  │              │          │   │              │
│              │  │ Size Selector│ Size     │   │  🔥 Trending │
│              │  │ Quantity     │ Quantity │   │  Badges:     │
│              │  │ Price        │ Price    │   │  • Creator 6 │
│              │  │ [Add Button] │ [Button] │   │  • Creator 7 │
│              │  │              │          │   │  • Creator 8 │
│              │  └──────────────┴──────────┘   │  • Creator 9 │
│              │                                │  • Creator 10│
│              │  ┌──────────────┬──────────┐   │              │
│              │  │ DESIGN CARD 3│DESIGN    │   └──────────────┘
│              │  │              │ CARD 4   │
│              │  │              │          │
│              │  │              │          │
│              │  └──────────────┴──────────┘
│              │
│              │ [Showing 12 designs]
│              │
│              │ More designs available...
│              │
└──────────────┴────────────────────────────────┴──────────────┘
```

## Component Breakdown

### LEFT SIDEBAR - Filters & Sort

```
┌─ FILTERS PANEL ─────────────────────────┐
│ (Sticky at top: 100px)                  │
│ (Width: 280px)                          │
│                                         │
│ FILTERS                                 │
│                                         │
│ Category                                │
│ ☑ All                                   │
│ ☐ Minimalist                            │
│ ☐ Streetwear                            │
│ ☐ Vintage                               │
│ ☐ Abstract                              │
│ ☐ Typography                            │
│                                         │
│ Size                                    │
│ ☑ All                                   │
│ ☐ XS  ☐ S  ☐ M  ☐ L  ☐ XL  ☐ XXL     │
│                                         │
│ Price Range                             │
│ [====●————————] ₹0 - ₹5000             │
│                                         │
│ Sort By                                 │
│ [🔥 Trending] (Active, highlighted)    │
│ [✨ Newest]                             │
│ [⭐ Top Rated]                          │
│                                         │
└─────────────────────────────────────────┘
```

### CENTER FEED - Design Cards

```
┌──────── DESIGN CARD ────────┐
│ [LARGE IMAGE - 380px tall]  │
│                             │
│  ◉ Title (18px, 800 weight) │
│                             │
│  👤 Creator Name            │
│     ❤️ 200 likes            │
│     🔄 50 remixes           │
│                             │
│ ┌─────────────────────────┐ │
│ │ Size Selector Dropdown  │ │
│ ├─────────────────────────┤ │
│ │ Qty: [1    ] inputs     │ │
│ ├─────────────────────────┤ │
│ │  ₹799 (dynamic price)   │ │
│ ├─────────────────────────┤ │
│ │ [ADD TO CART]           │ │ (Gradient button)
│ └─────────────────────────┘ │
│                             │
└─────────────────────────────┘
```

### RIGHT SIDEBAR - Creators

```
┌─ FEATURED CREATORS ───────────────────┐
│ (Sticky at top: 100px)                │
│ (Width: 320px)                        │
│                                       │
│ Featured Creators                     │
│ Follow independent artists            │
│                                       │
│ ┌─────────────────────────────────┐  │
│ │ ◉  Creator One    [Follow]      │  │
│ │    123 followers                │  │
│ └─────────────────────────────────┘  │
│                                       │
│ ┌─────────────────────────────────┐  │
│ │ ◉  Creator Two    [Following ✓] │  │
│ │    456 followers                │  │
│ └─────────────────────────────────┘  │
│                                       │
│ ... (More creators)                   │
│                                       │
│                                       │
├───────────────────────────────────────┤
│ 🔥 TRENDING NOW                       │
│ Hot creators this week                │
│                                       │
│ ┌─────────────────────────────────┐  │
│ │ 🟠 Creator Six    [Trending] 🔥 │  │
│ └─────────────────────────────────┘  │
│                                       │
│ ... (More trending creators)          │
│                                       │
└───────────────────────────────────────┘
```

## Color Palette

### Primary Colors
- **Brand Teal:** #2c8e91 (main CTA)
- **Dark Teal:** #1f6d70 (hover states)
- **Trending Orange:** #ffb300, #ff9500 (accent)

### Neutral Colors
- **Dark Text:** #1a1a1a
- **Secondary Text:** #666
- **Tertiary Text:** #999
- **Borders:** #e8e8e8, #f0f0f0
- **Backgrounds:** #f5f5f5, #fafafa

### Gradients
- **CTA Button:** linear-gradient(135deg, #2c8e91, #1f6d70)
- **Avatar Background:** linear-gradient(135deg, #2c8e91, #1a5a60)
- **Trending Badge:** linear-gradient(135deg, #ffb300, #ff9500)

## Responsive Breakpoints

### Desktop (1600px+)
- 3-column layout: 280px | 1fr | 320px
- 2-column card grid: repeat(2, 1fr)
- 28px gaps between cards
- Full sticky sidebar functionality

### Future Mobile (< 1024px)
- Stack to single column
- Hamburger menu for filters
- Sticky cart button at bottom
- Single-column card layout

## Typography Scale

| Element | Size | Weight | Letter-Spacing | Line-Height |
|---------|------|--------|-----------------|-------------|
| Page Title | 32px | 800 | -0.8px | 1.2 |
| Card Title | 18px | 800 | -0.3px | 1.3 |
| Panel Title | 16px | 800 | 0.6px | 1.2 |
| Body Text | 13px | 600 | normal | 1.6 |
| Micro Text | 11-12px | 500-700 | 0.4-0.6px | 1.4 |

## Interaction States

### Button States
```
Default:    Gradient fill, shadow 0 4px 12px
Hover:      Elevated, shadow 0 8px 20px
Active:     No elevation, shadow 0 2px 8px
Focus:      Focus ring rgba(44, 142, 145, 0.1)
```

### Card States
```
Default:    Border #f0f0f0, shadow 0 2px 8px
Hover:      translateY(-6px), shadow 0 12px 32px
            Border #e0e0e0
```

### Form Inputs
```
Default:    Border #e0e0e0, bg #fafafa
Hover:      Border #2c8e91, bg #f0f9fa
Focus:      Border #2c8e91, shadow ring 0 0 0 3px
```

## Spacing & Layout Rhythm

- **Panel Padding:** 24px
- **Card Padding:** 24px
- **Large Gap:** 28px (between cards)
- **Medium Gap:** 16px (between items)
- **Small Gap:** 12px (tight spacing)
- **Micro Gap:** 8px (element details)

## Animation Timing

- **Transitions:** 0.2s - 0.3s ease
- **Cubic-Bezier:** cubic-bezier(0.4, 0, 0.2, 1)
- **Transform:** translateY, translateX (subtle)
- **No Animation:** Filters/sorting apply instantly (0s)
