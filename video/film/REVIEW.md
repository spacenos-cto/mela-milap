# Review (30 Nov 2026)

`npx hyperframes check`: passes (no errors, no warnings) after these fixes:
- Titles animated word-by-word were missing their word spans (7 scenes).
- "3–20 crore" collided with the Hajj/stadiums list; "MELA MILAP" touched the stamp (scenes 7, 14).
- Text under the 28 px phone floor (labels, desk boxes, radar label, chart axis).
- Dead stretches at 21–25 s and 48–51 s; empty first frame.

Frame review (26 frames, then re-checked):
- Beacon scene: phones ran into the captions and the title overlapped the airplane stamp → smaller phones, stamp and hop row lower.
- Radar: orange "ping" dots were visible from the start → they now only appear while flying into the desk.
- Match scene: blank stage for 3 s → the desk card arrives at 1.4 s.
- Announcement: the screenshot's technical footnote ("No Hindi voice installed…") showed at the bottom → cropped out.
- Closing card: tagline wrapped into "Ready for Nashik 2027" → one line.

Known limits:
- I can't hear the render; voice timing comes from the transcript, captions from the script text.
- No music bed (voice-led explainer). Add one only from a licensed or free source.
- Runtime 3:00.0 exactly (voice sped up 4.5% from 3:06 with ffmpeg).
