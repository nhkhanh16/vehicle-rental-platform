"use client";

import { useEffect, useRef, useState } from "react";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdApi;
      };
    };
  }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
const GIS_SCRIPT_ID = "google-identity-services-script";

export default function GoogleSignInButton({
  disabled = false,
  onCredential,
  onError,
}: {
  disabled?: boolean;
  onCredential: (idToken: string) => void;
  onError?: (message: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !containerRef.current) return;

    let cancelled = false;

    function initButton() {
      if (cancelled || !containerRef.current) return;
      const googleId = window.google?.accounts?.id;
      if (!googleId) return;

      googleId.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response.credential) {
            onCredentialRef.current(response.credential);
          } else {
            onErrorRef.current?.("Không nhận được mã xác thực từ Google.");
          }
        },
      });

      containerRef.current.innerHTML = "";
      const width = Math.min(Math.max(containerRef.current.offsetWidth || 360, 220), 400);
      googleId.renderButton(containerRef.current, {
        theme: "outline",
        size: "large",
        text: "signin_with",
        shape: "rectangular",
        logo_alignment: "left",
        width,
        locale: "vi",
      });
    }

    if (window.google?.accounts?.id) {
      initButton();
      return () => {
        cancelled = true;
      };
    }

    let script = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = GIS_SCRIPT_ID;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => initButton();
    const handleError = () => {
      if (!cancelled) setScriptFailed(true);
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    return () => {
      cancelled = true;
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };
  }, []);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <div className="space-y-1.5 text-center">
        <button
          type="button"
          disabled
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-400"
        >
          <span>Đăng nhập bằng Google</span>
        </button>
        <p className="text-xs text-slate-400">
          Cần cấu hình NEXT_PUBLIC_GOOGLE_CLIENT_ID để bật đăng nhập Google.
        </p>
      </div>
    );
  }

  if (scriptFailed) {
    return (
      <p className="text-center text-xs text-rose-600">
        Không thể tải thư viện đăng nhập Google. Vui lòng kiểm tra kết nối mạng.
      </p>
    );
  }

  return (
    <div
      className={disabled ? "pointer-events-none opacity-60" : ""}
      aria-busy={disabled}
    >
      <div ref={containerRef} className="flex min-h-[44px] w-full justify-center" />
    </div>
  );
}
