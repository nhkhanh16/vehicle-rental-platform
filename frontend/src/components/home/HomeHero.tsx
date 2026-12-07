"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const SLIDES = [
  {
    image: "/home/coastal-crossover.jpg",
    label: "Dừng chân ven biển",
    alt: "Xe crossover trắng ở điểm dừng ven biển",
    color: "#dcf6eb",
  },
  {
    image: "/home/city-sedan.jpg",
    label: "Khởi hành từ thành phố",
    alt: "Xe sedan xám và vali ở điểm khởi hành trong thành phố",
    color: "#f5f1e8",
  },
  {
    image: "/home/highland-electric.jpg",
    label: "Đường lên cao nguyên",
    alt: "Xe điện bạc trên đoạn đường cao nguyên trong sương nhẹ",
    color: "#e2f2f4",
  },
];
const SLIDE_INTERVAL = 6000;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const controlClass = "grid h-9 w-9 place-items-center rounded-full text-emerald-950 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function HomeHero() {
  const [index, setIndex] = useState(0);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const [keyboardFocusInside, setKeyboardFocusInside] = useState(false);
  const reduceMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => true,
  );
  const playing = playback ?? !reduceMotion;
  const rotating = playing && !keyboardFocusInside;

  useEffect(() => {
    if (!rotating) return;
    const timeout = window.setTimeout(() => setIndex((index + 1) % SLIDES.length), SLIDE_INTERVAL);
    return () => window.clearTimeout(timeout);
  }, [index, rotating]);

  function showSlide(nextIndex: number) {
    setIndex((nextIndex + SLIDES.length) % SLIDES.length);
  }

  function togglePlayback() {
    if (!playing) {
      setKeyboardFocusInside(false);
    }
    setPlayback(!playing);
  }

  return (
    <div
      className="grid overflow-hidden rounded-3xl border border-emerald-100 bg-[#dcf6eb] text-[#15382f] motion-safe:transition-colors motion-safe:duration-700 lg:grid-cols-[0.95fr_1.05fr]"
      style={{ backgroundColor: SLIDES[index].color }}
    >
      <div className="flex flex-col justify-center px-6 py-8 sm:px-10 sm:py-10 lg:pb-16">
        <h1 id="home-search-title" className="max-w-lg text-3xl font-bold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl">
          Tìm xe tự lái theo lịch trình của bạn
        </h1>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-700 sm:text-base">
          Chọn khu vực và thời gian thuê để xem xe còn trống và giá theo ngày.
        </p>
      </div>

      <div
        role="region"
        aria-label="Ảnh minh họa xe thuê"
        aria-roledescription="trình chiếu"
        className="relative isolate h-52 sm:h-64 lg:h-auto lg:min-h-[23rem]"
        onPointerDownCapture={() => setKeyboardFocusInside(false)}
        onFocusCapture={(event) => {
          if (event.target.matches(":focus-visible")) setKeyboardFocusInside(true);
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocusInside(false);
        }}
      >
        <div aria-live={rotating ? "off" : "polite"}>
          {SLIDES.map((slide, slideIndex) => (
            <div
              key={slide.image}
              role="group"
              aria-roledescription="ảnh"
              aria-label={slide.label}
              aria-hidden={slideIndex !== index}
              className={`absolute inset-0 motion-safe:transition-opacity motion-safe:duration-700 ${slideIndex === index ? "opacity-100" : "opacity-0"}`}
            >
              <Image
                src={slide.image}
                alt={slide.alt}
                fill
                preload={slideIndex === 0}
                fetchPriority={slideIndex === 0 ? undefined : "low"}
                sizes="(min-width: 1152px) 580px, (min-width: 1024px) 52vw, 100vw"
                className="object-cover object-center"
              />
            </div>
          ))}
        </div>

        <div className="absolute inset-x-3 bottom-7 flex items-center justify-between gap-2 sm:inset-x-5 lg:bottom-10">
          <div className="flex items-center gap-0.5 rounded-full bg-white/95 px-2 shadow-sm">
            {SLIDES.map((slide, slideIndex) => (
              <button
                key={slide.image}
                type="button"
                aria-label={`Xem ảnh ${slide.label}`}
                aria-pressed={slideIndex === index}
                className="grid h-9 w-6 place-items-center rounded-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
                onClick={() => showSlide(slideIndex)}
              >
                <span className={`h-1.5 rounded-full ${slideIndex === index ? "w-4 bg-emerald-700" : "w-1.5 bg-slate-500"}`} />
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-full bg-white/95 p-0.5 shadow-sm">
            <button type="button" onClick={() => showSlide(index - 1)} aria-label="Ảnh trước" className={controlClass}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={togglePlayback} aria-label={playing ? "Tạm dừng trình chiếu" : "Phát trình chiếu"} className={controlClass}>
              {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button type="button" onClick={() => showSlide(index + 1)} aria-label="Ảnh sau" className={controlClass}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
