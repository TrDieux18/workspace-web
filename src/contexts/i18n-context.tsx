"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

export type Locale = "vi" | "en";

export interface Translations {
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    add: string;
    search: string;
    filter: string;
    loading: string;
    confirm: string;
    close: string;
    actions: string;
    back: string;
    refresh: string;
    all: string;
    done: string;
    pending: string;
    success: string;
    error: string;
    saved: string;
    empty: string;
    total: string;
    more: string;
  };
  nav: {
    platform: string;
    home: string;
    inbox: string;
    chat: string;
    myTasks: string;
    docs: string;
    examSchedules: string;
    reports: string;
    views: string;
    board: string;
    list: string;
    calendar: string;
    timeline: string;
    settings: string;
    profile: string;
    users: string;
    semesters: string;
    tenants: string;
    cronJobs: string;
    members: string;
    stages: string;
    workspace: string;
    admin: string;
    newWorkspace: string;
    switchWorkspace: string;
    workGroup: string;
    workspaceGroup: string;
    systemAdminGroup: string;
    guide: string;
    logout: string;
  };
  tasks: {
    task: string;
    tasks: string;
    addTask: string;
    createTask: string;
    taskTitle: string;
    taskNamePlaceholder: string;
    description: string;
    descriptionPlaceholder: string;
    priority: string;
    status: string;
    stage: string;
    assignee: string;
    unassigned: string;
    dueDate: string;
    startDate: string;
    estimateTime: string;
    checklists: string;
    addChecklist: string;
    checklistPlaceholder: string;
    checklistItemPlaceholder: string;
    comments: string;
    commentPlaceholder: string;
    sendComment: string;
    activityHistory: string;
    deleteTask: string;
    deleteTaskConfirm: string;
    deleteTaskDesc: string;
    unscheduled: string;
    completed: string;
    inProgress: string;
    toDo: string;
    closed: string;
    detailsAndSubtasks: string;
    saveChanges: string;
    saving: string;
    attributes: string;
    selectStage: string;
    selectPriority: string;
    assignTask: string;
    unassign: string;
    noHistory: string;
    completionStatus: string;
    lists: string;
    confirmDelete: string;
    renameColumn: string;
    chooseColumnColor: string;
    deleteColumn: string;
    dragTaskHere: string;
    addTaskInline: string;
    hasDueDateCount: string;
    todayBtn: string;
    oneWeek: string;
    twoWeeks: string;
    oneMonth: string;
    scheduledCount: string;
    unscheduledCount: string;
    unscheduledHint: string;
    noTimelineTasks: string;
    noTimelineTasksDesc: string;
    loadingTimeline: string;
  };
  priority: {
    urgent: string;
    high: string;
    medium: string;
    low: string;
  };
  status: {
    new: string;
    in_progress: string;
    completed: string;
    overdue: string;
  };
  dashboard: {
    title: string;
    searchPlaceholder: string;
    cmdKHint: string;
    totalTasks: string;
    completedTasks: string;
    inProgressTasks: string;
    overdueTasks: string;
    completionRate: string;
    statusDistribution: string;
    priorityBreakdown: string;
    workloadByAssignee: string;
    upcomingDeadlines: string;
    emptyTasks: string;
    productivityReport: string;
    realtimeMetrics: string;
    noUpcomingDeadlines: string;
  };
  myTasks: {
    title: string;
    subtitle: string;
    assignedToMe: string;
    today: string;
    upcoming: string;
    overdue: string;
    completed: string;
    emptyMessage: string;
  };
  inbox: {
    title: string;
    subtitle: string;
    all: string;
    unread: string;
    read: string;
    markAllRead: string;
    emptyMessage: string;
    notifications: string;
  };
  docs: {
    title: string;
    subtitle: string;
    createDoc: string;
    createFolder: string;
    folders: string;
    allDocs: string;
    draft: string;
    published: string;
    emptyMessage: string;
    selectPrompt: string;
    titlePlaceholder: string;
    contentPlaceholder: string;
  };
  members: {
    title: string;
    subtitle: string;
    inviteMember: string;
    inviteModalTitle: string;
    inviteModalDesc: string;
    emailPlaceholder: string;
    role: string;
    owner: string;
    admin: string;
    member: string;
    remove: string;
    joinedAt: string;
  };
  stages: {
    title: string;
    subtitle: string;
    addStage: string;
    addStageDesc: string;
    stageName: string;
    stageNamePlaceholder: string;
    color: string;
    moveUp: string;
    moveDown: string;
    deleteStage: string;
    confirmDelete: string;
  };
  settings: {
    title: string;
    subtitle: string;
    general: string;
    workspaceName: string;
    description: string;
    visibility: string;
    dangerZone: string;
    deleteWorkspace: string;
    deleteDesc: string;
    saveSettings: string;
  };
}

const DICTIONARY: Record<Locale, Translations> = {
  vi: {
    common: {
      save: "Lưu thay đổi",
      cancel: "Hủy",
      delete: "Xóa",
      edit: "Chỉnh sửa",
      create: "Tạo mới",
      add: "Thêm",
      search: "Tìm kiếm...",
      filter: "Bộ lọc",
      loading: "Đang tải...",
      confirm: "Xác nhận",
      close: "Đóng",
      actions: "Thao tác",
      back: "Quay lại",
      refresh: "Làm mới",
      all: "Tất cả",
      done: "Hoàn tất",
      pending: "Đang chờ",
      success: "Thành công",
      error: "Đã xảy ra lỗi",
      saved: "Đã lưu",
      empty: "Không có dữ liệu",
      total: "Tổng số",
      more: "Thêm",
    },
    nav: {
      platform: "Nền tảng",
      home: "Trang chủ",
      inbox: "Hộp thư đến",
      chat: "Thảo luận",
      myTasks: "Việc của tôi",
      docs: "Tài liệu",
      examSchedules: "Lịch thi",
      reports: "Báo cáo & Thống kê",
      views: "Chế độ xem Tasks",
      board: "Bảng Kanban",
      list: "Danh sách",
      calendar: "Lịch hạn chót",
      timeline: "Dòng thời gian",
      settings: "Cài đặt Workspace",
      profile: "Hồ sơ cá nhân",
      users: "Người dùng",
      semesters: "Học kỳ",
      tenants: "Đơn vị (Tenants)",
      cronJobs: "Tác vụ định kỳ (Cron)",
      members: "Thành viên & Phân quyền",
      stages: "Quy trình làm việc (Stages)",
      workspace: "Không gian làm việc",
      admin: "Cài đặt & Quản trị",
      newWorkspace: "Tạo Workspace mới",
      switchWorkspace: "Chuyển Workspace",
      workGroup: "Công việc",
      workspaceGroup: "Không gian làm việc",
      systemAdminGroup: "Quản trị hệ thống",
      guide: "Hướng dẫn sử dụng",
      logout: "Đăng xuất",
    },
    tasks: {
      task: "Công việc",
      tasks: "Công việc",
      addTask: "Thêm Task",
      createTask: "Tạo công việc mới",
      taskTitle: "Tiêu đề công việc",
      taskNamePlaceholder: "Nhập tiêu đề công việc...",
      description: "Mô tả công việc",
      descriptionPlaceholder: "Thêm mô tả chi tiết, tài liệu hoặc link tham khảo...",
      priority: "Độ ưu tiên",
      status: "Trạng thái",
      stage: "Cột quy trình",
      assignee: "Người thực hiện",
      unassigned: "Chưa gán",
      dueDate: "Hạn chót",
      startDate: "Bắt đầu",
      estimateTime: "Thời gian ước tính",
      checklists: "Danh sách việc cần làm",
      addChecklist: "Tạo Checklist",
      checklistPlaceholder: "Tên danh sách checklist mới...",
      checklistItemPlaceholder: "Thêm việc cần làm (nhấn Enter)...",
      comments: "Bình luận",
      commentPlaceholder: "Viết bình luận hoặc thảo luận với đồng nghiệp...",
      sendComment: "Gửi",
      activityHistory: "Lịch sử hoạt động",
      deleteTask: "Xóa công việc này",
      deleteTaskConfirm: "Xác nhận xóa công việc",
      deleteTaskDesc: "Bạn có chắc chắn muốn xóa vĩnh viễn công việc này? Hành động này không thể hoàn tác.",
      unscheduled: "Chưa xếp lịch",
      completed: "Đã hoàn thành",
      inProgress: "Đang thực hiện",
      toDo: "Cần làm",
      closed: "Đã đóng",
      detailsAndSubtasks: "Mô tả & Việc cần làm",
      saveChanges: "Lưu thay đổi",
      saving: "Đang lưu...",
      attributes: "Thuộc tính công việc",
      selectStage: "Chọn cột quy trình",
      selectPriority: "Mức độ ưu tiên",
      assignTask: "Phân công công việc",
      unassign: "Không gán ai (Bỏ gán)",
      noHistory: "Chưa có lịch sử thay đổi nào được ghi nhận.",
      completionStatus: "Trạng thái hoàn thành",
      lists: "danh sách",
      confirmDelete: "Xác nhận xóa",
      renameColumn: "Đổi tên cột",
      chooseColumnColor: "Chọn màu cột",
      deleteColumn: "Xóa cột này",
      dragTaskHere: "Kéo task vào đây hoặc nhấn + để tạo",
      addTaskInline: "Thêm công việc...",
      hasDueDateCount: "{count} tasks có hạn chót",
      todayBtn: "Hôm nay",
      oneWeek: "1 Tuần",
      twoWeeks: "2 Tuần",
      oneMonth: "1 Tháng",
      scheduledCount: "{count} việc có lịch",
      unscheduledCount: "{count} chưa xếp lịch",
      unscheduledHint: "(Bấm vào để mở và đặt ngày hạn chót)",
      noTimelineTasks: "Chưa có công việc nào có ngày bắt đầu hoặc hạn chót",
      noTimelineTasksDesc: "Hãy mở chi tiết một công việc bất kỳ và thiết lập ngày để hiển thị thanh Gantt trực quan trên Dòng thời gian.",
      loadingTimeline: "Đang tải Dòng thời gian...",
    },
    priority: {
      urgent: "Khẩn cấp",
      high: "Cao",
      medium: "Trung bình",
      low: "Thấp",
    },
    status: {
      new: "Mới tạo",
      in_progress: "Đang thực hiện",
      completed: "Hoàn thành",
      overdue: "Quá hạn",
    },
    dashboard: {
      title: "Quản lý công việc",
      searchPlaceholder: "Tìm công việc...",
      cmdKHint: "⌘K",
      totalTasks: "Tổng công việc",
      completedTasks: "Hoàn thành",
      inProgressTasks: "Đang thực hiện",
      overdueTasks: "Quá hạn",
      completionRate: "Tỷ lệ hoàn thành",
      statusDistribution: "Phân bổ theo giai đoạn",
      priorityBreakdown: "Tỷ lệ mức độ ưu tiên",
      workloadByAssignee: "Khối lượng công việc theo thành viên",
      upcomingDeadlines: "Hạn chót sắp tới",
      emptyTasks: "Chưa có công việc nào trong không gian này.",
      productivityReport: "Báo cáo Năng suất & Tiến độ",
      realtimeMetrics: "Các chỉ số trực quan hóa thời gian thực từ dữ liệu công việc",
      noUpcomingDeadlines: "Không có công việc nào sắp tới hạn chót",
    },
    myTasks: {
      title: "Công việc của tôi",
      subtitle: "Xem và quản lý tất cả các nhiệm vụ được giao cho bạn",
      assignedToMe: "Được giao cho tôi",
      today: "Hôm nay",
      upcoming: "Sắp tới",
      overdue: "Quá hạn",
      completed: "Đã xong",
      emptyMessage: "Không có công việc nào trong danh mục này.",
    },
    inbox: {
      title: "Hộp thư đến",
      subtitle: "Thông báo về phân công, bình luận và cập nhật trạng thái",
      all: "Tất cả",
      unread: "Chưa đọc",
      read: "Đã đọc",
      markAllRead: "Đánh dấu tất cả đã đọc",
      emptyMessage: "Hộp thư trống. Bạn không có thông báo nào mới!",
      notifications: "Thông báo",
    },
    docs: {
      title: "Tài liệu (Docs)",
      subtitle: "Quản lý ghi chú, tài liệu quy trình và wiki dự án",
      createDoc: "Tạo tài liệu mới",
      createFolder: "Thư mục mới",
      folders: "Thư mục",
      allDocs: "Tất cả tài liệu",
      draft: "Bản nháp",
      published: "Đã xuất bản",
      emptyMessage: "Chưa có tài liệu nào trong không gian làm việc này.",
      selectPrompt: "Chọn một tài liệu bên trái để xem và chỉnh sửa nội dung.",
      titlePlaceholder: "Tiêu đề tài liệu...",
      contentPlaceholder: "Viết nội dung tài liệu ở đây (hỗ trợ Markdown)...",
    },
    members: {
      title: "Thành viên & Phân quyền",
      subtitle: "Quản lý danh sách thành viên và vai trò trong không gian làm việc",
      inviteMember: "Mời thành viên",
      inviteModalTitle: "Mời thành viên mới",
      inviteModalDesc: "Nhập địa chỉ email của thành viên bạn muốn thêm vào không gian này.",
      emailPlaceholder: "email@example.com",
      role: "Vai trò",
      owner: "Chủ sở hữu (Owner)",
      admin: "Quản trị viên (Admin)",
      member: "Thành viên (Member)",
      remove: "Xóa khỏi nhóm",
      joinedAt: "Ngày tham gia",
    },
    stages: {
      title: "Quy trình làm việc (Stages)",
      subtitle: "Tùy chỉnh các trạng thái và cột Kanban trong workspace này",
      addStage: "Thêm cột quy trình mới",
      addStageDesc: "Đặt tên và chọn màu nhận diện cho giai đoạn công việc mới.",
      stageName: "Tên cột quy trình",
      stageNamePlaceholder: "Ví dụ: Testing, Code Review, Blocked...",
      color: "Màu nhận diện",
      moveUp: "Di chuyển lên",
      moveDown: "Di chuyển xuống",
      deleteStage: "Xóa cột",
      confirmDelete: "Xác nhận xóa cột quy trình",
    },
    settings: {
      title: "Cài đặt Không gian làm việc",
      subtitle: "Quản lý thông tin chung, quyền truy cập và tùy chọn nâng cao",
      general: "Cài đặt chung",
      workspaceName: "Tên Workspace",
      description: "Mô tả Workspace",
      visibility: "Chế độ hiển thị",
      dangerZone: "Khu vực nguy hiểm",
      deleteWorkspace: "Xóa Workspace vĩnh viễn",
      deleteDesc: "Hành động này sẽ xóa toàn bộ công việc, tài liệu và thành viên trong không gian này. Không thể khôi phục.",
      saveSettings: "Lưu cài đặt",
    },
  },
  en: {
    common: {
      save: "Save Changes",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      create: "Create",
      add: "Add",
      search: "Search...",
      filter: "Filter",
      loading: "Loading...",
      confirm: "Confirm",
      close: "Close",
      actions: "Actions",
      back: "Back",
      refresh: "Refresh",
      all: "All",
      done: "Done",
      pending: "Pending",
      success: "Success",
      error: "An error occurred",
      saved: "Saved",
      empty: "No data available",
      total: "Total",
      more: "More",
    },
    nav: {
      platform: "Platform",
      home: "Home",
      inbox: "Inbox",
      chat: "Chat",
      myTasks: "My Tasks",
      docs: "Docs",
      examSchedules: "Exam Schedules",
      reports: "Reports & Analytics",
      views: "Task Views",
      board: "Kanban Board",
      list: "List View",
      calendar: "Calendar",
      timeline: "Timeline",
      settings: "Workspace Settings",
      profile: "Profile",
      users: "Users",
      semesters: "Semesters",
      tenants: "Tenants",
      cronJobs: "Scheduled Jobs (Cron)",
      members: "Members & Permissions",
      stages: "Workflow Stages",
      workspace: "Workspace",
      admin: "Settings & Admin",
      newWorkspace: "Create Workspace",
      switchWorkspace: "Switch Workspace",
      workGroup: "Work",
      workspaceGroup: "Workspace",
      systemAdminGroup: "System Admin",
      guide: "User Guide",
      logout: "Log out",
    },
    tasks: {
      task: "Task",
      tasks: "Tasks",
      addTask: "Add Task",
      createTask: "Create New Task",
      taskTitle: "Task Title",
      taskNamePlaceholder: "Enter task title...",
      description: "Task Description",
      descriptionPlaceholder: "Add a detailed description, resources, or links...",
      priority: "Priority",
      status: "Status",
      stage: "Stage",
      assignee: "Assignee",
      unassigned: "Unassigned",
      dueDate: "Due Date",
      startDate: "Start Date",
      estimateTime: "Estimated Time",
      checklists: "Checklists",
      addChecklist: "Create Checklist",
      checklistPlaceholder: "New checklist title...",
      checklistItemPlaceholder: "Add an item (press Enter)...",
      comments: "Comments",
      commentPlaceholder: "Write a comment or discuss with teammates...",
      sendComment: "Send",
      activityHistory: "Activity History",
      deleteTask: "Delete This Task",
      deleteTaskConfirm: "Confirm Delete Task",
      deleteTaskDesc: "Are you sure you want to permanently delete this task? This action cannot be undone.",
      unscheduled: "Unscheduled",
      completed: "Completed",
      inProgress: "In Progress",
      toDo: "To Do",
      closed: "Closed",
      detailsAndSubtasks: "Details & Checklists",
      saveChanges: "Save Changes",
      saving: "Saving...",
      attributes: "Task Attributes",
      selectStage: "Select Stage",
      selectPriority: "Priority Level",
      assignTask: "Assign Task",
      unassign: "Unassign member",
      noHistory: "No activity history recorded yet.",
      completionStatus: "Completion Status",
      lists: "lists",
      confirmDelete: "Confirm Delete",
      renameColumn: "Rename Column",
      chooseColumnColor: "Choose Column Color",
      deleteColumn: "Delete This Column",
      dragTaskHere: "Drag tasks here or click + to create",
      addTaskInline: "Add a task...",
      hasDueDateCount: "{count} tasks with due date",
      todayBtn: "Today",
      oneWeek: "1 Week",
      twoWeeks: "2 Weeks",
      oneMonth: "1 Month",
      scheduledCount: "{count} scheduled",
      unscheduledCount: "{count} unscheduled",
      unscheduledHint: "(Click to open and set due date)",
      noTimelineTasks: "No tasks with start or due dates yet",
      noTimelineTasksDesc: "Open any task and set dates to visualize its Gantt bar on the timeline.",
      loadingTimeline: "Loading Timeline...",
    },
    priority: {
      urgent: "Urgent",
      high: "High",
      medium: "Normal",
      low: "Low",
    },
    status: {
      new: "New",
      in_progress: "In Progress",
      completed: "Completed",
      overdue: "Overdue",
    },
    dashboard: {
      title: "Task Management",
      searchPlaceholder: "Search tasks...",
      cmdKHint: "⌘K",
      totalTasks: "Total Tasks",
      completedTasks: "Completed",
      inProgressTasks: "In Progress",
      overdueTasks: "Overdue",
      completionRate: "Completion Rate",
      statusDistribution: "Tasks by Stage",
      priorityBreakdown: "Tasks by Priority",
      workloadByAssignee: "Workload by Assignee",
      upcomingDeadlines: "Upcoming Deadlines",
      emptyTasks: "No tasks found in this workspace.",
      productivityReport: "Productivity & Progress Reports",
      realtimeMetrics: "Real-time visualized metrics from workspace task data",
      noUpcomingDeadlines: "No tasks approaching deadline",
    },
    myTasks: {
      title: "My Tasks",
      subtitle: "View and manage all tasks assigned to you",
      assignedToMe: "Assigned to Me",
      today: "Today",
      upcoming: "Upcoming",
      overdue: "Overdue",
      completed: "Completed",
      emptyMessage: "No tasks found in this category.",
    },
    inbox: {
      title: "Inbox",
      subtitle: "Notifications for task assignments, mentions, and updates",
      all: "All",
      unread: "Unread",
      read: "Read",
      markAllRead: "Mark all as read",
      emptyMessage: "Inbox is clear. You have no new notifications!",
      notifications: "Notifications",
    },
    docs: {
      title: "Docs",
      subtitle: "Manage notes, project wikis, and SOP documentation",
      createDoc: "Create New Doc",
      createFolder: "New Folder",
      folders: "Folders",
      allDocs: "All Documents",
      draft: "Draft",
      published: "Published",
      emptyMessage: "No documents in this workspace yet.",
      selectPrompt: "Select a document from the left to view or edit.",
      titlePlaceholder: "Document Title...",
      contentPlaceholder: "Write document content here (Markdown supported)...",
    },
    members: {
      title: "Members & Permissions",
      subtitle: "Manage workspace members and their roles",
      inviteMember: "Invite Member",
      inviteModalTitle: "Invite New Member",
      inviteModalDesc: "Enter the email address of the user you want to invite.",
      emailPlaceholder: "email@example.com",
      role: "Role",
      owner: "Owner",
      admin: "Admin",
      member: "Member",
      remove: "Remove",
      joinedAt: "Joined",
    },
    stages: {
      title: "Workflow Stages",
      subtitle: "Customize task statuses and Kanban columns in this workspace",
      addStage: "Add New Stage",
      addStageDesc: "Set a title and identify color for the new workflow stage.",
      stageName: "Stage Name",
      stageNamePlaceholder: "e.g., Testing, Code Review, Blocked...",
      color: "Color",
      moveUp: "Move Up",
      moveDown: "Move Down",
      deleteStage: "Delete Stage",
      confirmDelete: "Confirm Delete Stage",
    },
    settings: {
      title: "Workspace Settings",
      subtitle: "Manage general settings, access permissions, and danger zone",
      general: "General Settings",
      workspaceName: "Workspace Name",
      description: "Workspace Description",
      visibility: "Visibility",
      dangerZone: "Danger Zone",
      deleteWorkspace: "Delete Workspace",
      deleteDesc: "This will permanently delete this workspace and all its tasks, docs, and members. This cannot be undone.",
      saveSettings: "Save Settings",
    },
  },
};

interface StageLike {
  title?: string | null;
  isOverdue?: boolean | null;
  stageGroup?: string | null;
}

const BUILTIN_STAGE_LABELS: Record<string, { vi: string; en: string }> = {
  overdue: { vi: "Quá hạn", en: "Overdue" },
  "over due": { vi: "Quá hạn", en: "Overdue" },
  "to do": { vi: "Cần làm", en: "To Do" },
  todo: { vi: "Cần làm", en: "To Do" },
  "in progress": { vi: "Đang thực hiện", en: "In Progress" },
  review: { vi: "Chờ duyệt", en: "In Review" },
  "in review": { vi: "Chờ duyệt", en: "In Review" },
  done: { vi: "Hoàn thành", en: "Done" },
  closed: { vi: "Đã đóng", en: "Closed" },
};

/** Maps built-in English/overdue stage titles to the active locale while keeping custom stage names verbatim. */
export function localizeStageTitle(
  stage: StageLike | string | null | undefined,
  locale: Locale
): string {
  if (!stage) return "";
  if (typeof stage !== "string" && stage.isOverdue) {
    return locale === "vi" ? "Quá hạn" : "Overdue";
  }

  const rawTitle = (typeof stage === "string" ? stage : stage.title) || "";
  const normalized = rawTitle.trim().toLowerCase().replace(/[\s_-]+/g, " ");
  const mapped = BUILTIN_STAGE_LABELS[normalized];
  if (mapped) {
    return locale === "vi" ? mapped.vi : mapped.en;
  }
  return rawTitle;
}

interface I18nContextType {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  tr: (vi: string, en: string) => string;
}

const I18nContext = createContext<I18nContextType>({
  locale: "vi",
  setLocale: () => {},
  t: (key: string) => key,
  tr: (vi: string) => vi,
});

const LOCALE_STORAGE_KEY = "clickup_locale";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("vi");

  useEffect(() => {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY) as Locale | null;
    if (saved === "en" || saved === "vi") {
      const id = requestAnimationFrame(() => setLocaleState(saved));
      return () => cancelAnimationFrame(id);
    }
  }, []);

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    document.documentElement.lang = newLocale;
  }, []);

  const tr = useCallback(
    (vi: string, en: string): string => (locale === "vi" ? vi : en),
    [locale]
  );

  // Safe nested translation lookup: e.g. t('nav.home') or t('tasks.saveChanges')
  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const parts = key.split(".");
      let current: unknown = DICTIONARY[locale];

      for (const part of parts) {
        if (current && typeof current === "object" && part in current) {
          current = (current as Record<string, unknown>)[part];
        } else {
          // Fallback to vi dictionary or raw key
          let fallback: unknown = DICTIONARY.vi;
          for (const fPart of parts) {
            if (fallback && typeof fallback === "object" && fPart in fallback) {
              fallback = (fallback as Record<string, unknown>)[fPart];
            } else {
              return key;
            }
          }
          current = fallback;
          break;
        }
      }

      if (typeof current !== "string") {
        return key;
      }

      // Interpolate parameters: e.g. "Completed {count} tasks"
      if (params) {
        return Object.entries(params).reduce((str, [paramKey, val]) => {
          return str.replace(new RegExp(`\\{${paramKey}\\}`, "g"), String(val));
        }, current);
      }

      return current;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t, tr }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}

export function useOptionalI18n() {
  return useContext(I18nContext);
}
