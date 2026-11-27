"use client";

import { useEffect } from "react";

// Only one video plays at a time: starting any video pauses all the others.
// <video> tags report this through DOM events. Embedded players live in
// cross-origin iframes, so each one is reached with its own postMessage API.

type Player = "bunny" | "youtube" | "tiktok";

function getPlayer(iframe: HTMLIFrameElement): Player | null {
  if (/\/\/(iframe|player)\.mediadelivery\.net\//.test(iframe.src)) return "bunny";
  if (iframe.src.includes("youtube.com/embed/")) return "youtube";
  if (iframe.src.includes("tiktok.com/player/")) return "tiktok";
  return null;
}

function send(iframe: HTMLIFrameElement, message: unknown) {
  iframe.contentWindow?.postMessage(message, new URL(iframe.src).origin);
}

// Bunny follows the Player.js protocol.
function sendBunny(iframe: HTMLIFrameElement, method: string, value?: string) {
  send(iframe, JSON.stringify({ context: "player.js", version: "0.0.11", method, value }));
}

// Asks a player to report when it starts playing. TikTok does so unprompted.
function subscribe(iframe: HTMLIFrameElement) {
  const player = getPlayer(iframe);
  if (player === "bunny") {
    sendBunny(iframe, "addEventListener", "ready");
    sendBunny(iframe, "addEventListener", "play");
  } else if (player === "youtube") {
    send(iframe, JSON.stringify({ event: "listening", channel: "widget" }));
  }
}

function pause(iframe: HTMLIFrameElement) {
  const player = getPlayer(iframe);
  if (player === "bunny") {
    sendBunny(iframe, "pause");
  } else if (player === "youtube") {
    send(iframe, JSON.stringify({ event: "command", func: "pauseVideo", args: [] }));
  } else if (player === "tiktok") {
    send(iframe, { type: "pause", "x-tiktok-player": true });
  }
}

function pauseOthers(current: Element) {
  document.querySelectorAll("video").forEach((video) => {
    if (video !== current) video.pause();
  });
  document.querySelectorAll("iframe").forEach((iframe) => {
    if (iframe !== current) pause(iframe);
  });
}

export function SingleVideoPlayback() {
  useEffect(() => {
    // Media and load events don't bubble, so listen in the capture phase.
    function handlePlay(event: Event) {
      if (event.target instanceof HTMLVideoElement) pauseOthers(event.target);
    }

    function handleLoad(event: Event) {
      if (event.target instanceof HTMLIFrameElement) subscribe(event.target);
    }

    function handleMessage(event: MessageEvent) {
      const iframe = Array.from(document.querySelectorAll("iframe")).find(
        (el) => el.contentWindow === event.source,
      );
      if (!iframe) return;
      const player = getPlayer(iframe);
      if (!player) return;

      let data = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data) return;

      if (player === "bunny") {
        if (data.event === "ready") sendBunny(iframe, "addEventListener", "play");
        else if (data.event === "play") pauseOthers(iframe);
      } else if (player === "youtube") {
        // 1 is YouTube's "playing" state. infoDelivery also sends progress
        // updates without a playerState, which are ignored here.
        const state = data.event === "onStateChange" ? data.info : data.info?.playerState;
        if (state === 1) pauseOthers(iframe);
      } else if (data.type === "onStateChange" && data.value === 1) {
        pauseOthers(iframe);
      }
    }

    document.addEventListener("play", handlePlay, true);
    document.addEventListener("load", handleLoad, true);
    window.addEventListener("message", handleMessage);
    // Catch players that finished loading before this effect ran.
    document.querySelectorAll("iframe").forEach(subscribe);

    return () => {
      document.removeEventListener("play", handlePlay, true);
      document.removeEventListener("load", handleLoad, true);
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  return null;
}
