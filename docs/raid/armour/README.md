# Protecting Aurelia

The [bridge rifle](../rifle.md) and hydrogen come with every ship. At a mast between orders, the captain can fit either defence independently of the Lark.

- **Bridge armour · 1,800 ℳ** under Defence. A belt of 24 plates follows the lower control car. The two opening windows have backing plates below the sill. The purchase camera shows the belt.
- **Helium conversion · 12,000 ℳ** under Miscellaneous. The cells raise maximum raid health from 100 to 140 HP. Lift and payload stay the same in this trial. The conversion has a receipt and no external hardware.

| Outside the control car | Below the port rifle window |
| --- | --- |
| ![Riveted steel belt below the red coach line](armour-0.webp) | ![Interior backing plates between the skirting and conduits](liner-port.webp) |

## What counts as a bridge hit

On each pass, the middle burst sweeps the curved belt under the windows. The flanking bursts hit the envelope. A hostile round must reach the belt to count. If the envelope intercepts the shot first, it takes full damage. The plot marks the side hit. With armour fitted, the panel shows **45% blocked**.

A normal hostile hit costs **1.25 HP**. An armoured bridge hit costs **0.6875 HP**. Friendly fire always costs **0.85 HP**. Damage and critical warnings start at 65% and 20% of maximum health, or 65 and 20 HP on hydrogen and 91 and 28 HP on helium. At zero, Aurelia burns.

| At the helm | After launch |
| --- | --- |
| ![Port-side strike with 45% of that hit blocked](bridge-hit.webp) | ![Lark view with the same ship meter, helium capacity and armour](lark-hud.webp) |

## Matched patrol

Use **Help → 1 plane → Pirate attack**. The attacker starts to port. The [test](../../../scripts/defence-fittings-test.mjs) uses seed 189 and steps 38 seconds without firing. Nine shots crossed the belt and 17 struck elsewhere. The test checks each shot against the fitted plates and compares the shot paths and impact points across all four configurations.

| Fittings | HP lost | HP remaining | Display |
| --- | ---: | ---: | ---: |
| Standard | 32.5 | 67.5 / 100 | 68% |
| Armour | 27.4375 | 72.5625 / 100 | 73% |
| Helium | 32.5 | 107.5 / 140 | 77% |
| Both | 27.4375 | 112.5625 / 140 | 80% |

## Refitting and retries

Health belongs to the raid. The rifle and the [Lark](../../scout/frames/README.md) share the same damage and warning state throughout launch, flight, recovery and return to the bridge. You cannot save during a raid or a sortie, or refit during an order.

**Retry raid** restores the pre-alarm ship, cargo, orders, clock and fittings, then replays the same attack. It discards the failed attempt. Each new encounter takes its maximum once from the active gas. Selling helium restores hydrogen for future raids. No damage carries past the encounter and no sale, repurchase or retry can stack a health bonus. **Recover at port** forfeits the order and keeps the fittings. Sandbox keeps its own standard aircraft and 100 HP encounter.
