"use client";

import React from "react";
import { motion } from "framer-motion";
import { AssistantId } from "@/types";

interface AssistantBackdropProps {
  assistantId: AssistantId;
  progress: number; // 0..100
}

export function AssistantBackdrop({
  assistantId,
  progress,
}: AssistantBackdropProps) {
  const stage = progress >= 100 ? 4 : progress >= 70 ? 3 : progress >= 30 ? 2 : 1;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* 1. 민혁 (공대 발명가): 청사진 + 회전 톱니바퀴 + 용접 불꽃 + 폭죽 발사대 */}
      {assistantId === "minhyuk" && (
        <svg
          className="h-full w-full opacity-45"
          viewBox="0 0 600 320"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <pattern id="bp-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="rgba(147,197,253,0.22)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="600" height="320" fill="url(#bp-grid)" />

          {/* Rotating Gear 1 */}
          <motion.g
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 18, ease: "linear" }}
            style={{ originX: "485px", originY: "88px" }}
          >
            <circle
              cx="485"
              cy="88"
              r="34"
              fill="none"
              stroke="rgba(96,165,250,0.45)"
              strokeWidth="6"
              strokeDasharray="10 8"
            />
            <circle cx="485" cy="88" r="14" fill="none" stroke="rgba(147,197,253,0.6)" strokeWidth="3" />
          </motion.g>

          {/* Rotating Gear 2 */}
          <motion.g
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 13, ease: "linear" }}
            style={{ originX: "540px", originY: "136px" }}
          >
            <circle
              cx="540"
              cy="136"
              r="22"
              fill="none"
              stroke="rgba(56,189,248,0.45)"
              strokeWidth="5"
              strokeDasharray="8 6"
            />
            <circle cx="540" cy="136" r="8" fill="none" stroke="rgba(186,230,253,0.6)" strokeWidth="2" />
          </motion.g>

          {/* Firework Launcher Tower rising with stage */}
          <g transform="translate(415, 300)">
            {/* Base workbench */}
            <rect x="-45" y="-22" width="130" height="22" rx="4" fill="rgba(59,130,246,0.35)" stroke="rgba(147,197,253,0.6)" strokeWidth="1.5" />
            {/* Stage 2+ Frame */}
            {stage >= 2 && (
              <path
                d="M -20 -22 L 5 -115 L 35 -115 L 60 -22 M -5 -68 L 45 -68"
                fill="none"
                stroke="rgba(96,165,250,0.7)"
                strokeWidth="3"
              />
            )}
            {/* Stage 3+ Launch Tubes */}
            {stage >= 3 && (
              <g>
                <rect x="0" y="-170" width="12" height="58" rx="3" fill="rgba(56,189,248,0.55)" />
                <rect x="16" y="-185" width="14" height="72" rx="3" fill="rgba(129,140,248,0.7)" />
                <rect x="34" y="-165" width="12" height="54" rx="3" fill="rgba(52,211,153,0.6)" />
              </g>
            )}
            {/* Stage 4 Firework Burst */}
            {stage >= 4 && (
              <motion.g
                animate={{ scale: [0.85, 1.15, 0.85], opacity: [0.5, 1, 0.5] }}
                transition={{ repeat: Infinity, duration: 2.2 }}
                style={{ originX: "23px", originY: "-220px" }}
              >
                <circle cx="23" cy="-220" r="28" fill="none" stroke="#34d399" strokeWidth="3" strokeDasharray="4 8" />
                <circle cx="23" cy="-220" r="14" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="3 6" />
              </motion.g>
            )}
          </g>

          {/* Animated Welding Sparks */}
          {[0, 1, 2, 3].map((i) => (
            <motion.circle
              key={i}
              cx={430 + i * 16}
              cy={235 - i * 14}
              r="3"
              fill="#fde047"
              animate={{
                opacity: [0, 1, 0],
                x: [0, (i % 2 === 0 ? 1 : -1) * 18],
                y: [0, -24],
              }}
              transition={{
                repeat: Infinity,
                duration: 1.4 + i * 0.25,
                delay: i * 0.3,
              }}
            />
          ))}
        </svg>
      )}

      {/* 2. 태오 (열혈 스포츠 코치): 스타디움 조명 + 러닝 트랙 + 속도선 */}
      {assistantId === "taeo" && (
        <svg className="h-full w-full opacity-40" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid slice">
          {/* Stadium floodlight beams */}
          <motion.polygon
            points="520,0 380,320 470,320"
            fill="rgba(251,146,60,0.2)"
            animate={{ opacity: [0.2, 0.55, 0.2] }}
            transition={{ repeat: Infinity, duration: 3.5 }}
          />
          <motion.polygon
            points="570,0 460,320 560,320"
            fill="rgba(253,224,71,0.16)"
            animate={{ opacity: [0.35, 0.15, 0.35] }}
            transition={{ repeat: Infinity, duration: 4 }}
          />
          {/* Track lanes */}
          {[0, 1, 2, 3].map((lane) => (
            <path
              key={lane}
              d={`M 0 ${240 + lane * 18} Q 320 ${195 + lane * 14} 600 ${255 + lane * 15}`}
              fill="none"
              stroke="rgba(253,186,116,0.45)"
              strokeWidth="2"
              strokeDasharray="14 10"
            />
          ))}
          {/* Speed streaks */}
          {[0, 1, 2].map((i) => (
            <motion.line
              key={i}
              x1="360"
              y1={85 + i * 32}
              x2="450"
              y2={85 + i * 32}
              stroke="rgba(251,146,60,0.65)"
              strokeWidth="3"
              strokeLinecap="round"
              animate={{ x: [-60, 140], opacity: [0, 1, 0] }}
              transition={{ repeat: Infinity, duration: 1.6 + i * 0.3, delay: i * 0.4 }}
            />
          ))}
        </svg>
      )}

      {/* 3. 도윤 (서재 큐레이터): 아치형 원목 서가 + 황금빛 책장 & 촛불 글로우 */}
      {assistantId === "doyun" && (
        <svg className="h-full w-full opacity-40" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid slice">
          {/* Library Arch */}
          <path
            d="M 380 320 L 380 110 A 90 90 0 0 1 560 110 L 560 320"
            fill="none"
            stroke="rgba(110,231,183,0.4)"
            strokeWidth="3"
          />
          {/* Bookshelves */}
          {[145, 200, 255].map((y, row) => (
            <g key={y}>
              <line x1="390" y1={y} x2="550" y2={y} stroke="rgba(167,243,208,0.45)" strokeWidth="2.5" />
              {Array.from({ length: Math.min(8, stage * 2 + row) }).map((_, b) => (
                <rect
                  key={b}
                  x={398 + b * 17}
                  y={y - 26 - (b % 3) * 5}
                  width="12"
                  height={26 + (b % 3) * 5}
                  rx="2"
                  fill={b % 2 === 0 ? "rgba(52,211,153,0.45)" : "rgba(251,191,36,0.45)"}
                />
              ))}
            </g>
          ))}
          {/* Warm lamp halo */}
          <motion.circle
            cx="470"
            cy="70"
            r="38"
            fill="rgba(253,224,71,0.18)"
            animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.25, 0.5, 0.25] }}
            transition={{ repeat: Infinity, duration: 3.6 }}
          />
        </svg>
      )}

      {/* 4. 하린 (우주 천문학자): 별자리 선 연결 + 반짝이는 별 + 유성 */}
      {assistantId === "harin" && (
        <svg className="h-full w-full opacity-55" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid slice">
          {/* Constellation Lines */}
          <polyline
            points="350,180 410,115 475,140 530,75 565,125"
            fill="none"
            stroke="rgba(165,180,252,0.55)"
            strokeWidth="1.8"
            strokeDasharray="4 4"
          />
          {[
            { cx: 350, cy: 180 },
            { cx: 410, cy: 115 },
            { cx: 475, cy: 140 },
            { cx: 530, cy: 75 },
            { cx: 565, cy: 125 },
          ].map((pt, i) => (
            <motion.circle
              key={i}
              cx={pt.cx}
              cy={pt.cy}
              r={i < stage + 1 ? 4.5 : 2.5}
              fill={i < stage + 1 ? "#fde047" : "#c7d2fe"}
              animate={{ opacity: [0.4, 1, 0.4], scale: [0.85, 1.25, 0.85] }}
              transition={{ repeat: Infinity, duration: 2 + i * 0.35 }}
            />
          ))}
          {/* Shooting Star */}
          <motion.line
            x1="460"
            y1="30"
            x2="510"
            y2="55"
            stroke="#e0e7ff"
            strokeWidth="2"
            strokeLinecap="round"
            animate={{ x: [-80, 90], y: [-30, 50], opacity: [0, 1, 0] }}
            transition={{ repeat: Infinity, duration: 3.4, repeatDelay: 1.2 }}
          />
        </svg>
      )}

      {/* 5. 서아 (감성 플로리스트): 보타닉 유리 온실 + 피어나는 꽃과 잎 */}
      {assistantId === "seoa" && (
        <svg className="h-full w-full opacity-45" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid slice">
          {/* Greenhouse glass arch */}
          <path
            d="M 370 320 L 370 120 Q 470 20 570 120 L 570 320 M 470 70 L 470 320"
            fill="none"
            stroke="rgba(167,243,208,0.4)"
            strokeWidth="2"
          />
          {/* Growing stems & blossoms */}
          {[410, 465, 520].slice(0, Math.min(3, stage)).map((x, idx) => (
            <motion.g
              key={x}
              animate={{ rotate: [-2, 2, -2] }}
              transition={{ repeat: Infinity, duration: 3.2 + idx * 0.5 }}
              style={{ originX: `${x}px`, originY: "310px" }}
            >
              <path
                d={`M ${x} 310 Q ${x - 10} 230 ${x + 6} ${175 - idx * 14}`}
                fill="none"
                stroke="#34d399"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx={x + 6} cy={175 - idx * 14} r="10" fill="rgba(251,113,133,0.75)" />
              <circle cx={x + 6} cy={175 - idx * 14} r="4" fill="#fde047" />
            </motion.g>
          ))}
        </svg>
      )}

      {/* 6. 유나 (트렌디 아트 디렉터): 갤러리 스포트라이트 + 전시 액자 */}
      {assistantId === "yuna" && (
        <svg className="h-full w-full opacity-45" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid slice">
          {/* Spotlight Cones */}
          <motion.polygon
            points="430,0 365,240 495,240"
            fill="rgba(232,121,249,0.22)"
            animate={{ opacity: [0.2, 0.5, 0.2] }}
            transition={{ repeat: Infinity, duration: 3.2 }}
          />
          {/* Hanging Gallery Frames */}
          <rect x="385" y="95" width="76" height="96" rx="8" fill="rgba(255,255,255,0.08)" stroke="rgba(240,171,252,0.65)" strokeWidth="2.5" />
          {stage >= 2 && (
            <rect x="480" y="120" width="64" height="82" rx="8" fill="rgba(244,114,182,0.18)" stroke="rgba(244,114,182,0.65)" strokeWidth="2" />
          )}
          <motion.circle
            cx="423"
            cy="143"
            r="16"
            fill="rgba(232,121,249,0.5)"
            animate={{ scale: [0.9, 1.15, 0.9] }}
            transition={{ repeat: Infinity, duration: 2.5 }}
          />
        </svg>
      )}
    </div>
  );
}
