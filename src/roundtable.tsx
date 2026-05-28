"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { NextStep } from "@/app/[locale]/_components/NextStep";
import { LeadCapture } from "@/app/[locale]/_components/LeadCapture";

interface Agent {
  model: string;
  name: string;
  nameEn: string;
  stance: string;
  accent: string;
  avatar: string;
}

interface ChatMessage {
  id: string;
  agent: Agent;
  content: string; // accumulates as chunks arrive
  done: boolean;
  round: number;
}

interface RoundDivider {
  id: string;
  type: "divider";
  round: number;
  title: string;
}

type TimelineItem = ChatMessage | RoundDivider;

type Phase = "idle" | "discussing" | "done";

export default function Roundtable() {
  const locale = useLocale();
  const zh = locale === "zh";

  const [question, setQuestion] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [consensus, setConsensus] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [userVote, setUserVote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [timeline, consensus, activeAgent]);

  const handleStart = useCallback(async () => {
    if (!question.trim() || phase === "discussing") return;

    setPhase("discussing");
    setTimeline([]);
    setConsensus(null);
    setError("");
    setUserVote(null);
    setActiveAgent(null);

    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/roundtable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Request failed");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;

          try {
            const event = JSON.parse(raw);

            switch (event.type) {
              case "round_start": {
                setActiveAgent(null);
                const titles: Record<number, Record<string, string>> = {
                  1: { zh: "第一轮 · 亮观点", en: "Round 1 · Opening" },
                  2: { zh: "第二轮 · 互相挑刺", en: "Round 2 · Cross-Examination" },
                  3: { zh: "第三轮 · 收敛回应", en: "Round 3 · Rebuttals" },
                };
                setTimeline((prev) => [
                  ...prev,
                  {
                    id: `divider-${event.round}`,
                    type: "divider",
                    round: event.round,
                    title: titles[event.round]?.[zh ? "zh" : "en"] || `Round ${event.round}`,
                  },
                ]);
                break;
              }

              case "agent_start":
                setActiveAgent(event.agent.name);
                setTimeline((prev) => [
                  ...prev,
                  {
                    id: `msg-${event.agent.name}-r${prev.filter((t) => "type" in t).length}`,
                    agent: event.agent,
                    content: "",
                    done: false,
                    round: 0,
                  },
                ]);
                break;

              case "chunk":
                setTimeline((prev) => {
                  const updated = [...prev];
                  // Find last message from this agent that's not done
                  for (let i = updated.length - 1; i >= 0; i--) {
                    const item = updated[i];
                    if ("type" in item) continue; // divider
                    if (item.agent.name === event.name && !item.done) {
                      updated[i] = { ...item, content: item.content + event.content };
                      break;
                    }
                  }
                  return updated;
                });
                break;

              case "agent_done":
                setActiveAgent((prev) => (prev === event.name ? null : prev));
                setTimeline((prev) => {
                  const updated = [...prev];
                  for (let i = updated.length - 1; i >= 0; i--) {
                    const item = updated[i];
                    if ("type" in item) continue;
                    if (item.agent.name === event.name && !item.done) {
                      updated[i] = { ...item, done: true };
                      break;
                    }
                  }
                  return updated;
                });
                break;

              case "generating_consensus":
                setActiveAgent(null);
                break;

              case "consensus":
                setConsensus(event.content);
                break;

              case "done":
                setPhase("done");
                setActiveAgent(null);
                break;

              case "error":
                setError(event.message);
                setPhase("idle");
                break;
            }
          } catch {
            // skip malformed JSON
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(err instanceof Error ? err.message : zh ? "请求失败" : "Request failed");
        setPhase("idle");
      }
    }
  }, [question, phase, zh]);

  const handleShare = useCallback(async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  }, []);

  const handleReset = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setPhase("idle");
    setTimeline([]);
    setConsensus(null);
    setError("");
    setActiveAgent(null);
    setUserVote(null);
  }, []);

  // Collect unique agents from timeline for voting
  const allAgents: Agent[] = [];
  for (const item of timeline) {
    if ("type" in item) continue;
    if (!allAgents.find((a) => a.name === item.agent.name)) {
      allAgents.push(item.agent);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-text">
      <div className="aurora" />
      <div className="noise" />

      {/* Nav */}
      <nav className="border-b border-border/80 px-6 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/tools" className="text-sm text-muted hover:text-text transition">
            &larr; {zh ? "工具" : "Tools"}
          </Link>
          <span className="text-[10px] font-mono text-muted tracking-wider">
            ROUNDTABLE &middot; 2026
          </span>
        </div>
      </nav>

      {/* Header */}
      <header className="max-w-3xl mx-auto px-6 pt-14 pb-2">
        <div className="font-mono text-xs tracking-widest text-accent/70 mb-3">
          — AI ROUNDTABLE
        </div>
        <h1 className="text-3xl md:text-5xl font-semibold tracking-tight leading-tight">
          <span className="text-shimmer">{zh ? "AI 圆桌辩论" : "AI Roundtable"}</span>
        </h1>
        <p className="mt-4 text-muted max-w-xl leading-relaxed text-sm">
          {zh
            ? "向 4 个不同立场的 AI 提问，看它们亮观点、互相挑刺、收敛共识。"
            : "Ask 4 AI agents with different stances. Watch them argue, challenge, and converge."}
        </p>
      </header>

      <main className="max-w-3xl mx-auto px-6 pb-24">
        {/* Input */}
        <div className="mt-8 flex gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleStart()}
            placeholder={zh ? "输入你的问题，比如：该不该辞职去创业？" : "Ask anything..."}
            disabled={phase === "discussing"}
            className="flex-1 px-5 py-3.5 rounded-xl bg-surface border border-border text-text text-sm focus:outline-none focus:border-accent/50 transition placeholder:text-text-mute disabled:opacity-50"
          />
          <button
            onClick={phase === "done" ? handleReset : handleStart}
            disabled={phase === "discussing" || !question.trim()}
            className={`px-6 py-3.5 rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              phase === "discussing"
                ? "bg-border text-text-mute cursor-not-allowed"
                : phase === "done"
                  ? "bg-surface border border-border text-muted hover:text-text hover:border-border-strong"
                  : "bg-accent text-black hover:bg-accent-glow"
            }`}
          >
            {phase === "discussing"
              ? zh ? "讨论中..." : "Debating..."
              : phase === "done"
                ? zh ? "换个话题" : "New topic"
                : zh ? "开始讨论" : "Start"}
          </button>
        </div>

        {error && (
          <div className="mt-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Timeline — chat-style */}
        <div className="mt-8 space-y-4">
          {timeline.map((item) => {
            if ("type" in item && item.type === "divider") {
              return <RoundDivider key={item.id} title={item.title} />;
            }
            const msg = item as ChatMessage;
            return (
              <ChatBubble
                key={msg.id}
                agent={msg.agent}
                content={msg.content}
                done={msg.done}
                isActive={activeAgent === msg.agent.name}
              />
            );
          })}

          {/* Typing indicator when waiting */}
          {phase === "discussing" && activeAgent && (
            <div className="flex items-center gap-2 px-2">
              <div
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ background: allAgents.find((a) => a.name === activeAgent)?.accent || "#8b8c92" }}
              />
              <span className="text-xs text-muted">
                {activeAgent} {zh ? "正在输入..." : "is typing..."}
              </span>
            </div>
          )}
        </div>

        {/* Consensus */}
        {consensus && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 rounded-2xl border border-accent/20 bg-accent/5 p-6"
          >
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">🎙️</span>
              <h3 className="text-sm font-semibold text-accent">
                {zh ? "圆桌共识" : "Consensus"}
              </h3>
            </div>
            <div className="text-sm text-text leading-relaxed whitespace-pre-line">
              {consensus}
            </div>
          </motion.div>
        )}

        {/* Vote + Share */}
        {phase === "done" && allAgents.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-8 space-y-4"
          >
            <div className="rounded-2xl border border-border bg-surface/80 p-6">
              <p className="text-sm text-muted mb-4">
                {zh ? "你觉得谁说得最有道理？" : "Who made the best argument?"}
              </p>
              <div className="flex flex-wrap gap-2">
                {allAgents.map((agent) => (
                  <button
                    key={agent.name}
                    onClick={() => setUserVote(agent.name)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      userVote === agent.name
                        ? ""
                        : "bg-surface-2 border border-border text-muted hover:text-text hover:border-border-strong"
                    }`}
                    style={
                      userVote === agent.name
                        ? { borderColor: agent.accent, background: `${agent.accent}15`, color: agent.accent, border: `2px solid ${agent.accent}` }
                        : undefined
                    }
                  >
                    {agent.avatar} {agent.name}
                    {userVote === agent.name && " ✓"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleShare}
                className="flex-1 px-5 py-3 rounded-xl bg-surface border border-border text-sm text-muted hover:text-text hover:border-border-strong transition cursor-pointer"
              >
                {copied ? (zh ? "已复制链接 ✓" : "Copied ✓") : zh ? "📤 分享这场讨论" : "📤 Share"}
              </button>
              <button
                onClick={handleReset}
                className="px-5 py-3 rounded-xl bg-accent text-black text-sm font-medium hover:bg-accent-glow transition cursor-pointer"
              >
                {zh ? "换个话题" : "New topic"}
              </button>
            </div>
          </motion.div>
        )}

        <div ref={bottomRef} />

        <NextStep
          kind="service"
          eyebrow={zh ? "辩完了？" : "Debate settled?"}
          title={zh ? "需要 AI Agent 系统？" : "Need an AI agent system?"}
          description={zh
            ? "多 Agent 协作、角色扮演、自动决策——我帮团队搭建生产级 AI Agent。$800 起，3 天交付。"
            : "Multi-agent collaboration, role-play, automated decisions. I build production AI agents. From $800, 3-day delivery."
          }
          ctaText={zh ? "聊聊你的项目" : "Talk about your project"}
          ctaUrl="/?utm_source=muzi.studio&utm_medium=tool_funnel&utm_campaign=ai_roundtable#booking"
        />

        <LeadCapture
          source="ai-roundtable"
          title={zh ? "喜欢 AI 辩论？" : "Enjoy AI debates?"}
          subtitle="We'll share new debate topics."
          ctaText={zh ? "订阅新辩题" : "Subscribe to new debates"}
          accent="#D4B872"
        />
      </main>
    </div>
  );
}

// ── Round divider ──
function RoundDivider({ title }: { title: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-center gap-3 py-3"
    >
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#2a2b30] to-transparent" />
      <span className="text-[10px] font-mono text-accent/60 tracking-widest uppercase">
        {title}
      </span>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#2a2b30] to-transparent" />
    </motion.div>
  );
}

// ── Chat bubble ──
function ChatBubble({
  agent,
  content,
  done,
  isActive,
}: {
  agent: Agent;
  content: string;
  done: boolean;
  isActive: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className="flex gap-3"
    >
      {/* Avatar */}
      <div
        className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-base mt-0.5"
        style={{ background: `${agent.accent}15`, border: `1px solid ${agent.accent}30` }}
      >
        {agent.avatar}
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-semibold" style={{ color: agent.accent }}>
            {agent.name}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-muted font-mono">
            {agent.stance}
          </span>
          {!done && isActive && (
            <span className="inline-block w-1.5 h-4 bg-accent/60 animate-pulse rounded-sm" />
          )}
        </div>
        <div className="text-sm text-text leading-relaxed">
          {content}
        </div>
      </div>
    </motion.div>
  );
}
