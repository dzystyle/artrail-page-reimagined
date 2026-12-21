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
export type NewsPost = {
  id: string;
  source: (typeof communities)[number]["name"];
  date: string;
  title: string;
  summary: string;
  topics: string[];
  gameGenre: (typeof templateGenres)[number];
  readMinutes: number;
  views: number;
  comments: number;
  likes: number;
  sections: { heading: string; paragraphs: string[] }[];
  takeaways: string[];
  prompt: string;
};
export const newsPosts: NewsPost[] = [
  {
    id: "n1", source: "微信小游戏", date: "12-15", title: "合成 + 塔防：为什么“边合边守”的小游戏留存更稳", gameGenre: "超休闲", readMinutes: 4,
    summary: "把合成的即时反馈放进塔防的长线目标里，前 30 秒就能给出一次升级爽点；本文拆解关卡节奏、广告点位与数值坡度的常见做法。",
    topics: ["合成", "塔防", "留存"], views: 12800, comments: 96, likes: 742,
    sections: [
      { heading: "合成负责即时反馈，塔防负责长期目标", paragraphs: ["玩家每一次拖动相同单位，都能立刻看到等级、外观和攻击能力的变化；防守波次则把这些小升级串成一个更明确的生存目标。两种循环叠在一起，既不需要长教程，也能让玩家理解下一步要做什么。", "真正需要控制的是操作密度。敌人到来时仍要求频繁整理棋盘，会让策略变成手忙脚乱。更好的节奏是在波次之间留出短暂整理时间，并允许玩家在战斗中完成少量关键合成。"] },
      { heading: "前 30 秒先交付一次完整爽点", paragraphs: ["开局应尽快让玩家获得两个可合成单位，并在第一次合成后马上安排一批适合检验火力的敌人。升级、击败敌人和获得新资源要形成连续反馈，而不是先把系统逐项讲给玩家听。", "后续关卡再逐步加入站位克制、Boss 预警和资源取舍。每一层新规则都应复用已经学会的操作，避免同时引入多种货币或复杂装备。"] },
    ],
    takeaways: ["前 30 秒安排第一次合成与第一次防守胜利，让玩家迅速理解核心循环。", "波次间留出整理棋盘的时间，战斗中只保留少量高价值决策。", "先做清楚的升级反馈和数值坡度，再考虑广告点位与外围成长。"],
    prompt: "做一款合成 + 塔防的网页小游戏：拖动合成相同防御塔升级，抵御一波波敌人，前 30 秒内给出第一次升级反馈，含 10 个关卡与本地最高纪录。",
  },
  {
    id: "n2", source: "网页游戏", date: "12-14", title: "三分钟一局的 H5 肉鸽：局内成长怎么做才不拖沓", gameGenre: "射击", readMinutes: 4,
    summary: "短局肉鸽的核心是“每 20 秒一次选择”。从三选一强化、敌人密度曲线到结算页的再来一局动线，整理了一套可直接套用的结构。",
    topics: ["肉鸽", "H5", "短局"], views: 9400, comments: 58, likes: 511,
    sections: [
      { heading: "用固定节奏制造期待，而不是堆叠系统", paragraphs: ["短局体验不适合把成长拆成经验、装备、天赋和商店多套系统。一个清晰的经验条配合每 20 秒左右出现一次的三选一强化，就足以形成持续推进的目标。", "选项之间应产生明显差异：扩大攻击范围、增加弹道数量、提高移动速度，比三个只有百分比不同的升级更容易理解，也更容易形成流派。"] },
      { heading: "难度上升要能被玩家提前读懂", paragraphs: ["敌人密度可以持续增加，但冲锋、范围攻击和精英怪出现前需要有稳定预警。玩家失败后应能说出自己哪里判断失误，而不是只觉得屏幕突然变乱。", "结算页优先展示本局流派、存活时间和一个新解锁目标，并把“再来一局”放在最显眼的位置。缩短从失败到重开的路径，比增加更多结算数字更重要。"] },
    ],
    takeaways: ["每 20 秒左右提供一次差异明显的三选一强化。", "通过预警和敌人组合提升难度，避免只靠增加血量。", "结算页突出本局流派和一键重开，减少重复等待。"],
    prompt: "做一款三分钟一局的俯视角肉鸽射击网页游戏：每 20 秒三选一强化，敌人密度逐步提升，结算页可一键再来一局。",
  },
  {
    id: "n3", source: "Steam", date: "12-13", title: "像素恐怖为什么又火了：低成本氛围的四个手法", gameGenre: "恐怖", readMinutes: 5,
    summary: "有限视野、延迟出现的音效、不可靠的存档点和克制的色板——四个不依赖高精度美术就能立住恐怖感的设计手法。",
    topics: ["恐怖", "像素", "氛围"], views: 7600, comments: 41, likes: 389,
    sections: [
      { heading: "让玩家补全看不见的部分", paragraphs: ["有限视野并不只是把画面调暗。手电照亮的区域、门后的声音和短暂出现的轮廓，会让玩家主动想象危险的位置，比持续展示怪物更容易维持紧张感。", "像素画面保留的信息缺口正好服务于这种想象。关键道具和可通行路线仍需保持清晰，不能用氛围牺牲基本可读性。"] },
      { heading: "音效和规则要有少量不确定", paragraphs: ["先播放远处声响，再延迟给出视觉结果，可以拉长一次惊吓的过程。偶尔改变安全房间或存档点的可靠性，也能打破玩家对规则的完全依赖。", "不确定性必须有限且有线索。完全随机地惩罚玩家只会削弱信任，环境文字、怪物巡逻方向和逃生路线仍应遵守一致逻辑。"] },
    ],
    takeaways: ["用有限视野和延迟音效制造想象，不依赖高精度美术。", "关键路线和交互物保持清晰，氛围不能破坏操作可读性。", "少量改变安全规则，但要提前留下可理解的线索。"],
    prompt: "做一款像素风恐怖探索网页游戏：手电筒有限视野，在废弃医院里寻找三把钥匙并躲避巡逻的怪物，含环境音效与一个结局。",
  },
  {
    id: "n4", source: "Roblox", date: "12-12", title: "跑酷地图的“第一分钟”：新手关卡的五个检查点", gameGenre: "平台跳跃", readMinutes: 4,
    summary: "新手在第一分钟内应当学会跳跃、看到一次失败回弹、拿到一个收集物。用五个检查点梳理平台跳跃地图的开场设计。",
    topics: ["平台跳跃", "关卡设计", "新手引导"], views: 6900, comments: 37, likes: 356,
    sections: [
      { heading: "先安排安全尝试，再组合动作", paragraphs: ["第一块区域只需让玩家完成一次跳跃，而且落点足够宽。随后再用低矮障碍、移动平台和收集物逐一增加变化，每次只引入一个新问题。", "当玩家已经掌握单项动作后，再把跳跃、转向和收集组合起来。视觉上的路线、金币排列和镜头方向应共同指向下一个落点，减少文字提示。"] },
      { heading: "失败回弹也是教学内容", paragraphs: ["第一次失败最好发生在低风险区域，并让玩家迅速从附近检查点继续。这样既能说明失败规则，也不会让玩家因重复走长路而流失。", "五个检查点不只是保存进度，还对应五个学习阶段：移动、跳跃、收集、组合挑战和最终确认。每一段都应比上一段多一点变化，而不是单纯增加距离。"] },
    ],
    takeaways: ["每次只引入一个新动作，用场景和收集物引导路线。", "第一次失败后快速就近回弹，让失败本身成为教程。", "用五个学习阶段组织检查点，而不是只增加关卡长度。"],
    prompt: "做一款横版平台跳跃网页游戏：第一关在一分钟内教会跳跃、二段跳与收集星星，共 5 个检查点，失败后从最近检查点重来。",
  },
  {
    id: "n5", source: "网页游戏", date: "12-10", title: "竞速小游戏的手感清单：漂移、镜头与速度线", gameGenre: "竞速", readMinutes: 3,
    summary: "速度感不只来自数值。镜头拉远、速度线、轮胎痕与轻微的画面震动组合起来，才是“快”的来源。",
    topics: ["竞速", "手感", "镜头"], views: 5200, comments: 24, likes: 268,
    sections: [
      { heading: "速度感来自一组同步反馈", paragraphs: ["提高最高速度并不一定会让车更快。加速时轻微拉远镜头、增加路边参照物流动速度，再叠加速度线和音效变化，玩家才能从多个感官通道判断速度提升。", "这些反馈需要有层级。普通行驶、加速和极限速度应呈现不同强度，否则全程震屏和满屏速度线很快就会让画面疲劳。"] },
      { heading: "漂移要兼顾可控与夸张", paragraphs: ["开始漂移时先给出明确转向响应，随后逐渐扩大车尾滑动角度，让玩家有机会修正。轮胎痕、粒子和短促音效负责强化状态，而不应替代真实操控。", "镜头和震动都要提供减弱选项，尤其在手机小屏上。清晰看见前方弯道和对手，永远比更强的特效优先。"] },
    ],
    takeaways: ["把镜头、速度线、轮胎痕和音效分层组合，而不是只提高速度数值。", "漂移先保证转向可预测，再逐步增加滑动与视觉表现。", "为震动和强动态效果提供减弱选项，优先保证赛道可读性。"],
    prompt: "做一款俯视角漂移竞速网页游戏：按住转向可漂移并留下轮胎痕，加速时镜头拉远并出现速度线，含 3 条赛道与圈速纪录。",
  },
  {
    id: "n6", source: "微信小游戏", date: "12-08", title: "视觉小说也能做成小游戏：分支、存档与章节解锁", gameGenre: "视觉小说", readMinutes: 4,
    summary: "把一章控制在 5 分钟内、每章两个关键选择，再用章节解锁承接回访，是视觉小说在小游戏平台上更容易成立的节奏。",
    topics: ["视觉小说", "分支叙事", "章节"], views: 4300, comments: 19, likes: 214,
    sections: [
      { heading: "短章节需要更少但更关键的选择", paragraphs: ["五分钟左右的一章不适合安排大量无效对话分支。保留两个真正改变信息、关系或后续场景的选择，玩家才容易感到自己的决定有重量。", "选择前应给出足够情境，选择后尽快呈现反馈。即使最终汇合到同一主线，也可以通过角色态度、获得线索或下一段台词体现差异。"] },
      { heading: "存档与章节回看服务于再次探索", paragraphs: ["自动存档应记录在关键选择之后，并清楚显示当前章节和最近进度。玩家退出后回来，应能一步继续，而不是重新阅读大段开场。", "完成一章后再开放回看和分支提示，可以降低第一次阅读时的剧透。章节解锁则适合承接新的角色视角或线索，不应只是重复相同场景。"] },
    ],
    takeaways: ["每章保留两个有后续反馈的关键选择，减少无效分支。", "关键选择后自动存档，回来时可以直接继续。", "通关后开放章节回看和分支提示，支持有目标的再次探索。"],
    prompt: "做一款校园悬疑视觉小说网页游戏：共 3 章，每章两个关键选择影响结局，支持自动存档与章节回看。",
  },
];
export const hotTopics = ["合成塔防", "三分钟肉鸽", "像素恐怖", "漂移竞速", "跑酷关卡", "分支叙事"] as const;
export const compactCount = (value: number) => value >= 10000 ? `${(value / 10000).toFixed(1).replace(/\.0$/, "")}万` : String(value);
