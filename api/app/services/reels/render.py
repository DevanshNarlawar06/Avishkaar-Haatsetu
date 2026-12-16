"""ffmpeg renderer for making-of reels. See the package docstring for the idea."""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import threading
from dataclasses import dataclass
from pathlib import Path

from PIL import ImageFont

from app.core.config import settings
from app.core.logging import get_logger

log = get_logger(__name__)

W, H, FPS = 720, 1280, 30
SAFE_X = 56  # keep captions this far from the left and right edges
FADE = 0.35  # cross-fade between shots
END_SECONDS = 3.2
MAX_BYTES = 4 * 1024 * 1024
NEEL, KHADI, HALDI = "0x1F2E6B", "0xF6F1E6", "0xE2A019"


class ReelError(Exception):
    """Could not render. The message is safe to show the artisan."""


FAILED_CLIPS = "The reel could not be made from these clips. Try filming again."
# One render at a time, and few threads: the server has 512 MB, and ffmpeg's
# memory grows with every frame thread and every full-size input it holds.
_ONE_AT_A_TIME = threading.Lock()
LEAN = ["-threads", "1"]  # before an input: how many threads decode it
ENCODE = ["-threads", "2", "-pix_fmt", "yuv420p"]


def _run(args: list[str]) -> None:
    try:
        subprocess.run(args, check=True, capture_output=True, timeout=300)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as exc:
        err = (getattr(exc, "stderr", b"") or b"").decode(errors="ignore")
        log.error(
            "reel_render_failed",
            code=getattr(exc, "returncode", None),
            error=err[-600:] or str(exc),
        )
        raise ReelError(FAILED_CLIPS) from exc


@dataclass
class Segment:
    data: bytes
    is_video: bool
    seconds: float
    caption: str = ""


@dataclass
class Rendered:
    video: bytes
    poster: bytes
    seconds: float


def available() -> bool:
    return shutil.which(settings.FFMPEG_BIN) is not None


def _ffprobe() -> str:
    probe = Path(shutil.which(settings.FFMPEG_BIN) or "ffmpeg").with_name(
        "ffprobe.exe"
        if settings.FFMPEG_BIN.endswith(".exe") or shutil.which("ffprobe.exe")
        else "ffprobe"
    )
    return str(probe) if probe.exists() else (shutil.which("ffprobe") or "ffprobe")


def probe(path: Path) -> tuple[float, bool]:
    """(duration seconds, has audio) for a clip."""
    try:
        out = subprocess.run(
            [
                _ffprobe(),
                "-v",
                "error",
                "-show_entries",
                "format=duration:stream=codec_type",
                "-of",
                "json",
                str(path),
            ],
            check=True,
            capture_output=True,
            timeout=30,
        ).stdout
        info = json.loads(out or b"{}")
    except (subprocess.SubprocessError, OSError, ValueError) as exc:
        raise ReelError("One of the clips could not be read. Please film it again.") from exc
    duration = float((info.get("format") or {}).get("duration") or 0)
    has_audio = any(s.get("codec_type") == "audio" for s in info.get("streams", []))
    return duration, has_audio


def _esc(value: str) -> str:
    return value.replace("\\", "/").replace(":", "\\:").replace("'", "\\'")


FONT_FALLBACKS = (
    "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf",
    "C:/Windows/Fonts/Nirmala.ttc",
    "/System/Library/Fonts/Supplemental/DevanagariMT.ttc",
)


def _font() -> str | None:
    """The configured font, else the first Devanagari font this machine has."""
    for candidate in (settings.REEL_FONT_PATH, *FONT_FALLBACKS):
        if candidate and Path(candidate).exists():
            return candidate
    return None


def _fit(text: str, font: str, size: int, lines: int = 2) -> tuple[list[str], int]:
    """Wrap a caption so it stays inside the frame, shrinking it only if it
    would still need more than `lines` lines."""
    room = W - 2 * SAFE_X
    words = text.split()
    while True:
        face = ImageFont.truetype(font, size)
        rows: list[str] = []
        for word in words:
            longer = f"{rows[-1]} {word}" if rows else word
            if rows and face.getlength(longer) <= room:
                rows[-1] = longer
            else:
                rows.append(word)
        fits = len(rows) <= lines and all(face.getlength(r) <= room for r in rows)
        if fits or size <= 30:
            return rows, size
        size -= 2


def _caption(
    textfile: Path,
    font: str,
    size: int,
    y: str,
    color: str = "white",
    box: bool = True,
    fade_at: float = 0.25,
) -> str:
    parts = [
        f"fontfile='{_esc(font)}'",
        f"textfile='{_esc(str(textfile))}'",
        f"fontsize={size}",
        f"fontcolor={color}",
        "x=(w-text_w)/2",
        f"y={y}",
        # Fade the caption in instead of slamming it on with the cut.
        f"alpha='if(lt(t,{fade_at}),0,if(lt(t,{fade_at + 0.4}),(t-{fade_at})/0.4,1))'",
    ]
    if box:
        parts += ["box=1", "boxcolor=0x1B1A17@0.55", "boxborderw=22"]
    return "drawtext=" + ":".join(parts)


def window(clip_seconds: float, wanted: float) -> tuple[float, float]:
    """Pick the stretch of a clip to use: skip the shaky first moment, and the
    last half second when she reaches for the button."""
    if clip_seconds <= wanted + 0.6:
        start = min(0.3, max(clip_seconds - wanted, 0))
        return start, max(min(wanted, clip_seconds - start), 1.0)
    usable = clip_seconds - 0.5
    start = min(max(clip_seconds * 0.15, 0.4), usable - wanted)
    return round(start, 2), wanted


def render(segments: list[Segment], **options) -> Rendered:
    with _ONE_AT_A_TIME:
        return _render(segments, **options)


def _render(
    segments: list[Segment],
    *,
    audio_mode: str = "mix",
    voice: bytes | None = None,
    end_lines: list[str] | None = None,
    qr_png: bytes | None = None,
    max_seconds: float | None = None,
) -> Rendered:
    if not available():
        raise ReelError("Reel making is not available on this server right now.")
    if not segments:
        raise ReelError("Film at least two clips to make a reel.")

    max_seconds = float(max_seconds or settings.REEL_MAX_SECONDS)
    font = _font()
    if font is None:
        log.warning("reel_font_missing", path=settings.REEL_FONT_PATH)

    with tempfile.TemporaryDirectory(prefix="reel-") as tmp:
        d = Path(tmp)
        base = [settings.FFMPEG_BIN, "-y", "-loglevel", "error", "-filter_complex_threads", "1"]
        args = list(base)
        vf: list[str] = []
        af: list[str] = []
        lengths: list[float] = []

        # Fit the shots into the budget left after the end card.
        budget = max_seconds - END_SECONDS
        wanted_total = sum(s.seconds for s in segments)
        scale = min(1.0, budget / wanted_total) if wanted_total else 1.0

        for i, seg in enumerate(segments):
            wanted = max(2.0, seg.seconds * scale)
            src = d / f"in{i}"
            src.write_bytes(seg.data)
            seg.data = b""  # on disk now; do not hold every clip in memory too
            if seg.is_video:
                clip_len, has_audio = probe(src)
                start, length = window(clip_len, wanted)
                length = round(length * FPS) / FPS  # whole frames, so cross-fades line up
                source = [*LEAN, "-ss", str(start), "-t", str(length), "-i", str(src)]
                chain = (
                    f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
                    f"fps={FPS},setsar=1,eq=saturation=1.08:contrast=1.03,format=yuv420p"
                )
            else:
                length, has_audio = round(wanted * FPS) / FPS, False
                source = [*LEAN, "-loop", "1", "-framerate", str(FPS), "-t", str(length)]
                source += ["-i", str(src)]
                chain = (
                    f"[0:v]scale={W * 3 // 2}:{H * 3 // 2}:force_original_aspect_ratio=increase,"
                    f"crop={W * 3 // 2}:{H * 3 // 2},"
                    f"zoompan=z='min(1+0.0018*in,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                    f":d=1:s={W}x{H}:fps={FPS},setsar=1,format=yuv420p"
                )
            if font and seg.caption.strip():
                # One drawtext per line: centring wrapped text inside a single
                # drawtext needs a newer ffmpeg than some servers have.
                rows, size = _fit(seg.caption, font, 50)
                for k, row in enumerate(rows):
                    tf = d / f"cap{i}-{k}.txt"
                    tf.write_text(row, encoding="utf-8")
                    up = 230 + (len(rows) - 1 - k) * (size + 52)
                    chain += "," + _caption(tf, font, size, f"h-th-{up}")
            chain += f",trim=duration={length},setpts=PTS-STARTPTS"
            # Ambient audio of the clip, or silence of the same length.
            if has_audio:
                sound = (
                    f"[0:a]apad,atrim=duration={length},asetpts=PTS-STARTPTS,aresample=44100,"
                    "aformat=channel_layouts=mono"
                )
            else:
                sound = f"anullsrc=r=44100:cl=mono,atrim=duration={length}"
            # Each shot is cut and shrunk on its own, so only one full-size
            # clip is ever open. The join below works on the small copies.
            shot = d / f"shot{i}.mkv"
            _run(
                [*base, *source, "-filter_complex", f"{chain}[v];{sound}[a]"]
                + ["-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "superfast"]
                + ["-crf", "17", *ENCODE, "-c:a", "pcm_s16le", "-t", str(length), str(shot)]
            )
            args += [*LEAN, "-i", str(shot)]
            vf.append(f"[{i}:v]fps={FPS},settb=AVTB,setsar=1,format=yuv420p[v{i}]")
            af.append(f"[{i}:a]atrim=duration={length},asetpts=PTS-STARTPTS[c{i}]")
            lengths.append(length)

        # End card: colour field, her name and price, and the passport QR.
        n = len(segments)
        args += ["-f", "lavfi", "-t", str(END_SECONDS), "-i", f"color=c={NEEL}:s={W}x{H}:r={FPS}"]
        end_chain = f"[{n}:v]settb=AVTB,setsar=1,format=yuv420p"
        next_input = n + 1
        if qr_png:
            qr = d / "qr.png"
            qr.write_bytes(qr_png)
            args += ["-loop", "1", "-framerate", str(FPS), "-t", str(END_SECONDS), "-i", str(qr)]
            vf.append(f"[{next_input}:v]scale=300:300,format=rgba,fade=in:st=0.5:d=0.5:alpha=1[qr]")
            qr_index = next_input
            next_input += 1
        else:
            qr_index = None
        if font:
            lines = [ln for ln in (end_lines or []) if ln.strip()][:4]
            y = 210
            for k, line in enumerate(lines):
                is_price = line.strip().startswith("₹")
                # A name or a price is one line. A long title may take two.
                most = 1 if k == 0 or is_price else 2
                rows, size = _fit(line, font, 64 if k == 0 else (60 if is_price else 40), most)
                for r, row in enumerate(rows[:most]):
                    tf = d / f"end{k}_{r}.txt"
                    tf.write_text(row, encoding="utf-8")
                    end_chain += "," + _caption(
                        tf,
                        font,
                        size,
                        str(y + r * round(size * 1.25)),
                        HALDI if is_price else KHADI,
                        box=False,
                        fade_at=0.1 + k * 0.15,
                    )
                y += 86 + (len(rows[:most]) - 1) * round(size * 1.25)
            if qr_png:
                tf = d / "scan.txt"
                hindi = any("\u0900" <= ch <= "\u097f" for line in lines for ch in line)
                scan = "स्कैन करें · Scan to meet the maker" if hindi else "Scan to meet the maker"
                tf.write_text(scan, encoding="utf-8")
                end_chain += "," + _caption(tf, font, 32, "1010", KHADI, box=False, fade_at=0.8)
        vf.append(f"{end_chain}[vendbase]")
        if qr_index is not None:
            vf.append("[vendbase][qr]overlay=(W-w)/2:640:format=auto,format=yuv420p,settb=AVTB[vend]")
        else:
            vf.append("[vendbase]null[vend]")
        af.append(f"anullsrc=r=44100:cl=mono,atrim=duration={END_SECONDS}[cend]")
        lengths.append(END_SECONDS)

        # Join with cross-fades. Each xfade starts FADE before the previous end.
        labels = [f"v{i}" for i in range(n)] + ["vend"]
        current, elapsed = labels[0], lengths[0]
        for k in range(1, len(labels)):
            out = f"x{k}" if k < len(labels) - 1 else "vout"
            offset = round(elapsed - FADE, 3)
            vf.append(
                f"[{current}][{labels[k]}]xfade=transition=fade:duration={FADE}:offset={offset}[{out}]"
            )
            current, elapsed = out, elapsed + lengths[k] - FADE
        total = round(elapsed, 2)

        af.append(
            "".join(f"[c{i}]" for i in range(n)) + "[cend]" + f"concat=n={n + 1}:v=0:a=1[amb]"
        )
        if voice and audio_mode in ("voice", "mix"):
            vpath = d / "voice"
            vpath.write_bytes(voice)
            args += ["-i", str(vpath)]
            vi = next_input
            af.append(
                f"[{vi}:a]aresample=44100,aformat=channel_layouts=mono,apad,atrim=0:{total}[vox]"
            )
            if audio_mode == "voice":
                af.append(
                    "[amb]volume=0[ambq];[vox][ambq]amix=inputs=2:duration=first:normalize=0[aout]"
                )
            else:
                af.append(
                    "[amb]volume=0.25[ambq];[vox][ambq]amix=inputs=2:duration=first:normalize=0[aout]"
                )
        else:
            af.append(f"[amb]apad,atrim=0:{total}[aout]")
        af.append(f"[aout]afade=t=out:st={max(total - 0.8, 0)}:d=0.8[afinal]")

        out_path = d / "reel.mp4"
        args += [
            "-filter_complex",
            ";".join(vf + af),
            "-map",
            "[vout]",
            "-map",
            "[afinal]",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "27",
            *ENCODE,
            "-c:a",
            "aac",
            "-b:a",
            "80k",
            "-ac",
            "1",
            "-movflags",
            "+faststart",
            "-t",
            str(total),
            str(out_path),
        ]
        _run(args)

        data = out_path.read_bytes()
        if len(data) > MAX_BYTES:
            small = d / "small.mp4"
            subprocess.run(
                [
                    settings.FFMPEG_BIN,
                    "-y",
                    "-loglevel",
                    "error",
                    *LEAN,
                    "-i",
                    str(out_path),
                    "-c:v",
                    "libx264",
                    "-preset",
                    "veryfast",
                    "-crf",
                    "33",
                    *ENCODE,
                    "-c:a",
                    "copy",
                    "-movflags",
                    "+faststart",
                    str(small),
                ],
                check=False,
                capture_output=True,
                timeout=300,
            )
            if small.exists() and small.stat().st_size < len(data):
                data = small.read_bytes()

        poster = d / "poster.jpg"
        subprocess.run(
            [
                settings.FFMPEG_BIN,
                "-y",
                "-loglevel",
                "error",
                "-ss",
                str(min(1.2, total / 3)),
                "-i",
                str(out_path),
                "-frames:v",
                "1",
                "-q:v",
                "4",
                str(poster),
            ],
            check=False,
            capture_output=True,
            timeout=60,
        )
        poster_bytes = poster.read_bytes() if poster.exists() else b""
        log.info("reel_rendered", seconds=total, bytes=len(data), shots=n, audio=audio_mode)
        return Rendered(video=data, poster=poster_bytes, seconds=total)
