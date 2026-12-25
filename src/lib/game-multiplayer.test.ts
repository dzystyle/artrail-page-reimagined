import { describe, expect, it } from "vitest";
import { ME_PLAYER, addTestPlayer, closeRoom, createRoom, defaultMultiplayerState, endMatch, loadMultiplayerState, makeRoomCode, multiplayerBrief, multiplayerStatus, readiness, removePlayer, serverAdvice, startMatch, updateConfig, type MultiplayerConfig, type MultiplayerResult, type MultiplayerState } from "./game-multiplayer";

const ok = (result: MultiplayerResult): MultiplayerState => { if ("error" in result) throw new Error(result.error); return result.state; };
const err = (result: MultiplayerResult) => ("error" in result ? result.error : "");
const now = "2026-12-25T08:00:00.000Z";
const setup = (patch: Partial<MultiplayerConfig> = {}) => ok(updateConfig(defaultMultiplayerState(), { enabled: true, ...patch }));
const withRoom = (state: MultiplayerState) => ok(createRoom(state, "测试房", "r1", "ABC234", now));
const join = (state: MultiplayerState, times: number) => Array.from({ length: times }).reduce<MultiplayerState>(current => ok(addTestPlayer(current, "r1")), state);

describe("multiplayer setup rules", () => {
  it("keeps player counts inside the chosen mode and always one way to join", () => {
    const state = setup({ maxPlayers: 99 });
    expect(state.config.maxPlayers).toBe(16);
    expect(ok(updateConfig(state, { maxPlayers: 3, minPlayers: 9 })).config.minPlayers).toBe(3);
    expect(ok(updateConfig(state, { mode: "coop" })).config).toMatchObject({ mode: "coop", maxPlayers: 2, minPlayers: 2 });
    expect(err(updateConfig(state, { joinMethods: [] }))).toBe("至少保留一种加入方式");
    expect(ok(updateConfig(state, { maxRooms: 500 })).config.maxRooms).toBe(50);
  });

  it("needs multiplayer on, a unique name and a room-based mode to open a test room", () => {
    expect(err(createRoom(defaultMultiplayerState(), "房间", "r1", "ABC234", now))).toBe("请先启用多人游戏");
    expect(err(createRoom(setup({ mode: "async" }), "房间", "r1", "ABC234", now))).toBe("异步挑战不需要房间");
    const state = withRoom(setup());
    expect(state.rooms[0]).toMatchObject({ hostId: ME_PLAYER, status: "waiting", players: [{ id: ME_PLAYER, spectator: false }] });
    expect(err(createRoom(state, " 测试房 ", "r2", "ABC235", now))).toBe("已有同名测试房间");
    expect(err(createRoom(state, " ", "r2", "ABC235", now))).toBe("请输入房间名称");
    expect(err(updateConfig(state, { mode: "turn" }))).toBe("请先关闭测试房间，再切换联机方案");
  });

  it("rejects a player when the room is full unless spectators are allowed", () => {
    const full = join(withRoom(setup({ maxPlayers: 2 })), 1);
    expect(err(addTestPlayer(full, "r1"))).toBe("房间已满");
    const watching = ok(addTestPlayer(ok(updateConfig(full, { spectators: true })), "r1"));
    expect(watching.rooms[0]?.players.at(-1)).toMatchObject({ name: "测试玩家 2", spectator: true });
    expect(err(updateConfig(watching, { spectators: false }))).toBe("有测试房间里还有观战者，请先移出");
  });

  it("starts only with enough players and blocks late joiners unless mid-join is on", () => {
    const alone = withRoom(setup({ maxPlayers: 4, minPlayers: 3 }));
    expect(err(startMatch(alone, "r1"))).toBe("至少 3 人才能开始");
    const playing = ok(startMatch(join(alone, 2), "r1"));
    expect(playing.rehearsed).toBe(true);
    expect(err(addTestPlayer(playing, "r1"))).toBe("对局已开始，当前规则不允许中途加入");
    expect(ok(addTestPlayer(ok(updateConfig(playing, { midJoin: true })), "r1")).rooms[0]?.players).toHaveLength(4);
    expect(ok(endMatch(playing, "r1")).rooms[0]?.status).toBe("waiting");
  });

  it("hands the room over or closes it when the host leaves, as configured", () => {
    const room = join(withRoom(setup()), 1);
    expect(ok(removePlayer(room, "r1", ME_PLAYER)).rooms[0]?.hostId).toBe("p1");
    expect(ok(removePlayer(ok(updateConfig(room, { hostLeave: "close" })), "r1", ME_PLAYER)).rooms).toHaveLength(0);
    expect(ok(removePlayer(withRoom(setup()), "r1", ME_PLAYER)).rooms).toHaveLength(0);
    expect(ok(closeRoom(room, "r1")).rooms).toHaveLength(0);
    expect(err(updateConfig(join(room, 2), { maxPlayers: 2 }))).toBe("有测试房间的人数超过了新的上限，请先移出玩家");
  });

  it("reports readiness honestly: server and game netcode stay blocked for room modes", () => {
    const state = setup();
    expect(multiplayerStatus(defaultMultiplayerState(), true)).toBe("off");
    expect(multiplayerStatus(state, true)).toBe("draft");
    const rehearsed = ok(startMatch(join(withRoom(state), 1), "r1"));
    expect(multiplayerStatus(rehearsed, true)).toBe("configured");
    expect(readiness(rehearsed, true).filter(item => item.state === "blocked").map(item => item.id)).toEqual(["server", "netcode"]);
    expect(readiness(setup({ mode: "async" }), false).map(item => item.state)).toEqual(["todo", "done", "done", "done", "blocked"]);
  });

  it("sizes the server from seats × rooms and writes the brief from the setup", () => {
    expect(serverAdvice(setup({ maxPlayers: 4, maxRooms: 10 }).config)).toEqual({ needed: true, peak: 40, tier: "Standard" });
    expect(serverAdvice(setup({ maxPlayers: 16, maxRooms: 50 }).config).tier).toBe("Performance");
    expect(serverAdvice(setup({ mode: "async" }).config).needed).toBe(false);
    const brief = multiplayerBrief("打地鼠", setup({ maxPlayers: 4, reconnectSeconds: 0 }).config);
    expect(brief).toContain("每个房间：2–4 人");
    expect(brief).toContain("断线重连：不保留席位");
  });

  it("falls back to the default for unreadable saves and makes unambiguous room codes", () => {
    expect(loadMultiplayerState({ config: { mode: "nope" }, rooms: [] })).toEqual(defaultMultiplayerState());
    expect(loadMultiplayerState(JSON.parse(JSON.stringify(setup({ maxPlayers: 6 })))).config.maxPlayers).toBe(6);
    expect(makeRoomCode([0, 7, 8, 30, 31, 255])).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });
});
