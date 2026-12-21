"use client";

import React, { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Install prompt for the PWA — appears only where the browser supports it.
 * Never blocks the UI; dismissal is remembered on this device.
 */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      setInstalled(true);
      return;
    }
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("rn_install_dismissed") === "1";
    } catch {}

    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      if (!dismissed) {
        // Give the page a moment so the student settles in first.
        setTimeout(() => setVisible(true), 4000);
      }
    }
    function onInstalled() {
      setInstalled(true);
      setVisible(false);
      setDeferred(null);
    }

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
    setDeferred(null);
  }

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem("rn_install_dismissed", "1");
    } catch {}
  }

  if (installed || !visible || !deferred) return null;

  return (
    <div
      className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl animate-fade-up dark:border-navy-700 dark:bg-navy-900 lg:bottom-6"
      role="dialog"
      aria-label="Install RailPrep Nexus"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-navy-600 text-sm font-black text-white">
          RP
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Install RailPrep Nexus</p>
          <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
            Add it to your home screen for one-tap access. Works offline for cached pages.
          </p>
        </div>
        <button onClick={dismiss} aria-label="Dismiss install prompt" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
          ✕
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button onClick={install} className="btn-primary flex-1 py-2 text-xs">
          Install app
        </button>
        <button onClick={dismiss} className="btn-secondary py-2 text-xs">
          Not now
        </button>
      </div>
    </div>
  );
}
