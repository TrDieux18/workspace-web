# Frontend

Giao diện web thế hệ mới cho hệ thống quản lý công việc, học kỳ, lịch thi và tài liệu, xây dựng trên **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4** và **shadcn/ui (Base UI)**, kết nối tới `api-gateway` thông qua lớp BFF Proxy tích hợp.

## Công nghệ sử dụng

- **Framework**: Next.js 16.4 (App Router), React 19, TypeScript
- **UI & Styling**: Tailwind CSS v4, shadcn/ui, `@base-ui/react`, `lucide-react`, `recharts`
- **BFF & Proxy**: Next.js Route Handlers (`/api/auth/*`, `/api/gateway/[...path]`) quản lý HTTP-only cookie JWT, tự động refresh token khi hết hạn (cả SSR `/api/auth/me` lẫn client `apiClient` single-flight) và forward dữ liệu JSON/binary (`multipart/form-data`, file download)
- **Tiện ích**: Đa ngôn ngữ VI/EN (`I18nProvider`), Dark/Light theme (`ThemeProvider`), RBAC hook (`usePermissions`)

## Tính năng & Routes đã triển khai

### Xác thực, Công khai & Hồ sơ cá nhân
- `/login`, `/signup`, `/forgot-password`, `/reset-password`: Đăng nhập / đăng ký và khôi phục mật khẩu qua Email + JWT (HTTP-only cookie session, bảo vệ route qua `src/proxy.ts`).
- `/exam-public`: Tra cứu ngân hàng đề thi được chia sẻ công khai (không cần đăng nhập).
- `/invite-members/[token]`: Trang xem thông tin và chấp nhận lời mời tham gia workspace.
- `/feedback-event/[id]`: Biểu mẫu đánh giá sự kiện công khai cho sinh viên/khách mời.
- `/dashboard/profile`: Xem/cập nhật thông tin cá nhân và đổi mật khẩu.

### Không gian làm việc & Công việc
- `/dashboard`: Tổng quan & 4 chế độ xem Tasks (`?view=board`, `?view=list`, `?view=calendar`, `?view=timeline`), `TaskDetailSheet` đa tab (Mô tả & Checklist, Subtasks, Tài liệu & Link preview, Bình luận & Reactions, Nhân sự/Participants/Follows, Đánh giá & Thống kê sự kiện, Lịch sử hoạt động), `CommandPalette`.
- `/dashboard/my-tasks`: Danh sách công việc được giao theo trạng thái/hạn chót.
- `/dashboard/inbox`: Hộp thư thông báo, xóa toàn bộ thông báo và gửi nhắc nhở qua email (Resend).
- `/dashboard/docs`: Cây thư mục tài liệu, Ngân hàng đề thi, lấy đề ngẫu nhiên, upload file Cloudinary và theo dõi lượt tải.
- `/dashboard/exam-schedules`: Quản lý lịch thi và import Excel/URL.
- `/dashboard/reports`: Báo cáo & thống kê tiến độ (`Personal` / `Admin & Team`, hiệu suất thành viên) bằng biểu đồ Recharts.

### Quản trị & Cài đặt
- `/dashboard/users`: Quản lý người dùng theo RBAC (`SUPERADMIN`, `CNBM`, `TM`, `GV`), tìm kiếm, lọc, khóa/mở khóa, Import & Export Excel.
- `/dashboard/semesters`: Quản lý học kỳ, banner học kỳ đang diễn ra, quản lý Block học phần.
- `/dashboard/tenants`: Quản lý đơn vị / cơ sở (`SUPERADMIN`).
- `/dashboard/cron-jobs`: Giám sát, tạm dừng/kích hoạt và chạy thử thủ công các tác vụ định kỳ (`SUPERADMIN`, `CNBM`).
- `/dashboard/members`: Thành viên, lời mời, duyệt yêu cầu tham gia, đổi vai trò và chuyển quyền sở hữu workspace.
- `/dashboard/stages`: Tùy chỉnh các cột quy trình Kanban.
- `/dashboard/settings`: Cấu hình chung workspace, tùy chọn thông báo email cá nhân (`NotificationPreferencesCard`) và xóa/rời workspace.

## Cấu trúc thư mục chính

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/                 # BFF login, register, refresh, logout, me (tự động refresh token)
│   │   └── gateway/[...path]/    # BFF proxy tới api-gateway (hỗ trợ JSON & binary/multipart)
│   ├── dashboard/                # Toàn bộ trang nghiệp vụ sau đăng nhập
│   ├── exam-public/              # Trang xem đề thi công khai
│   ├── feedback-event/[id]/      # Form phản hồi sự kiện công khai
│   ├── invite-members/[token]/   # Trang nhận lời mời vào workspace
│   └── login/ & signup/          # Trang xác thực
├── components/
│   ├── settings/                 # NotificationPreferencesCard
│   ├── tasks/                    # Board, List, Calendar, Timeline, detail/*
│   └── ui/                       # shadcn/ui + Base UI primitives
├── contexts/                     # AuthContext, WorkspaceContext, I18nContext, ThemeContext
├── hooks/                        # usePermissions (RBAC), useMobile
├── lib/                          # apiClient (single-flight 401 refresh), server-env
└── proxy.ts                      # Route guard kiểm tra cookie phiên đăng nhập
```

## Hướng dẫn cài đặt & chạy local

### Yêu cầu
- Node.js `>= 20` (khuyến nghị `24.x`)
- Yarn `1.22+`
- Backend `api-gateway` đang chạy (mặc định tại `http://localhost:3000/api/v1`)

### Các bước thiết lập

1. **Cài đặt dependencies**:
   ```bash
   yarn install
   ```

2. **Cấu hình biến môi trường**:
   Sao chép `.env.example` thành `.env.local` ở thư mục gốc của `crm-fe-v2`:
   ```bash
   cp .env.example .env.local
   ```
   Các biến môi trường chính:
   - `API_GATEWAY_URL`: URL nội bộ/server-side tới `api-gateway` (mặc định `http://localhost:3000/api/v1`, dùng bởi BFF proxy & `/api/auth/*`).
   - `COOKIE_SECURE`: Ghi đè cờ `Secure` cho HTTP-only cookies (`false` khi test HTTP local, để trống để tự bật khi `NODE_ENV=production`).
   - `AUTH_ACCESS_COOKIE_MAX_AGE` / `AUTH_REFRESH_COOKIE_MAX_AGE`: Thời hạn cookie JWT tính bằng giây (`86400` / `2592000`).
   - `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`: Tên app, URL frontend (`http://localhost:3002`) và fallback API URL phía client.

3. **Khởi chạy development server** (mặc định chạy cổng `3002`):
   ```bash
   yarn dev
   ```
   Truy cập `http://localhost:3002`.

4. **Build production**:
   ```bash
   yarn build
   # Trên Windows, nếu Turbopack gặp lỗi spawn worker PostCSS, chạy bằng webpack:
   npx next build --webpack
   ```

## Scripts

```bash
yarn dev     # Chạy Next.js dev server tại cổng 3002
yarn build   # Build production
yarn start   # Chạy production server
yarn lint    # Kiểm tra code bằng ESLint
```

## Lộ trình phát triển

- [x] **Phase 1**: BFF Proxy hỗ trợ binary/upload, `apiClient.upload()`, `usePermissions()` RBAC hook, trang `/dashboard/profile`
- [x] **Phase 2**: Trang `/dashboard/users` (Import/Export Excel, RBAC) & `/dashboard/semesters` (Blocks, active banner)
- [x] **Phase 3**: Upload file Cloudinary, nâng cấp Docs, Exam Bank & `/exam-public`
- [x] **Phase 4**: Luồng mời thành viên `/invite-members/[token]`, tách tab `TaskDetailSheet`, `/feedback-event/[id]`, đồng bộ view settings
- [x] **Phase 5**: Báo cáo Personal/Admin, Notification Preferences, Exam Schedules, Tenants & Cron Jobs UI
- [x] **Phase 6**: Đối chiếu hợp đồng OpenAPI, BFF auto-refresh session (`apiClient` + `/api/auth/me` + `proxy.ts`), kiểm thử E2E & hoàn thiện tài liệu
- [x] **Mở rộng Auth & Realtime**: Trang `/forgot-password`, `/reset-password`, proxy SSE `/api/events/stream` cho `NotificationBell` & Kanban live, và gợi ý `@mention` trong bình luận
- [ ] **Định hướng tiếp theo**: Xem [ROADMAP_BACKLOG.md](../ROADMAP_BACKLOG.md)
