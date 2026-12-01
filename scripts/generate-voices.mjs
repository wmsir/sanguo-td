import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'voices');

function resolveEdgeTts() {
  const candidates = [
    'C:\\Users\\Administrator\\.local\\bin\\edge-tts.exe',
    path.join(os.homedir(), '.local', 'bin', 'edge-tts.exe'),
    path.join(os.homedir(), '.local', 'bin', 'edge-tts'),
    'edge-tts'
  ];
  for (const c of candidates) {
    if (c === 'edge-tts' || fs.existsSync(c)) return c;
  }
  return 'edge-tts';
}

const EDGE_TTS_BIN = resolveEdgeTts();

const VOICE_RECIPES = [
  {
    heroId: 'liubei',
    name: '刘备',
    line: '汉室未兴，备岂敢忘！诸君随我共扶苍生！',
    voice: 'zh-CN-YunyangNeural',
    rate: '-4%',
    pitch: '-2Hz',
    fx: 'equalizer=f=220:t=q:w=1.2:g=2'
  },
  {
    heroId: 'guanyu',
    name: '关羽',
    line: '插标卖首尔！看我青龙偃月，一刀斩将！',
    voice: 'zh-CN-YunjianNeural',
    rate: '-6%',
    pitch: '-10Hz',
    fx: 'equalizer=f=140:t=q:w=1.1:g=3,equalizer=f=2800:t=q:w=1.4:g=2'
  },
  {
    heroId: 'zhangfei',
    name: '张飞',
    line: '燕人张翼德在此！谁敢与我决一死战！',
    voice: 'zh-CN-YunjianNeural',
    rate: '+6%',
    pitch: '-14Hz',
    fx: 'equalizer=f=125:t=q:w=1.0:g=4,acompressor=threshold=-16dB:ratio=4:attack=8:release=90:makeup=2'
  },
  {
    heroId: 'zhugeliang',
    name: '诸葛亮',
    line: '运筹帷幄之中，决胜千里之外。万事俱备，只欠东风！',
    voice: 'zh-CN-YunyangNeural',
    rate: '-8%',
    pitch: '+2Hz',
    fx: 'equalizer=f=3200:t=q:w=1.4:g=2,apad=pad_dur=0.14,aecho=0.8:0.88:35:0.12'
  },
  {
    heroId: 'zhouyu',
    name: '周瑜',
    line: '谈笑间，樯橹灰飞烟灭！放火烧船！',
    voice: 'zh-CN-YunxiNeural',
    rate: '+2%',
    pitch: '-3Hz',
    fx: 'equalizer=f=2600:t=q:w=1.4:g=2'
  },
  {
    heroId: 'zhaoyun',
    name: '赵云',
    line: '吾乃常山赵子龙也！枪出如龙，七进七出！',
    voice: 'zh-CN-YunxiNeural',
    rate: '+5%',
    pitch: '-5Hz',
    fx: 'equalizer=f=3000:t=q:w=1.3:g=2.5'
  },
  {
    heroId: 'caocao',
    name: '曹操',
    line: '宁教我负天下人，休教天下人负我！大军压境！',
    voice: 'zh-CN-YunyangNeural',
    rate: '-5%',
    pitch: '-9Hz',
    fx: 'equalizer=f=160:t=q:w=1.1:g=3'
  },
  {
    heroId: 'guojia',
    name: '郭嘉',
    line: '兵贵神速，奇谋定天！胜败之数，嘉已了然于胸。',
    voice: 'zh-TW-YunJheNeural',
    rate: '+0%',
    pitch: '-2Hz',
    fallbackVoice: 'zh-CN-YunxiNeural',
    fallbackRate: '-3%',
    fallbackPitch: '+3Hz',
    fx: 'equalizer=f=3500:t=q:w=1.4:g=2,highpass=f=105'
  },
  {
    heroId: 'lubu',
    name: '吕布',
    line: '马中赤兔，人中吕布！画戟所指，天下无双！',
    voice: 'zh-CN-YunjianNeural',
    rate: '+4%',
    pitch: '-12Hz',
    fx: 'equalizer=f=135:t=q:w=1.0:g=3.5,apad=pad_dur=0.16,aecho=0.8:0.86:42:0.16'
  },
  {
    heroId: 'diaochan',
    name: '貂蝉',
    line: '轻袖舞东风，红颜亦能倾城乱世。将军，可愿为妾留步？',
    voice: 'zh-CN-XiaoxiaoNeural',
    rate: '-1%',
    pitch: '+3Hz',
    fx: 'equalizer=f=240:t=q:w=1.3:g=1.5,equalizer=f=4200:t=q:w=1.5:g=1.5,apad=pad_dur=0.10,aecho=0.8:0.88:38:0.14'
  },
  {
    heroId: 'huangzhong',
    name: '黄忠',
    line: '莫道老夫年迈！宝雕弓满，百步穿杨！',
    voice: 'zh-CN-YunyangNeural',
    rate: '-10%',
    pitch: '-13Hz',
    fx: 'equalizer=f=150:t=q:w=1.1:g=3.5'
  },
  {
    heroId: 'sunshangxiang',
    name: '孙尚香',
    line: '谁言女子不如男？江东枭姬在此，看箭！',
    voice: 'zh-CN-XiaoyiNeural',
    rate: '+6%',
    pitch: '+2Hz',
    fx: 'equalizer=f=3400:t=q:w=1.4:g=2'
  }
];

async function synthesizeEdgeTts(voice, rate, pitch, line, rawPath) {
  const args = [
    `--voice=${voice}`,
    `--rate=${rate}`,
    `--pitch=${pitch}`,
    `--text=${line}`,
    `--write-media=${rawPath}`
  ];
  await execFileAsync(EDGE_TTS_BIN, args, {
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024
  });
}

async function generateOne(recipe, tmpDir) {
  const rawPath = path.join(tmpDir, `${recipe.heroId}_raw.mp3`);
  const outPath = path.join(OUT_DIR, `${recipe.heroId}.mp3`);

  // 1. Synthesize raw voice via edge-tts (with retry + optional fallback voice)
  let usedVoice = recipe.voice;
  try {
    await synthesizeEdgeTts(recipe.voice, recipe.rate, recipe.pitch, recipe.line, rawPath);
  } catch (err) {
    if (recipe.fallbackVoice) {
      usedVoice = recipe.fallbackVoice;
      await synthesizeEdgeTts(
        recipe.fallbackVoice,
        recipe.fallbackRate ?? recipe.rate,
        recipe.fallbackPitch ?? recipe.pitch,
        recipe.line,
        rawPath
      );
    } else {
      // Single transient retry
      await synthesizeEdgeTts(recipe.voice, recipe.rate, recipe.pitch, recipe.line, rawPath);
    }
  }

  // 2. Broadcast-grade mastering via ffmpeg:
  //    highpass -> clean lead/trail silence trim -> character EQ/reverb -> loudnorm -> 24kHz mono 64kbps MP3
  const filterChain = [
    'highpass=f=75',
    'silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB',
    'areverse',
    'silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB',
    'areverse',
    recipe.fx,
    'loudnorm=I=-14:TP=-1.5:LRA=8'
  ].join(',');

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      rawPath,
      '-af',
      filterChain,
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '64k',
      outPath
    ],
    { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
  );

  // 3. Validate with ffprobe
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration,size:stream=codec_name,sample_rate,channels',
      '-of',
      'json',
      outPath
    ],
    { windowsHide: true }
  );

  const info = JSON.parse(stdout);
  const duration = Number(info.format?.duration ?? 0);
  const size = Number(info.format?.size ?? 0);
  const stream = info.streams?.[0] ?? {};

  if (!Number.isFinite(duration) || duration < 1.5 || duration > 5.8) {
    throw new Error(`${recipe.heroId}: duration ${duration.toFixed(2)}s out of [1.5s, 5.8s] range`);
  }
  if (size < 10000 || size > 60000) {
    throw new Error(`${recipe.heroId}: size ${size}B out of expected range`);
  }
  if (stream.codec_name !== 'mp3' || Number(stream.sample_rate) !== 24000 || Number(stream.channels) !== 1) {
    throw new Error(`${recipe.heroId}: unexpected stream format ${JSON.stringify(stream)}`);
  }

  return {
    heroId: recipe.heroId,
    name: recipe.name,
    duration: Number(duration.toFixed(2)),
    sizeKB: Number((size / 1024).toFixed(1)),
    voice: usedVoice
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanguo-voices-'));
  console.log(`🎙 Generating 12 broadcast-mastered Three Kingdoms hero voices using ${EDGE_TTS_BIN}...`);

  try {
    // Run in batches of 4 for fast generation without hammering Edge TTS
    const results = [];
    const batchSize = 4;
    for (let i = 0; i < VOICE_RECIPES.length; i += batchSize) {
      const batch = VOICE_RECIPES.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch.map((r) => generateOne(r, tmpDir)));
      results.push(...batchResults);
    }

    let totalKB = 0;
    for (const r of results) {
      totalKB += r.sizeKB;
      console.log(
        `  ✅ ${r.heroId.padEnd(14)} (${r.name}) — ${r.duration.toFixed(2)}s | ${r.sizeKB.toFixed(1)} KB | ${r.voice}`
      );
    }
    console.log(
      `\n🎉 All ${results.length}/12 hero voice MP3s generated & ffprobe-verified in public/assets/voices/ (total ${totalKB.toFixed(1)} KB)!`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ Voice generation failed:', err);
  process.exit(1);
});
