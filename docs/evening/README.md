# The first evening aboard Aurelia

At 18.15 ship time on 1 June 1936 the lake is still in view. Dinner is at seven. A passenger in Cabin 01 has left a boarding card in a guidebook. At the writing desk someone has stopped halfway through a letter to Ruth in Lakehurst. The log shows a watch in progress and a spanner and loose fittings lie by the last entry.

![Writing desk with the lake diary and unfinished correspondence](book.jpg)

| Dinner service | Cabin 01 |
| --- | --- |
| ![Folded dinner menu](menu.jpg) | ![Ticket on top of the case](case.jpg) |
| ![Outbound post](mail.jpg) | ![Local departure chart](chart.jpg) |

The scene is fictional and the props stay put when the voyage clock changes. The Lake Constance chart depicts the initial leg only. The onward route appears on the lounge mural. Permanent signs use the place names from the location menu. The illustrated papers, cards and enamel faces share [one print sheet](../../scripts/evening_prints.py), with separate regions for directions and departure details. The folded menus belong to the two linked table services. The luggage tags travel with the cases.

## Walking the ship

From either window row, the forward end points inboard to the pilots’ cabin. Follow the matching sign above the opening to the ladder. At the aft end, turn inboard, stay on the upper deck and take the passage beneath the Cargo hold sign. Walk beneath the Lark to the aft gallery.

| Forward | Aft |
| --- | --- |
| ![Forward turn from the port promenade](forward.jpg) | ![Aft turn](aft.jpg) |
| ![Return from the keel](saloon.jpg) | ![Hold entrance](hold.jpg) |
| ![Beneath the scout](gallery.jpg) | ![Watch ledger, spanner and gasket](watch.jpg) |

![Cutaway at the lounge](section.jpg)

## Verification

Run `npm run model`, `npm test`, `npm run build` and `npm run test:browser`. The route test uses the walking controller at 2.4 m/s from both window rows. It checks the ladder descent and the path past the saloon stair, cargo and scout. Run `node scripts/evening-review.mjs` to reproduce the approach and detail views with automatic lighting at 17.15 UTC. The first review exposed a column close to the arrows and a rail across the tags. The signs moved 50 cm toward the windows and the tags moved onto the lids.

A first-time visitor trial is outstanding. Start a visitor at Promenade without showing this page. Ask them to reach the pilots’ cabin and then the cargo hold without using the location menu. Record missed turns, including any confusion between the stair and the level passage. Repeat after any revisions.
