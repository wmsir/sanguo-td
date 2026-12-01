import { ComboDef } from '../types';

export const COMBO_DEFS: ComboDef[] = [
  {
    id: 'taoyuan',
    name: '桃园结义',
    ultName: '桃园破千军',
    heroes: ['liubei', 'guanyu', 'zhangfei'],
    minCountForMinor: 2,
    minorDesc: '2人同场：三人生命上限+15%',
    passiveDesc: '3人齐聚：三兄弟分摊30%伤害，最大生命+25%',
    ultDesc: '3秒无敌护盾！张飞全屏震慑眩晕，关羽3路青龙横扫，刘备全军回血并召出3名精锐！',
    color: '#e8b931'
  },
  {
    id: 'chibi',
    name: '火烧赤壁',
    ultName: '东风焚赤壁',
    heroes: ['zhugeliang', 'zhouyu'],
    minCountForMinor: 2,
    minorDesc: '风+火【烈焰燎原】伤害+50%',
    passiveDesc: '诸葛亮+周瑜同场：风火反应伤害+50%，火油地块持续时间翻倍',
    ultDesc: '东风狂吹震退敌军并全体挂【风】，三艘烈焰战船贯穿战线，引爆全屏火海并轰击敌营！',
    color: '#ff6a2b'
  },
  {
    id: 'shuiyan',
    name: '水淹七军',
    ultName: '威震华夏·水淹七军',
    heroes: ['guanyu', 'guojia'],
    minCountForMinor: 2,
    minorDesc: '【潮湿】减速增强，【感电】额外+2跳',
    passiveDesc: '关羽+郭嘉同场：水系减速增至45%，感电连锁额外弹跳+2次',
    ultDesc: '江河倒灌全屏击退2格并施加【水】，紧随九天落雷引发全战场感电连锁暴击！',
    color: '#46c7ff'
  },
  {
    id: 'longdan',
    name: '龙胆奇谋',
    ultName: '锦囊七进出',
    heroes: ['zhaoyun', 'zhugeliang'],
    minCountForMinor: 2,
    minorDesc: '赵云暴击+25%且突击移速大幅提升',
    passiveDesc: '赵云+诸葛亮同场：赵云获得25%暴击率与破甲斩杀加成，诸葛亮回怒+25%',
    ultDesc: '八卦雷阵锁定全敌施加【破甲】，赵云化作三道银龙虚影横扫三路直撞敌方大营！',
    color: '#79d8ff'
  },
  {
    id: 'weiwu',
    name: '魏武奇策',
    ultName: '虎豹奔雷',
    heroes: ['caocao', 'guojia'],
    minCountForMinor: 2,
    minorDesc: '全建筑与兵营运转速度+25%',
    passiveDesc: '曹操+郭嘉同场：全部粮仓、工坊、箭塔与兵营运转速度+25%',
    ultDesc: '5路齐出虎豹重骑冲击全阵，携雷云暴击沿途敌军并重锤敌方大营！',
    color: '#c77dff'
  }
];
