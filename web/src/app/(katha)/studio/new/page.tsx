"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Camera, Check, ImagePlus, Mic, Pause, Play, RotateCcw, Square, Trash2, Upload } from "lucide-react";

import { Bi, ErrorNote, Shell, StepList, vars } from "@/components/katha/ui";
import { api, newClientId, type Job } from "@/lib/katha/api";
import { type Recorder, startRecording, toWav } from "@/lib/katha/audio";

type Stage = "speak" | "photos" | "details" | "making";

const PROMPTS = [
  { hi: "यह क्या है?", en: "What is it?" },
  { hi: "कैसे बनाया?", en: "How did you make it?" },
  { hi: "कितना समय लगा?", en: "How long did it take?" },
  { hi: "क्या ख़ास है?", en: "What makes it special?" },
];

export default function NewPiece() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("speak");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [hours, setHours] = useState<string>("");
  const [material, setMaterial] = useState<string>("");
  const [job, setJob] = useState<Job | null>(null);
  const [kitId, setKitId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clientId = useRef(newClientId());

  const stepIndex = { speak: 0, photos: 1, details: 2, making: 3 }[stage];

  async function submit() {
    if (!audio) return;
    setError(null);
    setStage("making");
    const fd = new FormData();
    fd.append("client_id", clientId.current);
    fd.append("audio", audio, "voice.wav");
    photos.forEach((p) => fd.append("photos", p, p.name));
    if (hours) fd.append("hours_of_work", hours);
    if (material) fd.append("material_cost", material);
    try {
      const res = await api.createKit(fd);
      setKitId(res.kit.id);
      if (res.job) setJob(res.job);
      else router.push(`/studio/kit/${res.kit.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // Poll the job for the Making screen.
  useEffect(() => {
    if (stage !== "making" || !job || job.status === "done" || job.status === "failed") return;
    const t = setTimeout(() => api.job(job.id).then(setJob).catch(() => {}), 1100);
    return () => clearTimeout(t);
  }, [stage, job]);

  useEffect(() => {
    if (job?.status === "done" && kitId) {
      const t = setTimeout(() => router.push(`/studio/kit/${kitId}`), 900);
      return () => clearTimeout(t);
    }
  }, [job, kitId, router]);

  return (
    <Shell
      back={stage === "making" ? undefined : "/studio"}
      title={
        { speak: "बोलिए · Speak", photos: "फ़ोटो · Photos", details: "समय और लागत", making: "बन रहा है…" }[stage]
      }
      subtitle={
        {
          speak: "Tell us about the piece in your own words",
          photos: "Up to 3 photos of the piece",
          details: "Hours and cost set your fair price",
          making: "Your kit is being made",
        }[stage]
      }
    >
      {/* Progress dots */}
      <div className="mb-5 mt-1 flex gap-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--line)]"
          >
            <span
              className="block h-full rounded-full bg-[var(--neel)] transition-all duration-700"
              style={{ width: i < stepIndex ? "100%" : i === stepIndex ? "50%" : "0%" }}
            />
          </span>
        ))}
      </div>

      {stage === "speak" && <Speak audio={audio} setAudio={setAudio} onNext={() => setStage("photos")} />}
      {stage === "photos" && (
        <Photos photos={photos} setPhotos={setPhotos} onNext={() => setStage("details")} />
      )}
      {stage === "details" && (
        <Details hours={hours} setHours={setHours} material={material} setMaterial={setMaterial} onNext={submit} />
      )}
      {stage === "making" && (
        <div className="space-y-4">
          <div className="kh-rise relative mx-auto my-2 grid h-36 w-36 place-items-center">
            <svg className="kh-spin-slow absolute inset-0" viewBox="0 0 100 100" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, i) => (
                <path
                  key={i}
                  d="M50 8c4 5 4 10 0 15-4-5-4-10 0-15z"
                  fill={i % 3 === 0 ? "#A3302A" : i % 3 === 1 ? "#E2A019" : "#1F2E6B"}
                  transform={`rotate(${i * 30} 50 50)`}
                />
              ))}
            </svg>
            <span className="grid h-20 w-20 place-items-center rounded-full bg-[var(--card)] shadow-inner">
              {job?.status === "done" ? (
                <Check size={36} className="kh-pop text-[var(--mehndi)]" />
              ) : (
                <span className="display text-2xl font-extrabold text-[var(--neel)]">
                  {job ? Math.round((job.steps.filter((s) => s.state === "done" || s.state === "skipped").length / job.steps.length) * 100) : 0}%
                </span>
              )}
            </span>
          </div>
          {job ? <StepList steps={job.steps} /> : !error && <p className="text-center text-[var(--muted)]">भेज रहे हैं… Uploading…</p>}
          {job?.status === "failed" && <ErrorNote message={job.error || "Something went wrong"} />}
          {error && <ErrorNote message={error} onRetry={submit} />}
          {(job?.status === "failed" || error) && (
            <button className="kh-btn kh-btn-ghost w-full" onClick={() => setStage("speak")}>
              <RotateCcw size={18} /> फिर से बोलिए · Record again
            </button>
          )}
        </div>
      )}
    </Shell>
  );
}

/* ---------- Speak ---------- */

function Speak({ audio, setAudio: setAudioRaw, onNext }: { audio: Blob | null; setAudio: (b: Blob | null) => void; onNext: () => void }) {
  const [rec, setRec] = useState<Recorder | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(16).fill(0.05));
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const setAudio = (b: Blob | null) => {
    player.current?.pause();
    player.current = null;
    setPlaying(false);
    setAudioRaw(b);
  };

  useEffect(() => {
    if (!rec) return;
    const started = Date.now();
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 70) {
        last = t;
        const l = rec.level();
        setLevels((prev) => [...prev.slice(1), Math.max(0.06, l)]);
        setSeconds(Math.floor((Date.now() - started) / 1000));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [rec]);

  useEffect(() => {
    if (rec && seconds >= 120) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  async function start() {
    setError(null);
    try {
      setAudio(null);
      setSeconds(0);
      setRec(await startRecording());
    } catch {
      setError("माइक नहीं मिला। Allow the microphone, or upload a voice note below.");
    }
  }

  async function stop() {
    if (!rec) return;
    const r = rec;
    setRec(null);
    try {
      setAudio(await r.stop());
    } catch {
      setError("Could not read the recording. Please try again.");
    }
  }

  async function upload(file: File) {
    setError(null);
    try {
      setAudio(file.type === "audio/wav" ? file : await toWav(file));
    } catch {
      setError("This audio file could not be read.");
    }
  }

  function togglePlay() {
    if (!audio) return;
    if (!player.current) {
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = URL.createObjectURL(audio);
      player.current = new Audio(url.current);
      player.current.onended = () => setPlaying(false);
    }
    if (playing) {
      player.current.pause();
      setPlaying(false);
    } else {
      player.current.play();
      setPlaying(true);
    }
  }


  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        {PROMPTS.map((p, i) => (
          <div key={p.en} className="kh-rise kh-card px-3 py-2.5" style={vars({ "--i": i })}>
            <Bi hi={p.hi} en={p.en} className="text-[1.02rem] font-semibold" />
          </div>
        ))}
      </div>

      <div className="flex flex-col items-center py-4">
        <div className="mb-5 flex h-16 items-end gap-1.5" aria-hidden="true">
          {levels.map((l, i) => (
            <span
              key={i}
              className="kh-bar w-2.5 rounded-full"
              style={{
                height: "64px",
                transform: `scaleY(${rec ? l : audio ? 0.18 + 0.12 * Math.sin(i) : 0.08})`,
                background: rec ? "var(--manjistha)" : "var(--line)",
              }}
            />
          ))}
        </div>

        <button
          onClick={rec ? stop : start}
          aria-label={rec ? "Stop recording" : "Start recording"}
          className={`relative isolate grid h-28 w-28 place-items-center rounded-full text-white shadow-xl transition-transform duration-200 active:scale-95 ${
            rec ? "kh-pulse bg-[var(--manjistha)]" : "bg-[var(--neel)] hover:scale-105"
          }`}
        >
          {rec ? <Square size={36} fill="currentColor" /> : <Mic size={44} />}
        </button>
        <p className="display mt-4 text-2xl font-bold tabular-nums">{rec ? mm : audio ? "✓ रिकॉर्ड हो गया" : "दबाकर बोलिए"}</p>
        <p className="text-[var(--muted)]">{rec ? "Tap to stop · up to 2 minutes" : audio ? "Recorded" : "Tap and speak"}</p>
      </div>

      {audio && !rec && (
        <div className="kh-pop flex gap-2">
          <button className="kh-btn kh-btn-ghost flex-1" onClick={togglePlay}>
            {playing ? <Pause size={18} /> : <Play size={18} />} सुनिए · Listen
          </button>
          <button className="kh-btn kh-btn-ghost" aria-label="Record again" onClick={start}>
            <RotateCcw size={18} />
          </button>
        </div>
      )}

      {!rec && (
        <label className="flex cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-[var(--neel)] underline">
          <Upload size={16} /> Or upload a voice note
          <input type="file" accept="audio/*" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      )}

      {error && <ErrorNote message={error} />}

      <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={!audio || !!rec} onClick={onNext}>
        आगे · Next <ArrowRight size={20} />
      </button>
    </div>
  );
}

/* ---------- Photos ---------- */

function Photos({ photos, setPhotos, onNext }: { photos: File[]; setPhotos: (f: File[]) => void; onNext: () => void }) {
  const urls = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const add = (files: FileList | null) => {
    if (!files) return;
    setPhotos([...photos, ...Array.from(files)].slice(0, 3));
  };

  const tips = [
    { hi: "पूरी चीज़, सामने से", en: "The whole piece, from the front" },
    { hi: "पास से बारीक काम", en: "Close up of the detail" },
    { hi: "हाथ में या इस्तेमाल में", en: "In your hand, or in use" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) =>
          urls[i] ? (
            <div key={urls[i]} className="kh-deal relative aspect-[3/4] overflow-hidden rounded-2xl shadow-md" style={vars({ "--i": i })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls[i]} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded-full bg-[var(--haldi)] px-2 py-0.5 text-xs font-bold">मुख्य</span>
              )}
              <button
                aria-label={`Remove photo ${i + 1}`}
                className="absolute bottom-1.5 right-1.5 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
                onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <label
              key={`empty-${i}`}
              className="kh-rise flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--card)] p-2 text-center transition hover:border-[var(--neel)]"
              style={vars({ "--i": i })}
            >
              {i === photos.length ? <Camera size={26} className="text-[var(--neel)]" /> : <ImagePlus size={22} className="text-[var(--line)]" />}
              <span className="text-xs leading-tight text-[var(--muted)]">{tips[i].hi}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="sr-only"
                disabled={i !== photos.length}
                onChange={(e) => add(e.target.files)}
              />
            </label>
          ),
        )}
      </div>
      <ul className="space-y-1.5 text-[0.95rem] text-[var(--muted)]">
        {tips.map((t, i) => (
          <li key={t.en} className="kh-rise flex gap-2" style={vars({ "--i": i + 3 })}>
            <span className="font-bold text-[var(--neel)]">{i + 1}.</span> {t.hi} · {t.en}
          </li>
        ))}
        <li className="kh-rise pt-1" style={vars({ "--i": 6 })}>Daylight near a window works best. एक फ़ोटो भी काफ़ी है।</li>
      </ul>
      <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={!photos.length} onClick={onNext}>
        आगे · Next <ArrowRight size={20} />
      </button>
    </div>
  );
}

/* ---------- Hours and cost ---------- */

function Details({
  hours,
  setHours,
  material,
  setMaterial,
  onNext,
}: {
  hours: string;
  setHours: (s: string) => void;
  material: string;
  setMaterial: (s: string) => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="kh-rise">
        <p className="mb-2 text-[1.1rem] font-semibold">कितने घंटे लगे? · Hours of work</p>
        <div className="flex flex-wrap gap-2">
          {["2", "4", "8", "12", "24", "40"].map((h, i) => (
            <button
              key={h}
              onClick={() => setHours(h)}
              className={`kh-pop min-h-[48px] min-w-[60px] rounded-2xl border-2 px-4 text-lg font-bold transition ${
                hours === h ? "border-[var(--neel)] bg-[var(--neel)] text-white" : "border-[var(--line)] bg-[var(--card)]"
              }`}
              style={vars({ "--i": i })}
            >
              {h}
            </button>
          ))}
          <input
            inputMode="decimal"
            aria-label="Other number of hours"
            placeholder="और"
            className="kh-input w-24 text-center text-lg"
            value={["2", "4", "8", "12", "24", "40"].includes(hours) ? "" : hours}
            onChange={(e) => setHours(e.target.value.replace(/[^\d.]/g, ""))}
          />
        </div>
      </div>
      <div className="kh-rise" style={vars({ "--i": 2 })}>
        <label htmlFor="material" className="mb-2 block text-[1.1rem] font-semibold">
          सामान की लागत · Cost of materials (₹)
        </label>
        <input
          id="material"
          inputMode="numeric"
          className="kh-input text-xl"
          placeholder="300"
          value={material}
          onChange={(e) => setMaterial(e.target.value.replace(/\D/g, ""))}
        />
      </div>
      <p className="kh-rise kh-card bg-[#fff8e6] p-4 text-[0.98rem]" style={vars({ "--i": 3 })}>
        <b>आपकी मज़दूरी पक्की।</b> Your hours and costs set a floor. Haath-Katha never lets the price go below your fair
        wage, whoever is editing.
      </p>
      <div className="space-y-2">
        <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" onClick={onNext}>
          किट बनाइए · Make my kit <ArrowRight size={20} />
        </button>
        <button className="w-full py-2 text-sm font-semibold text-[var(--muted)] underline" onClick={onNext}>
          बाद में बताऊँगी · Skip for now
        </button>
      </div>
    </div>
  );
}
