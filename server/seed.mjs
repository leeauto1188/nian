// Helper to build clean span arrays from tagged parts: [['text', 'human'], ['ai text', 'ai'], ...]
function buildSpans(parts) {
  let content = '';
  const spans = [];
  for (const [text, author] of parts) {
    const start = content.length;
    content += text;
    const end = content.length;
    if (end > start) {
      spans.push({ start, end, author });
    }
  }
  return { content, spans };
}

export function createSeedData() {
  const meta = {
    vaultName: '念 · 随想小镇',
    assistantName: '念伴',
    weeklyFocus: {
      rangeLabel: '12-21 至 12-27',
      title: '给碎片念头一个生长的地方',
      targetThemeId: 'theme-ai-coop',
      targetNoteId: 'note-ai-boundary',
    },
    districts: [
      {
        id: 'dist-thinking',
        name: '思考与工具',
        subtitle: '认知模型、AI 协作与趁手之器',
        color: '#C7D8C0',
        borderColor: '#8AA882',
      },
      {
        id: 'dist-creating',
        name: '创造与表达',
        subtitle: '写作心流、产品直觉与审美',
        color: '#E6CCBA',
        borderColor: '#C49576',
      },
      {
        id: 'dist-living',
        name: '生活与观察',
        subtitle: '日常微光、书影音与散步偶得',
        color: '#CCCBE3',
        borderColor: '#9491BE',
      },
    ],
    themes: [
      {
        id: 'theme-cognition',
        number: 1,
        name: '认知',
        fullTitle: '认知与判断力',
        districtId: 'dist-thinking',
        shape: 'stepped',
        slot: 0,
      },
      {
        id: 'theme-ai-coop',
        number: 2,
        name: 'AI协作',
        fullTitle: '人和 AI 的协作边界',
        districtId: 'dist-thinking',
        shape: 'twisted',
        slot: 1,
      },
      {
        id: 'theme-tools',
        number: 3,
        name: '工具感',
        fullTitle: '趁手的个人软件',
        districtId: 'dist-thinking',
        shape: 'tower',
        slot: 2,
      },
      {
        id: 'theme-writing',
        number: 4,
        name: '心流',
        fullTitle: '写作与表达心流',
        districtId: 'dist-creating',
        shape: 'cantilever',
        slot: 0,
      },
      {
        id: 'theme-design',
        number: 5,
        name: '审美',
        fullTitle: '界面质感与空间隐喻',
        districtId: 'dist-creating',
        shape: 'pagoda',
        slot: 1,
      },
      {
        id: 'theme-works',
        number: 6,
        name: '作品',
        fullTitle: '小而美的个人作品',
        districtId: 'dist-creating',
        shape: 'twin',
        slot: 2,
      },
      {
        id: 'theme-daily',
        number: 7,
        name: '日常',
        fullTitle: '生活中的小确幸与观察',
        districtId: 'dist-living',
        shape: 'cylinder',
        slot: 0,
      },
      {
        id: 'theme-reading',
        number: 8,
        name: '书影',
        fullTitle: '读书、电影与长对话',
        districtId: 'dist-living',
        shape: 'pyramid',
        slot: 1,
      },
    ],
    emptyPlots: [
      { id: 'plot-1', label: '空地，等你来定', position: 'left-front' },
      { id: 'plot-2', label: '空地，等你来定', position: 'left-back' },
      { id: 'plot-3', label: '空地，等你来定', position: 'right-back' },
      { id: 'plot-4', label: '空地，等你来定', position: 'right-front' },
    ],
  };

  const rawNotes = [
    {
      id: 'note-gate',
      title: '初念：把每天一闪而过的念头，种成一座小城',
      date: '2026-12-17',
      kind: 'gate',
      themeId: null,
      order: 0,
      tags: ['初心', '随想'],
      memos: [
        {
          id: 'memo-gate-1',
          text: '每周日晚上来城门和广场逛一圈，看看这周新亮了哪些窗。',
          selection: '',
          createdAt: '2026-12-26T10:15:00+08:00',
          status: 'saved',
        },
      ],
      parts: [
        [
          '平时每天脑子里都会冒出很多零散的念头：散步时想通的一个小问题、看别人帖子时冒出的产品灵感、晚上看完电影后的一点情绪。\n\n以前它们散落在微信文件传输助手、备忘录和不同软件的草稿箱里，写完就再也不会回头看。',
          'human',
        ],
        [
          '\n\n## 为什么叫「念」\n\n「念」是一瞬间的想法，也是长久的挂念。',
          'human',
        ],
        [
          '用空间隐喻替代冷冰冰的文件夹后，零散的念头不再让人产生“待整理”的焦虑——它们只是暂时停在路边的小屋和树影里；等到某类思考足够多，它们自然会聚拢成一栋楼、亮起一排窗。',
          'co',
        ],
        [
          '\n\n从心理学角度看，人类对“空间位置”的记忆远强于对“层级目录”的记忆（类似记忆宫殿效应）。当你记得“关于 AI 边界的那段思考就在绿色街区第二栋楼的顶层”，回看自己的旧念头就变成了一场散步，而不是检索数据库。',
          'ai',
        ],
        [
          '\n\n更重要的是三色溯源：黄色是自己亲手写下的原念，蓝色是 AI 补进来的资料或视角，紫色是两个人来回碰撞改出来的句子。混在一起最容易把 AI 说过的话当成自己想过的，把边界标出来，心里反而踏实。',
          'human',
        ],
      ],
    },
    {
      id: 'note-plaza',
      title: '回响广场：十二月下旬的随想沉淀',
      date: '2026-12-26',
      kind: 'plaza',
      themeId: null,
      order: 99,
      tags: ['复盘', '月度回响'],
      memos: [],
      parts: [
        [
          '这十天断断续续记了十几条随想，回头一看，居然不知不觉围绕着三个问题打转：\n1. 当 AI 越来越快，人的“慢思考”到底该放在哪里？\n2. 为什么越是为自己量身定做的小工具，越容易让人进入心流？\n3. 日常里那些看似无用的瞬间，其实往往是好点子的源头。\n\n',
          'human',
        ],
        [
          '把散落十天的记录并排放在时间长街上时，能明显看出一个节奏：前几天偏抽象发散，后半周开始落到具体可做的小工具上。',
          'co',
        ],
      ],
    },
    // Theme 1: 认知
    {
      id: 'note-cog-1',
      title: '信息过载时，稀缺的不是答案而是真问题',
      date: '2026-12-18',
      kind: 'floor',
      themeId: 'theme-cognition',
      order: 1,
      tags: ['认知', '提问'],
      memos: [],
      parts: [
        [
          '今天刷了一堆技术动态，关掉页面后发现脑子很涨，却什么都没留下。反倒是傍晚洗澡时突然冒出一个具体的问题，让我兴奋了半小时。\n\n',
          'human',
        ],
        [
          '当生成答案的边际成本趋近于零，真正拉开差距的是“问题意识”——你是否能敏锐地察觉到一个别扭的瞬间，并把它精准地描述出来。',
          'co',
        ],
      ],
    },
    {
      id: 'note-cog-2',
      title: '把“觉得有意思”立刻落成 300 字',
      date: '2026-12-21',
      kind: 'floor',
      themeId: 'theme-cognition',
      order: 2,
      tags: ['行动', '记录'],
      memos: [],
      parts: [
        [
          '很多时候我们看到一个好东西，点赞收藏就划走了，以为自己拥有了它。其实只有当你试着用自己的话复述出“它到底哪里戳中了我”，这个观察才真正流进了你的系统里。',
          'human',
        ],
        [
          '\n\n费曼技巧的本质也是如此：输出不是思考的终点，而是检验你是否真的想清楚的试金石。',
          'ai',
        ],
      ],
    },
    // Theme 2: AI协作 (Weekly focus!)
    {
      id: 'note-ai-1',
      title: 'AI 不该替我写日记，它更适合做坐在对面的追问者',
      date: '2026-12-20',
      kind: 'floor',
      themeId: 'theme-ai-coop',
      order: 1,
      tags: ['AI', '思考'],
      memos: [],
      parts: [
        [
          '试过让 AI 帮我把几条碎片扩展成完整文章，读起来很流畅，但我完全没有“这是我写的”那种亲切感，甚至不想再看第二遍。\n\n',
          'human',
        ],
        [
          '后来换了一种用法：我先胡乱写下最粗糙的三句话，然后让 AI 别替我改写，而是向我提两个尖锐的问题，或者找一个反例。结果顺着它的问题往下答，我自己哗哗写了八百字。',
          'human',
        ],
        [
          '\n\n好的协作界面应该像一张有温度的草稿纸：AI 站在批注栏里递材料、抛问题，主笔始终握在人手里。',
          'co',
        ],
      ],
    },
    {
      id: 'note-ai-2',
      title: '上下文断在交接处：为什么多轮对话后容易失焦',
      date: '2026-12-23',
      kind: 'floor',
      themeId: 'theme-ai-coop',
      order: 2,
      tags: ['上下文', 'AI协作'],
      memos: [],
      parts: [
        [
          '聊久了的对话框就像一张堆满草稿的桌子，前面的共识被冲走，后面越聊越偏。',
          'human',
        ],
        [
          '在人机协作中，“状态外化”非常关键：把已经确认的观点沉淀到持久文档里，把临时探讨留在批注框里，两者分离，上下文才不会在对话滚动中悄悄丢失。',
          'ai',
        ],
        [
          '\n\n这也是为什么把 AI 对话嵌在文档旁边、按选段发起协作，体验比纯聊天窗口稳得多。',
          'co',
        ],
      ],
    },
    {
      id: 'note-ai-boundary',
      title: '把人写的和 AI 写的分色标出来，是一种智力诚实',
      date: '2026-12-26',
      kind: 'floor',
      themeId: 'theme-ai-coop',
      order: 3,
      tags: ['三色溯源', '写作'],
      memos: [
        {
          id: 'memo-ai-b1',
          text: '可以想想：以后回看一年前的笔记，看到满屏黄色和零星蓝色紫色，会是什么感受？',
          selection: '混在一起的时候，最容易把 AI 补的东西当成自己想过的。',
          createdAt: '2026-12-26T18:40:00+08:00',
          status: 'saved',
        },
      ],
      parts: [
        [
          '今天看到一句评论特别戳中我：「混在一起的时候，最容易把 AI 补的东西当成自己想过的。」\n\n这其实是一种很隐蔽的认知错觉。当 AI 替你补全了一段严丝合缝的论证，你读了一遍觉得“嗯对，我也是这么想的”，但真正让你脱口讲出来时，脑子里其实是空的。\n\n',
          'human',
        ],
        [
          '## 三种颜色的心理暗示\n\n',
          'human',
        ],
        [
          '• 蓝色（AI 补的）：像建筑里的脚手架或预制件，帮你快速搭起参考资料和外部视角，提醒自己“这部分我还没真正消化”。\n',
          'ai',
        ],
        [
          '• 紫色（一起改的）：经过你亲手删改、质疑或重写过的 AI 段落，是思想发生化学反应的痕迹。\n',
          'co',
        ],
        [
          '• 黄色（我写的）：彻头彻尾从自己经验和直觉里长出来的句子。当你看到整栋楼的窗户一格一格从蓝变紫、再亮成温暖的黄，那种踏实感是任何字数统计给不了的。',
          'human',
        ],
      ],
    },
    // Theme 3: 工具感
    {
      id: 'note-tool-1',
      title: '给一个人做的软件，反而最有生命力',
      date: '2026-12-22',
      kind: 'floor',
      themeId: 'theme-tools',
      order: 1,
      tags: ['个人软件', '工具'],
      memos: [],
      parts: [
        [
          '商业笔记软件总想满足所有人，于是塞满双向链接、数据库、插件市场，打开它就像走进一间要填表报到的办公室。\n\n',
          'human',
        ],
        [
          '而现在自己花一个晚上做出来的小工具，可以只服务于自己最在乎的两三个感觉：比如打开就要看到暖纸色、看到自己这周建起来的小楼、点一下就能开始敲字。',
          'human',
        ],
        [
          '\n\n软件史上把这类工具称为「Home-cooked Software（家常软件）」——它不需要讨好大众市场，只需要合乎主人的手势和脾气。',
          'ai',
        ],
      ],
    },
    {
      id: 'note-tool-2',
      title: '本地 Markdown + iCloud 是最让人安心的数据底座',
      date: '2026-12-25',
      kind: 'floor',
      themeId: 'theme-tools',
      order: 2,
      tags: ['Markdown', '本地优先'],
      memos: [],
      parts: [
        [
          '界面可以很酷、很立体，但底层存下来的一定要是普普通通的 `.md` 文件。哪怕五年后不再用这个界面了，打开文件夹，每一天的随想都清清楚楚地躺在那里，不会锁死在任何云端数据库里。',
          'human',
        ],
      ],
    },
    // Theme 4: 心流
    {
      id: 'note-flow-1',
      title: '启动写作最难的不是文笔，是面对空白页的那三分钟',
      date: '2026-12-19',
      kind: 'floor',
      themeId: 'theme-writing',
      order: 1,
      tags: ['心流', '拖延'],
      memos: [],
      parts: [
        [
          '每次想着“今晚要认真写一篇”，往往就拖延到刷手机睡着了。反而如果只是顺手打开页面，对着昨天的半段话改两个词，半小时不知不觉就写了一千字。\n\n',
          'human',
        ],
        [
          '所以随想工具一定要把“开始写”的门槛降到最低：不要逼自己起好标题、分好目录，先扔一间路边小屋，想深挖时再搬进楼里。',
          'co',
        ],
      ],
    },
    {
      id: 'note-flow-2',
      title: '把“写完”改成“点亮一扇窗”',
      date: '2026-12-24',
      kind: 'floor',
      themeId: 'theme-writing',
      order: 2,
      tags: ['正反馈'],
      memos: [],
      parts: [
        [
          '连续打卡那种红绿格子其实挺有压迫感的，断一天就觉得前功尽弃。换成建房子就不一样了——今天多写两百字，楼里多亮两扇暖黄色的窗；哪天没空写，城还在那里静静等着你回来。',
          'human',
        ],
      ],
    },
    // Theme 5: 审美
    {
      id: 'note-design-1',
      title: '暖米纸色 + 极简建筑模型感为什么让人平静',
      date: '2026-12-22',
      kind: 'floor',
      themeId: 'theme-design',
      order: 1,
      tags: ['设计', '配色'],
      memos: [],
      parts: [
        [
          '纯白背景太刺眼，暗黑模式又容易显得冷峻像在写代码。偏暖的米灰纸张底色配柔和的建筑投影，既保留了书桌的温润感，又让黄、蓝、紫三种标注色非常耐看。',
          'human',
        ],
        [
          '\n\n低饱和度底色配合等距正交视角（Isometric Projection），能消解 3D 透视带来的压迫感，让画面呈现类似建筑模型与绘本的克制美学。',
          'ai',
        ],
      ],
    },
    // Theme 6: 作品
    {
      id: 'note-work-1',
      title: '先做出让自己每天都想打开的第一版',
      date: '2026-12-25',
      kind: 'floor',
      themeId: 'theme-works',
      order: 1,
      tags: ['产品', '最小可行'],
      memos: [],
      parts: [
        [
          '做个人小工具最忌讳一开始就画大饼。先跑通“记一条随想 → 3D 画面立刻长出来 → 随时叫 AI 聊聊并分色落盘”这个最小闭环，用上一周，真正缺的功能自己会浮现出来。',
          'human',
        ],
      ],
    },
    // Theme 7: 日常
    {
      id: 'note-daily-1',
      title: '冬夜看完电影回到书桌前的二十分钟',
      date: '2026-12-24',
      kind: 'floor',
      themeId: 'theme-daily',
      order: 1,
      tags: ['日常', '夜晚'],
      memos: [],
      parts: [
        [
          '晚上十点多，屋里安静下来，泡了一杯热茶坐在桌前。本来什么计划都没有，顺手翻了翻这周记的几条碎片，竟然突然把两个原本不相关的想法连到了一起。原来最好的思考时间，常常藏在“不抱期待”的缝隙里。',
          'human',
        ],
      ],
    },
    {
      id: 'note-daily-2',
      title: '散步时不戴耳机，脑子反而会自己冒出节奏',
      date: '2026-12-26',
      kind: 'floor',
      themeId: 'theme-daily',
      order: 2,
      tags: ['散步', '留白'],
      memos: [],
      parts: [
        [
          '平时出门习惯立刻塞上耳机听播客，今天忘了带耳机，反而听见风吹过树叶和路人零碎的对话。走完两公里，脑子里自动理顺了两个卡了一周的小问题。',
          'human',
        ],
        [
          '\n\n神经科学中常把这种“放空却在后台整合记忆”的状态归功于默认模式网络（DMN）的激活，适度无聊其实是创造力的营养土。',
          'ai',
        ],
      ],
    },
    // Theme 8: 书影
    {
      id: 'note-read-1',
      title: '好书不是告诉你结论，而是借给你一副新眼镜',
      date: '2026-12-21',
      kind: 'floor',
      themeId: 'theme-reading',
      order: 1,
      tags: ['读书'],
      memos: [],
      parts: [
        [
          '衡量一本书值不值得读，我现在的标准很简单：合上书以后，明天走在路上看同样的世界时，会不会多看出一点以前没注意到的纹理。',
          'human',
        ],
      ],
    },
    // Cabins: 还没归类的散念
    {
      id: 'note-cabin-1',
      title: '为什么有些问题放三天再看就不重要了？',
      date: '2026-12-23',
      kind: 'cabin',
      themeId: null,
      order: 1,
      tags: ['散念'],
      memos: [],
      parts: [
        [
          '情绪上头时觉得天大的事，写进小屋里凉三天，再点开往往会笑出声。也许时间本身就是最好的过滤器。',
          'human',
        ],
      ],
    },
    {
      id: 'note-cabin-2',
      title: '如果给每个月的随想生成一张“城市生长延时摄影”？',
      date: '2026-12-25',
      kind: 'cabin',
      themeId: null,
      order: 2,
      tags: ['点子'],
      memos: [],
      parts: [
        [
          '突然想到，如果到年底能拖动一根时间滑块，看着这座随想小镇从一片空地慢慢长出小屋、大树和一栋栋亮灯的楼，应该会很有纪念意义。',
          'human',
        ],
      ],
    },
    {
      id: 'note-cabin-3',
      title: '语音口述转随想，会不会比打字更接近真实念头？',
      date: '2026-12-26',
      kind: 'cabin',
      themeId: null,
      order: 3,
      tags: ['散念', '交互'],
      memos: [],
      parts: [
        [
          '散步时很多句子转瞬即逝，打字太慢，也许之后可以加一个轻量的语音速记入口，回来再慢慢打磨。',
          'human',
        ],
      ],
    },
    // Trees: 流进脑海的片段 / 素材
    {
      id: 'note-tree-1',
      title: '片段：西雅图开火锅店的超级个体案例',
      date: '2026-12-26',
      kind: 'tree',
      themeId: null,
      order: 1,
      tags: ['案例', '素材'],
      memos: [],
      parts: [
        [
          '在帖子上看到一个很有意思的案例：一位在西雅图开火锅店的老板，用 AI 帮自己重构了日常运营和内容工作流。线下实体生意 + AI 杠杆，这个切入点值得以后继续观察。',
          'human',
        ],
      ],
    },
    {
      id: 'note-tree-2',
      title: '摘录：工具塑造了我们思考的形状',
      date: '2026-12-20',
      kind: 'tree',
      themeId: null,
      order: 2,
      tags: ['摘录'],
      memos: [],
      parts: [
        [
          '“We shape our tools, and thereafter our tools shape us.” —— 每一次换一张更顺手的纸、更称手的笔，写出来的东西气质都会悄悄变化。',
          'co',
        ],
      ],
    },
    {
      id: 'note-tree-3',
      title: '见闻：咖啡馆邻座设计师用纸本画界面草图',
      date: '2026-12-24',
      kind: 'tree',
      themeId: null,
      order: 3,
      tags: ['观察'],
      memos: [],
      parts: [
        [
          '下午在咖啡馆看到邻座打开 iPad 又合上，最后掏出小本子和铅笔沙沙画了十分钟线框图。低阻力的草稿感，永远无法被过度精致的对齐网格取代。',
          'human',
        ],
      ],
    },
  ];

  const notes = rawNotes.map((n) => {
    const built = buildSpans(n.parts);
    return {
      id: n.id,
      title: n.title,
      date: n.date,
      createdAt: `${n.date}T10:00:00+08:00`,
      updatedAt: `${n.date}T20:00:00+08:00`,
      kind: n.kind,
      themeId: n.themeId,
      order: n.order,
      tags: n.tags,
      memos: n.memos,
      content: built.content,
      spans: built.spans,
    };
  });

  return { meta, notes };
}

export function createCleanStartData() {
  const today = new Date().toISOString().slice(0, 10);
  const meta = {
    vaultName: '念 · 我的随想小镇',
    assistantName: '念伴',
    weeklyFocus: {
      rangeLabel: today,
      title: '从第一条随想开始',
      targetThemeId: 'theme-first',
      targetNoteId: 'note-gate',
    },
    districts: [
      {
        id: 'dist-thinking',
        name: '思考与灵感',
        subtitle: '日常思考、问题与洞见',
        color: '#C7D8C0',
        borderColor: '#8AA882',
      },
      {
        id: 'dist-creating',
        name: '工作与创造',
        subtitle: '项目、写作与作品',
        color: '#E6CCBA',
        borderColor: '#C49576',
      },
      {
        id: 'dist-living',
        name: '生活与见闻',
        subtitle: '日常、读书与片段',
        color: '#CCCBE3',
        borderColor: '#9491BE',
      },
    ],
    themes: [
      {
        id: 'theme-first',
        number: 1,
        name: '随想',
        fullTitle: '日常随想',
        districtId: 'dist-thinking',
        shape: 'stepped',
        slot: 0,
      },
    ],
    emptyPlots: [
      { id: 'plot-1', label: '空地，等你来定', position: 'left-front' },
      { id: 'plot-2', label: '空地，等你来定', position: 'left-back' },
      { id: 'plot-3', label: '空地，等你来定', position: 'right-back' },
      { id: 'plot-4', label: '空地，等你来定', position: 'right-front' },
    ],
  };

  const gateContent = '这里是你随想小镇的城门。\n\n随时记下一闪而过的念头，它们会在这里慢慢生长成楼宇、小屋和树影。';
  const notes = [
    {
      id: 'note-gate',
      title: '初念 · 写给自己的起点',
      date: today,
      createdAt: `${today}T09:00:00+08:00`,
      updatedAt: `${today}T09:00:00+08:00`,
      kind: 'gate',
      themeId: null,
      order: 0,
      tags: ['初心'],
      memos: [],
      content: gateContent,
      spans: [{ start: 0, end: gateContent.length, author: 'human' }],
    },
  ];

  return { meta, notes };
}
