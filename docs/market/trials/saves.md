# Equipment in older Freight saves

Run `node scripts/market-saves-review.mjs` after building the game. The [check](../../../scripts/market-saves-review.mjs) reads the original files under `docs` and uses two isolated browser profiles. It leaves the source saves intact.

On 1 January 2027, all 64 legacy files upgraded to v3. A second restore produced byte-identical files. These counts include multiple positions from the same career.

| Source | Files | Port checkpoints | In flight | Signed orders | Boreas fitted | Lark fitted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| v1 | 23 | 2 | 20 | 21 | 3 | 0 |
| v2 | 41 | 2 | 36 | 36 | 1 | 10 |

All 104 invoices, 24 fitting payments and 57 sets of signed terms survived. Each payment became one purchase, including both grades on the [ridge approach](../../parachute/sight/ridge.json).

## Two slots across releases

1. In the hosted game, open the [v1 Valdora checkpoint](../../passage/bookmarks/04-valdora.json). Sell the 280 ℳ trim fitting. The 196 ℳ refund raises the balance from 62 ℳ to 258 ℳ.
2. Import the [v2 Lark voyage](../../scout/freight/02-free-flight.json) and save it in flight. Its 124 ℳ balance, 4,200 ℳ Lark receipt and signed job stay separate from the port checkpoint.
3. Reopen Valdora and buy the 240 ℳ sight. Export both slots. The checkpoint has 18 ℳ and retains the sale. Neither write changed the other slot.
4. Open both exports in a fresh profile running `dist/Aurelia.html` with networking disabled. Export each current passage again. In Chromium 159 the accounts matched and importing alone left both local slots empty.

The check also reverses the live catalogue, renames every entry and raises paid prices by 137 ℳ in memory. All 64 upgrades and both browser downloads remain byte-identical. The sight still sells for 168 ℳ based on its paid price.
