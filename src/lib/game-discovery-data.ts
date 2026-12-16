// Browser-safe sample content for the /build discovery hub. Nothing here is live data.
const propUrls = import.meta.glob("@/assets/free-props/*.asset.json", { eager: true, import: "url" }) as Record<string, string>;
const prop = (file: string) => Object.entries(propUrls).find(([path]) => path.endsWith(`/${file}.jpg.asset.json`))?.[1] ?? "";

export const templateGenres = ["射击", "平台跳跃", "视觉小说", "超休闲", "竞速", "恐怖"] as const;
export const rankBoards = ["区域玩法热度榜", "蓝海机会", "微信小游戏变现", "社媒爆款榜", "全球 H5 精选试玩", "市场风向"] as const;
export const rankRegions = ["全球", "中国", "美国", "日韩", "全球 H5"] as const;
export const rankSignals = ["热度上升", "连续在榜", "新上榜", "留存高", "易上手", "变现稳"] as const;

export const propCategories = ["角色", "载具", "武器", "场景", "自然", "障碍物", "拾取物", "机关", "塔"] as const;
export type FreeProp = { id: string; name: string; category: (typeof propCategories)[number]; image: string };
export const freeProps: FreeProp[] = ([
  ["knight-hero", "Knight Hero", "角色"], ["dune-buggy", "Dune Buggy", "载具"], ["plasma-rifle", "Plasma Rifle", "武器"],
  ["stone-cottage", "Stone Cottage", "场景"], ["pine-tree", "Pine Tree", "自然"], ["spike-barrier", "Spike Barrier", "障碍物"],
  ["treasure-chest", "Treasure Chest", "拾取物"], ["goblin-scout", "Goblin Scout", "角色"], ["hover-bike", "Hover Bike", "载具"],
  ["battle-axe", "Battle Axe", "武器"], ["crystal-rock", "Crystal Rock", "自然"], ["health-potion", "Health Potion", "拾取物"],
  ["spring-trap", "Spring Trap", "机关"], ["cannon-tower", "Cannon Tower", "塔"],
] as const).map(([id, name, category]) => ({ id, name, category, image: prop(id) }));

export const communities = [
  { name: "Steam", desc: "独立游戏与 PC 发行讨论" },
  { name: "网页游戏", desc: "H5 玩法、分发与试玩" },
  { name: "Roblox", desc: "UGC 体验与创作者经济" },
  { name: "微信小游戏", desc: "小游戏立项、买量与变现" },
] as const;
export type NewsPost = { id: string; source: (typeof communities)[number]["name"]; date: string; title: string; summary: string; topics: string[]; views: number; comments: number; likes: number; prompt: string };
export const newsPosts: NewsPost[] = [
  { id: "n1", source: "微信小游戏", date: "12-15", title: "合成 + 塔防：为什么“边合边守”的小游戏留存更稳", summary: "把合成的即时反馈放进塔防的长线目标里，前 30 秒就能给出一次升级爽点；本文拆解关卡节奏、广告点位与数值坡度的常见做法。", topics: ["合成", "塔防", "留存"], views: 12800, comments: 96, likes: 742, prompt: "做一款合成 + 塔防的网页小游戏：拖动合成相同防御塔升级，抵御一波波敌人，前 30 秒内给出第一次升级反馈，含 10 个关卡与本地最高纪录。" },
  { id: "n2", source: "网页游戏", date: "12-14", title: "三分钟一局的 H5 肉鸽：局内成长怎么做才不拖沓", summary: "短局肉鸽的核心是“每 20 秒一次选择”。从三选一强化、敌人密度曲线到结算页的再来一局动线，整理了一套可直接套用的结构。", topics: ["肉鸽", "H5", "短局"], views: 9400, comments: 58, likes: 511, prompt: "做一款三分钟一局的俯视角肉鸽射击网页游戏：每 20 秒三选一强化，敌人密度逐步提升，结算页可一键再来一局。" },
  { id: "n3", source: "Steam", date: "12-13", title: "像素恐怖为什么又火了：低成本氛围的四个手法", summary: "有限视野、延迟出现的音效、不可靠的存档点和克制的色板——四个不依赖高精度美术就能立住恐怖感的设计手法。", topics: ["恐怖", "像素", "氛围"], views: 7600, comments: 41, likes: 389, prompt: "做一款像素风恐怖探索网页游戏：手电筒有限视野，在废弃医院里寻找三把钥匙并躲避巡逻的怪物，含环境音效与一个结局。" },
  { id: "n4", source: "Roblox", date: "12-12", title: "跑酷地图的“第一分钟”：新手关卡的五个检查点", summary: "新手在第一分钟内应当学会跳跃、看到一次失败回弹、拿到一个收集物。用五个检查点梳理平台跳跃地图的开场设计。", topics: ["平台跳跃", "关卡设计", "新手引导"], views: 6900, comments: 37, likes: 356, prompt: "做一款横版平台跳跃网页游戏：第一关在一分钟内教会跳跃、二段跳与收集星星，共 5 个检查点，失败后从最近检查点重来。" },
  { id: "n5", source: "网页游戏", date: "12-10", title: "竞速小游戏的手感清单：漂移、镜头与速度线", summary: "速度感不只来自数值。镜头拉远、速度线、轮胎痕与轻微的画面震动组合起来，才是“快”的来源。", topics: ["竞速", "手感", "镜头"], views: 5200, comments: 24, likes: 268, prompt: "做一款俯视角漂移竞速网页游戏：按住转向可漂移并留下轮胎痕，加速时镜头拉远并出现速度线，含 3 条赛道与圈速纪录。" },
  { id: "n6", source: "微信小游戏", date: "12-08", title: "视觉小说也能做成小游戏：分支、存档与章节解锁", summary: "把一章控制在 5 分钟内、每章两个关键选择，再用章节解锁承接回访，是视觉小说在小游戏平台上更容易成立的节奏。", topics: ["视觉小说", "分支叙事", "章节"], views: 4300, comments: 19, likes: 214, prompt: "做一款校园悬疑视觉小说网页游戏：共 3 章，每章两个关键选择影响结局，支持自动存档与章节回看。" },
];
export const hotTopics = ["合成塔防", "三分钟肉鸽", "像素恐怖", "漂移竞速", "跑酷关卡", "分支叙事"] as const;
export const compactCount = (value: number) => value >= 10000 ? `${(value / 10000).toFixed(1).replace(/\.0$/, "")}万` : String(value);
