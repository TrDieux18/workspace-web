import { Stage } from "@/contexts/workspace-context";

export type ActivityPriority = "low" | "medium" | "high" | "urgent";
export type ActivityStatus = "new" | "in_progress" | "completed" | "overdue";
export type ActivityType = "task" | "event";

export interface ActivityUser {
  id: string;
  name?: string | null;
  email: string;
  avatar?: string | null;
}

export interface ActivityAssignee {
  id: string;
  userId: string;
  activityId: string;
  user: ActivityUser;
}

export interface ActivityChecklistItem {
  id: string;
  checklistId: string;
  content: string;
  isDone: boolean;
}

export interface ActivityChecklist {
  id: string;
  activityId: string;
  name: string;
  items: ActivityChecklistItem[];
}

export interface ActivityComment {
  id: string;
  activityId: string;
  userId: string;
  content: string;
  createdAt: string;
  user: ActivityUser;
  replies?: ActivityComment[];
}

export interface ActivityLog {
  id: string;
  activityId: string;
  action: string;
  message?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name?: string | null;
  } | null;
}

export interface Activity {
  id: string;
  workspaceId: string;
  stageId?: string | null;
  name: string;
  description?: string | null;
  priority?: ActivityPriority | null;
  status: ActivityStatus;
  type: ActivityType;
  startTime?: string | null;
  endTime?: string | null;
  estimateTime?: number | null;
  position: number;
  stage?: Stage | null;
  assignees?: ActivityAssignee[];
  checklists?: ActivityChecklist[];
  comments?: ActivityComment[];
  logs?: ActivityLog[];
  _count?: {
    comments: number;
    files: number;
    checklists: number;
  };
}
