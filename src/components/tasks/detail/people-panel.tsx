"use client";

import React, { useState } from "react";
import { Activity } from "@/types/activity";
import { WorkspaceMember } from "@/contexts/workspace-context";
import { useAuth } from "@/contexts/auth-context";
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
          Người thực hiện ({assignees.length})
        </h4>
        <div className="flex gap-2">
          <Select
            value={selectedAssigneeId}
            onValueChange={setSelectedAssigneeId}
            placeholder="-- Chọn thành viên gán việc --"
            className="flex-1 bg-card"
            options={[
              { value: "", label: "-- Chọn thành viên gán việc --" },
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
            Gán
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
            Người theo dõi ({followers.length})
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
                Bỏ theo dõi
              </>
            ) : (
              <>
                <BellIcon className="size-3.5 text-purple-600" />
                Theo dõi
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
          <p className="text-muted-foreground">Chưa có ai theo dõi công việc này.</p>
        )}
      </div>

      {/* Event Participants */}
      <div className="space-y-2.5">
        <h4 className="font-bold uppercase tracking-wider text-muted-foreground">
          Người tham gia ({participants.length})
        </h4>
        <div className="flex gap-2">
          <Select
            value={selectedParticipantId}
            onValueChange={setSelectedParticipantId}
            placeholder="-- Thêm người tham gia --"
            className="flex-1 bg-card"
            options={[
              { value: "", label: "-- Thêm người tham gia --" },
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
            Thêm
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
