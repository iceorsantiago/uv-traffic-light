const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));

import { friendlyError, loadSession, login, logout, register, restore, validateCredentials } from "../src/auth/session";
import { ApiError } from "../src/api/client";

const user = { id: 1, email: "ana@example.com", display_name: "Ana" };
const tokens = (n: number) => ({ access_token: `a${n}`, refresh_token: `r${n}`, expires_in: 900, user });

function reply(status: number, body?: unknown) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

beforeEach(() => {
  mockStore.clear();
  global.fetch = jest.fn();
});

describe("validateCredentials", () => {
  it("accepts good input and rejects bad", () => {
    expect(validateCredentials("ana@example.com", "12345678")).toBeNull();
    expect(validateCredentials("ana", "12345678")).toMatch(/correo/);
    expect(validateCredentials("ana@example.com", "1234567")).toMatch(/8/);
    expect(validateCredentials("ana@example.com", "12345678", "  ")).toMatch(/nombre/);
  });
});

describe("session", () => {
  it("login stores the session and posts JSON", async () => {
    (fetch as jest.Mock).mockResolvedValue(reply(200, tokens(1)));
    const s = await login(" ana@example.com ", "12345678");
    expect(s.user.email).toBe("ana@example.com");
    const [url, init] = (fetch as jest.Mock).mock.calls[0];
    expect(url).toMatch(/\/api\/auth\/login$/);
    expect(JSON.parse(init.body)).toEqual({ email: "ana@example.com", password: "12345678" });
    expect((await loadSession())?.refresh).toBe("r1");
  });

  it("register failure with 409 stores nothing and gives a Spanish message", async () => {
    (fetch as jest.Mock).mockResolvedValue(reply(409));
    await expect(register("ana@example.com", "12345678", "Ana")).rejects.toBeInstanceOf(ApiError);
    expect(await loadSession()).toBeNull();
    expect(friendlyError(new ApiError("HTTP 409", 409))).toMatch(/ya está registrado/);
  });

  it("restore keeps a fresh session without calling the network", async () => {
    (fetch as jest.Mock).mockResolvedValue(reply(200, tokens(1)));
    await login("ana@example.com", "12345678");
    (fetch as jest.Mock).mockClear();
    expect((await restore())?.access).toBe("a1");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("restore refreshes an expired access token and rotates the refresh token", async () => {
    (fetch as jest.Mock).mockResolvedValueOnce(reply(200, tokens(1)));
    await login("ana@example.com", "12345678");
    (fetch as jest.Mock).mockResolvedValueOnce(reply(200, tokens(2)));
    const s = await restore(Date.now() + 16 * 60_000);
    expect(s?.access).toBe("a2");
    expect(JSON.parse((fetch as jest.Mock).mock.calls[1][1].body)).toEqual({ refresh_token: "r1" });
    expect((await loadSession())?.refresh).toBe("r2");
  });

  it("restore ends the session when the server rejects the refresh token", async () => {
    (fetch as jest.Mock).mockResolvedValueOnce(reply(200, tokens(1)));
    await login("ana@example.com", "12345678");
    (fetch as jest.Mock).mockResolvedValueOnce(reply(401));
    expect(await restore(Date.now() + 16 * 60_000)).toBeNull();
    expect(await loadSession()).toBeNull();
  });

  it("restore keeps the session when offline", async () => {
    (fetch as jest.Mock).mockResolvedValueOnce(reply(200, tokens(1)));
    await login("ana@example.com", "12345678");
    (fetch as jest.Mock).mockRejectedValueOnce(new TypeError("Network request failed"));
    expect((await restore(Date.now() + 16 * 60_000))?.user.email).toBe("ana@example.com");
  });

  it("logout clears the local session even if the server is unreachable", async () => {
    (fetch as jest.Mock).mockResolvedValueOnce(reply(200, tokens(1)));
    const s = await login("ana@example.com", "12345678");
    (fetch as jest.Mock).mockRejectedValueOnce(new TypeError("down"));
    await logout(s);
    expect(await loadSession()).toBeNull();
  });
});
