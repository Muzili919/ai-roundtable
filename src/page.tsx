import type { Metadata } from "next";
import Roundtable from "./roundtable";
import { JsonLd } from "@/lib/json-ld";
import { toolSchema } from "@/lib/schema";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isZh = locale === "zh";
  return {
    title: isZh
      ? "AI 圆桌辩论 | muzi.studio"
      : "AI Roundtable | muzi.studio",
    description: isZh
      ? "向 4 个不同立场的 AI 提问，看它们亮观点、互相挑刺、收敛共识。免费、免登录。"
      : "Ask 4 AI agents with different stances. Watch them argue, challenge each other, and find consensus. Free, no login.",
    openGraph: {
      title: isZh ? "AI 圆桌辩论" : "AI Roundtable",
      description: isZh
        ? "深度 vs 千问 vs 智谱 vs 海螺 — 4 个 AI 对同一个问题的碰撞"
        : "DeepSeek vs Qwen vs GLM vs MiniMax — 4 AIs debate one question",
      images: [
        `https://muzi.studio/api/og?title=${encodeURIComponent(isZh ? "AI圆桌辩论" : "AI Roundtable")}&desc=${encodeURIComponent(isZh ? "4个AI不同立场碰撞收敛共识" : "4 AI agents debate one question")}&accent=%23D4B872`,
      ],
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isZh = locale === "zh";
  return (
    <>
      <JsonLd
        data={toolSchema({
          slug: "ai-roundtable",
          name: isZh ? "AI 圆桌辩论" : "AI Roundtable",
          description: isZh
            ? "向4个不同立场的AI提问，看它们亮观点、互相挑刺、收敛共识"
            : "Ask 4 AI agents with different stances to argue and find consensus",
          locale,
        })}
      />
      <Roundtable />
    </>
  );
}
