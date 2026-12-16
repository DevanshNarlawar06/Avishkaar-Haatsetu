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
FADE = 0.2  # each shot dips in and out; a cross-fade needs two shots in memory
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


# Every shot is written with the same settings, so they can be joined by copying.
SHOT = ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "27", *ENCODE]


def _dips(length: float, *, start_dip: bool, end_dip: bool = True) -> str:
    out = f",fade=t=in:st=0:d={FADE}" if start_dip else ""
    if end_dip:
        out += f",fade=t=out:st={round(length - FADE, 3)}:d={FADE}"
    return out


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


# Each Noto Sans file holds one script, and the Devanagari one has no English
# letters: drawn with it, an English caption is a row of empty boxes.
NOTO = Path("/usr/share/fonts/truetype/noto")
SCRIPTS = {
    0x0900: "Devanagari",
    0x0980: "Bengali",
    0x0A00: "Gurmukhi",
    0x0A80: "Gujarati",
    0x0B00: "Oriya",
    0x0B80: "Tamil",
    0x0C00: "Telugu",
    0x0C80: "Kannada",
    0x0D00: "Malayalam",
}


def _font_for(text: str, default: str) -> str:
    """The Noto font for the script of this line, else the one font we have."""
    script = next((SCRIPTS[ord(c) & ~0x7F] for c in text if ord(c) & ~0x7F in SCRIPTS), "")
    face = NOTO / f"NotoSans{script}-Regular.ttf"
    return str(face) if face.exists() else default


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
        videos: list[Path] = []
        sounds: list[Path] = []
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
                length = round(length * FPS) / FPS  # whole frames, so picture and sound stay in step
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
                face = _font_for(seg.caption, font)
                rows, size = _fit(seg.caption, face, 50)
                for k, row in enumerate(rows):
                    tf = d / f"cap{i}-{k}.txt"
                    tf.write_text(row, encoding="utf-8")
                    up = 230 + (len(rows) - 1 - k) * (size + 52)
                    chain += "," + _caption(tf, face, size, f"h-th-{up}")
            chain += f",trim=duration={length},setpts=PTS-STARTPTS"
            chain += _dips(length, start_dip=i > 0)
            # Ambient audio of the clip, or silence of the same length.
            if has_audio:
                sound = (
                    f"[0:a]apad,atrim=duration={length},asetpts=PTS-STARTPTS,aresample=44100,"
                    "aformat=channel_layouts=mono"
                )
            else:
                sound = f"anullsrc=r=44100:cl=mono,atrim=duration={length}"
            # One ffmpeg run per shot, so only one full-size clip is ever open.
            video, wav = d / f"shot{i}.mp4", d / f"shot{i}.wav"
            _run(
                [*base, *source, "-filter_complex", f"{chain}[v];{sound}[a]"]
                + ["-map", "[v]", *SHOT, "-t", str(length), str(video)]
                + ["-map", "[a]", "-c:a", "pcm_s16le", "-t", str(length), str(wav)]
            )
            videos.append(video)
            sounds.append(wav)
            lengths.append(length)

        # End card: colour field, her name and price, and the passport QR.
        n = len(segments)
        source = ["-f", "lavfi", "-t", str(END_SECONDS), "-i", f"color=c={NEEL}:s={W}x{H}:r={FPS}"]
        end_chain = "[0:v]setsar=1,format=yuv420p"
        graph: list[str] = []
        if qr_png:
            qr = d / "qr.png"
            qr.write_bytes(qr_png)
            source += ["-loop", "1", "-framerate", str(FPS), "-t", str(END_SECONDS), "-i", str(qr)]
            graph.append("[1:v]scale=300:300,format=rgba,fade=in:st=0.5:d=0.5:alpha=1[qr]")
        if font:
            lines = [ln for ln in (end_lines or []) if ln.strip()][:4]
            y = 210
            for k, line in enumerate(lines):
                is_price = line.strip().startswith("₹")
                # A name or a price is one line. A long title may take two.
                most = 1 if k == 0 or is_price else 2
                face = _font_for(line, font)
                rows, size = _fit(line, face, 64 if k == 0 else (60 if is_price else 40), most)
                for r, row in enumerate(rows[:most]):
                    tf = d / f"end{k}_{r}.txt"
                    tf.write_text(row, encoding="utf-8")
                    end_chain += "," + _caption(
                        tf,
                        face,
                        size,
                        str(y + r * round(size * 1.25)),
                        HALDI if is_price else KHADI,
                        box=False,
                        fade_at=0.1 + k * 0.15,
                    )
                y += 86 + (len(rows[:most]) - 1) * round(size * 1.25)
            if qr_png:
                hindi = any("\u0900" <= ch <= "\u097f" for line in lines for ch in line)
                # Two lines, not one: no single font draws both scripts.
                scans = ["स्कैन करें"] if hindi else []
                scans.append("Scan to meet the maker")
                for k, scan in enumerate(scans):
                    tf = d / f"scan{k}.txt"
                    tf.write_text(scan, encoding="utf-8")
                    face = _font_for(scan, font)
                    end_chain += "," + _caption(
                        tf, face, 32, str(1010 + k * 48), KHADI, box=False, fade_at=0.8
                    )
        graph.append(f"{end_chain}[card]")
        out = f"format=yuv420p{_dips(END_SECONDS, start_dip=True, end_dip=False)}[v]"
        graph.append(f"[card][qr]overlay=(W-w)/2:640:format=auto,{out}" if qr_png else f"[card]{out}")
        video = d / "end.mp4"
        _run(
            [*base, *source, "-filter_complex", ";".join(graph)]
            + ["-map", "[v]", *SHOT, "-t", str(END_SECONDS), str(video)]
        )
        videos.append(video)
        lengths.append(END_SECONDS)
        total = round(sum(lengths), 2)

        # Join: the finished shots are copied end to end, only the sound is mixed.
        video_list, sound_list = d / "videos.txt", d / "sounds.txt"
        video_list.write_text("".join(f"file '{v.name}'\n" for v in videos), encoding="utf-8")
        sound_list.write_text("".join(f"file '{a.name}'\n" for a in sounds), encoding="utf-8")
        args = [*base, "-f", "concat", "-i", str(video_list), "-f", "concat", "-i", str(sound_list)]
        af = [f"[1:a]apad,atrim=0:{total}[amb]"]
        if voice and audio_mode in ("voice", "mix"):
            vpath = d / "voice"
            vpath.write_bytes(voice)
            args += ["-i", str(vpath)]
            af.append(f"[2:a]aresample=44100,aformat=channel_layouts=mono,apad,atrim=0:{total}[vox]")
            level = 0 if audio_mode == "voice" else 0.25
            af.append(
                f"[amb]volume={level}[ambq];[vox][ambq]amix=inputs=2:duration=first:normalize=0[aout]"
            )
        else:
            af.append("[amb]anull[aout]")
        af.append(f"[aout]afade=t=out:st={max(total - 0.8, 0)}:d=0.8[afinal]")

        out_path = d / "reel.mp4"
        args += ["-filter_complex", ";".join(af), "-map", "0:v", "-map", "[afinal]"]
        args += ["-c:v", "copy", "-c:a", "aac", "-b:a", "80k", "-ac", "1"]
        _run([*args, "-movflags", "+faststart", "-t", str(total), str(out_path)])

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
