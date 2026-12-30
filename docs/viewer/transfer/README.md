# Take your saved passages to desktop

1. Open Aurelia on the original device, using the same browser, profile and site address. A different protocol, hostname or port has different storage. There is no automatic sync.
2. Select the gold folder in the viewer or **ⓘ → Saved passages**. You can also use **Export saved passages** at **/?experience=choose** before downloading any model.
3. **Voyage save** keeps the position, cargo and work in progress. **Port checkpoint** opens at a safe berth. Choose **Export JSON** for each copy you want. The time shown is when you saved on your own clock. Older saves can have no timestamp.
4. Send the files to your computer. Open **Load Game → Import JSON** in the hosted game or the offline **Aurelia.html**. Import one file at a time. [Save after opening](../../passage/saves.md) to keep a local voyage on the computer.

| Viewer | Two local saves | Undated checkpoint beside a damaged slot |
| --- | --- | --- |
| ![Gold folder beside Reset](transfer-entry.jpg) | ![Manual save and checkpoint with local times](transfer.jpg) | ![The other slot remains available](transfer-old.jpg) |

[Landscape export](transfer-wide.jpg)

Cancelling a download leaves both local slots untouched. If a slot changed in another tab, the list refreshes so you can choose again. A blocked browser profile must allow access to the original site storage to read those saves. A save marked **This tab only** lives in that running game. Export it there before closing or reloading.

## On a tablet

Open **ⓘ → Full game options**. Review the download before choosing the full game. Bring a keyboard and mouse. The viewer stays available through **Main Menu → Model Viewer**. If the game holds a temporary save it opens the viewer in a new tab to preserve the original. If the browser blocks that new tab, export the temporary save from **Load Game** first.

![Confirm the download, stay in the viewer or export without a model](transfer-tablet.jpg)

## Verification

Run `npm run build` then `node scripts/transfer-review.mjs`. With a valid voyage partway through replacing the fuse and a separate paid port checkpoint, the test exercises orbit, cutaway, reload and cancellation. It records local storage writes, checks both exported strings against the originals and reopens them in clean browser profiles on the hosted and offline builds. Frame timestamps are held steady during the comparison to keep the fuse mid-stroke. Times, steps, position, fuel, equipment, repair, job, manifest and ledger agree, including one receipt, a 280 ℳ fitting and 62 ℳ left. Both desktop readers reject an altered balance.

The viewer checks the version, slot and basic structure. It copies the original JSON without serializing it again. The desktop reader runs the full terrain, cabin, cargo and account checks. No voyage, deck, terrain or sound module runs during export. The viewer-only checks can run with Playwright `--webkit --viewer-only` or `--firefox --viewer-only`.
