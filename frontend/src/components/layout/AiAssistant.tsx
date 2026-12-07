"use client";

import { Sparkles, X } from "lucide-react";
import { useRef } from "react";

export default function AiAssistant() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-controls="ai-assistant-dialog"
        aria-label="Trợ lý AI"
        onClick={() => dialogRef.current?.showModal()}
        className="fixed bottom-4 right-4 z-40 inline-flex h-12 items-center justify-center gap-2 rounded-full border border-emerald-700 bg-[#163b30] px-3.5 text-sm font-semibold text-white shadow-lg hover:bg-[#1e5141] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 sm:bottom-6 sm:right-6 sm:px-4"
      >
        <Sparkles className="h-5 w-5 text-emerald-200" aria-hidden="true" />
        <span className="hidden sm:inline">Trợ lý AI</span>
      </button>

      <dialog
        ref={dialogRef}
        id="ai-assistant-dialog"
        aria-labelledby="ai-assistant-title"
        aria-describedby="ai-assistant-description"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/55"
      >
        <div className="flex items-start gap-3 border-b border-emerald-100 bg-emerald-50 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="ai-assistant-title" className="self-center text-lg font-semibold tracking-tight">Trợ lý AI</h2>
          <button
            type="button"
            aria-label="Đóng trợ lý AI"
            onClick={close}
            className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 sm:p-6">
          <p id="ai-assistant-description" className="text-sm leading-relaxed text-slate-600">
            Trợ lý AI đang được chuẩn bị.
          </p>
        </div>
      </dialog>
    </>
  );
}
