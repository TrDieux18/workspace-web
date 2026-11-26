import { Stage } from "@/contexts/workspace-context";

export type ActivityPriority = "low" | "medium" | "high" | "urgent";
export type ActivityStatus = "new" | "in_progress" | "completed" | "overdue";
export type ActivityType = "task" | "event";
export type ReactionType = "like" | "love" | "haha" | "wow" | "sad" | "angry";

export interface ActivityUser {
  id: string;
  name?: string | null;
  email: string;
  avatar?: string | null;
}

export interface ActivityCategory {
  id: string;
  name: string;
  description?: string | null;
}

export interface ActivitySemesterRef {
  id: string;
  name: string;
  status?: string;
  year?: number;
}

export interface ActivityAssignee {
  id: string;
  userId: string;
  activityId: string;
  role?: "owner" | "collaborator" | "reviewer";
  status?: "pending" | "accepted" | "declined";
  user: ActivityUser;
}

export interface ActivityParticipant {
  id: string;
  userId: string;
  activityId: string;
  role: "owner" | "executor" | "participant";
  status: "pending" | "accepted" | "declined" | "joined";
  user: ActivityUser;
}

export interface ActivityFollower {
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

export interface ActivityCommentReaction {
  id: string;
  commentId: string;
  userId: string;
  type: ReactionType;
  user?: ActivityUser;
}

export interface ActivityComment {
  id: string;
  activityId: string;
  parentCommentId?: string | null;
  userId: string;
  content: string;
  isEdited?: boolean;
  editedAt?: string | null;
  createdAt: string;
  user: ActivityUser;
  replies?: ActivityComment[];
  reactions?: ActivityCommentReaction[];
}

export interface ActivityFileItem {
  id: string;
  activityId: string;
  fileId: string;
  createdAt: string;
  file: {
    id: string;
    url: string;
    originalName: string;
    fileName: string;
    mimeType: string;
    size: number;
  };
}

export interface ActivityLinkItem {
  id: string;
  activityId: string;
  title: string;
  url: string;
  description?: string | null;
  thumbnail?: string | null;
  siteName?: string | null;
  favicon?: string | null;
  createdAt: string;
}

export interface ActivityFeedbackItem {
  id: string;
  activityId: string;
  userId: string;
  content: string;
  submittedAt: string;
  user: ActivityUser;
}

export interface EventFeedbackItem {
  id: string;
  activityId: string;
  email: string;
  fullName: string;
  studentId: string;
  numPhone?: string | null;
  rating: number;
  comments?: string | null;
  submittedAt: string;
}

export interface EventFeedbackStats {
  total: number;
  averageRating: number;
  distribution: Record<number, number>;
}

export interface ActivityProgress {
  totalSubTasks: number;
  completedSubTasks: number;
  totalChecklistItems: number;
  completedChecklistItems: number;
  percentage: number;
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
  categoryId?: string | null;
  semesterId?: string | null;
  parentId?: string | null;
  name: string;
  description?: string | null;
  priority?: ActivityPriority | null;
  status: ActivityStatus;
  type: ActivityType;
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  onlineLink?: string | null;
  mandatory?: boolean;
  estimateTime?: number | null;
  instructorCount?: number | null;
  studentCount?: number | null;
  position: number;
  stage?: Stage | null;
  category?: ActivityCategory | null;
  semester?: ActivitySemesterRef | null;
  subTasks?: Activity[];
  assignees?: ActivityAssignee[];
  followers?: ActivityFollower[];
  participants?: ActivityParticipant[];
  checklists?: ActivityChecklist[];
  comments?: ActivityComment[];
  files?: ActivityFileItem[];
  links?: ActivityLinkItem[];
  feedbacks?: ActivityFeedbackItem[];
  logs?: ActivityLog[];
  _count?: {
    subTasks?: number;
    comments: number;
    files: number;
    links?: number;
    checklists?: number;
    feedbacks?: number;
    eventFeedbacks?: number;
  };
}
