import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient } from "./api-client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("apiClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("builds gateway query strings omitting undefined values and appends cleanly", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ items: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await apiClient.get("/activities?page=1", {
      workspaceId: "ws-1",
      empty: undefined,
      active: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/gateway/activities?page=1&workspaceId=ws-1&active=true",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      })
    );
  });

  it("sends JSON payloads for post/delete and leaves FormData headers to fetch", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() => Promise.resolve(jsonResponse({ ok: true })));
    vi.stubGlobal("fetch", fetchMock);

    await apiClient.post("/semesters", { name: "Fall 2026" });
    await apiClient.delete("/semesters/1", { force: true });

    const formData = new FormData();
    formData.append("file", new Blob(["hello"], { type: "text/plain" }), "note.txt");
    await apiClient.upload("/upload/file", formData, "PATCH");

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/gateway/semesters",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Fall 2026" }),
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      })
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/gateway/semesters/1",
      expect.objectContaining({
        method: "DELETE",
        body: JSON.stringify({ force: true }),
      })
    );

    const uploadCallInit = fetchMock.mock.calls[2][1];
    expect(uploadCallInit?.method).toBe("PATCH");
    expect(uploadCallInit?.body).toBe(formData);
    expect(uploadCallInit?.headers).toEqual({});
  });

  it("deduplicates concurrent 401 refreshes into a single /api/auth/refresh request", async () => {
    let profileAttempts = 0;
    let tasksAttempts = 0;
    let refreshCalls = 0;

    const fetchMock = vi.fn<typeof fetch>().mockImplementation((input) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/auth/refresh") {
        refreshCalls += 1;
        return Promise.resolve(jsonResponse({ ok: true }));
      }
      if (url === "/api/gateway/auth/me") {
        profileAttempts += 1;
        return Promise.resolve(
          profileAttempts === 1
            ? jsonResponse({ message: "Unauthorized" }, 401)
            : jsonResponse({ id: "u1" })
        );
      }
      if (url === "/api/gateway/activities") {
        tasksAttempts += 1;
        return Promise.resolve(
          tasksAttempts === 1
            ? jsonResponse({ message: "Unauthorized" }, 401)
            : jsonResponse([{ id: "a1" }])
        );
      }

      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);

    const [profile, tasks] = await Promise.all([
      apiClient.get<{ id: string }>("/auth/me"),
      apiClient.get<Array<{ id: string }>>("/activities"),
    ]);

    expect(profile).toEqual({ id: "u1" });
    expect(tasks).toEqual([{ id: "a1" }]);
    expect(refreshCalls).toBe(1);
    expect(profileAttempts).toBe(2);
    expect(tasksAttempts).toBe(2);
  });

  it("throws ApiError with status, message, and payload when request fails", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/auth/refresh") {
        return Promise.resolve(jsonResponse({ ok: false }, 401));
      }
      return Promise.resolve(
        jsonResponse(
          { message: "Dữ liệu không hợp lệ", errors: ["email is invalid"] },
          422
        )
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiClient.post("/auth/login", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 422,
      message: "Dữ liệu không hợp lệ",
      data: { message: "Dữ liệu không hợp lệ", errors: ["email is invalid"] },
    });

    const authFailMock = vi
      .fn<typeof fetch>()
      .mockImplementation((input) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url === "/api/auth/refresh") {
          return Promise.resolve(jsonResponse({ message: "Expired" }, 401));
        }
        return Promise.resolve(jsonResponse({ message: "Token expired" }, 401));
      });
    vi.stubGlobal("fetch", authFailMock);

    let caught: unknown;
    try {
      await apiClient.get("/workspaces");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect((caught as ApiError).message).toBe("Token expired");
  });
});
