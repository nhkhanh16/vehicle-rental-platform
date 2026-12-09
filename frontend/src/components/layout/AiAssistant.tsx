"use client";

import Link from "next/link";
import { AlertCircle, Loader2, RotateCcw, SendHorizontal, Sparkles, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/services/apiClient";
import { createAiConversation, sendAiMessage } from "@/services/aiService";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  refused?: boolean;
}

let messageSequence = 0;
function nextMessageId(prefix: "user" | "ai") {
  messageSequence += 1;
  return `${prefix}-${messageSequence}`;
}

const MAX_MESSAGE_LENGTH = 1000;
const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Xin chào! Tôi là Trợ lý AI của GoRide. Tôi có thể giúp bạn tìm xe theo nhu cầu, so sánh xe, kiểm tra giá thuê và giải đáp quy trình đặt xe, KYC hay chính sách hoàn cọc.",
};

const QUICK_SUGGESTIONS = [
  "Tìm xe 7 chỗ tại TP. Hồ Chí Minh",
  "Xe tự động giá dưới 900k/ngày",
  "Quy trình đặt cọc và hủy đơn thế nào?",
  "Cần giấy tờ gì để đặt xe?",
];

const INTERNAL_ROUTE_PATTERN = /(\/vehicles\/\d+|\/vehicles|\/profile|\/bookings|\/register|\/login|\/terms|\/host\/vehicles|\/host\/earnings)/g;

function FormattedMessage({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, lineIdx) => {
        const parts = line.split(INTERNAL_ROUTE_PATTERN);
        return (
          <Fragment key={lineIdx}>
            {parts.map((part, partIdx) => {
              if (INTERNAL_ROUTE_PATTERN.test(part)) {
                INTERNAL_ROUTE_PATTERN.lastIndex = 0;
                return (
                  <Link
                    key={partIdx}
                    href={part}
                    onClick={onNavigate}
                    className="mx-0.5 inline-flex items-center rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-900 underline decoration-emerald-600/60 hover:bg-emerald-200"
                  >
                    {part}
                  </Link>
                );
              }
              INTERNAL_ROUTE_PATTERN.lastIndex = 0;
              return <Fragment key={partIdx}>{part}</Fragment>;
            })}
            {lineIdx < lines.length - 1 && <br />}
          </Fragment>
        );
      })}
    </>
  );
}

export default function AiAssistant() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Ephemeral in-memory React state only (never persisted to localStorage/sessionStorage)
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isInitializing, setIsInitializing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const hasUserMessages = messages.some((msg) => msg.role === "user");

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, errorMessage]);

  async function ensureConversation(): Promise<string> {
    if (conversationId && !sessionExpired) {
      return conversationId;
    }
    setIsInitializing(true);
    try {
      const created = await createAiConversation();
      setConversationId(created.conversationId);
      setSessionExpired(false);
      setErrorMessage(null);
      return created.conversationId;
    } finally {
      setIsInitializing(false);
    }
  }

  async function openDialog() {
    dialogRef.current?.showModal();
    setTimeout(() => inputRef.current?.focus(), 50);
    if (!conversationId && !isInitializing) {
      try {
        await ensureConversation();
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Không thể khởi tạo phiên trò chuyện với Trợ lý AI."
        );
      }
    }
  }

  const closeDialog = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  async function handleNewConversation() {
    if (isSending || isInitializing) return;
    setErrorMessage(null);
    setSessionExpired(false);
    setMessages([WELCOME_MESSAGE]);
    setConversationId(null);
    setIsInitializing(true);
    try {
      const created = await createAiConversation();
      setConversationId(created.conversationId);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Không thể tạo hội thoại mới. Vui lòng thử lại."
      );
    } finally {
      setIsInitializing(false);
      inputRef.current?.focus();
    }
  }

  async function submitPrompt(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || isSending || isInitializing) return;

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setErrorMessage(`Tin nhắn tối đa ${MAX_MESSAGE_LENGTH} ký tự.`);
      return;
    }

    setErrorMessage(null);
    const userMsg: ChatMessage = {
      id: nextMessageId("user"),
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);

    try {
      const activeId = await ensureConversation();
      const response = await sendAiMessage(activeId, trimmed);
      setConversationId(response.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId("ai"),
          role: "assistant",
          content: response.reply,
          refused: response.refused,
        },
      ]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) {
        setSessionExpired(true);
        setConversationId(null);
        setErrorMessage("Phiên hội thoại đã hết hạn sau 30 phút không hoạt động. Vui lòng tạo hội thoại mới.");
      } else if (error instanceof ApiError && error.status === 429) {
        setErrorMessage(error.message || "Trợ lý AI đang tạm thời đạt giới hạn sử dụng miễn phí. Vui lòng thử lại sau.");
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Không thể kết nối tới Trợ lý AI. Vui lòng thử lại sau.");
      }
    } finally {
      setIsSending(false);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitPrompt(input);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-controls="ai-assistant-dialog"
        aria-label="Trợ lý AI"
        onClick={() => void openDialog()}
        className="fixed bottom-4 right-4 z-40 inline-flex h-12 items-center justify-center gap-2 rounded-full border border-emerald-700 bg-[#163b30] px-3.5 text-sm font-semibold text-white shadow-lg hover:bg-[#1e5141] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 sm:bottom-6 sm:right-6 sm:px-4"
      >
        <Sparkles className="h-5 w-5 text-emerald-200" aria-hidden="true" />
        <span className="hidden sm:inline">Trợ lý AI</span>
      </button>

      <dialog
        ref={dialogRef}
        id="ai-assistant-dialog"
        aria-labelledby="ai-assistant-title"
        aria-describedby="ai-assistant-subtitle"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
        className="fixed inset-y-0 right-0 left-auto m-0 hidden h-dvh max-h-none w-full max-w-md flex-col overflow-hidden border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/35 open:flex motion-safe:transition-transform motion-safe:duration-200 motion-safe:starting:translate-x-full sm:border-l sm:border-emerald-100"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-emerald-100 bg-emerald-50/90 px-4 py-3.5 sm:px-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ai-assistant-title" className="truncate text-base font-semibold tracking-tight text-emerald-950">
              Trợ lý AI GoRide
            </h2>
            <p id="ai-assistant-subtitle" className="truncate text-xs text-emerald-800/80">
              Tìm xe, tư vấn thuê xe &amp; chính sách website
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleNewConversation()}
            disabled={isSending || isInitializing}
            title="Hội thoại mới"
            aria-label="Tạo hội thoại mới"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Mới</span>
          </button>
          <button
            type="button"
            aria-label="Đóng trợ lý AI"
            onClick={closeDialog}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-slate-50/60 p-4 sm:p-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere shadow-xs ${
                  msg.role === "user"
                    ? "rounded-br-sm bg-emerald-800 text-white"
                    : "rounded-bl-sm border border-emerald-100 bg-white text-slate-800"
                }`}
              >
                {msg.role === "user" ? (
                  msg.content
                ) : (
                  <FormattedMessage text={msg.content} onNavigate={closeDialog} />
                )}
              </div>
            </div>
          ))}

          {!hasUserMessages && (
            <div className="pt-1">
              <p className="mb-2 text-xs font-medium text-slate-500">Gợi ý nhanh:</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isSending || isInitializing}
                    onClick={() => void submitPrompt(suggestion)}
                    className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-emerald-900 transition-colors hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isSending && (
            <div className="flex justify-start" role="status" aria-live="polite">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-emerald-100 bg-white px-3.5 py-2.5 text-sm text-slate-600 shadow-xs">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
                <span>Đang tra cứu thông tin...</span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <div className="flex-1 space-y-1.5">
                <p>{errorMessage}</p>
                {sessionExpired && (
                  <button
                    type="button"
                    onClick={() => void handleNewConversation()}
                    className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-2.5 py-1 font-medium text-white hover:bg-rose-800"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Tạo hội thoại mới
                  </button>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submitPrompt(input);
          }}
          className="shrink-0 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending || isInitializing}
              placeholder="Hỏi về xe, giá thuê, quy trình đặt xe... (Enter để gửi, Shift+Enter xuống dòng)"
              aria-label="Nội dung câu hỏi cho trợ lý AI"
              className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending || isInitializing}
              aria-label="Gửi tin nhắn"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <SendHorizontal className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Phiên tạm thời trong RAM (tự hết hạn sau 30 phút)</span>
            <span>{input.length}/{MAX_MESSAGE_LENGTH}</span>
          </div>
        </form>
      </dialog>
    </>
  );
}
