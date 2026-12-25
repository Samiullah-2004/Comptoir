# Comptoir upgrade plan

Comptoir is a demo you can put in front of a restaurant owner. It has to do two jobs: make them say
"how did you build this?", and then survive the owner actually trying to order, and run the kitchen, with it.

## The idea: the turning table

*Comptoir* means counter. Every pizza on the menu was photographed from above, dead centre, so each one
can turn like a plate on a table. That turn is the brand device: a pizza turns under the mouse, "Spin the
table" picks one for you, dishes fly to the cart, and a pizza fills up as an order progresses.

Two characters carry the rest. A welcome card on a strap drops in and swings beside the name every time the
home page opens. And Chef Comti, a small 3D cook, stands in the corner and answers questions about the menu.

## Tokens

| Name | Dark (default) | Light | Job |
| --- | --- | --- | --- |
| `bg` | `#1E060D` oxblood | `#FBF3F1` | Page |
| `surface` | `#2C0A15` | `#FFFFFF` | Panels |
| `raised` | `#3B101F` | `#F5E6E3` | Inputs, hover, chips |
| `border` | `#5A2434` | `#E8D3CF` | Lines |
| `text` | `#FBEFD9` | `#2A0812` | Text |
| `text-secondary` | `#D3B2AB` | `#74505A` | Supporting text |
| `accent` | `#E9B23C` mustard | `#7A1230` burgundy | The one main action |
| `on-accent` | `#2A0812` | `#FFF6E6` | Label on `accent` |
| `accent-fg` | `#F2C35C` | `#7A1230` | Prices, links |
| `tile` | `#4A0F20` | `#4A0F20` | Footer, "Spin the table" and other deep panels, in both themes |
| `slate` | `#0B0B0C` | `#0B0B0C` | Behind food photos in both themes |
| `tomato` | `#E2552B` | `#C8431B` | Spice, late, destructive (never small white text on it) |
| `success` | `#8CC79A` | `#2C6A45` | Ready, paid |

All of these come from the existing logo: maroon outline, mustard crust, tomato pepperoni, cream cheese.

**Type.** Shrikhand, a fat display face from South Asian hand-painted signs, for the wordmark, category
names and big moments only (24px and up). Figtree for everything else. Both self-hosted.

**Photos.** Always as they were shot: natural colours on black slate, in both themes. No tint, blend or filter
over food, ever. Burgundy belongs to the page around it.

## Principles

1. Ordering is never more than one tap away and never waits for an animation.
2. Motion is generous but never in the way. It runs on transform and opacity, a tap always wins over an
   animation, and there is no scroll-jacking. Visitors can turn it off (opening, footer) and get a
   complete, still site. The device setting only offers that choice: Windows reports it on many ordinary PCs.
   3D has a fallback: without it, or on a slow device, the card drops in 2D and the chef is a picture.
3. Say what is true. "Paid" means Stripe said so. No fake countdowns, ratings or bestseller badges.
4. Touch targets are 44px. Every dialog traps focus, closes on Escape and returns focus.
5. The admin is calm: same type and colour, no showpieces.

## Customer flow

```
Opening  the card drops and swings, the name flies into the header, the curtain lifts (skippable)
Home  four signature dishes > (order again) > sticky category bar > menu, with the wide photos as category banners
  tap dish > sheet: photo, description, spice, note, quantity > Add
  cart: bar at the bottom on phones, drawer on desktop
Checkout  delivery or pickup > contact > card or cash > Place order   (guest or signed in)
  card > Stripe > server verifies > Track        cash > Track
Track  /track/:token  live dial, real timestamps, draggable 3D order pass, pay now if payment was abandoned
Orders  history for signed-in customers, reorder
Chef Comti  dishes, prices, delivery, hours and tracking from the site's own data; anything else goes to ChatSpark
```

## Kitchen flow

```
/admin           three columns: New | Preparing | Ready, oldest first, age timer, one button per ticket, undo, chime
/admin/menu      searchable list, one-tap sold out, side sheet to add and edit
/admin/insights  sales, orders, average order, prep time against the previous period, busy hours, top dishes
```

## What was broken and gets fixed

- Orders reached the kitchen, and counted as revenue, before payment.
- "Payment received" came from the URL. Anyone could type it.
- Special instructions never reached the kitchen. No phone, address, or pickup option existed.
- Every retry of checkout created another order.
- Every connected browser was told about every new order and could follow it.
- Re-seeding wiped live orders without asking.
- Cart prices went stale. Admin errors showed a green tick. No login rate limit.
- A demoted admin kept access for up to 7 days.
- The 3.3 MB 3D bundle downloaded even when the intro was skipped.

## Rebranding for a client

`frontend/src/config/brand.ts` holds the name, tagline, contact details, hours, signature dishes and the chef's name. Colours live at
the top of `frontend/src/index.css`. Change those two files, reseed the menu, and it is their restaurant.
