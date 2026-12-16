"""The reel engine. Separate from kits, and optional.

Why not "three photos with a zoom": a slideshow of stills does not read as a
reel on Instagram or WhatsApp Status. People stop scrolling for motion and
hands at work. So the engine works from short making-of clips she films, and
a kit is complete without any reel at all: photos are enough for the listing,
the maker page and the passport.

How it works
------------
1. Plan (templates.py, planner.py). She picks a template; the app shows a
   guided shot list, one card per clip, in her language: "Film your hands at
   the loom for 5 seconds", "Hold the finished piece and turn it slowly".
   Each shot already has its caption, taken from her own story (kit.reel_spec
   lines), so she never types.

   Templates:
     making_of     hands at work -> detail -> tool/material -> finished piece
     before_after  raw material -> the work -> the finished piece
     meet_maker    her face saying her name -> hands -> the piece

2. Film. 2 to 5 clips, 2 to 30 seconds each. A photo may stand in for a
   missing shot (it gets a slow zoom), but at least two shots must be real
   video, or there is no reel: the engine says so rather than faking motion.

3. Render (render.py). For each clip the engine takes a steady stretch away
   from the shaky start, crops to 9:16, warms the colour slightly, and fades
   in the caption. Shots follow each other with a short dip. Sound is her
   choice:
     voice    her voice note from the kit
     ambient  the craft's own sound (loom clack, chisel, wheel)
     mix      her voice over the craft sound at a quarter volume
   The end card shows her name, village and price, and the origin passport QR,
   so a buyer who screenshots the reel can still scan through to her.

4. Output: 720x1280 H.264, 10 to 20 seconds, under 4 MB, plus a poster frame.

Runs as its own job (kind "reel") so a slow render never holds up a kit.
"""
