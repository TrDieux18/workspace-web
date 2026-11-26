"use client";

import React, { useState } from "react";
import { Activity, ActivityComment, ReactionType } from "@/types/activity";
import { useAuth } from "@/contexts/auth-context";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CornerDownRightIcon,
  Edit2Icon,
  Loader2Icon,
  SendIcon,
  Trash2Icon,
} from "lucide-react";

const REACTIONS: Array<{ type: ReactionType; emoji: string; label: string }> = [
  { type: "like", emoji: "👍", label: "Thích" },
  { type: "love", emoji: "❤️", label: "Yêu thích" },
  { type: "haha", emoji: "😄", label: "Haha" },
  { type: "wow", emoji: "😮", label: "Wow" },
];

interface CommentsPanelProps {
  task: Activity;
  onRefreshTask: () => Promise<void>;
}

export function CommentsPanel({ task, onRefreshTask }: CommentsPanelProps) {
  const { user } = useAuth();
  const [commentContent, setCommentContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const comments = task.comments || [];

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentContent.trim()) return;
    setIsSubmitting(true);
    try {
      await apiClient.post(`/activities/${task.id}/comments`, {
        content: commentContent.trim(),
      });
      setCommentContent("");
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendReply = async (parentCommentId: string) => {
    if (!replyText.trim()) return;
    try {
      await apiClient.post(`/activities/${task.id}/comments`, {
        content: replyText.trim(),
        parentCommentId,
      });
      setReplyText("");
      setReplyingToId(null);
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editText.trim()) return;
    try {
      await apiClient.patch(`/activities/${task.id}/comments/${commentId}`, {
        content: editText.trim(),
      });
      setEditingId(null);
      setEditText("");
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await apiClient.delete(`/activities/${task.id}/comments/${commentId}`);
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleReaction = async (commentId: string, type: ReactionType) => {
    try {
      await apiClient.post(`/activities/${task.id}/comments/${commentId}/reactions`, {
        type,
      });
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    }
  };

  const renderCommentCard = (comment: ActivityComment, isReply = false) => {
    const isAuthor = comment.userId === user?.id;
    const isEditing = editingId === comment.id;
    const displayName = comment.user.name || comment.user.email;

    return (
      <div
        key={comment.id}
        className={`flex gap-3 rounded-xl border bg-card p-3 shadow-2xs ${
          isReply ? "ml-7 bg-muted/20" : ""
        }`}
      >
        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-xs">
          {displayName.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 truncate">
              <span className="font-semibold text-foreground truncate">{displayName}</span>
              {comment.isEdited && (
                <span className="text-[10px] text-muted-foreground">(đã sửa)</span>
              )}
            </div>
            <span className="text-muted-foreground text-[11px] shrink-0">
              {new Date(comment.createdAt).toLocaleString("vi-VN", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>

          {isEditing ? (
            <div className="flex gap-2 pt-1">
              <Input
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => handleSaveEdit(comment.id)}
                className="h-8 text-xs"
              >
                Lưu
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditingId(null)}
                className="h-8 text-xs"
              >
                Hủy
              </Button>
            </div>
          ) : (
            <p className="text-xs text-foreground/90 whitespace-pre-wrap">
              {comment.content}
            </p>
          )}

          {/* Reactions + Actions */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {REACTIONS.map((r) => {
              const count =
                comment.reactions?.filter((rx) => rx.type === r.type).length || 0;
              const mine = comment.reactions?.some(
                (rx) => rx.type === r.type && rx.userId === user?.id
              );
              return (
                <button
                  key={r.type}
                  type="button"
                  onClick={() => handleToggleReaction(comment.id, r.type)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] cursor-pointer transition-colors ${
                    mine
                      ? "border-purple-500/40 bg-purple-500/10 text-purple-600 font-semibold"
                      : "border-border/70 text-muted-foreground hover:bg-muted"
                  }`}
                  title={r.label}
                >
                  <span>{r.emoji}</span>
                  {count > 0 && <span>{count}</span>}
                </button>
              );
            })}

            {!isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyingToId(replyingToId === comment.id ? null : comment.id);
                  setReplyText("");
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer ml-1"
              >
                <CornerDownRightIcon className="size-3" />
                Trả lời
              </button>
            )}

            {isAuthor && !isEditing && (
              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(comment.id);
                    setEditText(comment.content);
                  }}
                  className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Sửa"
                >
                  <Edit2Icon className="size-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(comment.id)}
                  className="p-1 text-muted-foreground hover:text-rose-600 cursor-pointer"
                  title="Xóa"
                >
                  <Trash2Icon className="size-3" />
                </button>
              </div>
            )}
          </div>

          {replyingToId === comment.id && (
            <div className="flex gap-2 pt-2">
              <Input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Viết câu trả lời..."
                className="h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => handleSendReply(comment.id)}
                disabled={!replyText.trim()}
                className="h-8 text-xs bg-purple-600 hover:bg-purple-700 text-white"
              >
                Gửi
              </Button>
            </div>
          )}

          {comment.replies && comment.replies.length > 0 && (
            <div className="space-y-2 pt-2">
              {comment.replies.map((reply) => renderCommentCard(reply, true))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pt-1">
      <form onSubmit={handleAddComment} className="flex gap-2">
        <Input
          placeholder="Viết bình luận hoặc thảo luận với đồng nghiệp..."
          value={commentContent}
          onChange={(e) => setCommentContent(e.target.value)}
          disabled={isSubmitting}
          className="text-xs h-9 bg-card"
        />
        <Button
          type="submit"
          disabled={isSubmitting || !commentContent.trim()}
          className="h-9 px-3 gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
        >
          {isSubmitting ? (
            <Loader2Icon className="size-3.5 animate-spin" />
          ) : (
            <SendIcon className="size-3.5" />
          )}
          <span>Gửi</span>
        </Button>
      </form>

      <div className="space-y-2.5">
        {comments.length > 0 ? (
          comments.map((comment) => renderCommentCard(comment))
        ) : (
          <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
            Chưa có bình luận nào. Hãy gửi ý kiến trao đổi đầu tiên!
          </div>
        )}
      </div>
    </div>
  );
}
