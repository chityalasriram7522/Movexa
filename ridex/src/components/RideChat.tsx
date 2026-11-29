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
}

export default function RideChat({
  bookingId,
  role,
  disabled = false,
}: RideChatProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadMessages = async () => {
      try {
        const { data } = await axios.get(`/api/chat/${bookingId}`);
        setMessages(data.messages || []);
      } catch {
        // ignore initial load error
      }
    };
    loadMessages();

    const socket = getSocket();
    socket.emit("join-ride", bookingId);

    const handleIncoming = (msg: ChatMessageItem) => {
      if (msg.bookingId !== bookingId) return;
      setMessages((prev) => {
        if (msg._id && prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg];
      });
    };

    socket.on("chat-message", handleIncoming);
    return () => {
      socket.off("chat-message", handleIncoming);
    };
  }, [bookingId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || sending || disabled) return;

    setSending(true);
    try {
      const { data } = await axios.post(`/api/chat/${bookingId}`, {
        text: clean,
      });
      const saved: ChatMessageItem = data.message;
      const socket = getSocket();
      socket.emit("chat-message", saved);
      setMessages((prev) => {
        if (saved._id && prev.some((m) => m._id === saved._id)) return prev;
        return [...prev, saved];
      });
      if (!textToSend) setInput("");
      setSuggestions([]);
    } catch {
      // ignore send failure
    } finally {
      setSending(false);
    }
  };

  const fetchAiSuggestions = async () => {
    if (loadingSuggestions || disabled) return;
    setLoadingSuggestions(true);
    try {
      const lastFromOther = [...messages]
        .reverse()
        .find((m) => m.sender !== role)?.text;

      const { data } = await axios.post("/api/chat/ai-suggestions", {
        role,
        lastMessage: lastFromOther || "",
      });
      setSuggestions(data.suggestions || []);
    } catch {
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  return (
    <div className="rounded-2xl clay-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#c3c0b7] bg-[#e5e2da]">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#5c7c6d]" />
          <span className="text-sm font-bold text-[#262b29]">Ride Chat</span>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={fetchAiSuggestions}
            disabled={loadingSuggestions}
            title="AI Quick Replies"
            className="inline-flex items-center gap-1.5 rounded-full clay-lavender px-3 py-1 text-xs font-bold transition cursor-pointer"
          >
            {loadingSuggestions ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            AI Replies
          </button>
        )}
      </div>

      <div className="h-52 overflow-y-auto p-3 space-y-2.5 bg-[#e2dfd8]">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-[#666c68] py-10">
            No messages yet. Coordinate pickup details here.
          </p>
        ) : (
          messages.map((msg, idx) => {
            const isMine = msg.sender === role;
            return (
              <div
                key={msg._id || idx}
                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm ${
                    isMine
                      ? "clay-sage font-medium rounded-br-sm"
                      : "clay-pill text-[#262b29] rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {suggestions.length > 0 && !disabled && (
        <div className="px-3 pb-2 pt-2 bg-[#e2dfd8] flex flex-wrap gap-1.5">
          {suggestions.map((chip, i) => (
            <button
              key={i}
              type="button"
              onClick={() => sendMessage(chip)}
              className="rounded-full clay-pill px-3 py-1 text-xs font-semibold text-[#262b29] hover:scale-[1.02] transition cursor-pointer"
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
          className="flex items-center gap-2 p-2.5 border-t border-[#c3c0b7] bg-[#eceae3]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message..."
            className="flex-1 rounded-xl clay-well clay-focus px-3.5 py-2 text-sm text-[#262b29] placeholder:text-[#7c827e]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="flex h-9 w-9 items-center justify-center rounded-xl clay-sage disabled:opacity-40 transition cursor-pointer"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      ) : (
        <div className="px-3 py-2 text-center text-[11px] text-[#666c68] border-t border-[#c3c0b7]">
          Chat is active before trip start
        </div>
      )}
    </div>
  );
}
