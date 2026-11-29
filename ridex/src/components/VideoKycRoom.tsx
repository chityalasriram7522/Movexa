"use client";

import React, { useEffect, useRef, useState } from "react";
import { VideoOff } from "lucide-react";

interface VideoKycRoomProps {
  roomId: string;
  userId: string;
  userName: string;
}

export default function VideoKycRoom({
  roomId,
  userId,
  userName,
}: VideoKycRoomProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [configError, setConfigError] = useState("");

  useEffect(() => {
    let instance: { destroy: () => void } | null = null;
    let cancelled = false;

    const startCall = async () => {
      const appId = Number(process.env.NEXT_PUBLIC_ZEGO_APP_ID);
      const serverSecret = process.env.NEXT_PUBLIC_ZEGO_SERVER_SECRET;

      if (!appId || !serverSecret) {
        setConfigError(
          "ZEGOCLOUD credentials (NEXT_PUBLIC_ZEGO_APP_ID and NEXT_PUBLIC_ZEGO_SERVER_SECRET) are not configured."
        );
        return;
      }

      if (!containerRef.current) return;

      const { ZegoUIKitPrebuilt } = await import(
        "@zegocloud/zego-uikit-prebuilt"
      );

      if (cancelled || !containerRef.current) return;

      const kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
        appId,
        serverSecret,
        roomId,
        userId,
        userName
      );

      const zp = ZegoUIKitPrebuilt.create(kitToken);
      instance = zp;
      zp.joinRoom({
        container: containerRef.current,
        scenario: {
          mode: ZegoUIKitPrebuilt.OneONoneCall,
        },
        showPreJoinView: false,
        showScreenSharingButton: false,
      });
    };

    startCall();

    return () => {
      cancelled = true;
      try {
        instance?.destroy();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [roomId, userId, userName]);

  if (configError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl bg-zinc-950 border border-zinc-800 p-8 text-center">
        <VideoOff className="h-10 w-10 text-zinc-500 mb-3" />
        <p className="text-sm font-medium text-zinc-200">{configError}</p>
        <p className="text-xs text-zinc-500 mt-1">
          Room ID: <span className="font-mono">{roomId}</span>
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-[420px] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800"
    />
  );
}
