# Mela Milap v2: Android auto-mesh (plan, not built)

**Goal:** a pilgrim's phone with no internet finds a volunteer phone nearby **by itself**, with no QR scan, and the report hops phone to phone until it reaches a Khoya-Paya desk.

The web version (v1, built) does the same hop with a **QR beacon + one scan**. A browser cannot discover other phones on its own; only a native app can.

## How it works
1. **Native Android app** (Kotlin) using **Google Nearby Connections** (`P2P_CLUSTER` strategy): Bluetooth, BLE and Wi-Fi Direct, no pairing, no internet, roughly 100 m range.
2. Every phone **advertises and discovers** under the service id `org.melamilap.mesh`. Roles in the advertised name: `P` pilgrim, `V` volunteer, `D` desk.
3. **Packet** = the same beacon JSON as v1 (`id, k, t, at, h[]`): one format for web and app.
4. **Routing: store, carry, forward.**
   - A pilgrim's phone sends its packet to every volunteer or desk phone it sees.
   - A volunteer phone keeps packets and forwards them to any desk it meets, or to other volunteers (at most 6 hops, `h[]` grows by one each hop).
   - Packets are deduplicated by `id`.
5. **Desk link:** a small Android "desk bridge" phone sits next to the desk laptop, joins the mesh, and posts packets to `desk-server` over local Wi-Fi (`/api/ask`, which already accepts `hops` and `packetId`). The laptop keeps doing the Nano reading and matching.
6. **Reply:** the desk's answer (`MMR1` reply: delivered / match at which desk) travels back along the reverse path, then shows on the pilgrim's phone as a notification.
7. **AI on phones:** none needed for the mesh itself. Phones with Gemini Nano (Pixel 9+, Galaxy S24+) can read the note themselves through Firebase AI Logic's Android hybrid mode; others rely on the desk.

## Limits to design around
- Pilgrims must **install the app beforehand**: QR posters at railway stations and entry gates while there is signal, plus app-to-app sharing.
- Nearby Connections runs **in the foreground** and drains battery. Advertise in short bursts, and only while a report is pending.
- Android 12+ needs the Bluetooth scan/advertise/connect and nearby Wi-Fi permissions, with a clear explanation screen.
- **Abuse:** limit packets per phone, keep packets to 2 KB, ignore unknown fields. Signing is v3.

## Build plan (about 6–8 days)
1. Day 1–2: Kotlin app with advertise, discover and connect; send the packet JSON; tested with 2 phones.
2. Day 3: store-carry-forward queue (Room DB), dedup, hop limit.
3. Day 4: desk bridge mode posting to `desk-server`; reverse-path replies.
4. Day 5: UI in the same design system (dark, radar, hop track). Reuse the web screens' copy.
5. Day 6: field test in a crowded place with 4+ phones; measure delivery rate, hops and time to desk. Publish the failures.
6. Day 7–8: battery work, permission screens, Play internal test track.

## Needs
- **2+ Android phones** to test (the Pixel 7 works: the mesh needs no Nano), plus Android Studio.
- No paid services. Firebase stays free tier.
