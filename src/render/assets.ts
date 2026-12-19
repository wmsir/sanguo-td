import { platformEnv } from '../platform/env';

export type AssetKey =
  | 'map_base'
  | 'map_mountain_valley'
  | 'map_yangtze_river'
  | 'map_frontier_bastion'
  | 'terrain_water'
  | 'terrain_oilgrass'
  | 'terrain_highland'
  | 'terrain_mountain'
  | 'terrain_mountain_range'
  | 'terrain_ravine_forest'
  | 'bld_granary'
  | 'bld_foundry'
  | 'bld_barricade'
  | 'bld_arrow_tower'
  | 'bld_barracks'
  | 'bld_trebuchet'
  | 'hero_liubei'
  | 'hero_guanyu'
  | 'hero_zhangfei'
  | 'hero_zhugeliang'
  | 'hero_zhouyu'
  | 'hero_zhaoyun'
  | 'hero_caocao'
  | 'hero_guojia'
  | 'hero_lubu'
  | 'hero_diaochan'
  | 'hero_huangzhong'
  | 'hero_sunshangxiang'
  | 'portrait_liubei'
  | 'portrait_guanyu'
  | 'portrait_zhangfei'
  | 'portrait_zhugeliang'
  | 'portrait_zhouyu'
  | 'portrait_zhaoyun'
  | 'portrait_caocao'
  | 'portrait_guojia'
  | 'portrait_lubu'
  | 'portrait_diaochan'
  | 'portrait_huangzhong'
  | 'portrait_sunshangxiang'
  | 'ally_footman'
  | 'ally_elite'
  | 'ally_cavalry'
  | 'enemy_infantry'
  | 'enemy_archer'
  | 'enemy_cavalry'
  | 'enemy_ram'
  | 'boss_huaxiong'
  | 'boss_xiahoudun'
  | 'boss_caoren'
  | 'boss_caocao_ship';

const ASSET_PATHS: Record<AssetKey, string> = {
  map_base: 'assets/map/battlefield_base.jpg',
  map_mountain_valley: 'assets/map/mountain_valley.jpg',
  map_yangtze_river: 'assets/map/yangtze_river.jpg',
  map_frontier_bastion: 'assets/map/frontier_bastion.jpg',
  terrain_water: 'assets/terrain/water.webp',
  terrain_oilgrass: 'assets/terrain/oilgrass.webp',
  terrain_highland: 'assets/terrain/highland.png',
  terrain_mountain: 'assets/terrain/mountain.png',
  terrain_mountain_range: 'assets/terrain/mountain_range.jpg',
  terrain_ravine_forest: 'assets/terrain/ravine_forest.jpg',
  bld_granary: 'assets/buildings/granary.png',
  bld_foundry: 'assets/buildings/foundry.png',
  bld_barricade: 'assets/buildings/barricade.png',
  bld_arrow_tower: 'assets/buildings/arrow_tower.png',
  bld_barracks: 'assets/buildings/barracks.png',
  bld_trebuchet: 'assets/buildings/trebuchet.png',
  hero_liubei: 'assets/heroes/liubei.png',
  hero_guanyu: 'assets/heroes/guanyu.png',
  hero_zhangfei: 'assets/heroes/zhangfei.png',
  hero_zhugeliang: 'assets/heroes/zhugeliang.png',
  hero_zhouyu: 'assets/heroes/zhouyu.png',
  hero_zhaoyun: 'assets/heroes/zhaoyun.png',
  hero_caocao: 'assets/heroes/caocao.png',
  hero_guojia: 'assets/heroes/guojia.png',
  hero_lubu: 'assets/heroes/lubu.png',
  hero_diaochan: 'assets/heroes/diaochan.png',
  hero_huangzhong: 'assets/heroes/huangzhong.png',
  hero_sunshangxiang: 'assets/heroes/sunshangxiang.png',
  portrait_liubei: 'assets/portraits/liubei.png',
  portrait_guanyu: 'assets/portraits/guanyu.png',
  portrait_zhangfei: 'assets/portraits/zhangfei.png',
  portrait_zhugeliang: 'assets/portraits/zhugeliang.png',
  portrait_zhouyu: 'assets/portraits/zhouyu.png',
  portrait_zhaoyun: 'assets/portraits/zhaoyun.png',
  portrait_caocao: 'assets/portraits/caocao.png',
  portrait_guojia: 'assets/portraits/guojia.png',
  portrait_lubu: 'assets/portraits/lubu.png',
  portrait_diaochan: 'assets/portraits/diaochan.png',
  portrait_huangzhong: 'assets/portraits/huangzhong.png',
  portrait_sunshangxiang: 'assets/portraits/sunshangxiang.png',
  ally_footman: 'assets/units/ally_footman.png',
  ally_elite: 'assets/units/ally_elite.png',
  ally_cavalry: 'assets/units/ally_cavalry.png',
  enemy_infantry: 'assets/units/enemy_infantry.png',
  enemy_archer: 'assets/units/enemy_archer.png',
  enemy_cavalry: 'assets/units/enemy_cavalry.png',
  enemy_ram: 'assets/units/enemy_ram.png',
  boss_huaxiong: 'assets/bosses/boss_huaxiong.png',
  boss_xiahoudun: 'assets/bosses/boss_xiahoudun.png',
  boss_caoren: 'assets/bosses/boss_caoren.png',
  boss_caocao_ship: 'assets/bosses/boss_caocao_ship.png'
};

/**
 * Core 5-lane defense asset whitelist bundled into the WeChat MiniGame main package (<= 4MB).
 * Excludes portraits, high-bitrate voices, and 2D RTS continent textures (deferred to subpackages).
 */
export const CORE_WX_ASSET_KEYS: readonly AssetKey[] = [
  'map_base',
  'map_mountain_valley',
  'map_yangtze_river',
  'terrain_water',
  'terrain_oilgrass',
  'terrain_highland',
  'terrain_mountain',
  'bld_granary',
  'bld_foundry',
  'bld_barricade',
  'bld_arrow_tower',
  'bld_barracks',
  'bld_trebuchet',
  'hero_liubei',
  'hero_guanyu',
  'hero_zhangfei',
  'hero_zhugeliang',
  'hero_zhouyu',
  'hero_zhaoyun',
  'hero_caocao',
  'hero_guojia',
  'hero_lubu',
  'hero_diaochan',
  'hero_huangzhong',
  'hero_sunshangxiang',
  'ally_footman',
  'ally_elite',
  'ally_cavalry',
  'enemy_infantry',
  'enemy_archer',
  'enemy_cavalry',
  'enemy_ram',
  'boss_huaxiong',
  'boss_xiahoudun',
  'boss_caoren',
  'boss_caocao_ship'
] as const;

class AssetRegistry {
  private images = new Map<AssetKey, HTMLImageElement>();
  private loadedKeys = new Set<AssetKey>();
  private loadedCount = 0;
  private totalCount = 0;

  preloadAll(onlyKeys?: readonly AssetKey[]): void {
    const base = platformEnv.assetBasePath;
    const keys: AssetKey[] = onlyKeys
      ? [...onlyKeys]
      : (Object.keys(ASSET_PATHS) as AssetKey[]);
    this.totalCount = keys.length;

    for (const key of keys) {
      const relPath = ASSET_PATHS[key];
      if (!relPath || this.images.has(key)) continue;
      const img = platformEnv.canvas.createImage();
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (ok) this.loadedKeys.add(key);
        this.loadedCount++;
      };
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = `${base}${relPath}`;
      this.images.set(key, img);
    }
  }

  get(key: AssetKey): HTMLImageElement | null {
    const img = this.images.get(key);
    if (!img) return null;
    const w = img.naturalWidth || img.width || 0;
    if ((this.loadedKeys.has(key) || img.complete) && w > 0) {
      return img;
    }
    return null;
  }

  getProgress(): number {
    return this.totalCount === 0 ? 1 : Math.min(1, this.loadedCount / this.totalCount);
  }
}

export const assets = new AssetRegistry();
