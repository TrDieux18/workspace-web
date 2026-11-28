"use client";

import React, { useState } from "react";
import { Activity } from "@/types/activity";
import { WorkspaceMember } from "@/contexts/workspace-context";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/contexts/i18n-context";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { BellIcon, BellOffIcon, PlusIcon, Trash2Icon, UsersIcon } from "lucide-react";

interface PeoplePanelProps {
  task: Activity;
  members: WorkspaceMember[];
  onRefreshTask: () => Promise<void>;
}

export function PeoplePanel({ task, members, onRefreshTask }: PeoplePanelProps) {
  const { user } = useAuth();
  const { tr } = useI18n();
  const [selectedAssigneeId, setSelectedAssigneeId] = useState("");
  const [selectedParticipantId, setSelectedParticipantId] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const assignees = task.assignees || [];
  const followers = task.followers || [];
  const participants = task.participants || [];
  const isFollowingMe = Boolean(
    user?.id && followers.some((f) => f.userId === user.id)
  );

  const handleAssignUser = async () => {
    if (!selectedAssigneeId) return;
    setBusyId("assign");
    try {
      await apiClient.patch(`/activities/${task.id}/assignees`, {
        userId: selectedAssigneeId,
        role: "collaborator",
      });
      setSelectedAssigneeId("");
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveAssignee = async (userId: string) => {
    setBusyId(userId);
    try {
      await apiClient.delete(`/activities/${task.id}/assignees/${userId}`);
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFollowSelf = async () => {
    if (!user?.id) return;
    setBusyId("follow");
    try {
      await apiClient.post(
        `/activities/${task.id}/${isFollowingMe ? "unfollow" : "follow"}/batch`,
        { userIds: [user.id] }
      );
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleAddParticipant = async () => {
    if (!selectedParticipantId) return;
    setBusyId("participant");
    try {
      const next = [
        ...participants.map((p) => ({
          userId: p.userId,
          role: p.role,
          status: p.status,
        })),
        {
          userId: selectedParticipantId,
          role: "participant",
          status: "pending",
        },
      ];
      await apiClient.patch(`/activities/${task.id}/participants`, {
        participants: next,
      });
      setSelectedParticipantId("");
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveParticipant = async (userId: string) => {
    setBusyId(`p-${userId}`);
    try {
      const next = participants
        .filter((p) => p.userId !== userId)
        .map((p) => ({ userId: p.userId, role: p.role, status: p.status }));
      await apiClient.patch(`/activities/${task.id}/participants`, {
        participants: next,
      });
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pt-1 text-xs">
      {/* Multi-Assignees */}
      <div className="space-y-2.5">
        <h4 className="font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <UsersIcon className="size-3.5 text-purple-600" />
          {tr("Người thực hiện", "Assignees")} ({assignees.length})
        </h4>
        <div className="flex gap-2">
          <Select
            value={selectedAssigneeId}
            onValueChange={setSelectedAssigneeId}
            placeholder={tr("-- Chọn thành viên gán việc --", "-- Select member --")}
            className="flex-1 bg-card"
            options={[
              { value: "", label: tr("-- Chọn thành viên gán việc --", "-- Select member --") },
              ...members
                .filter((m) => !assignees.some((a) => a.userId === m.userId))
                .map((m) => ({
                  value: m.userId,
                  label: m.user?.name || m.user?.email || m.userId,
                })),
            ]}
          />
          <Button
            type="button"
            size="sm"
            disabled={!selectedAssigneeId || busyId === "assign"}
            onClick={handleAssignUser}
            className="h-8 gap-1 bg-purple-600 hover:bg-purple-700 text-white"
          >
            <PlusIcon className="size-3.5" />
            {tr("Gán", "Assign")}
          </Button>
        </div>
        <div className="space-y-1.5">
          {assignees.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg border bg-card px-3 py-2"
            >
              <div>
                <p className="font-semibold">{a.user.name || a.user.email}</p>
                <p className="text-[11px] text-muted-foreground capitalize">
                  {a.role || "collaborator"} • {a.status || "pending"}
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busyId === a.userId}
                onClick={() => handleRemoveAssignee(a.userId)}
                className="size-7 text-muted-foreground hover:text-rose-600"
              >
                <Trash2Icon className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Followers */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="font-bold uppercase tracking-wider text-muted-foreground">
            {tr("Người theo dõi", "Followers")} ({followers.length})
          </h4>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busyId === "follow"}
            onClick={handleToggleFollowSelf}
            className="h-7 gap-1 text-xs"
          >
            {isFollowingMe ? (
              <>
                <BellOffIcon className="size-3.5" />
                {tr("Bỏ theo dõi", "Unfollow")}
              </>
            ) : (
              <>
                <BellIcon className="size-3.5 text-purple-600" />
                {tr("Theo dõi", "Follow")}
              </>
            )}
          </Button>
        </div>
        {followers.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {followers.map((f) => (
              <span
                key={f.id}
                className="rounded-full border bg-muted/40 px-2.5 py-1 text-[11px] font-medium"
              >
                {f.user.name || f.user.email}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">
            {tr("Chưa có ai theo dõi công việc này.", "No followers yet.")}
          </p>
        )}
      </div>

      {/* Event Participants */}
      <div className="space-y-2.5">
        <h4 className="font-bold uppercase tracking-wider text-muted-foreground">
          {tr("Người tham gia", "Participants")} ({participants.length})
        </h4>
        <div className="flex gap-2">
          <Select
            value={selectedParticipantId}
            onValueChange={setSelectedParticipantId}
            placeholder={tr("-- Thêm người tham gia --", "-- Add participant --")}
            className="flex-1 bg-card"
            options={[
              { value: "", label: tr("-- Thêm người tham gia --", "-- Add participant --") },
              ...members
                .filter((m) => !participants.some((p) => p.userId === m.userId))
                .map((m) => ({
                  value: m.userId,
                  label: m.user?.name || m.user?.email || m.userId,
                })),
            ]}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!selectedParticipantId || busyId === "participant"}
            onClick={handleAddParticipant}
            className="h-8 gap-1"
          >
            <PlusIcon className="size-3.5" />
            {tr("Thêm", "Add")}
          </Button>
        </div>
        {participants.length > 0 && (
          <div className="space-y-1.5">
            {participants.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border bg-card px-3 py-2"
              >
                <span>{p.user.name || p.user.email}</span>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busyId === `p-${p.userId}`}
                  onClick={() => handleRemoveParticipant(p.userId)}
                  className="size-7 text-muted-foreground hover:text-rose-600"
                >
                  <Trash2Icon className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
