# Mela Milap: Devpost submission text

**Project name (max 60 chars):**
Mela Milap: One laptop. Every phone. Nobody left behind. (56 chars)

**Elevator pitch (Devpost's 200-character box):**
At the world's biggest festival, grandmas get lost and the network crawls. One laptop running Gemini Nano lends its AI to every cheap phone nearby, offline, to reunite families.

**Tagline (short line for slides or social posts):**
One laptop. Every phone. Nobody left behind.

**Thumbnail:** `devpost/thumbnail.png` (3:2, 2400×1600)

---

## Inspiration

Kamla is 80. She came to the Kumbh Mela with her grandson Sunil. So did a lot of other people: about **660 million visits in six weeks**, roughly twice the population of the United States. Then she turned around for one second.

She doesn't have Gemini Nano. She doesn't have mobile data. She has a red saree and a very loud opinion about where Sunil went.

The Kumbh is a Hindu pilgrimage held every few years on India's rivers, and it is the biggest gathering on Earth. In 2025 its lost-and-found desks reunited **more than 50,000 people**, about a full baseball stadium's worth, and they still run mostly on paper and a loudspeaker. At the peak, the cell network crawls: Ookla measured 5G speeds **down 40%**. The people who get lost are mostly elderly people and kids, the very people a smartphone can't help. The next one, in Nashik in 2027, is already on the calendar.

So we asked: what if one laptop with on-device AI could think for everyone around it?

## What it does

**Mela Milap ("fair reunion") is a lost-and-found desk that lends its brain.**

1. **Gate:** each pilgrim gets a printed wristband with a QR code. The family keeps a matching card with a reunion code.
2. **Crowd:** anyone can raise a "beacon" from the web page: *I lost someone*, *I found someone alone*, or *I am lost*. It works with no internet.
3. **Volunteers:** a volunteer's phone scans the beacon or the wristband and carries it to the desk, hopping phone to phone if needed, like a relay race with chai breaks.
4. **Desk:** the laptop runs **Gemini Nano in Chrome**. It reads messy Hinglish and Awadhi notes, finds the match, and announces it over the speaker in Hindi. It only hands the person over when the family shows the right reunion code.

No app install. A volunteer's cheap phone borrows the laptop's Nano over local Wi-Fi. When there is signal, cloud Gemini takes a second look at uncertain matches. When the network crawls, everything still runs on the desk's Nano.

## How we built it

1. **Borrow-a-Nano:** Chrome's Prompt API runs through Firebase AI Logic (`ONLY_ON_DEVICE`). Phones reach the desk over a tiny Node relay or a WebRTC data channel set up by scanning QR codes (no internet, no STUN).
2. **Code first, Nano fills the gaps:** plain code reads the note, and Nano writes one short line to fill only the fields code missed. Nano's guesses are "soft": they can add points but can never veto a match.
3. **QR packets as URLs:** a normal camera app opens a beacon or a wristband. No app to install.
4. **Offline PWA:** a service worker, bundled fonts, a canvas radar, and Hindi speech through `speechSynthesis`.

## Challenges we ran into

1. **Nano with a JSON schema took 19 seconds and made things up.** It called a woman male, invented a red saree, and promoted a grandson to grandma. We switched to line mode (about 5 seconds) with code-first gap-filling.
2. **Nano's guesses blocked real matches.** So we made its fields soft, so a guess can never say "no".
3. **Look-alikes:** another old woman from the same district in the same saree almost got the wrong family. Now a "strong" match needs a name clue, and the final handover needs the reunion code.

## Accomplishments we're proud of

1. **Nano + code confidently matched 37 of 50 families (74%), against 30 (60%) for code alone.** That's on our test set of 50 lost/found pairs plus 15 look-alike decoys.
2. **Zero wrong matches marked "strong", in every run.**
3. We published our failures in STUDY.md, including the run where Nano made things worse.

## What we learned

On-device AI doesn't need to be on *every* device. One laptop is enough for a whole crowd. And the best use of an LLM is often the quiet one: filling in gaps, never vetoing.

## What's next

1. Test on real phones at a real desk, with consented and anonymised Khoya-Paya notes.
2. Build an Android app with a Bluetooth/Wi-Fi Direct mesh, so beacons hop without a hotspot.
3. Make it ready for **the next Kumbh, in Nashik in 2027**.

## Try it

1. **Live:** https://mela-milap.web.app (the desk runs fully in your browser, with demo data loaded).
2. **Video:** 3 minutes, captions on every line.

*All test data is synthetic. Kamla and Sunil are made up. The 50,000+ reunions are real.*

---

## Built with (Devpost tags)

javascript, html5, css3, node.js, chrome, gemini-nano, chrome-prompt-api, firebase, firebase-ai-logic, firebase-hosting, cloud-firestore, firebase-app-check, webrtc, server-sent-events, service-workers, pwa, web-speech-api, web-audio-api, canvas, barcodedetector-api, jsqr

## "Try it out" links

1. https://mela-milap.web.app (start here: the one-page explainer for judges)
2. https://mela-milap.web.app/desk.html (the desk laptop, with demo data loaded)
3. https://mela-milap.web.app/sos.html (pilgrim beacon: open on a phone)
4. https://mela-milap.web.app/index.html (volunteer phone)
5. https://mela-milap.web.app/band.html (entry-gate wristband maker)

## Image gallery (upload in this order, 3:2, from `devpost/`)

1. `gallery-1.png`: Lost in a crowd of 660 million, found by one laptop: the desk's Gemini Nano is lent to every phone nearby, with no internet.
2. `gallery-2.png`: The problem: 660M visits in 45 days, 50,000+ people lost and reunited, mobile 5G 40% slower at the peak.
3. `gallery-3.png`: Step 1. At the entry gate, elders and kids get a wristband; the family keeps a card with a 4-digit reunion code.
4. `gallery-4.png`: Step 2. No signal? Anyone's phone becomes a beacon: a code any volunteer can scan.
5. `gallery-5.png`: Step 3. Borrow-a-Nano: a cheap phone sends the note over local Wi-Fi and the desk laptop's Gemini Nano reads it.
6. `gallery-6.png`: Step 4. The desk finds the family and lists every reason for the match.
7. `gallery-7.png`: A match is announced on the loudspeaker in Hindi, for people a smartphone can't help.
8. `gallery-8.png`: Wrong reunion code? No handover. AI suggests, a person decides.
9. `gallery-9.png`: Measured: Nano + code confidently matched 74% of families vs 60% for code alone, with 0 wrong "likely" matches.

---

## Form answers (#BuildHybridAI)

### Explain how your project meets the main technology requirement

Mela Milap is a **Web/Chrome** app built on **Firebase AI Logic hybrid inference**. The hybrid split *is* the product: one laptop's on-device Gemini Nano serves a whole crowd of phones, and cloud Gemini is used only when signal allows.

1. **On-device (Gemini Nano in Chrome):** `getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE })` reads each report on the desk laptop (`app/src/ai.js:44`). A tripwire throws if `inferenceSource` is ever not `on_device` (`ai.js:47`), so a "private" read can never silently go to the cloud.
2. **Borrow-a-Nano:** phones without Nano send their report to the desk over local Wi-Fi (a Node relay or a WebRTC data channel set up by QR code), and the desk runs it on its own Nano. A phone picks the route in this order: its own Nano → the desk's Nano → cloud → an offline queue (`app/src/phone.js`).
3. **Cloud (Gemini via Firebase AI Logic):** `InferenceMode.ONLY_IN_CLOUD` fills fields for phones that have signal but no desk, and gives a "second look" at uncertain matches (`ai.js:66`, `ai.js:78`, `desk.js:365`).
4. **Code first, AI fills gaps:** plain code reads every note; Nano only fills empty fields, and its guesses can add points but never veto a match. Measured on 50 test pairs: 74% confident matches with Nano + code vs 60% with code alone, and 0 wrong "strong" matches (`STUDY.md`).
5. **Other Firebase products:** **Cloud Firestore** is the shared list across desks: each desk keeps reports on the laptop, and when signal returns the Sync button pushes its reports and pulls other desks' reports, so a family at Sector 2 can find a person found at Sector 6. The offline persistent cache queues writes made with no signal (`app/src/sync.js:12`). Deployed security rules allow only lost/found reports with fixed fields, text under 2,000 characters, and no deletes (`firestore.rules`). Also used: App Check with reCAPTCHA v3 (`ai.js:18`) and Firebase Hosting.

### URL to a working demo

https://mela-milap.web.app

### Testing instructions

No login or credentials are needed. Use **Chrome desktop 139 or newer**.

1. **To see Gemini Nano on-device (optional):** in `chrome://flags`, enable *Prompt API for Gemini Nano* and *Enables optimization guide on device*, then restart Chrome. Without Nano, the desk still works on plain code, and the screen says so.
2. **Desk (2 minutes):** open https://mela-milap.web.app/desk.html. Demo reports are already loaded. Under **New report**, choose **"A family looking for someone"** and paste: `My mother Sita Devi, 72 years, from Gonda. Green saree, white shawl. Reported by son Ramesh.`, then click **Find a match**. A match card shows every reason for the match.
3. **Wristband → volunteer (1 minute):** open https://mela-milap.web.app/band.html, click **Use an example → Make wristband**, then **"Test: open as a volunteer would"**. The volunteer phone reads the wristband with no typing and no AI, and carries it to the desk.
4. **Pilgrim beacon on a phone:** open https://mela-milap.web.app/sos.html, choose **"I am lost"**, write a line, and send. With no desk in range, it shows a beacon QR code that any volunteer phone can scan.
5. **Full offline multi-device test:** run `npm start` on a laptop (desk at `http://localhost:8080/desk.html`), connect phones to the same Wi-Fi or hotspot, and scan the desk's QR code. The phones now borrow the laptop's Nano.

### Open-source license URL

https://github.com/spacenos-cto/mela-milap/blob/main/LICENSE (Apache-2.0)

Repository: https://github.com/spacenos-cto/mela-milap
