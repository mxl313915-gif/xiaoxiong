/* 小猫乐乐 V2 — 静态配置数据（5只3D小猫、场景、食物、衣柜、小游戏、儿歌、贴纸图鉴） */
window.LELE_DATA = (function () {
  var CATS = [
    {
      id: 'orange',
      name: '橘宝',
      title: '暖萌橘白奶猫',
      img: 'assets/cats/cat_orange.webp',
      furL: '#c99766',
      furR: '#d8a572',
      paw: '#e2b588',
      pad: '#f2a5a0',
      accent: '#E88A38',
      greet: '喵呜～我是橘宝，摸摸我呀！'
    },
    {
      id: 'grey',
      name: '灰灰',
      title: '经典英短蓝猫',
      img: 'assets/cats/cat_grey.webp',
      furL: '#92918e',
      furR: '#9d9a96',
      paw: '#a8a7a5',
      pad: '#f0a6a6',
      accent: '#5B8FB9',
      greet: '喵～我是灰灰，快跟我说话吧！'
    },
    {
      id: 'cream',
      name: '奶糖',
      title: '治愈奶油布偶',
      img: 'assets/cats/cat_cream.webp',
      furL: '#cbb7a4',
      furR: '#d6c2ae',
      paw: '#e6dccf',
      pad: '#f4aeb4',
      accent: '#D29B7B',
      greet: '喵喵～我是软乎乎的奶糖！'
    },
    {
      id: 'calico',
      name: '团团',
      title: '招财三花小猫',
      img: 'assets/cats/cat_calico.webp',
      furL: '#c89b72',
      furR: '#cc9f74',
      paw: '#ece6dc',
      pad: '#f3a4a4',
      accent: '#D97B48',
      greet: '喵～我是招财三花猫团团！'
    },
    {
      id: 'tuxedo',
      name: '黑米',
      title: '酷萌奶牛黑猫',
      img: 'assets/cats/cat_tuxedo.webp',
      furL: '#3a3836',
      furR: '#3e3c39',
      paw: '#42403d',
      pad: '#f09fa2',
      accent: '#565A7A',
      greet: '喵呜！我是酷酷的黑米！'
    }
  ];

  var SCENES = [
    { id: 'meadow', name: '阳光草地', icon: '🌿', desc: '蓝天白云与小花' },
    { id: 'room', name: '温馨客厅', icon: '🏠', desc: '暖光窗台与软地毯' },
    { id: 'camp', name: '星空露营', icon: '🏕️', desc: '帐篷、萤火与星河' },
    { id: 'snowhouse', name: '雪地木屋', icon: '❄️', desc: '童话雪景与小木屋' }
  ];

  var VOICE_MODES = [
    { id: 'kitten', name: '萌猫音', emoji: '🐱', rate: 1.32, robot: false },
    { id: 'chipmunk', name: '花栗鼠', emoji: '🐿️', rate: 1.54, robot: false },
    { id: 'bigcat', name: '憨大猫', emoji: '🦁', rate: 0.84, robot: false },
    { id: 'robot', name: '机器人', emoji: '🤖', rate: 1.12, robot: true }
  ];

  var FOODS = [
    {
      id: 'fish', name: '小鱼干', tag: '肚子 +25', gain: { food: 25, mood: 8 },
      say: '喵呜～小鱼干最香啦！',
      svg: '<g transform="translate(0 2)"><path d="M22 36 Q38 14 58 28 Q64 32 58 36 Q38 50 22 36Z" fill="#5BA8D8" stroke="#2D6E99" stroke-width="2.5"/><path d="M22 36 L8 24 L11 36 L8 48 Z" fill="#4B96C8" stroke="#2D6E99" stroke-width="2.5" stroke-linejoin="round"/><circle cx="48" cy="31" r="3" fill="#23323E"/><path d="M34 27 Q38 35 34 43 M42 26 Q45 34 42 42" fill="none" stroke="#B6E1F8" stroke-width="2.5" stroke-linecap="round"/></g>'
    },
    {
      id: 'can', name: '猫罐头', tag: '肚子 +30', gain: { food: 30, mood: 10 },
      say: '哇！顶级猫罐头！',
      svg: '<rect x="14" y="24" width="44" height="32" rx="8" fill="#E86A78" stroke="#B84252" stroke-width="2.5"/><ellipse cx="36" cy="24" rx="22" ry="7" fill="#E8EDF2" stroke="#9AA8B6" stroke-width="2.5"/><path d="M24 23 Q36 18 48 23" fill="none" stroke="#9AA8B6" stroke-width="2.5"/><rect x="18" y="34" width="36" height="14" rx="4" fill="#FFF4E0"/><path d="M28 41 Q36 35 44 41 Q36 47 28 41Z" fill="#5BA8D8"/>'
    },
    {
      id: 'shrimp', name: '鲜虾仁', tag: '肚子 +22', gain: { food: 22, mood: 12 },
      say: 'Q弹大虾，好好吃！',
      svg: '<path d="M48 24 C32 14 14 24 18 42 C22 54 38 56 46 46 C40 44 34 42 36 34 C38 28 46 30 52 28 Z" fill="#FF845B" stroke="#C95230" stroke-width="2.5" stroke-linejoin="round"/><path d="M48 24 L58 18 M50 27 L60 26" stroke="#C95230" stroke-width="2.5" stroke-linecap="round"/><path d="M25 28 Q30 33 27 39 M21 36 Q28 40 27 46" fill="none" stroke="#FFD6C4" stroke-width="2.5" stroke-linecap="round"/>'
    },
    {
      id: 'milk', name: '温牛奶', tag: '精神 +12', gain: { food: 18, mood: 6, energy: 12 },
      say: '咕咚咕咚，真暖和～',
      svg: '<path d="M18 16 H52 L48 58 H22 Z" fill="#FFFFFF" stroke="#8FAAC0" stroke-width="2.8" stroke-linejoin="round"/><path d="M20 26 H50" stroke="#CFE6F7" stroke-width="10"/><path d="M51 24 Q64 28 50 46" fill="none" stroke="#8FAAC0" stroke-width="4" stroke-linecap="round"/>'
    },
    {
      id: 'cake', name: '草莓蛋糕', tag: '开心 +25', gain: { food: 10, mood: 25 },
      say: '甜甜的蛋糕太棒啦！',
      svg: '<path d="M14 56 V32 Q14 20 28 20 H48 Q58 20 58 32 V56 Z" fill="#F8E4C0" stroke="#C99B58" stroke-width="2.4"/><path d="M14 33 Q22 39 30 33 Q38 39 46 33 Q52 38 58 33 V26 Q58 18 46 18 H26 Q14 18 14 26 Z" fill="#FFF6F0"/><path d="M15 44 H57" stroke="#E85A70" stroke-width="6"/><circle cx="36" cy="14" r="8" fill="#E4444C"/><path d="M36 7 Q38 1 44 1" stroke="#4D7E3A" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    },
    {
      id: 'icecream', name: '冰淇淋', tag: '开心 +22', gain: { food: 8, mood: 22 },
      say: '冰冰凉凉好开心！',
      svg: '<path d="M24 58 L36 28 L48 58 Z" fill="#E8BA7E" stroke="#BC8A4A" stroke-width="2.4" stroke-linejoin="round"/><circle cx="36" cy="24" r="15" fill="#FF9EC4"/><circle cx="26" cy="18" r="10" fill="#9AE3F5"/><circle cx="46" cy="19" r="9" fill="#FFE07A"/>'
    },
    {
      id: 'banana', name: '小香蕉', tag: '精神 +18', gain: { food: 12, energy: 18, mood: 6 },
      say: '能量满满啦！',
      svg: '<path d="M22 20 Q12 42 22 56 Q38 60 50 44 Q56 26 42 14 Q34 12 22 20Z" fill="#FAD43C" stroke="#C99F14" stroke-width="2.5"/><path d="M25 22 Q29 38 35 50" fill="none" stroke="#FFE98A" stroke-width="3" stroke-linecap="round"/><ellipse cx="42" cy="14" rx="6" ry="3.5" fill="#6E4A1F"/>'
    },
    {
      id: 'cookie', name: '鱼形饼干', tag: '肚子 +16', gain: { food: 16, mood: 10 },
      say: '咔嚓咔嚓真酥脆！',
      svg: '<circle cx="36" cy="36" r="22" fill="#E6B262" stroke="#B68032" stroke-width="2.6"/><circle cx="27" cy="28" r="3.4" fill="#6B3E1E"/><circle cx="44" cy="30" r="3" fill="#6B3E1E"/><circle cx="32" cy="44" r="3.2" fill="#6B3E1E"/><circle cx="45" cy="43" r="2.6" fill="#6B3E1E"/>'
    }
  ];

  /* 所有装扮均精准校准到 0 0 600 800 猫咪画布坐标系：
     头顶中心 (300, 148)，左耳 (168, 128)，右耳 (432, 128)，
     左眼 (234, 294)，右眼 (366, 294)，脖子 (300, 444) */
  var ITEMS = [
    {
      id: 'crown', slot: 'hat', name: '小皇冠', vb: '205 56 190 112',
      svg: '<g><path d="M224 156 L218 92 L262 122 L300 72 L338 122 L382 92 L376 156 Q300 168 224 156 Z" fill="#F8C838" stroke="#C48F12" stroke-width="5" stroke-linejoin="round"/><circle cx="300" cy="122" r="10" fill="#E84F68"/><circle cx="256" cy="134" r="7" fill="#4BA0E8"/><circle cx="344" cy="134" r="7" fill="#4BA0E8"/><circle cx="300" cy="70" r="7" fill="#FFE680"/></g>'
    },
    {
      id: 'party', slot: 'hat', name: '生日帽', vb: '215 18 170 156',
      svg: '<g transform="rotate(-5 300 148)"><path d="M300 32 L236 152 Q300 172 364 152 Z" fill="#FF7C94" stroke="#D14B66" stroke-width="4" stroke-linejoin="round"/><path d="M276 80 L324 80 L338 106 L262 106 Z" fill="#FFD452"/><ellipse cx="300" cy="154" rx="66" ry="12" fill="#5BC8C0"/><circle cx="300" cy="30" r="14" fill="#FFD452"/></g>'
    },
    {
      id: 'straw', slot: 'hat', name: '太阳草帽', vb: '140 58 320 118',
      svg: '<g><ellipse cx="300" cy="152" rx="146" ry="26" fill="#E8C678" stroke="#BA923E" stroke-width="4"/><path d="M224 148 Q228 74 300 74 Q372 74 376 148 Z" fill="#F4D996" stroke="#BA923E" stroke-width="4"/><path d="M226 128 Q300 142 374 128 L376 144 Q300 158 224 144 Z" fill="#E85A70"/></g>'
    },
    {
      id: 'cap', slot: 'hat', name: '棒球帽', vb: '170 64 260 110',
      svg: '<g><path d="M210 152 Q212 78 300 76 Q388 78 390 152 Z" fill="#4A94E0" stroke="#2864A8" stroke-width="4"/><ellipse cx="316" cy="152" rx="108" ry="18" fill="#3278C4" stroke="#245896" stroke-width="3"/><circle cx="300" cy="76" r="8" fill="#FFD452"/></g>'
    },
    {
      id: 'chef', slot: 'hat', name: '小厨师帽', vb: '190 22 220 146',
      svg: '<g><path d="M226 144 C194 114 210 66 254 70 C266 36 334 36 346 70 C390 66 406 114 374 144 Z" fill="#FFFFFF" stroke="#CFD8E3" stroke-width="4"/><rect x="234" y="132" width="132" height="28" rx="8" fill="#F4F7FB" stroke="#CFD8E3" stroke-width="4"/><path d="M266 134 V158 M300 134 V158 M334 134 V158" stroke="#DDE4EE" stroke-width="3"/></g>'
    },
    {
      id: 'round', slot: 'face', name: '学霸眼镜', vb: '148 242 304 104',
      svg: '<g fill="rgba(255,255,255,.22)" stroke="#3D261A" stroke-width="7"><circle cx="234" cy="294" r="46"/><circle cx="366" cy="294" r="46"/></g><path d="M280 292 Q300 278 320 292 M188 288 L158 280 M412 288 L442 280" fill="none" stroke="#3D261A" stroke-width="7" stroke-linecap="round"/>'
    },
    {
      id: 'shades', slot: 'face', name: '酷炫墨镜', vb: '148 244 304 102',
      svg: '<g><path d="M180 264 H284 Q288 334 232 336 Q178 334 180 264 Z M316 264 H420 Q422 334 368 336 Q312 334 316 264 Z" fill="#1C1E2B" stroke="#0C0D14" stroke-width="5"/><path d="M284 276 H316 M180 272 L152 264 M420 272 L448 264" stroke="#1C1E2B" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M198 284 L224 284 M334 284 L360 284" stroke="#FFFFFF" opacity=".55" stroke-width="6" stroke-linecap="round"/></g>'
    },
    {
      id: 'hearts', slot: 'face', name: '爱心眼镜', vb: '148 242 304 108',
      svg: '<g fill="rgba(255,150,185,.28)" stroke="#E85072" stroke-width="6" stroke-linejoin="round"><path d="M234 274 C216 248 182 256 184 288 C186 314 214 330 234 342 C254 330 282 314 284 288 C286 256 252 248 234 274 Z"/><path d="M366 274 C348 248 314 256 316 288 C318 314 346 330 366 342 C386 330 414 314 416 288 C418 256 384 248 366 274 Z"/></g><path d="M284 288 H316" stroke="#E85072" stroke-width="6" stroke-linecap="round"/>'
    },
    {
      id: 'flower', slot: 'ear', name: '耳边小花', vb: '118 96 92 92',
      svg: '<g transform="translate(164 142)"><g fill="#FF92B2" stroke="#E4658C" stroke-width="2.5"><circle cx="0" cy="-20" r="15"/><circle cx="19" cy="-6" r="15"/><circle cx="12" cy="16" r="15"/><circle cx="-12" cy="16" r="15"/><circle cx="-19" cy="-6" r="15"/></g><circle r="12" fill="#FFD858" stroke="#E5A820" stroke-width="2.5"/></g>'
    },
    {
      id: 'bow', slot: 'ear', name: '蝴蝶结', vb: '372 94 114 90',
      svg: '<g transform="translate(428 138) rotate(22)"><path d="M0 0 L-44 -24 L-44 24 Z M0 0 L44 -24 L44 24 Z" fill="#64BCEE" stroke="#3688C2" stroke-width="4" stroke-linejoin="round"/><circle r="12" fill="#3688C2"/></g>'
    },
    {
      id: 'bell', slot: 'neck', name: '铃铛项圈', vb: '198 408 204 88',
      svg: '<g><path d="M214 422 Q300 462 386 422 L382 444 Q300 484 218 444 Z" fill="#E84B60" stroke="#B63044" stroke-width="3.5"/><circle cx="300" cy="466" r="18" fill="#FFD240" stroke="#C89412" stroke-width="4"/><path d="M286 468 H314" stroke="#C89412" stroke-width="3.5"/><circle cx="300" cy="474" r="4" fill="#9A6C08"/></g>'
    },
    {
      id: 'bowtie', slot: 'neck', name: '红领结', vb: '220 412 160 76',
      svg: '<g transform="translate(0 8)"><path d="M300 442 L242 414 L242 470 Z M300 442 L358 414 L358 470 Z" fill="#E84E68" stroke="#B43048" stroke-width="4" stroke-linejoin="round"/><circle cx="300" cy="442" r="14" fill="#C4344E"/></g>'
    },
    {
      id: 'scarf', slot: 'neck', name: '暖冬围巾', vb: '190 406 234 156',
      svg: '<g><path d="M206 422 Q300 468 394 422 L388 456 Q300 502 212 456 Z" fill="#E84E68" stroke="#B6324A" stroke-width="3.5"/><path d="M342 464 L384 456 L402 544 L356 550 Z" fill="#E84E68" stroke="#B6324A" stroke-width="3.5" stroke-linejoin="round"/><path d="M350 494 L390 488 M354 518 L396 512" stroke="#FFF2D6" stroke-width="7" stroke-linecap="round"/></g>'
    }
  ];

  var GAMES = [
    { id: 'fish', name: '接小鱼', tag: '拖动小猫接鱼', icon: '<path d="M16 34 Q32 14 52 28 Q58 32 52 36 Q32 50 16 34Z" fill="#5BA8D8" stroke="#2D6E99" stroke-width="3"/><path d="M16 34 L6 24 L9 34 L6 44Z" fill="#4B96C8" stroke="#2D6E99" stroke-width="2.5"/><circle cx="44" cy="30" r="3" fill="#23323E"/>' },
    { id: 'bubble', name: '戳泡泡', tag: '点破彩色泡', icon: '<circle cx="26" cy="38" r="20" fill="#9FD8F2" fill-opacity=".75" stroke="#fff" stroke-width="3"/><circle cx="46" cy="18" r="11" fill="#F6B7D2" fill-opacity=".8" stroke="#fff" stroke-width="3"/><path d="M16 32 q3 -9 11 -10" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>' },
    { id: 'bath', name: '泡泡洗澡', tag: '搓泡冲水吹干', icon: '<path d="M32 6 Q46 26 46 38 A14 14 0 0 1 18 38 Q18 26 32 6Z" fill="#7CC4EE" stroke="#4A9AC8" stroke-width="3"/><circle cx="50" cy="16" r="7" fill="#fff" stroke="#BFDCEC" stroke-width="2"/><circle cx="12" cy="20" r="5" fill="#fff" stroke="#BFDCEC" stroke-width="2"/>' },
    { id: 'piano', name: '小钢琴', tag: '儿歌跟弹', icon: '<rect x="6" y="14" width="52" height="40" rx="7" fill="#fff" stroke="#9AB3C8" stroke-width="3"/><path d="M19 14v40M32 14v40M45 14v40" stroke="#9AB3C8" stroke-width="3"/><rect x="15" y="14" width="9" height="24" rx="2" fill="#3B2418"/><rect x="40" y="14" width="9" height="24" rx="2" fill="#3B2418"/>' },
    { id: 'cups', name: '找罐头', tag: '猜猜藏哪啦', icon: '<path d="M6 22H26L29 52H3Z" fill="#E4566B"/><path d="M38 22H58L61 52H35Z" fill="#8A63C8"/><rect x="21" y="32" width="22" height="22" rx="5" fill="#F2B838"/><ellipse cx="32" cy="32" rx="11" ry="3.5" fill="#E8EDF2"/>' },
    { id: 'count', name: '数小鱼', tag: '数一数选数字', icon: '<circle cx="18" cy="40" r="11" fill="#5BA8D8"/><circle cx="34" cy="24" r="11" fill="#FF845B"/><circle cx="48" cy="42" r="11" fill="#F2C230"/><text x="32" y="45" text-anchor="middle" font-size="16" fill="#fff" font-weight="700">123</text>' },
    { id: 'draw', name: '画画合影', tag: '涂鸦存相册', icon: '<path d="M12 50 L16 36 L42 10 L52 20 L26 46Z" fill="#F2C230" stroke="#C99A17" stroke-width="3" stroke-linejoin="round"/><path d="M40 12 L50 22" stroke="#E4566B" stroke-width="6"/><path d="M6 58 Q18 50 30 58 T56 58" fill="none" stroke="#3E86D8" stroke-width="4" stroke-linecap="round"/>' },
    { id: 'peek', name: '躲猫猫', tag: '找小猫喵', icon: '<circle cx="32" cy="34" r="22" fill="#E89A54"/><circle cx="22" cy="34" r="10" fill="#FFF3E0" stroke="#C48040" stroke-width="2.5"/><circle cx="42" cy="34" r="10" fill="#FFF3E0" stroke="#C48040" stroke-width="2.5"/><path d="M16 14 L22 24 L10 24Z M48 14 L54 24 L42 24Z" fill="#E89A54"/>' },
    { id: 'dance', name: '跳舞派对', tag: '一起扭一扭', icon: '<circle cx="32" cy="18" r="10" fill="#F080A8"/><path d="M18 46 Q32 28 46 46" fill="none" stroke="#E4566B" stroke-width="5" stroke-linecap="round"/><text x="48" y="24" font-size="16" fill="#E4566B">♪</text><text x="10" y="26" font-size="14" fill="#4B9CE4">♫</text>' }
  ];

  /* 儿歌简谱（0..6 对应 Do..Si） */
  var SONGS = [
    { id: 'star', name: '小星星', seq: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0] },
    { id: 'tiger', name: '两只老虎', seq: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4] },
    { id: 'bee', name: '小蜜蜂', seq: [4, 2, 2, 3, 1, 1, 0, 1, 2, 3, 4, 4, 4] }
  ];

  /* 星星贴纸图鉴（给孩子正向成就激励） */
  var STICKERS = [
    { id: 'first_talk', emoji: '🎤', name: '小小话痨', desc: '让小猫学说 1 次话' },
    { id: 'pet_lover', emoji: '💖', name: '撸猫达人', desc: '抚摸或互动 10 次' },
    { id: 'foodie', emoji: '🐟', name: '干饭小猫', desc: '喂小猫吃 3 次东西' },
    { id: 'clean_cat', emoji: '🫧', name: '香喷喷', desc: '给小猫洗完 1 次澡' },
    { id: 'fashion', emoji: '👑', name: '时尚萌主', desc: '给小猫穿戴装扮' },
    { id: 'cat_gang', emoji: '🐾', name: '猫咪一家', desc: '在衣柜切换过 3 只猫' },
    { id: 'musician', emoji: '🎹', name: '小小钢琴家', desc: '弹奏完一首儿歌或跟弹' },
    { id: 'artist', emoji: '🎨', name: '大画家', desc: '画画并保存或涂鸦' },
    { id: 'star_30', emoji: '🌟', name: '星星收集者', desc: '累计获得 30 颗星星' },
    { id: 'star_80', emoji: '🏆', name: '超级铲屎官', desc: '累计获得 80 颗星星' }
  ];

  return {
    CATS: CATS,
    SCENES: SCENES,
    VOICE_MODES: VOICE_MODES,
    FOODS: FOODS,
    ITEMS: ITEMS,
    GAMES: GAMES,
    SONGS: SONGS,
    STICKERS: STICKERS
  };
})();
