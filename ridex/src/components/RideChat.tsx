"use client";

import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Send, Sparkles, Loader2, MessageSquare } from "lucide-react";
import { getSocket } from "@/lib/socket";

interface ChatMessageItem {
  _id?: string;
  bookingId: string;
  sender: "user" | "driver";
  text: string;
  createdAt?: string;
}

interface RideChatProps {
  bookingId: string;
  role: "user" | "driver";
  disabled?: boolean;
  className?: string;
  destinationReached?: boolean;
  fare?: number;
  dropOtp?: string;
}

function sortMessagesAscending(list: ChatMessageItem[]): ChatMessageItem[] {
  return [...list].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeA - timeB;
  });
}

const DEFAULT_SUGGESTIONS: Record<"user" | "driver", string[]> = {
  user: [
    "📍 I'm at the pickup point",
    "⏱️ How far are you?",
    "📞 Call me when you arrive",
    "🛵 What color is your vehicle?",
  ],
  driver: [
    "🚗 On my way to pickup",
    "⏱️ Arriving in 2 minutes",
    "📍 I have reached the pickup point",
    "📞 Please come to the vehicle",
  ],
};

export default function RideChat({
  bookingId,
  role,
  disabled = false,
  className,
  destinationReached = false,
  fare,
  dropOtp,
}: RideChatProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [customSuggestions, setCustomSuggestions] = useState<string[] | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [driverTyping, setDriverTyping] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const destinationSuggestions = destinationReached
    ? [
        `💵 Paying ₹${fare ?? ""} Cash`,
        `💳 Paid ₹${fare ?? ""} Online`,
        `🔑 Drop PIN is ${dropOtp ?? ""}`,
        "⭐ Thank you for the ride!",
      ]
    : null;

  const suggestions =
    customSuggestions ??
    destinationSuggestions ??
    (DEFAULT_SUGGESTIONS[role] || DEFAULT_SUGGESTIONS.user);

  useEffect(() => {
    const loadMessages = async () => {
      try {
        const { data } = await axios.get(`/api/chat/${bookingId}`);
        setMessages(sortMessagesAscending(data.messages || []));
      } catch {
        // ignore initial load error
      }
    };
    loadMessages();

    const socket = getSocket();
    socket.emit("join-ride", bookingId);

    const handleIncoming = (msg: ChatMessageItem) => {
      if (msg.bookingId !== bookingId) return;
      setDriverTyping(false);
      setMessages((prev) => {
        if (msg._id && prev.some((m) => m._id === msg._id)) return prev;
        // If an optimistic temp message matches this incoming message, replace it
        const tempIdx = prev.findIndex(
          (m) =>
            m._id?.startsWith("temp-") &&
            m.sender === msg.sender &&
            m.text === msg.text
        );
        if (tempIdx !== -1) {
          const updated = [...prev];
          updated[tempIdx] = msg;
          return sortMessagesAscending(updated);
        }
        return sortMessagesAscending([...prev, msg]);
      });
    };

    socket.on("chat-message", handleIncoming);
    return () => {
      socket.off("chat-message", handleIncoming);
    };
  }, [bookingId]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, driverTyping]);

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || sending || disabled) return;

    const tempId = `temp-${messages.length + 1}`;
    const optimisticMessage: ChatMessageItem = {
      _id: tempId,
      bookingId,
      sender: role,
      text: clean,
    };

    // Optimistic UI update: immediately show user's message at the bottom
    setMessages((prev) => [...prev, optimisticMessage]);
    if (!textToSend) {
      setInput("");
    } else {
      const remaining = suggestions.filter((s) => s !== clean);
      setCustomSuggestions(remaining.length > 0 ? remaining : null);
    }
    setSending(true);

    try {
      const { data } = await axios.post(`/api/chat/${bookingId}`, {
        text: clean,
      });

      const saved: ChatMessageItem = data.message;

      // Replace optimistic message with saved DB message, avoiding duplicates
      setMessages((prev) => {
        if (prev.some((m) => m._id === saved._id)) {
          return prev.filter((m) => m._id !== tempId);
        }
        return sortMessagesAscending(
          prev.map((m) => (m._id === tempId ? saved : m))
        );
      });

      // If partner auto-reply is generated, show typing indicator then reveal below user's message
      if (data.autoReply) {
        setDriverTyping(true);
        setTimeout(() => {
          setDriverTyping(false);
          setMessages((prev) => {
            if (
              data.autoReply._id &&
              prev.some((m) => m._id === data.autoReply._id)
            ) {
              return prev;
            }
            return sortMessagesAscending([...prev, data.autoReply]);
          });
        }, 750);
      }
    } catch {
      // Keep optimistic message or handle error
    } finally {
      setSending(false);
    }
  };

  const fetchAiSuggestions = async () => {
    if (loadingSuggestions || disabled) return;
    setLoadingSuggestions(true);
    try {
      const { data } = await axios.post("/api/chat/ai-suggestions", {
        role,
      });
      if (data.suggestions && data.suggestions.length > 0) {
        setCustomSuggestions(data.suggestions);
      } else {
        setCustomSuggestions(null);
      }
    } catch {
      setCustomSuggestions(null);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  return (
    <div
      className={`rounded-2xl clay-card flex flex-col overflow-hidden shadow-sm ${
        className || ""
      }`}
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#c3c0b7] bg-[#dedcd5] shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#5c7c6d]" />
          <span className="text-xs sm:text-sm font-bold text-[#262b29]">
            Ride Chat
          </span>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={fetchAiSuggestions}
            disabled={loadingSuggestions}
            title="Refresh AI Quick Replies"
            className="inline-flex items-center gap-1.5 rounded-full clay-lavender px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer hover:scale-[1.02]"
          >
            {loadingSuggestions ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3 text-[#5c7c6d]" />
            )}
            AI Replies
          </button>
        )}
      </div>

      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-3 space-y-2.5 bg-[#dedcd5]/30"
      >
        {messages.length === 0 ? (
          <div className="text-center py-4 space-y-1">
            <p className="text-xs font-bold text-[#555b57]">
              Chat directly with your partner
            </p>
            <p className="text-[11px] text-[#7c827e]">
              Coordinate pickup spot, gates, or timing
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isMine = msg.sender === role;
            return (
              <div
                key={msg._id ? `${msg._id}-${idx}` : `msg-${idx}`}
                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-1.5 text-xs sm:text-sm leading-relaxed shadow-sm ${
                    isMine
                      ? "clay-sage font-medium rounded-br-sm"
                      : "clay-pill text-[#262b29] rounded-bl-sm"
                  }`}
                >
                  <p className="text-[9px] font-bold opacity-70 mb-0.5 uppercase tracking-wider">
                    {isMine ? "You" : "Partner"}
                  </p>
                  {msg.text}
                </div>
              </div>
            );
          })
        )}

        {destinationReached && (
          <div className="flex justify-start my-1 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="max-w-[88%] rounded-2xl p-3 text-xs leading-relaxed shadow-md bg-emerald-900/15 border border-emerald-500/50 text-[#262b29]">
              <div className="flex items-center gap-1.5 text-emerald-800 font-extrabold text-[11px] mb-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Driver &bull; Reached Destination
              </div>
              <p className="font-semibold text-[#262b29]">
                We have arrived at your destination! Please pay ₹{fare ?? "fare"} and share your 4-digit Drop PIN ({dropOtp ?? "PIN"}) to complete the ride.
              </p>
            </div>
          </div>
        )}

        {driverTyping && (
          <div className="flex justify-start">
            <div className="rounded-2xl clay-pill px-3 py-1.5 text-xs flex items-center gap-1.5 text-[#555b57] shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5c7c6d] animate-bounce" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#5c7c6d] animate-bounce [animation-delay:0.2s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#5c7c6d] animate-bounce [animation-delay:0.4s]" />
              <span className="text-[11px] font-medium ml-1">
                Partner is typing...
              </span>
            </div>
          </div>
        )}
      </div>

      {suggestions.length > 0 && !disabled && (
        <div className="px-3 py-1.5 bg-[#dedcd5]/60 flex items-center gap-1.5 border-t border-[#c3c0b7]/40 shrink-0 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold text-[#555b57] flex items-center gap-1 shrink-0 whitespace-nowrap">
            <Sparkles className="h-3 w-3 text-[#5c7c6d]" /> Quick:
          </span>
          {suggestions.map((chip, i) => (
            <button
              key={i}
              type="button"
              onClick={() => sendMessage(chip)}
              className="rounded-full clay-pill px-2.5 py-0.5 text-[11px] font-semibold text-[#262b29] hover:scale-[1.02] transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {!disabled ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2 p-2 border-t border-[#c3c0b7] bg-[#dedcd5]/90 shrink-0 sticky bottom-0 z-10"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message to partner..."
            className="flex-1 rounded-xl clay-well clay-focus px-3 py-2 text-xs sm:text-sm text-[#262b29] placeholder:text-[#7c827e]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl transition shrink-0 ${
              !input.trim() || sending
                ? "bg-[#161c1f] text-[#78868a] border border-white/10 cursor-not-allowed shadow-inner"
                : "bg-[#252f34] hover:bg-[#2f3b41] text-[#ede7d9] border border-white/20 shadow-md hover:scale-105 active:scale-95 cursor-pointer"
            }`}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#ede7d9]" />
            ) : (
              <Send className="h-4 w-4 stroke-[2.2]" />
            )}
          </button>
        </form>
      ) : (
        <div className="px-3 py-2 text-center text-[11px] text-[#666c68] border-t border-[#c3c0b7] shrink-0">
          Chat is active before trip start
        </div>
      )}
    </div>
  );
}
