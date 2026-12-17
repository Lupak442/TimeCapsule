"use client";

import React, { useState } from "react";
import { MessageCircleHeart, Send, Trash2 } from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { formatKoreanDate } from "@/lib/format";

interface GoalCommentsBoxProps {
  goalId: string;
  placeholder?: string;
  compact?: boolean;
}

export function GoalCommentsBox({
  goalId,
  placeholder = "힘이 되는 응원 댓글을 남겨보세요!",
  compact = false,
}: GoalCommentsBoxProps) {
  const { comments, profile, addComment, deleteComment } = useTimeCapsule();
  const [input, setInput] = useState("");

  const goalComments = comments.filter((c) => c.goal_id === goalId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addComment(goalId, input);
    if (res.ok) setInput("");
  };

  return (
    <div className={compact ? "space-y-2.5" : "space-y-3"}>
      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-500">
        <MessageCircleHeart className="h-3.5 w-3.5 text-indigo-500" />
        <span>응원 댓글 ({goalComments.length})</span>
      </div>

      {goalComments.length > 0 && (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
          {goalComments.map((cmt) => {
            const isMine = cmt.author_id === profile.id;
            return (
              <div
                key={cmt.id}
                className="flex items-start justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-100 px-3 py-2"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-black text-indigo-700">
                    {cmt.author_nickname.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-extrabold text-slate-800">
                        {cmt.author_nickname}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatKoreanDate(cmt.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700 leading-relaxed break-words">
                      {cmt.content}
                    </p>
                  </div>
                </div>

                {isMine && (
                  <button
                    type="button"
                    onClick={() => deleteComment(cmt.id)}
                    title="댓글 삭제"
                    className="p-1 text-slate-300 hover:text-rose-500 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          maxLength={200}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          aria-label="응원 댓글 등록"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-400 transition-colors cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
