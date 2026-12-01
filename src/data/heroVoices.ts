import type { HeroId } from '../types';

export interface HeroVoiceDef {
  heroId: HeroId;
  line: string;
  /** Relative asset path under public/ (join with import.meta.env.BASE_URL for GH Pages / Tauri / Capacitor) */
  file: string;
  archetype: string;
}

export const HERO_VOICES: Record<HeroId, HeroVoiceDef> = {
  liubei: {
    heroId: 'liubei',
    line: '汉室未兴，备岂敢忘！诸君随我共扶苍生！',
    file: 'assets/voices/liubei.mp3',
    archetype: '温厚仁主'
  },
  guanyu: {
    heroId: 'guanyu',
    line: '插标卖首尔！看我青龙偃月，一刀斩将！',
    file: 'assets/voices/guanyu.mp3',
    archetype: '威震华夏'
  },
  zhangfei: {
    heroId: 'zhangfei',
    line: '燕人张翼德在此！谁敢与我决一死战！',
    file: 'assets/voices/zhangfei.mp3',
    archetype: '雷霆悍将'
  },
  zhugeliang: {
    heroId: 'zhugeliang',
    line: '运筹帷幄之中，决胜千里之外。万事俱备，只欠东风！',
    file: 'assets/voices/zhugeliang.mp3',
    archetype: '儒雅军师'
  },
  zhouyu: {
    heroId: 'zhouyu',
    line: '谈笑间，樯橹灰飞烟灭！放火烧船！',
    file: 'assets/voices/zhouyu.mp3',
    archetype: '风流都督'
  },
  zhaoyun: {
    heroId: 'zhaoyun',
    line: '吾乃常山赵子龙也！枪出如龙，七进七出！',
    file: 'assets/voices/zhaoyun.mp3',
    archetype: '英武常山'
  },
  caocao: {
    heroId: 'caocao',
    line: '宁教我负天下人，休教天下人负我！大军压境！',
    file: 'assets/voices/caocao.mp3',
    archetype: '乱世霸主'
  },
  guojia: {
    heroId: 'guojia',
    line: '兵贵神速，奇谋定天！胜败之数，嘉已了然于胸。',
    file: 'assets/voices/guojia.mp3',
    archetype: '清冷鬼才'
  },
  lubu: {
    heroId: 'lubu',
    line: '马中赤兔，人中吕布！画戟所指，天下无双！',
    file: 'assets/voices/lubu.mp3',
    archetype: '无双战神'
  },
  diaochan: {
    heroId: 'diaochan',
    line: '轻袖舞东风，红颜亦能倾城乱世。将军，可愿为妾留步？',
    file: 'assets/voices/diaochan.mp3',
    archetype: '闭月倾城'
  },
  huangzhong: {
    heroId: 'huangzhong',
    line: '莫道老夫年迈！宝雕弓满，百步穿杨！',
    file: 'assets/voices/huangzhong.mp3',
    archetype: '苍劲老将'
  },
  sunshangxiang: {
    heroId: 'sunshangxiang',
    line: '谁言女子不如男？江东枭姬在此，看箭！',
    file: 'assets/voices/sunshangxiang.mp3',
    archetype: '飒爽巾帼'
  }
};

export const HERO_VOICE_LIST: HeroVoiceDef[] = Object.values(HERO_VOICES);
