# Sprint 3 · Tienda y misiones (T3)

**Branch:** sprint/03-motor-gamificacion  
**Base commit:** 6b1a98cbc21cafcbf20c6e1d7ae4cd2fd21aca29 (backup closed)  
**Decisions approved:** Tienda dual (panel + tab); weekly mission: 4 days in calendar week, pay immediately on completion

---

## Specs

**S1.** Tienda panel + tab: render CATALOG in Hoy view below Sensei Ren (panel) AND as separate tab (data-today="shop").
Show 4 items: Cinta Asanoha (35), Peinado Viento (80), Gi de la Garza (150), Aura de Tinta (300).
Purchase flow: pick item → confirm → deduct from balance → store in inventory.
Offline: CoinsEconomy and CATALOG must load from SW v5 cache.

**S2.** Daily mission display: show "Próxima misión" below Sensei Ren.
- Movement/mobility: "0/1 sesión" (once per day, any type)
- Meditation: "0/3 minutos" (3-minute cumulative threshold per day)
Display only; no payout wired yet.

**S3.** Weekly mission: 4 unique days with recorded activity within calendar week (Monday–Sunday, UTC dates from ledger).
On completing 4th day, trigger immediate 25-coin payout. Store in ledger as `{id: auto-generated, activity: 'weekly-bonus', date, timestamp, confirmed: true}`.
Never duplicate same week. If user views Hoy after 4th day completion, show "Misión semanal completada · +25 monedas" and clear the counter reset for next week.

**S4.** Equip cosmetics: purchased items are stored as owned. Kai/Aki wardrobe integration: extend existing `outfits[pupil]` to include `cosmetics: {cinta, peinado, gi, aura}` fields (optional, no cosmetic yet wired to visual).
UI only: show "Equipar" button in shop; clicking adds to `outfits[pupil]`.

**S5.** No real cosmetic rendering yet: cosmetic objects are stored but do not change Kai/Aki appearance. Wardrobe code is frozen; cosmetics prep is structural only.
Narrative: Sensei Ren voice (generic) when user purchases ("Elegante elección").

**S6.** Import/restore: when importing backup with `coins` envelope, also restore owned items from `cosmetics` field if present. Never auto-equip.
Offline export: include `cosmetics` in export envelope if any items owned.

---

## Tasks

**T1** | S1–S2 | parent | pending | Tienda render: add panel below Sensei Ren in vHoy(), render CATALOG with purchase buttons; add shop tab with modal-like panel; wire purchase (deduct, store, persist to `outfits[pupil].cosmetics`).

**T2** | S2 | parent | pending | Daily mission display: parse confirmActivity ledger for today's date; count movement+mobility (0/1) and meditation seconds (0/3); render below Sensei Ren in vHoy().

**T3** | S3 | parent | pending | Weekly mission: add logic to confirmActivity that checks 4+ unique days in ISO week; on 4th day reached, call buyItem with auto-generated weekly-bonus record; persist and clear for next week. Display weekly counter in daily mission panel.

**T4** | S4 | parent | pending | Equip cosmetics: extend wardrobe dialog to show owned cosmetics; add equip buttons; save to `outfits[pupil].cosmetics`.

**T5** | S6 | parent | pending | Import/export: update exportData() to include `cosmetics` envelope; updateCoins() to restore `cosmetics` on import.

---

## Log

**L1.** User authorized "advance with parts that can be tested in isolation, without activating migration or closing prior blocker" + "start with store and missions."
Decisions: tienda dual (panel + tab); weekly: 4 days calendar week, payout immediate on completion.

---

## Implementation anchors (read-only map)

### Hoy view structure (index.html)

- **vHoy() begins at line 4191**: Returns HTML for Hoy page
- **Sensei Ren panel rendered by renWelcome(day)**: Insert tienda panel here (after or as sibling)
- **Tabs already exist: data-today="routine" | "missions" | "stats"**: Add data-today="shop"
- **#todayMissions (empty)**: Will hold daily mission display (counter + progress)
- **Weekly counter logic**: Will live in confirmActivity validation + UI update

### Tienda data

- **CoinsEconomy.CATALOG**: Already defined (4 items with id, name, price, rarity)
- **Inventory storage**: `outfits[pupil].cosmetics = {cinta: true, peinado: false, ...}` (boolean owned)
- **Equipped state**: Will live in `outfits[pupil].cosmetics.equipped = 'cinta-asanoha'` (string item id)

### Weekly mission logic

- **confirmActivity(state, record)**: Takes activity record
- **On acceptance**: Check ISO week of date; count unique days with activity in that week
- **On 4th day**: Auto-call buyItem with `{itemId: 'weekly-bonus', date, timestamp}` → award 25 coins
- **Storage**: Ledger entry type `activity: 'weekly-bonus'` marks the payout; next ISO week resets counter

### Daily mission display

- **Source**: Ledger from confirmActivity results (state.ledger)
- **Filter by today's date**: Count movement/mobility (max 1 per day) and meditation seconds (cumulative)
- **Render**: "Próxima misión" string below Sensei Ren + progress bars

---

## Tests (outline)

- Tienda render: open Hoy, verify panel appears, tab exists, CATALOG shows 4 items
- Purchase: pick item, confirm, verify balance deducted, verify `outfits[pupil].cosmetics[itemId] = true`
- Daily mission: complete activity → reload Hoy → verify progress rendered correctly
- Weekly mission: add 4 activities on different days same week → verify payout on 4th day, verify 25 coins added, verify next week counter resets
- Equip: open wardrobe, verify owned cosmetics in equip list, pick one, verify stored in `outfits[pupil].cosmetics.equipped`
- Import/export: export with cosmetics envelope, import in another session, verify cosmetics restored, verify NOT auto-equipped

---

## Risk

- **Item 3**: Tienda + misiones share UI real estate (Sensei Ren, daily display) with existing Hoy layout
- **Item 5**: Offline cache must load CoinsEconomy + CATALOG; SW v5 must include both
- **Item 4**: Weekly payout wiring into confirmActivity adds state-mutation path different from daily rewards
- **Item 6**: Import/export extend coins envelope contract (no breaking change, new optional field)

**Risk line:** item 3 (shared UI contracts, layout changes), item 5 (offline dependency chain), item 4 (weekly state machine).

No migration activation. Cosmetic rendering deferred. Narrative voice stub only.
