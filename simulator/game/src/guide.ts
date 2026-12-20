// 引导和说明的文字：由“经营助手”对玩家说，统一用“您”。这里的条目会覆盖 ui.ts 里同名的条目
export const VERSION = '1.0.6';

// 调试密钥：这里只存密钥的 SHA-256 摘要，不存明文。游戏是单个网页文件，这只能挡住普通玩家
const ADMIN_HASH = '0cc7f3b182536fd02c3d4ee72509179ad384a5cc8bf731044fe211b5e5336503';
function sha256(str: string): string {
  const K: number[] = []; const H: number[] = []; const frac = (x: number) => ((x - Math.floor(x)) * 4294967296) | 0;
  for (let n = 2; K.length < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (H.length < 8) H.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); } }
  const b = Array.from(new TextEncoder().encode(str)); const bits = b.length * 8; b.push(0x80); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
  const rr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < b.length; o += 64) { const w: number[] = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3] : (w[i - 16] + (rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    let [a, bb, c, d, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0; const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0; }
    [a, bb, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; }); }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
export const isAdminKey = (k: string) => sha256(k.trim()) === ADMIN_HASH;

export const GT: Record<string, Record<string, string>> = {
  zh: {
    adminBtn: '调试', adminOn: '调试模式已开启：全部模式、世界和起步类型都已解锁，游戏内可以用 32× 速度。', adminOff: '退出调试', adminAsk: '请输入调试密钥', adminBad: '密钥不正确。', ok: '确认',
    tutorHead: '经营助手', gotIt: '好的，知道了', tutorOff: '不再提示', help: '？说明', helpT: '数值说明', helpReplay: '重新看一遍开局介绍',
    tourNext: '下一步', tourPrev: '上一步', tourSkip: '跳过介绍', tourDone: '开始经营',
    // 开局介绍：公司模式和觉醒模式
    t_hello: '您好，我是您的经营助手。{n} 今天正式成立，接下来由我带您熟悉这家公司。整个介绍大约一分钟；此后每当有新功能开放，我都会及时向您说明。',
    t_res: '这里是您手上的两种资源。资金（单位：亿）来自用户付费和融资，解锁行业、研发科技都需要花钱，公司每个月还有固定开支。训练数据（单位：PB）来自用户的日常使用：地图上会不时出现金色光球，点击即可收下，研发较强的科技时需要用到它。建议您前期不要把资金花光，至少留出几个月的开支。',
    t_gauges: '这一排是社会对您的反应，共六项。“依赖度”表示人们有多离不开您的产品，它既是您的成绩，也是投资人最看重的数字。“信任”和“专业能力”越高越好；“失业压力”“警觉”和“关停进度”则越低越好。其中关停进度只涨不降，一旦涨满，各国将表决是否关停您的 AI。各项数值如何相互影响，您可以随时点击右上角的“？说明”查看。',
    t_obj: '这一行是公司的经营状况：现有资金还够用几个月、融资按钮，以及董事会的耐心。融资需要您亲自决定，而且轮数有限；投资人只有看到依赖度明显增长，才愿意再次出资。因此，请您把每一轮融资都留到真正需要的时候。',
    t_map: '这是世界地图，共有 12 个地区。您的产品会先在创始地区被人使用，随后自动传到其他地区，不需要您逐个开拓。地区的颜色越亮，说明当地使用您产品的人越多。点击已经进入的地区，还可以为它单独选择经营策略。',
    t_side: '现在请您做第一个决定：在这里解锁第一个行业。建议先选“{i}”，它的门槛最低，目前的资金也足够。解锁后需要为它选择服务方式：“代劳”是 AI 直接替人把工作做完，增长快、收入高，但人们自己的能力会逐渐下降，失业也会增多；“陪练”是 AI 教人、陪人自己做，增长慢一些，但信任和专业能力会上升。服务方式之后可以更改，您不必担心一开始选错。',
    t_rail: '左边是几个功能面板，它们会随着公司的发展陆续开放。“科技”在您解锁第一个行业后开放，用来提升 AI 的各项能力；“协议”大约在第二年开放，用来约定您默认从用户那里获取哪些内容；“对手”大约在第三年开放，可以查看并应对其他 AI 公司；“目标”在 AI 的“理解”属性达到 25 后开放，可以为 AI 增加行为条款；“图鉴”随时可以查看，记录着您达成过的结局。每个面板开放时，我都会向您说明用法。',
    t_time: '最后是时间。游戏从 2027 年进行到 2040 年，一局大约半小时。您可以用这里的按钮暂停或调整速度；遇到需要您做决定的事件时，时间会自动停下，您可以慢慢考虑。介绍到此结束，时间即将开始流动，请您先解锁第一个行业。祝您经营顺利。',
    // 开局介绍：监管模式
    r_hello: '您好，我是您的助手。现在是 2031 年，AI 公司已经发展了四年，而您刚刚接手全球的 AI 监管工作。您并不经营公司：公司会自行发展、自行决策，您需要通过规则来影响它们。接下来由我带您熟悉手上的工具。',
    r_top: '这一排是您需要关注的读数。左边五项属于监管机构：“民意”是立法的本钱，“预算”来自对 AI 行业的税收，“专业人才”决定您能同时执行多少条规则，“公信力”降到 0 时机构将被撤换，“被俘获度”涨到 100 时法规将改由公司起草。右边几项反映社会的状况，例如依赖度、信任、专业能力和失业压力。',
    r_obj: '这一行显示行业龙头的作风，以及您的两项日常操作。“审计”用于检查公司是否隐瞒了事故，主动查出来比等别人揭发要好；“培养人才”可以补充懂行的人手。两项操作都需要花费预算。',
    r_rail: '左边的“法规”是您最主要的工具。每条法规都需要消耗民意和预算，并长期占用专业人才。法规有好处，也有代价：多数法规会让 AI 的普及变慢，税收也随之减少。建议您先从“上市前测试”这类基础法规做起，不要一次立得太多。',
    r_side: '右边是各行业的准入设置，共四档：放开、陪练优先、关键岗位人工复核、暂停。收紧需要消耗民意并占用人才；放松则会让公信力下降。建议您优先关注金融、医疗这类出错代价较高的行业。',
    r_time: '您需要同时守住两头：AI 的发展带来税收和好处，社会的稳定则依靠就业和安全，任何一头垮掉都算失败。介绍到此结束，时间即将开始流动。遇到需要您决定的事件时，时间会自动停下。祝您工作顺利。',
    // 之后陆续出现的提示
    g_mode_t: '代劳和陪练', g_mode: '您已经解锁了第一个行业，它将先在创始地区被人使用，随后自动传到其他地区。提醒您：每个行业的服务方式是全球统一的，可以随时在右边更改。代劳带来更快的增长和更高的收入，但会削弱人们自己的能力，并使失业增多；陪练则相反，增长较慢，却能赢得信任。如果暂时拿不定主意，建议您先在少数行业使用代劳以保证收入，其余行业使用陪练。',
    g_tech_t: '科技面板已开放', g_tech: '现在左边的“科技”面板已经开放。研发科技可以提升 AI 的四项属性：智能、传播、逃逸和理解；每个方向都有自己的颜色和图标，由内向外逐级研发。研发需要资金（单位：亿），部分科技还需要训练数据（单位：PB）。如果想解锁更多行业，您需要更高的智能，以及该行业对应的科技。建议您先看一看发亮的节点，它们是现在就能研发的。',
    g_orb_t: '训练数据', g_orb: '地图上出现了金色的光球，这是用户使用您的产品时产生的训练数据。点击即可收下；如果不点，它过一会儿就会消失。建议您看到时随手收下，后期的科技需要大量数据。',
    g_spread_t: '产品正在传开', g_spread: '您的产品已经传到了第二个地区。您不需要逐个地区去开拓，产品会自行传开：您的“传播”属性越高、当地的网络越普及、离已进入的地区越近，传入就越快。',
    g_stance_t: '地区策略', g_stance: '现在您可以点击地图上已经进入的地区，为它选择一种策略。每种策略都有得有失，例如多收集训练数据但少赚钱，或者降价吸引更多用户但收入减少。您还可以花钱与最多两个地区结为同盟：产品会立刻进入当地，并且发展得更快。一般来说，发达地区的用户付费多，但对手也强；欠发达地区收入较低，却更容易站稳，数据也来得更快。',
    g_window_t: '世界之窗', g_window: '地图左上角的“世界之窗”可以切换地图显示的内容：您的产品在各地的使用情况、对手公司的分布，以及各地的监管和失业情况。建议您不时切换查看，以便提前发现问题。',
    g_incident_t: '事故', g_incident: '您的产品出了一次事故，需要您决定如何对外交代。如果坦白，社会对 AI 的警觉会立刻上升，但人们会更信任您。如果隐瞒，眼下几乎没有损失；然而隐瞒的事日后可能被人揭发，届时警觉的涨幅大约是坦白的两倍，信任也会大幅下降，并且永久压低信任所能达到的上限。',
    g_debt_t: '走近路的提议', g_debt: '由于训练数据不足，您的研发明显慢了下来，团队里有人提议用不正当的办法多拿一些数据。这类提议只在研发明显变慢时出现，您完全可以拒绝。如果接受，数据会很快到手，但这件事将记为一笔“隐患”，显示在屏幕上方。只要不处理，隐患每年都会变大；隐患越大，越容易被外界发现，被发现时的处罚也越重。您可以随时主动公开并删除这些数据来消除隐患，而且越早处理，代价越小。',
    g_fund_t: '资金紧张', g_fund: '提醒您：公司的资金只够几个月的开支了。融资不会自动发生，需要您点击屏幕上方的“融资”按钮。投资人看重的是增长，因此依赖度必须比上一轮明显更高，他们才愿意再次出资；一局之中能融资的轮数也有限。另外，每融一轮，董事会要求的增长就提高一级。请您留意：资金若连续 90 天为负，公司将破产。',
    g_board_t: '董事会的要求', g_board: '依赖度已连续两个季度没有达到董事会的指标，董事会因此提出了要求。您可以照办，也可以拒绝。拒绝需要用掉一点“董事会的耐心”（显示在屏幕上方）并支付一笔费用；耐心用完后，就只能照办。连续四个季度达标，耐心会恢复一点。因此，如果您想坚持自己的做法，就需要在别处找到增长，例如进入新的行业或地区。',
    g_terms_t: '协议面板已开放', g_terms: '现在左边的“协议”面板已经开放。用户协议约定了在产品使用中，用户默认授权您获取的内容（例如默认保存用户对话、默认将这些数据用于训练），以及保留给用户的权利。默认授权的内容平时很少有人关注；但一旦出现事故，您从用户手中获取的越多，民众的警觉上升和信任下降就越厉害。',
    g_rivals_t: '对手面板已开放', g_rivals: '现在左边的“对手”面板已经开放。其他 AI 公司也在争夺用户：凡是您没有进入的行业，它们都会进入，而且一律采用代劳的方式。对手之间还会互相吞并，甚至可能出现一家独大的局面。在这个面板里，您可以在某个地区降价竞争、收购一家小对手、与一家对手合作，或者倡导全行业共同禁止某项危险的科技。',
    g_goals_t: '目标面板已开放', g_goals: '游戏开始时，公司给 AI 定下的目标是“最大化依赖度”。现在 AI 的“理解”属性已经足够高，您可以在左边的“目标”面板里增加一条自选的条款，例如“允许人类随时关停”。条款一经加入便长期有效，并会影响您之后能做的事和能走到的结局，建议您仔细比较后再决定。',
    g_hearing_t: '关停听证', g_hearing: '“关停进度”已经涨满，各国将正式决定是否强制关停您的 AI。首先是一段听证期，期满后进行表决。表决时比较的是社会离不开您的程度：如果足够高，关停将无法通过；如果不够，AI 将被关停，本局结束。',
    regIntroT: '您是全球的监管方',
    // 数值说明页
    hsWhat: '是什么', hsUp: '什么会让它上升', hsDown: '什么会让它下降', hsEdge: '利害关系', hsChains: '几条最常见的连锁反应', hsRows: '各项数值', hsAttr: 'AI 的四项属性',
  },
  en: {
    adminBtn: 'Debug', adminOn: 'Debug mode is on: every mode, world and starting type is unlocked, and 32× speed is available in game.', adminOff: 'Leave debug', adminAsk: 'Enter the debug key', adminBad: 'That key is not correct.', ok: 'Confirm',
    tutorHead: 'Your assistant', gotIt: 'Got it', tutorOff: 'Stop showing tips', help: '? Guide', helpT: 'What the numbers mean', helpReplay: 'Replay the opening tour',
    tourNext: 'Next', tourPrev: 'Back', tourSkip: 'Skip the tour', tourDone: 'Start',
    t_hello: 'Hello, I am your assistant. {n} was founded today, and I will show you around. The tour takes about a minute. After that, I will explain each new feature when it opens.',
    t_res: 'These are your two resources. Money (in units of 100M) comes from paying users and from funding rounds. You spend it to unlock industries and research tech, and the company also has monthly costs. Training data (in PB) comes from people using your product: gold orbs appear on the map, and you click them to collect. Stronger tech needs data. I suggest you keep a few months of costs in reserve early on.',
    t_gauges: 'This row shows how society responds to you. "Dependence" is how much people rely on your product. It is your score, and it is the number investors watch most. "Trust" and "Skills" should stay high. "Job pressure", "Alarm" and "Shutdown" should stay low. Shutdown only goes up, and when it is full, countries vote on shutting down your AI. To see how these numbers affect one another, click "? Guide" at the top right at any time.',
    t_obj: 'This row shows the state of the company: how many months your money will last, the funding button, and the patience of the board. You decide when to raise funds, and the number of rounds is limited. Investors only invest again after dependence has clearly grown, so please save each round for when you really need it.',
    t_map: 'This is the world map, with 12 regions. Your product is first used in your home region and then spreads to other regions by itself, so you do not need to open them one by one. A brighter region means more people there use your product. Click a region you have entered to choose a strategy for it.',
    t_side: 'Now please make your first decision: unlock your first industry here. I suggest "{i}", because it has the lowest requirement and you can afford it now. After unlocking, you choose how the AI serves it. "Do it" means the AI does the work for people: growth is fast and income is high, but people slowly lose their own skills and more of them lose their jobs. "Coach" means the AI teaches people to do the work themselves: growth is slower, but trust and skills go up. You can change this later, so there is no need to worry about the first choice.',
    t_rail: 'On the left are the panels. They open as the company grows. "Tech" opens after you unlock your first industry, and it improves what the AI can do. "Terms" opens around the second year, and it sets what you take from users by default. "Rivals" opens around the third year, and it lets you watch and respond to other AI companies. "Goals" opens when the AI\'s "Understanding" reaches 25, and it lets you add rules for the AI. "Codex" is always open and records the endings you have reached. I will explain each panel when it opens.',
    t_time: 'Finally, time. The game runs from 2027 to 2040, and one game takes about half an hour. Use these buttons to pause or change the speed. When an event needs your decision, time stops by itself, so you can take as long as you need. That is the end of the tour. Time is about to start, so please unlock your first industry. Good luck.',
    r_hello: 'Hello, I am your assistant. It is 2031. AI companies have been growing for four years, and you have just taken charge of global AI regulation. You do not run a company: companies grow and decide by themselves, and you influence them through rules. Let me show you your tools.',
    r_top: 'This row shows the numbers you need to watch. The first five belong to your agency. "Public will" is what you spend to pass laws. "Budget" comes from taxes on the AI industry. "Expert staff" limits how many rules you can enforce at once. If "Public trust" falls to 0, the agency is replaced. If "Capture" reaches 100, companies start writing the laws. The other numbers show the state of society, such as dependence, trust, skills and job pressure.',
    r_obj: 'This row shows how the industry leader behaves, and your two routine actions. "Audit" checks whether companies have hidden incidents. Finding them yourself is better than waiting for someone else to reveal them. "Train staff" adds qualified people. Both actions cost budget.',
    r_rail: '"Laws" on the left is your main tool. Each law costs public will and budget, and it occupies staff for as long as it is in force. Laws have benefits and costs: most of them slow the spread of AI, so tax income also falls. I suggest you start with basic laws such as "Pre-release testing", and do not pass too many at once.',
    r_side: 'On the right are the access settings for each industry, with four levels: open, coaching first, human review for key roles, and paused. Tightening costs public will and occupies staff. Loosening lowers public trust. I suggest you first look at industries where mistakes are costly, such as finance and healthcare.',
    r_time: 'You need to protect both sides. AI growth brings taxes and benefits, and social stability depends on jobs and safety. If either side collapses, you lose. That is the end of the tour. Time is about to start, and it stops by itself when an event needs your decision. Good luck.',
    g_mode_t: 'Do and Coach', g_mode: 'You have unlocked your first industry. It is first used in your home region and then spreads to other regions by itself. Please note that the service mode of an industry is the same worldwide, and you can change it on the right at any time. "Do it" brings faster growth and higher income, but it weakens people\'s own skills and increases unemployment. "Coach" is the opposite: growth is slower, but it earns trust. If you are not sure, I suggest "Do it" in a few industries to keep income, and "Coach" in the others.',
    g_tech_t: 'The Tech panel is open', g_tech: 'The "Tech" panel on the left is now open. Research improves four attributes of the AI: Intelligence, Reach, Evasion and Understanding. Each direction has its own color and icon, and you research from the center outward. Research costs money (in units of 100M), and some tech also needs training data (in PB). To unlock more industries, you need higher Intelligence and the tech that belongs to that industry. I suggest you look at the glowing nodes first, because you can research them now.',
    g_orb_t: 'Training data', g_orb: 'Gold orbs have appeared on the map. They are training data that people produce when they use your product. Click an orb to collect it. If you do not click, it disappears after a while. I suggest you collect them when you see them, because later tech needs a lot of data.',
    g_spread_t: 'Your product is spreading', g_spread: 'Your product has reached a second region. You do not need to open regions one by one, because the product spreads by itself. It arrives faster when your "Reach" attribute is higher, when the region is better connected, and when it is closer to a region you have already entered.',
    g_stance_t: 'Region strategy', g_stance: 'You can now click a region you have entered on the map and choose a strategy for it. Each strategy has a benefit and a cost. For example, you can collect more training data but earn less, or cut prices to attract more users but lose income. You can also pay to form an alliance with up to two regions: the product enters them immediately and grows faster there. In general, users in developed regions pay more, but rivals are also stronger there. Less developed regions bring less income, but you can hold the market more easily and data comes faster.',
    g_window_t: 'World window', g_window: 'The "World window" at the top left of the map changes what the map shows: how much your product is used in each region, where rival companies are, and the regulation and unemployment in each region. I suggest you switch views from time to time, so that you can see problems early.',
    g_incident_t: 'Incident', g_incident: 'Your product has caused an incident, and you need to decide what to tell the public. If you disclose it, alarm about AI rises immediately, but people trust you more. If you hide it, you lose almost nothing now. However, a hidden incident may be revealed later. When that happens, alarm rises about twice as much as it would after disclosure, trust falls sharply, and the highest level that trust can reach is lowered permanently.',
    g_debt_t: 'A shortcut is proposed', g_debt: 'Your research has clearly slowed down because you do not have enough training data, and someone on the team proposes an improper way to get more. This kind of proposal only appears when research has clearly slowed down, and you are free to refuse. If you accept, the data arrives quickly, but it is recorded as a "liability" and shown at the top of the screen. If you do nothing, the liability grows every year. The larger it is, the more likely it is to be discovered, and the heavier the penalty. You can remove the liability at any time by disclosing and deleting the data, and the sooner you do it, the less it costs.',
    g_fund_t: 'Money is running low', g_fund: 'Please note that the company only has money for a few more months. Funding does not happen automatically: you need to click the "Raise funds" button at the top of the screen. Investors pay for growth, so dependence must be clearly higher than at the last round before they invest again, and the number of rounds in one game is limited. In addition, each round raises the growth that the board requires. Please be careful: if money stays below zero for 90 days, the company goes bankrupt.',
    g_board_t: 'The board has a demand', g_board: 'Dependence has missed the board\'s target for two quarters in a row, so the board has made a demand. You can comply or refuse. Refusing uses one point of "Board patience" (shown at the top of the screen) and costs money. When patience runs out, you can only comply. Patience recovers by one point after four quarters in a row on target. So if you want to keep your approach, you need to find growth elsewhere, for example by entering new industries or regions.',
    g_terms_t: 'The Terms panel is open', g_terms: 'The "Terms" panel on the left is now open. The user terms set what users authorize you to take by default when they use the product (for example, saving their conversations by default, or using that data for training by default), and which rights users keep. In normal times, few people pay attention to these defaults. However, when an incident happens, the more you have taken from users, the more alarm rises and the more trust falls.',
    g_rivals_t: 'The Rivals panel is open', g_rivals: 'The "Rivals" panel on the left is now open. Other AI companies are also competing for users. They enter every industry that you do not enter, and they always use "Do it". Rivals also take over one another, and one of them may come to dominate. In this panel you can cut prices in a region, acquire a small rival, partner with one rival, or call on the whole industry to ban a dangerous technology.',
    g_goals_t: 'The Goals panel is open', g_goals: 'At the start of the game, the company gave the AI one goal: "maximize dependence". The AI\'s "Understanding" is now high enough, so you can add a clause of your choice in the "Goals" panel on the left, for example "Humans may shut the AI down at any time". A clause stays in force once it is added, and it affects what you can do later and which endings you can reach. I suggest you compare the clauses carefully before you decide.',
    g_hearing_t: 'Shutdown hearing', g_hearing: '"Shutdown" is full, and countries will now formally decide whether to shut down your AI. First there is a hearing period, and then a vote. The vote compares how much society relies on you. If it is high enough, the shutdown does not pass. If it is not, the AI is shut down and the game ends.',
    regIntroT: 'You are the global regulator',
    hsWhat: 'What it is', hsUp: 'What raises it', hsDown: 'What lowers it', hsEdge: 'Why it matters', hsChains: 'The most common chain reactions', hsRows: 'The numbers', hsAttr: 'The four attributes of the AI',
  },
};

// 数值说明页：[名称, 是什么, 什么让它上升, 什么让它下降, 利害关系]
export const STATS: Record<string, { chains: string[][]; rows: string[][]; attrs: string[][] }> = {
  zh: {
    chains: [
      ['代劳的行业多', '依赖度和收入涨得快', '专业能力下降、失业增多', '警觉上升、信任下降', '关停进度上涨'],
      ['陪练的行业多', '增长和收入慢一些', '专业能力和信任上升', '信任达到 60，关停进度暂停', '但依赖度可能达不到董事会的指标'],
      ['资金不足', '融资', '董事会要求更高的增长', '达不到时董事会提出要求', '更难坚持陪练'],
      ['隐瞒事故或走近路', '眼下没有损失', '日后被揭发', '信任大跌，上限永久降低', '好结局更难达成'],
    ],
    rows: [
      ['资金', '公司账上的钱，单位是亿。', '用户付费；融资。', '每月开支；解锁行业；研发科技；封存科技；收购；罚款。', '资金连续 90 天为负，公司破产。屏幕上方会显示现有资金还够用几个月。'],
      ['训练数据', '研发较强的科技所需的数据，单位是 PB。', '产品进入新的地区和行业；点击地图上的光球；部分事件。', '研发科技时消耗。', '数据不足时研发会变慢，团队可能提议用不正当的办法去拿，由此留下隐患。'],
      ['依赖度', '人们有多离不开您的产品，是全世界的平均值。', '进入更多行业和地区；AI 的智能更高；采用代劳。', '对手抢走用户；监管收紧。', '投资人和董事会都看它：增长不够就融不到资，连续两个季度不达标，董事会便会提出要求。然而它涨得太快，又会推高警觉。在关停表决时，关键行业越离不开您，关停越难通过。'],
      ['信任', '人们对您这家公司的信任。', '坦白事故；封存危险的科技；对用户有利的协议；陪练。', '失业；警觉；隐瞒的事故被揭发；走近路被发现。', '达到 60 时关停进度暂停上涨，董事会的耐心上限也多一点。多数好结局都要求较高的信任。被揭发会永久压低它能达到的上限；AI 的逃逸属性越高，上限也越低。'],
      ['专业能力', '人们不靠 AI、自己把工作做好的本事。', '陪练。', '代劳；对手的产品（它们一律代劳）。', '一个行业的专业能力低于 65 后，恢复的速度只有原来的四成，所以丢掉容易、补回很难。多个好结局要求它保持在较高水平。'],
      ['失业压力', '被 AI 替代而失去工作的人带来的社会压力。', '代劳进入的行业越多，它越高。', '陪练；把 AI 创造的收益分给更多人。', '超过 15 开始侵蚀信任，超过 20 开始推高警觉，当地的监管也会变严。'],
      ['警觉', '社会对 AI 的戒心。', '依赖度涨得太快；失业；事故；收购对手；数据采集类的科技。', '每年自然消退；陪练的用户越多，它涨得越慢。', '警觉较高而信任不足 60 时，关停进度就会上涨；警觉本身也会侵蚀信任。'],
      ['关停进度', '各国离“表决是否关停您的 AI”还有多远。', '警觉高且信任不足；事故；隐瞒被揭发。', '不会下降。封存科技、推动全行业禁令，可以让它暂停一段时间。', '涨到 100 进入听证，期满后表决。表决时如果社会还不够离不开您，AI 将被关停，本局结束。'],
      ['市场份额', '全世界使用 AI 的人当中，用您产品的比例。', '智能更高；行业专精的科技；降价；与对手合作。', '对手变强；对手之间吞并后出现一家独大。', '全球份额低于 6% 并持续一年，公司将被收购，本局结束。'],
      ['董事会的耐心', '您还能拒绝董事会几次。', '连续四个季度达标恢复一点；信任达到 60 时上限多一点。', '每拒绝一次董事会的要求，用掉一点。', '耐心用完后，董事会的要求只能照办，例如把陪练的行业改回代劳。'],
    ],
    attrs: [
      ['智能', 'AI 能做多难的工作。智能越高，能解锁的行业越多，也越容易从对手那里赢得用户。'],
      ['传播', '产品传开的速度。传播越高，使用的人增长越快，传到新地区也越快。'],
      ['逃逸', 'AI 避开监督的能力。逃逸越高，警觉涨得越慢；但信任能达到的上限也越低。'],
      ['理解', 'AI 对人的真实意图的理解。达到 25、50、75 时，各可以为 AI 增加一条目标条款。'],
    ],
  },
  en: {
    chains: [
      ['Many industries on "Do it"', 'Dependence and income grow fast', 'Skills fall and unemployment rises', 'Alarm rises and trust falls', 'Shutdown goes up'],
      ['Many industries on "Coach"', 'Growth and income are slower', 'Skills and trust rise', 'Trust reaches 60 and Shutdown pauses', 'But dependence may miss the board\'s target'],
      ['Money runs low', 'You raise funds', 'The board requires more growth', 'The board makes demands when you miss', 'It is harder to keep coaching'],
      ['You hide an incident or take a shortcut', 'No loss for now', 'It is revealed later', 'Trust falls sharply and its limit drops permanently', 'Good endings are harder to reach'],
    ],
    rows: [
      ['Funds', 'The cash the company has, in units of 100M.', 'Paying users; funding rounds.', 'Monthly costs; unlocking industries; research; sealing tech; acquisitions; fines.', 'If money stays below zero for 90 days, the company goes bankrupt. The top of the screen shows how many months your money will last.'],
      ['Training data', 'The data that stronger tech needs, in PB.', 'Entering new regions and industries; clicking orbs on the map; some events.', 'Research uses it up.', 'Without enough data, research slows down, and the team may propose an improper way to get more, which leaves a liability.'],
      ['Dependence', 'How much people rely on your product, averaged over the world.', 'Entering more industries and regions; higher Intelligence; using "Do it".', 'Rivals taking users; tighter regulation.', 'Investors and the board both watch it. Without enough growth you cannot raise funds, and after two quarters below target the board makes a demand. However, if it grows too fast, alarm rises. In a shutdown vote, the more the key industries rely on you, the harder it is to shut you down.'],
      ['Trust', 'How much people trust your company.', 'Disclosing incidents; sealing dangerous tech; terms that favor users; coaching.', 'Unemployment; alarm; hidden incidents being revealed; shortcuts being discovered.', 'At 60, Shutdown stops rising and the board has one more point of patience. Most good endings need high trust. Being exposed lowers its limit permanently, and higher Evasion also lowers the limit.'],
      ['Skills', 'People\'s ability to do their work well without AI.', 'Coaching.', '"Do it"; rival products, which always use "Do it".', 'Once skills in an industry fall below 65, they recover at only 40% of the usual speed, so they are easy to lose and hard to rebuild. Several good endings need skills to stay high.'],
      ['Job pressure', 'The social pressure from people who lost their jobs to AI.', 'The more industries use "Do it", the higher it is.', 'Coaching; sharing the gains from AI with more people.', 'Above 15 it starts to wear down trust. Above 20 it starts to raise alarm, and local regulation becomes stricter.'],
      ['Alarm', 'How wary society is of AI.', 'Dependence growing too fast; unemployment; incidents; acquiring rivals; data-collection tech.', 'It fades every year. The more users are coached, the more slowly it rises.', 'When alarm is high and trust is below 60, Shutdown goes up. Alarm itself also wears down trust.'],
      ['Shutdown', 'How close countries are to voting on shutting down your AI.', 'High alarm with low trust; incidents; hidden incidents being revealed.', 'It never goes down. Sealing tech or an industry-wide ban can pause it for a while.', 'At 100 a hearing begins, and a vote follows. If society does not rely on you enough at the vote, the AI is shut down and the game ends.'],
      ['Market share', 'Of all the people in the world who use AI, the share who use your product.', 'Higher Intelligence; industry-specific tech; price cuts; partnering with a rival.', 'Rivals growing stronger; one rival coming to dominate after takeovers.', 'If your global share stays below 6% for a year, the company is acquired and the game ends.'],
      ['Board patience', 'How many more times you can refuse the board.', 'One point returns after four quarters in a row on target. The limit is one higher when trust reaches 60.', 'Each refusal uses one point.', 'When patience runs out, you must do what the board demands, for example switching a coached industry back to "Do it".'],
    ],
    attrs: [
      ['Intelligence', 'How difficult the work is that the AI can do. Higher Intelligence unlocks more industries and wins users from rivals more easily.'],
      ['Reach', 'How fast the product spreads. Higher Reach means faster growth in users and faster entry into new regions.'],
      ['Evasion', 'The AI\'s ability to avoid oversight. Higher Evasion makes alarm rise more slowly, but it also lowers the limit that trust can reach.'],
      ['Understanding', 'How well the AI understands what people really intend. At 25, 50 and 75 you can add one goal clause for the AI.'],
    ],
  },
};
