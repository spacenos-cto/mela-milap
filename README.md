# Mela Milap: a lost-and-found desk that lends its AI

**At the Kumbh Mela, the people who get lost are the ones a smartphone can't help: elders with no phone who can't read, children, dialect speakers. And at the peak, networks slow down.** Mela Milap is a Khoya-Paya (lost-and-found) desk app that works with or without internet. Live: https://mela-milap.web.app
The desk laptop runs Gemini Nano in Chrome and **lends it to volunteer phones that have no on-device AI**, over the desk's own Wi-Fi or hotspot, with no internet.
When signal returns, desks match across the whole Mela through Firebase (Cloud Firestore + cloud Gemini).

Prototype. Every report in this repo is synthetic.

**Result (STUDY.md):** on 50 lost/found pairs + 15 look-alike decoys, Gemini Nano + plain code confidently matched **37 of 50 families (74%)** vs **30 (60%)** for code alone, with **0 wrong "likely" matches**. Failures are published.

## Who it's for
A 70-year-old woman separated from her son at the Kumbh. She can't read, has no phone, speaks Awadhi.
A volunteer types what she says: *"old lady approx 70, hari saree, Gonda ki hai, beta Ramesh ko dhundh rahi"*.
Maha Kumbh 2025 (660 million visits in 45 days) reunited 50,000+ people, 35,083 of them through 10 digital Khoya-Paya desks. Next: Nashik Kumbh 2027.

## For judges
- **`app/landing.html`**: one page that explains the product with the sound off (problem, how it works, a live radar, screenshots, measured results, how to try it).
- **`DEMO.md`**: the 3-minute demo script. Desk → Tools → **Reset to clean demo** wipes test data and puts 12 people "found at other desks" on the board, so a live family report finds a match on stage.

## Wristbands at the gate, and a desk that speaks
- **Entry gate (`app/band.html`):** a family makes a QR **wristband** for a child or elder (name, age, district, clothes, family member) and gets a **family card** with a 4-digit **reunion code**. Printable; works with no internet. All data sits inside the code.
- **Scan the band:** any volunteer phone (in the app, or with the normal camera app) or the desk's laptop camera reads it. No typing, no AI. A matching family card gives a certain match ("same wristband MM-GBBBK").
- **Safe handover:** when the family registered a card, the desk hands the person over only after the 4-digit code matches. A wrong code shows "Do not hand over".
- **Speaker (`app/src/speaker.js`):** every new arrival can be announced. A Hindi script (plus English) is written from the report fields, shown full-screen, preceded by a two-tone chime and read aloud with the browser's offline voice. On Windows, add the Hindi voice in Settings > Time & language > Speech; otherwise it reads the English version.

## Design
"Mission Control": a dark navy operations console. Blue = action and live, amber = a person must check, green = confirmed match, red = stop. Geist for the interface and Geist Mono for codes, call signs and numbers. QR codes stay black-on-white so cameras read them; wristbands and family cards stay light because they are printed. Fonts are bundled in `app/fonts/` (SIL Open Font License) so the look holds offline. Screenshots are in `screenshots/`; Devpost gallery images in `devpost/`.

## Anyone in the crowd can report: the beacon hop
**Three screens, one design system** (dark operations look, line icons, live radar):
| Screen | Who | File |
|---|---|---|
| **Beacon** | Any pilgrim: "I lost someone", "I found someone alone", "I am lost" | `app/sos.html` |
| **Volunteer** | Orange-vest volunteers: report, or scan and carry beacons | `app/index.html` |
| **Desk** | Khoya-Paya desk laptop: radar, matches, board, tools | `app/desk.html` |

How a report hops with no internet:
1. The pilgrim's phone turns the message into a **beacon** (a glowing QR code, `MMB1` packet: id, kind, text, hop list).
2. A volunteer scans it, in the app or with the phone's normal camera (the code is a link back to the volunteer screen). The volunteer phone **carries** it and adds its call sign to the hop list.
3. As soon as the volunteer phone links to a desk, it **forwards** the beacon. It can also hand the beacon to another volunteer (a relay QR).
4. The desk reads it, matches it, and shows the route on its radar and in the signal log (`PILGRIM → V-72T → DESK`). A beacon carried twice is stored once.
5. The volunteer shows a **reply code** (`MMR1`). The pilgrim scans it, and their hop track lights up: You → Volunteer → Desk → Match.

v2, automatic phone-to-phone discovery with no scan, needs a native Android app: see `ANDROID-MESH-PLAN.md`.

## How a report is read (router, per report)
1. **This phone's own Nano** (if it has one): `ON THIS PHONE`.
2. **Borrowed desk Nano** over the local link: `DESK NANO (borrowed)`. Nothing goes to the internet.
3. **Cloud Gemini** when there is signal and no desk: `CLOUD`.
4. **Nothing reachable:** a code-only preview right away, and the report waits on the phone until a desk or signal appears.

The model only fills fields (name, gender, age, home district, clothes, family member + relation).
**Plain code does every match** (`app/src/core/matcher.js`), so each match shows its reasons ("both from gonda (+3) · family name Ramesh (son) matches (+4)").
Cloud Gemini only gives a **second look** at "possible" pairs across two desks.

## Two local links (both work with no internet)
| | Link A: desk server | Link B: WebRTC + QR |
|---|---|---|
| How | Phone opens `http://<laptop-ip>:8080/` (QR on the desk screen) | Phone opens the app from the web; desk shows a QR, phone shows a QR back, desk camera scans it |
| Needs | Node on the laptop | The phone app hosted on HTTPS once (it then works offline) |
| Limits | Phone page isn't a secure context (no offline reload, no cloud fallback on that page) | QR handshake per phone; the laptop needs a camera (or paste the code) |
| Files | `server/desk-server.mjs` | `app/src/link-rtc.js` |

## Run it
```
npm install
npm test
npm start
```
Then on the desk laptop open `http://localhost:8080/desk.html` in Chrome with Gemini Nano (Prompt API) enabled, and tick **Lend my Nano**.
Phones: join the same Wi-Fi or the laptop's hotspot (mobile data off), scan the QR. If phones can't connect, allow Node.js through Windows Firewall on Private networks.

## Firebase
- Firebase AI Logic: `ONLY_ON_DEVICE` for Nano (desk, or a phone with Nano), `ONLY_IN_CLOUD` for cloud reading and second looks. A tripwire throws if an on-device call reports a cloud source.
- App Check on every cloud call. Cloud Firestore (with local cache, so offline writes queue) for cross-desk sync. Enabled on the demo project with `firestore.rules` deployed (anyone can read; writes must be a lost/found report with allowed fields; no deletes).
- Firebase files are in `app/vendor/` so the app loads with no internet.

## Files
- `app/desk.html`, `app/src/desk.js`: desk board, lending switch, links, lending log, cross-desk sync.
- `app/index.html`, `app/src/phone.js`: volunteer phone + router + offline queue.
- `app/src/core/`: fields schema, aliases (districts, colours, clothes, relation words), rules extractor, matcher, study scorer.
- `app/data/reports.json`: 50 synthetic lost/found pairs (10 marked hard) + 15 distractors.
- `app/study.html`, `STUDY.md`: the matching study.

Licence: Apache-2.0.
