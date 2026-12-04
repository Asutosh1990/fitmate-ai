
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bot,
  Send,
  Sparkles,
  User,
  LoaderCircle,
} from "lucide-react";

import type { FitnessProfile } from "./Dashboard";

type AICoachProps = {
  profile: FitnessProfile;
};

type ChatMessage = {
  id: number;
  role: "assistant" | "user";
  content: string;
};

type ChatAPIResponse = {
  response?: string;
  reply?: string;
  answer?: string;
  ai_response?: string;
  message?: string;
  error?: string;
};

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

const suggestions = [
  "I have only 20 minutes today. Suggest a workout for me.",
  "Suggest a workout for me",
  "How can I stay consistent?",
];

export default function AICoach({ profile }: AICoachProps) {
  const firstName =
    profile.name?.trim().split(/\s+/)[0] || "there";

  const fitnessGoal =
    profile.goal?.trim().toLowerCase() || "improve your fitness";

  const greeting = `Hey ${firstName}! 👋 I'm your FitMate AI coach. I see you're working toward ${fitnessGoal}. I'll help you make fitness fit your everyday life. What would you like help with today?`;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "assistant",
      content: greeting,
    },
  ]);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Update the greeting if the profile loads or changes.
  useEffect(() => {
    setMessages((current) => {
      if (
        current.length === 1 &&
        current[0].role === "assistant"
      ) {
        return [
          {
            ...current[0],
            content: greeting,
          },
        ];
      }

      return current;
    });
  }, [greeting]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, sending]);

  async function sendMessage(messageText: string) {
    const trimmed = messageText.trim();

    if (!trimmed || sending) return;

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: trimmed,
    };

    // Get the actual registered user's ID.
    const storedUserId = localStorage.getItem("fitmate-user-id");
    const userId = storedUserId ? Number(storedUserId) : NaN;

    // Never silently use another user's ID.
    if (!Number.isInteger(userId) || userId <= 0) {
      setMessages((current) => [
        ...current,
        userMessage,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            "I couldn't identify your FitMate account. Please complete registration again before chatting with your coach. 💜",
        },
      ]);

      setInput("");
      return;
    }

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setSending(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          message: trimmed,
        }),
      });

      const data: ChatAPIResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "AI coach request failed");
      }

      const reply =
        data.response ||
        data.reply ||
        data.answer ||
        data.ai_response ||
        data.message;

      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("Empty AI response");
      }

      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: reply.trim(),
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            "I'm having a little trouble responding right now. 💜 Let's try that again in a moment. Your fitness journey is still on track!",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <section className="fd-coach-panel">
      {/* Coach Header */}
      <div className="fd-coach-header">
        <div className="fd-coach-avatar">
          <Bot size={23} />
        </div>

        <div className="fd-coach-title">
          <strong>Your AI Coach</strong>
          <span>
            <i /> Online · Ready to help
          </span>
        </div>

        <Sparkles size={19} className="fd-coach-sparkle" />
      </div>

      {/* Introduction */}
      <div className="fd-coach-intro">
        <span>YOUR PERSONAL FITNESS PARTNER</span>
        <h3>Let's make today count.</h3>
        <p>
          Ask me about workouts, recovery, motivation or adapting your plan.
        </p>
      </div>

      {/* Conversation */}
      <div className="fd-chat-messages">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`fd-chat-message ${message.role}`}
          >
            <div className="fd-chat-message-avatar">
              {message.role === "assistant" ? (
                <Bot size={16} />
              ) : (
                <User size={16} />
              )}
            </div>

            <div className="fd-chat-bubble">
              {message.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="fd-chat-message assistant">
            <div className="fd-chat-message-avatar">
              <Bot size={16} />
            </div>

            <div className="fd-chat-bubble fd-typing">
              <LoaderCircle size={16} className="fd-spinner" />
              Your coach is thinking...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Questions */}
      <div className="fd-chat-suggestions">
        <span>TRY ASKING</span>

        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(suggestion)}
          >
            {suggestion}
          </button>
        ))}
      </div>

      {/* Message Input */}
      <form className="fd-chat-form" onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Message your coach..."
          aria-label="Message your AI coach"
          disabled={sending}
        />

        <button
          type="submit"
          disabled={!input.trim() || sending}
          aria-label="Send message"
        >
          <Send size={18} />
        </button>
      </form>

      <div className="fd-chat-disclaimer">
        <Sparkles size={13} />
        Your coach adapts its guidance to your fitness goals.
      </div>
    </section>
  );
}
