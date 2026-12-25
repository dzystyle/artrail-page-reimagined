/** Multiplayer setup for one game: pure rules, saved per game on this device. Nothing here opens a network connection. */
export type MultiplayerMode = "realtime" | "turn" | "coop" | "async";
export type JoinMethod = "link" | "code" | "match";
export type HostLeave = "transfer" | "close";
export type MultiplayerConfig = {
  enabled: boolean; mode: MultiplayerMode; maxPlayers: number; minPlayers: number; joinMethods: JoinMethod[];
  midJoin: boolean; spectators: boolean; reconnectSeconds: number; hostLeave: HostLeave; region: string; maxRooms: number;
};
export type RoomPlayer = { id: string; name: string; spectator: boolean };
export type TestRoom = { id: string; name: string; code: string; hostId: string; status: "waiting" | "playing"; players: RoomPlayer[]; createdAt: string };
export type MultiplayerState = { config: MultiplayerConfig; rooms: TestRoom[]; rehearsed: boolean; nextPlayer: number };
export type MultiplayerResult = { state: MultiplayerState } | { error: string };

export const ME_PLAYER = "me";
export const ROOM_NAME_MAX = 16;
export const TEST_ROOM_LIMIT = 5;
export const SPECTATOR_LIMIT = 4;
export const MAX_ROOMS_LIMIT = 50;
export const reconnectOptions = [0, 15, 30, 60, 120] as const;
export const regions = ["东南亚", "美国东部", "美国西部", "欧洲"] as const;
export const joinMethodLabel: Record<JoinMethod, string> = { link: "邀请链接", code: "房间码", match: "快速匹配" };

export const multiplayerModes: Record<MultiplayerMode, { label: string; desc: string; fit: string; players: readonly [number, number]; defaultPlayers: number; server: boolean }> = {
  realtime: { label: "实时对战", desc: "所有玩家同一时刻同屏操作，位置和动作持续同步。", fit: "射击、竞速、乱斗", players: [2, 16], defaultPlayers: 4, server: true },
  turn: { label: "回合制", desc: "玩家轮流行动，每回合结束后同步一次局面。", fit: "棋牌、卡牌、策略", players: [2, 8], defaultPlayers: 2, server: true },
  coop: { label: "合作闯关", desc: "小队共享同一关卡进度，一起完成目标。", fit: "平台跳跃、解谜、塔防", players: [2, 4], defaultPlayers: 2, server: true },
  async: { label: "异步挑战", desc: "各玩各的，通过排行榜和好友成绩比拼，不需要同时在线。", fit: "超休闲、跑酷、消除", players: [1, 1], defaultPlayers: 1, server: false },
};

const modeDefaults = (mode: MultiplayerMode) => {
  const info = multiplayerModes[mode];
  return { mode, maxPlayers: info.defaultPlayers, minPlayers: Math.min(2, info.defaultPlayers) };
};
export function defaultMultiplayerState(): MultiplayerState {
  return {
    config: { enabled: false, ...modeDefaults("realtime"), joinMethods: ["link", "code"], midJoin: false, spectators: false, reconnectSeconds: 30, hostLeave: "transfer", region: regions[0], maxRooms: 10 },
    rooms: [], rehearsed: false, nextPlayer: 1,
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Reads a saved setup; anything unreadable falls back to the default rather than a half-valid setup. */
export function loadMultiplayerState(raw: unknown): MultiplayerState {
  const base = defaultMultiplayerState();
  if (!isRecord(raw) || !isRecord(raw["config"]) || !Array.isArray(raw["rooms"])) return base;
  const saved = raw["config"] as Partial<MultiplayerConfig>;
  if (!saved.mode || !(saved.mode in multiplayerModes)) return base;
  const merged = normalizeConfig({ ...base.config, ...saved });
  const rooms = (raw["rooms"] as TestRoom[]).filter(room => isRecord(room) && typeof room.id === "string" && Array.isArray(room.players));
  return { config: merged, rooms: merged.mode === "async" ? [] : rooms, rehearsed: raw["rehearsed"] === true, nextPlayer: typeof raw["nextPlayer"] === "number" ? raw["nextPlayer"] : 1 };
}

function normalizeConfig(config: MultiplayerConfig): MultiplayerConfig {
  const [low, high] = multiplayerModes[config.mode].players;
  const maxPlayers = clamp(Number(config.maxPlayers) || low, low, high);
  const methods = (Array.isArray(config.joinMethods) ? config.joinMethods : []).filter((method, index, all) => method in joinMethodLabel && all.indexOf(method) === index);
  return {
    ...config, maxPlayers,
    minPlayers: clamp(Number(config.minPlayers) || 1, Math.min(2, maxPlayers), maxPlayers),
    joinMethods: methods.length ? methods : ["link"],
    reconnectSeconds: reconnectOptions.reduce((best, option) => (Math.abs(option - config.reconnectSeconds) < Math.abs(best - config.reconnectSeconds) ? option : best), 0 as number),
    region: (regions as readonly string[]).includes(config.region) ? config.region : regions[0],
    maxRooms: clamp(Number(config.maxRooms) || 1, 1, MAX_ROOMS_LIMIT),
    hostLeave: config.hostLeave === "close" ? "close" : "transfer",
  };
}

const seated = (room: TestRoom) => room.players.filter(player => !player.spectator).length;

/** Changes settings. Numbers are clamped to the mode's range; a change that would break an open test room is refused. */
export function updateConfig(state: MultiplayerState, patch: Partial<MultiplayerConfig>): MultiplayerResult {
  if (patch.joinMethods && patch.joinMethods.length === 0) return { error: "至少保留一种加入方式" };
  if (patch.mode && patch.mode !== state.config.mode) {
    if (state.rooms.length) return { error: "请先关闭测试房间，再切换联机方案" };
    return { state: { ...state, rehearsed: false, config: normalizeConfig({ ...state.config, ...patch, ...modeDefaults(patch.mode) }) } };
  }
  const config = normalizeConfig({ ...state.config, ...patch });
  if (state.rooms.some(room => seated(room) > config.maxPlayers)) return { error: "有测试房间的人数超过了新的上限，请先移出玩家" };
  if (!config.spectators && state.rooms.some(room => room.players.some(player => player.spectator))) return { error: "有测试房间里还有观战者，请先移出" };
  return { state: { ...state, config } };
}

const withRoom = (state: MultiplayerState, roomId: string, change: (room: TestRoom) => TestRoom | null | string): MultiplayerResult => {
  const room = state.rooms.find(item => item.id === roomId);
  if (!room) return { error: "测试房间不存在" };
  const next = change(room);
  if (typeof next === "string") return { error: next };
  return { state: { ...state, rooms: state.rooms.flatMap(item => (item.id === roomId ? (next ? [next] : []) : [item])) } };
};

export function createRoom(state: MultiplayerState, rawName: string, id: string, code: string, now: string): MultiplayerResult {
  const name = rawName.trim();
  if (!state.config.enabled) return { error: "请先启用多人游戏" };
  if (state.config.mode === "async") return { error: "异步挑战不需要房间" };
  if (!name) return { error: "请输入房间名称" };
  if (name.length > ROOM_NAME_MAX) return { error: `房间名称最多 ${ROOM_NAME_MAX} 个字` };
  if (state.rooms.some(room => room.name === name)) return { error: "已有同名测试房间" };
  if (state.rooms.length >= Math.min(TEST_ROOM_LIMIT, state.config.maxRooms)) return { error: `最多同时开 ${Math.min(TEST_ROOM_LIMIT, state.config.maxRooms)} 个测试房间` };
  const room: TestRoom = { id, name, code, hostId: ME_PLAYER, status: "waiting", players: [{ id: ME_PLAYER, name: "我", spectator: false }], createdAt: now };
  return { state: { ...state, rooms: [room, ...state.rooms] } };
}

/** A test player follows the same rules a real one would: full or already-started rooms only admit spectators, and only when allowed. */
export function addTestPlayer(state: MultiplayerState, roomId: string): MultiplayerResult {
  const { config } = state;
  const result = withRoom(state, roomId, room => {
    const full = seated(room) >= config.maxPlayers;
    const locked = room.status === "playing" && !config.midJoin;
    if ((full || locked) && !config.spectators) return full ? "房间已满" : "对局已开始，当前规则不允许中途加入";
    const spectator = full || locked;
    if (spectator && room.players.filter(player => player.spectator).length >= SPECTATOR_LIMIT) return `观战最多 ${SPECTATOR_LIMIT} 人`;
    return { ...room, players: [...room.players, { id: `p${state.nextPlayer}`, name: `测试玩家 ${state.nextPlayer}`, spectator }] };
  });
  return "error" in result ? result : { state: { ...result.state, nextPlayer: state.nextPlayer + 1 } };
}

/** Removing the host either hands the room to the next seated player or closes it, as configured. */
export function removePlayer(state: MultiplayerState, roomId: string, playerId: string): MultiplayerResult {
  return withRoom(state, roomId, room => {
    if (!room.players.some(player => player.id === playerId)) return "玩家不在房间里";
    const players = room.players.filter(player => player.id !== playerId);
    if (room.hostId !== playerId) return { ...room, players };
    const heir = players.find(player => !player.spectator);
    if (state.config.hostLeave === "close" || !heir) return null;
    return { ...room, players, hostId: heir.id };
  });
}

export function startMatch(state: MultiplayerState, roomId: string): MultiplayerResult {
  const result = withRoom(state, roomId, room => {
    if (room.status === "playing") return "对局已经开始";
    if (seated(room) < state.config.minPlayers) return `至少 ${state.config.minPlayers} 人才能开始`;
    return { ...room, status: "playing" };
  });
  return "error" in result ? result : { state: { ...result.state, rehearsed: true } };
}
export const endMatch = (state: MultiplayerState, roomId: string) => withRoom(state, roomId, room => (room.status === "playing" ? { ...room, status: "waiting" } : "对局还没有开始"));
export const closeRoom = (state: MultiplayerState, roomId: string) => withRoom(state, roomId, () => null);
export const seatedCount = seated;

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** Six characters without look-alikes (no 0/O, 1/I/L). */
export function makeRoomCode(bytes: ArrayLike<number>): string {
  return Array.from({ length: 6 }, (_, index) => CODE_ALPHABET[(bytes[index] ?? 0) % CODE_ALPHABET.length]).join("");
}

/** Sizing hint only: peak players = seats per room × rooms. The thresholds are a starting suggestion, not a load-test result. */
export function serverAdvice(config: MultiplayerConfig): { needed: boolean; peak: number; tier: "Standard" | "Advanced" | "Performance" | null } {
  if (!multiplayerModes[config.mode].server) return { needed: false, peak: 0, tier: null };
  const peak = config.maxPlayers * config.maxRooms;
  return { needed: true, peak, tier: peak <= 40 ? "Standard" : peak <= 200 ? "Advanced" : "Performance" };
}

export type ReadinessItem = { id: "playable" | "plan" | "rehearsal" | "server" | "netcode"; label: string; state: "done" | "todo" | "blocked"; hint: string };
export function readiness(state: MultiplayerState, hasCode: boolean): ReadinessItem[] {
  const { config } = state;
  const isAsync = config.mode === "async";
  return [
    { id: "playable", label: "有可试玩的版本", state: hasCode ? "done" : "todo", hint: hasCode ? "已生成" : "先让游戏生成完成" },
    { id: "plan", label: "选定联机方案", state: config.enabled ? "done" : "todo", hint: config.enabled ? multiplayerModes[config.mode].label : "启用后选择方案" },
    { id: "rehearsal", label: "房间规则预演", state: isAsync || state.rehearsed ? "done" : "todo", hint: isAsync ? "异步挑战不需要房间" : state.rehearsed ? "已用测试房间开过一局" : "建一个测试房间并开一局" },
    { id: "server", label: "游戏服务器", state: isAsync ? "done" : "blocked", hint: isAsync ? "不需要常驻服务器" : "尚未连接云电脑" },
    { id: "netcode", label: "游戏接入联机", state: "blocked", hint: "当前游戏是单人版本，需由游戏开发接入" },
  ];
}
export type MultiplayerStatus = "off" | "draft" | "configured";
export const multiplayerStatusLabel: Record<MultiplayerStatus, string> = { off: "未启用", draft: "配置中", configured: "配置完成 · 待接入联机服务" };
export function multiplayerStatus(state: MultiplayerState, hasCode: boolean): MultiplayerStatus {
  if (!state.config.enabled) return "off";
  return readiness(state, hasCode).some(item => item.state === "todo") ? "draft" : "configured";
}

/** The setup as a brief the game-development side can build from. */
export function multiplayerBrief(title: string, config: MultiplayerConfig): string {
  const mode = multiplayerModes[config.mode];
  const lines = [`# ${title} · 联机开发需求`, "", `- 联机方案：${mode.label}（${mode.desc}）`];
  if (config.mode === "async") lines.push("- 不需要房间与常驻服务器；需要成绩上报、排行榜与好友成绩对比");
  else {
    const advice = serverAdvice(config);
    lines.push(
      `- 每个房间：${config.minPlayers}–${config.maxPlayers} 人，满 ${config.minPlayers} 人可开始`,
      `- 加入方式：${config.joinMethods.map(method => joinMethodLabel[method]).join("、")}`,
      `- 中途加入：${config.midJoin ? "允许" : "不允许"}；观战：${config.spectators ? `允许，最多 ${SPECTATOR_LIMIT} 人` : "不允许"}`,
      `- 断线重连：${config.reconnectSeconds ? `保留席位 ${config.reconnectSeconds} 秒` : "不保留席位"}`,
      `- 房主离开：${config.hostLeave === "transfer" ? "转交给下一位玩家" : "解散房间"}`,
      `- 服务器：${config.region}，最多 ${config.maxRooms} 个房间，同时在线上限 ${advice.peak} 人（参考套餐 ${advice.tier ?? "-"}，未压测）`,
    );
  }
  return lines.join("\n");
}
