
import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Bot,
  Send,
  Sparkles,
  User,
} from "lucide-react";

import "./CoachChat.css";

type ChatMessage = {
  role: "assistant" | "user";
  text: string;
};

type CoachChatProps = {
  onBack: () => void;
};

export default function CoachChat({ onBack }: CoachChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Hey Alex! 👋 I'm your FitMate AI coach. How are you feeling today? Let's make your fitness journey easier, one step at a time.",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  async function sendMessage() {
    const message = input.trim();

    if (!message || loading) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: message },
    ]);

    setInput("");
    setError("");
    setLoading(true);

    try {
      const result = await fetch(
        "http://localhost:8080/api/v1/chat",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: 1,
            message: message,
          }),
        }
      );

      const data = await result.json();

      if (!result.ok) {
        throw new Error(
          data.error || `Server error: ${result.status}`
        );
      }

      if (!data.response) {
        throw new Error("FitMate returned an empty response.");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.response,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to FitMate AI."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="coach-chat">

      {/* HEADER */}
      <header className="chat-header">
        <button
          type="button"
          className="chat-back"
          aria-label="Go back to home"
          onClick={onBack}
        >
          <ArrowLeft size={20} />
        </button>

        <div className="chat-bot-icon">
          <Bot size={23} />
        </div>

        <div className="chat-header-info">
          <strong>FitMate AI</strong>
          <span>
            <i /> Your coach is online
          </span>
        </div>
      </header>

      {/* INTRO */}
      <div className="chat-intro">
        <Sparkles size={17} />
        <span>YOUR PERSONAL FITNESS COACH</span>
      </div>

      {/* CHAT MESSAGES */}
      <main className="chat-messages">
        {messages.map((msg, index) => (
          <div
            className={`chat-message ${msg.role}`}
            key={index}
          >
            <div className="chat-avatar">
              {msg.role === "assistant" ? (
                <Bot size={17} />
              ) : (
                <User size={17} />
              )}
            </div>

            <div className="chat-bubble">
              {msg.text}
            </div>
          </div>
        ))}

        {loading && (
          <div className="chat-message assistant">
            <div className="chat-avatar">
              <Bot size={17} />
            </div>

            <div className="chat-bubble typing">
              FitMate is thinking...
            </div>
          </div>
        )}

        {error && (
          <p className="chat-error">{error}</p>
        )}

        <div ref={bottomRef} />
      </main>

      {/* SUGGESTIONS */}
      <div className="chat-suggestions">
        {[
          "Suggest today's workout",
          "I'm feeling tired",
          "Help me stay consistent",
        ].map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => setInput(suggestion)}
            disabled={loading}
          >
            {suggestion}
          </button>
        ))}
      </div>

      {/* MESSAGE INPUT */}
      <form
        className="chat-input-area"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your fitness coach..."
          disabled={loading}
        />

        <button
          type="submit"
          disabled={!input.trim() || loading}
        >
          <Send size={19} />
        </button>
      </form>
    </div>
  );
}
