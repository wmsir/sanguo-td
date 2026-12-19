import type { HeroId } from '../types';

export interface HeroVoiceDef {
  heroId: HeroId;
  line: string;
  /** Optional extra authentic classical Three Kingdoms battle lines rotated on repeated triggers */
  altLines?: string[];
  /** Relative asset path under public/ (join with import.meta.env.BASE_URL for GH Pages / Tauri / Capacitor) */
  file: string;
  archetype: string;
}

export const HERO_VOICES: Record<HeroId, HeroVoiceDef> = {
  liubei: {
    heroId: 'liubei',
    line: '汉室未兴，备岂敢忘！诸君随我共扶苍生！',
    altLines: [
      '唯贤唯德，能服于人！众将同心，何惧强敌！',
      '民为邦本，守土安民，双股剑出不负苍生！'
    ],
    file: 'assets/voices/liubei.mp3',
    archetype: '温厚仁主'
  },
  guanyu: {
    heroId: 'guanyu',
    line: '插标卖首尔！看我青龙偃月，一刀斩将！',
    altLines: [
      '玉可碎而不可改其白，青龙所向，披靡千军！',
      '酒且斟下，某去便来！谁敢挡我关云长一刀！'
    ],
    file: 'assets/voices/guanyu.mp3',
    archetype: '威震华夏'
  },
  zhangfei: {
    heroId: 'zhangfei',
    line: '燕人张翼德在此！谁敢与我决一死战！',
    altLines: [
      '战又不战，退又不退，却是何故？吃俺一矛！',
      '长坂桥头一声喝，百万曹军不敢近前！'
    ],
    file: 'assets/voices/zhangfei.mp3',
    archetype: '雷霆悍将'
  },
  zhugeliang: {
    heroId: 'zhugeliang',
    line: '运筹帷幄之中，决胜千里之外。万事俱备，只欠东风！',
    altLines: [
      '羽扇轻摇，八阵已成，敌军尽入彀中矣。',
      '鞠躬尽瘁，死而后已，且观此阵破敌千里！'
    ],
    file: 'assets/voices/zhugeliang.mp3',
    archetype: '儒雅军师'
  },
  zhouyu: {
    heroId: 'zhouyu',
    line: '谈笑间，樯橹灰飞烟灭！放火烧船！',
    altLines: [
      '曲有误，周郎顾；阵有隙，烈焰焚天！',
      '江东水师威震大江，尔等岂敢犯我南岸！'
    ],
    file: 'assets/voices/zhouyu.mp3',
    archetype: '风流都督'
  },
  zhaoyun: {
    heroId: 'zhaoyun',
    line: '吾乃常山赵子龙也！枪出如龙，七进七出！',
    altLines: [
      '子龙一身都是胆！银枪破阵，片甲不留！',
      '主公莫忧，纵有千军万马，云亦来去自如！'
    ],
    file: 'assets/voices/zhaoyun.mp3',
    archetype: '英武常山'
  },
  caocao: {
    heroId: 'caocao',
    line: '宁教我负天下人，休教天下人负我！大军压境！',
    altLines: [
      '对酒当歌，人生几何！今日且看孤横扫中原！',
      '老骥伏枥，志在千里，天下英雄唯使君与孤耳！'
    ],
    file: 'assets/voices/caocao.mp3',
    archetype: '乱世霸主'
  },
  guojia: {
    heroId: 'guojia',
    line: '兵贵神速，奇谋定天！胜败之数，嘉已了然于胸。',
    altLines: [
      '十胜十败，早有定论，此战不过顺水推舟。',
      '遗计定辽东，雷霆落奇兵，诸君请看妙算！'
    ],
    file: 'assets/voices/guojia.mp3',
    archetype: '清冷鬼才'
  },
  lubu: {
    heroId: 'lubu',
    line: '马中赤兔，人中吕布！画戟所指，天下无双！',
    altLines: [
      '虎牢关前，何人敢与温侯大战三百回合！',
      '方天画戟饮血之时，便是尔等溃败之刻！'
    ],
    file: 'assets/voices/lubu.mp3',
    archetype: '无双战神'
  },
  diaochan: {
    heroId: 'diaochan',
    line: '轻袖舞东风，红颜亦能倾城乱世。将军，可愿为妾留步？',
    altLines: [
      '连环巧计藏花影，一曲清歌乱敌心。',
      '月华微敛，彩带惊鸿，乱世棋局自有妾身一子！'
    ],
    file: 'assets/voices/diaochan.mp3',
    archetype: '闭月倾城'
  },
  huangzhong: {
    heroId: 'huangzhong',
    line: '莫道老夫年迈！宝雕弓满，百步穿杨！',
    altLines: [
      '定军山前显神威，弓开如满月，箭去似流星！',
      '老夫尚能拉三石强弓，岂容尔辈轻视！'
    ],
    file: 'assets/voices/huangzhong.mp3',
    archetype: '苍劲老将'
  },
  sunshangxiang: {
    heroId: 'sunshangxiang',
    line: '谁言女子不如男？江东枭姬在此，看箭！',
    altLines: [
      '弓腰姬箭无虚发，且尝尝江东连环奇袭！',
      '闺阁岂能困蛟龙？披甲上阵，照样破敌立功！'
    ],
    file: 'assets/voices/sunshangxiang.mp3',
    archetype: '飒爽巾帼'
  }
};

export const HERO_VOICE_LIST: HeroVoiceDef[] = Object.values(HERO_VOICES);
