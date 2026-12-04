// 17 situations x 4 patterns = 68 American-Comic x Pachinko choreography blueprints (incl. debt_crash).
export const FX_CATALOG = Object.freeze({
  // A. Pre-Reveal Slow-Motion Foreshadowing (after physics settles, before reveal)
  pre_normal: [
    { id: 'pre_norm_1', name: '左→中→右 軽快通過', gimmick: 'pass_bar', motion: 'pass-lr', duration: 520, bgmMode: 'KEEP', sfx: 'SNAP!' },
    { id: 'pre_norm_2', name: '保留・投数色変化', gimmick: 'color_shift', motion: 'pass-rl', duration: 560, bgmMode: 'KEEP', sfx: 'STEP UP!' },
    { id: 'pre_norm_3', name: 'コミックSU1→SU3', gimmick: 'comic_su', motion: 'shutter-slam', duration: 640, bgmMode: 'KEEP', sfx: 'GO! GO! GO!' },
    { id: 'pre_norm_4', name: '小導光板フラッシュ', gimmick: 'illumi_sm', motion: 'pass-lr', duration: 580, bgmMode: 'DUCK', sfx: 'FLASH!' }
  ],
  pre_shigoro: [
    { id: 'pre_shi_1', name: '先バレ赤発光・ポキューン', gimmick: 'sakibare', motion: 'shutter-slam', duration: 920, bgmMode: 'MUTE_CUT', sfx: 'POKYUUN!!' },
    { id: 'pre_shi_2', name: '銀→金 画ブレ予告', gimmick: 'frame_shake', motion: 'drop-tremble', duration: 1050, bgmMode: 'DUCK', sfx: 'CHANCE!!' },
    { id: 'pre_shi_3', name: '左右役物クロス合体', gimmick: 'cross_merge', motion: 'pass-lr', duration: 960, bgmMode: 'KEEP', sfx: 'CLASH!!' },
    { id: 'pre_shi_4', name: '小判群・画面横断予告', gimmick: 'koban_herd', motion: 'pass-rl', duration: 1120, bgmMode: 'KEEP', sfx: 'GOLD RUSH!!' }
  ],
  pre_zorome: [
    { id: 'pre_zoro_1', name: 'レバブル振動前兆', gimmick: 'levaburu', motion: 'drop-tremble', duration: 1180, bgmMode: 'DUCK', sfx: 'VIBE!!' },
    { id: 'pre_zoro_2', name: '下部可動体3段階せり上がり', gimmick: 'rise_su3', motion: 'shutter-slam', duration: 1280, bgmMode: 'DUCK', sfx: 'RISING MAX!!' },
    { id: 'pre_zoro_3', name: '導光板フルイルミ龍神', gimmick: 'illumi_full', motion: 'slow-reveal', duration: 1220, bgmMode: 'MUTE_CUT', sfx: 'ILLUMI!!' },
    { id: 'pre_zoro_4', name: '3段階ズームフリーズ', gimmick: 'zoom_3step', motion: 'kakuhen-zoom', duration: 1320, bgmMode: 'DUCK', sfx: 'LOCK ON!!' }
  ],
  pre_pinzoro: [
    { id: 'pre_pin_1', name: '突発ブラックアウト暗転', gimmick: 'blackout', motion: 'kakuhen-zoom', duration: 680, bgmMode: 'MUTE_CUT', sfx: 'WAIT...' },
    { id: 'pre_pin_2', name: '2秒完全無音フリーズ', gimmick: 'freeze_2s', motion: 'kakuhen-zoom', duration: 2000, bgmMode: 'FREEZE_SILENCE', sfx: 'FREEZE...' },
    { id: 'pre_pin_3', name: 'ハレーション白飛びフリーズ', gimmick: 'halation', motion: 'slow-reveal', duration: 1100, bgmMode: 'MUTE_CUT', sfx: 'SHINING!!' },
    { id: 'pre_pin_4', name: '違和感無音＋エアー告知', gimmick: 'air_blow', motion: 'kakuhen-zoom', duration: 1150, bgmMode: 'MUTE_CUT', sfx: 'AIR!!' }
  ],
  pre_hifumi: [
    { id: 'pre_hifu_1', name: '紫電落雷＋役物ガタつき', gimmick: 'gata_thunder', motion: 'drop-tremble', duration: 960, bgmMode: 'MUTE_CUT', sfx: 'DANGER!!' },
    { id: 'pre_hifu_2', name: '暗赤ノイズ＆減速', gimmick: 'red_noise', motion: 'drop-tremble', duration: 920, bgmMode: 'DUCK', sfx: 'WARNING!!' },
    { id: 'pre_hifu_3', name: '画面ヒビ割れ予兆', gimmick: 'crack_pre', motion: 'shutter-slam', duration: 980, bgmMode: 'MUTE_CUT', sfx: 'CRACK!!' },
    { id: 'pre_hifu_4', name: 'お婆ちゃん威圧シャドウ', gimmick: 'grandma_eye', motion: 'slow-reveal', duration: 1020, bgmMode: 'DUCK', sfx: 'PRESSURE...' }
  ],
  pre_miss: [
    { id: 'pre_miss_1', name: 'セピア急減速', gimmick: 'sepia_slow', motion: 'drop-tremble', duration: 540, bgmMode: 'DUCK', sfx: 'OH NO...' },
    { id: 'pre_miss_2', name: 'ワイプ戻りフェイク', gimmick: 'wipe_fake', motion: 'pass-lr', duration: 620, bgmMode: 'KEEP', sfx: 'MISS...' },
    { id: 'pre_miss_3', name: '無効投・黄黒警告', gimmick: 'warn_invalid', motion: 'shutter-slam', duration: 540, bgmMode: 'KEEP', sfx: 'RETRY!' },
    { id: 'pre_miss_4', name: '巻き戻しリング', gimmick: 'rewind_ring', motion: 'pass-rl', duration: 540, bgmMode: 'KEEP', sfx: 'REWIND!' }
  ],

  // B. Psychological Reach & Decisive Moments
  pressure_grandma: [
    { id: 'pres_1', name: '心音脈動＆スロー焦らし', gimmick: 'slow_tease', motion: 'slow-reveal', duration: 760, bgmMode: 'DUCK', sfx: 'FATE...' },
    { id: 'pres_2', name: '銀→金 画ブレ対決', gimmick: 'frame_shake', motion: 'shutter-slam', duration: 840, bgmMode: 'DUCK', sfx: 'VS!!' },
    { id: 'pres_3', name: '信頼度％先バレ表示', gimmick: 'percent_badge', motion: 'pass-lr', duration: 820, bgmMode: 'DUCK', sfx: 'CHANCE %' },
    { id: 'pres_4', name: 'お婆ちゃんの眼光イルミ', gimmick: 'grandma_eye', motion: 'slow-reveal', duration: 820, bgmMode: 'MUTE_CUT', sfx: 'GLARE!!' }
  ],
  cliffhanger_3rd: [
    { id: 'cliff_1', name: 'カウントダウン3・2・1', gimmick: 'countdown_321', motion: 'drop-tremble', duration: 1050, bgmMode: 'DUCK', sfx: '3-2-1!!' },
    { id: 'cliff_2', name: '連打チャージ昇格', gimmick: 'rise_su3', motion: 'shutter-slam', duration: 920, bgmMode: 'KEEP', sfx: 'CHARGE!!' },
    { id: 'cliff_3', name: '一撃PUSHジャッジ', gimmick: 'push_judge', motion: 'kakuhen-zoom', duration: 1500, bgmMode: 'DUCK', sfx: 'PUSH!!' },
    { id: 'cliff_4', name: '3段階ズーム＆落ちブル', gimmick: 'levaburu', motion: 'slow-reveal', duration: 980, bgmMode: 'DUCK', sfx: 'DROP VIBE!!' }
  ],
  allin_special: [
    { id: 'allin_1', name: '先バレ＋ALL INスラム', gimmick: 'sakibare', motion: 'drop-tremble', duration: 920, bgmMode: 'MUTE_CUT', sfx: 'ALL IN!!' },
    { id: 'allin_2', name: 'スロー「退路ゼロの瞬間」', gimmick: 'slow_tease', motion: 'slow-reveal', duration: 880, bgmMode: 'DUCK', sfx: 'DO OR DIE!!' },
    { id: 'allin_3', name: '2秒完全無音フリーズ', gimmick: 'freeze_2s', motion: 'kakuhen-zoom', duration: 2000, bgmMode: 'FREEZE_SILENCE', sfx: 'FREEZE...' },
    { id: 'allin_4', name: '左右シャッター閉鎖→引き裂き', gimmick: 'cross_merge', motion: 'shutter-slam', duration: 980, bgmMode: 'MUTE_CUT', sfx: 'BREAK!!' }
  ],

  // C. Reveal, Multiplier Upgrade, Win/Loss, Revival, Streak, Ending
  role_cutin: [
    { id: 'rcut_1', name: '左→中ピタ止め→右抜け', gimmick: 'pass', motion: 'pass-lr', duration: 960, bgmMode: 'KEEP', sfx: 'WHAM!!' },
    { id: 'rcut_2', name: '上から落下＆震え', gimmick: 'drop', motion: 'drop-tremble', duration: 1650, bgmMode: 'DUCK', sfx: 'KABOOM!!' },
    { id: 'rcut_3', name: '上下シャッター斬り', gimmick: 'shutter', motion: 'shutter-slam', duration: 1280, bgmMode: 'KEEP', sfx: 'POW!!' },
    { id: 'rcut_4', name: '中央ギザギザ巨大化', gimmick: 'zoom', motion: 'kakuhen-zoom', duration: 2250, bgmMode: 'MUTE_CUT', sfx: 'JACKPOT!!' }
  ],
  mult_upgrade: [
    { id: 'mult_1', name: '巨大倍率スタンプ合体', gimmick: 'stamp', motion: 'drop-tremble', duration: 950, bgmMode: 'KEEP', sfx: 'BOOST!!' },
    { id: 'mult_2', name: '3000/6000発風・段階昇格', gimmick: 'step_upgrade', motion: 'kakuhen-zoom', duration: 1850, bgmMode: 'MUTE_CUT', sfx: 'UPGRADE!!' },
    { id: 'mult_3', name: '爆速カウントアップ獲得', gimmick: 'countup', motion: 'pass-lr', duration: 1200, bgmMode: 'KEEP', sfx: 'MAX PAY!!' },
    { id: 'mult_4', name: '画面引き裂き倍率ブレイク', gimmick: 'tear_mult', motion: 'shutter-slam', duration: 1350, bgmMode: 'MUTE_CUT', sfx: 'SMASH!!' }
  ],
  win_burst: [
    { id: 'win_1', name: '中央360°小判＆万札＋花火', gimmick: 'koban_fire', motion: 'slow-reveal', duration: 1750, bgmMode: 'KEEP', sfx: 'VICTORY!!' },
    { id: 'win_2', name: '巨大V!!＋くす玉パッカーン', gimmick: 'v_kusudama', motion: 'drop-tremble', duration: 1680, bgmMode: 'KEEP', sfx: 'V-WIN!!' },
    { id: 'win_3', name: '右→中→左 紅白テープ横断', gimmick: 'tape_pass', motion: 'pass-rl', duration: 1450, bgmMode: 'KEEP', sfx: 'BOOM!!' },
    { id: 'win_4', name: '確変レインボーゆっくり巨大化', gimmick: 'rainbow_hold', motion: 'kakuhen-zoom', duration: 2250, bgmMode: 'MUTE_CUT', sfx: 'SUPER WIN!!' }
  ],
  loss_burst: [
    { id: 'loss_1', name: '紅黒集中線＋落下震え', gimmick: 'crimson_drop', motion: 'drop-tremble', duration: 1450, bgmMode: 'DUCK', sfx: 'DEFEAT...' },
    { id: 'loss_2', name: 'ガラス破壊＋吸い取り', gimmick: 'crack_drain', motion: 'shutter-slam', duration: 1400, bgmMode: 'DUCK', sfx: 'CRUSHED!' },
    { id: 'loss_3', name: '画面傾き＋お婆ちゃん帯通過', gimmick: 'tilt_pass', motion: 'pass-lr', duration: 1300, bgmMode: 'KEEP', sfx: 'OWNED!' },
    { id: 'loss_4', name: '全額没収暗転クラッシュ', gimmick: 'bust_crash', motion: 'drop-tremble', duration: 1850, bgmMode: 'MUTE_CUT', sfx: 'BANKRUPT!!' }
  ],
  revival_comeback: [
    { id: 'rev_1', name: 'ワイプ戻り→ドックン暗転大逆転', gimmick: 'dokkun', motion: 'kakuhen-zoom', duration: 1650, bgmMode: 'MUTE_CUT', sfx: 'REVERSAL!!' },
    { id: 'rev_2', name: '無音→「まだだ!!」画面引き裂き', gimmick: 'freeze_tear', motion: 'shutter-slam', duration: 1600, bgmMode: 'FREEZE_SILENCE', sfx: 'COMEBACK!!' },
    { id: 'rev_3', name: 'エアー風切り＋虹逆転', gimmick: 'air_blow', motion: 'slow-reveal', duration: 1500, bgmMode: 'MUTE_CUT', sfx: 'MIRACLE!!' },
    { id: 'rev_4', name: 'お婆ちゃん枠ぶち破り復活', gimmick: 'comic_smash', motion: 'pass-lr', duration: 1450, bgmMode: 'DUCK', sfx: 'SMASH BACK!!' }
  ],
  streak_zone: [
    { id: 'stk_1', name: '炎オーラ枠＋NEXT RUSH!!', gimmick: 'fire_zone', motion: 'pass-lr', duration: 1100, bgmMode: 'KEEP', sfx: 'NEXT RUSH!!' },
    { id: 'stk_2', name: '金龍背景＋「つづく！」帯', gimmick: 'dragon_zone', motion: 'shutter-slam', duration: 1250, bgmMode: 'KEEP', sfx: 'TO BE CONTINUED!!' },
    { id: 'stk_3', name: '神域レインボー＋テンポUP', gimmick: 'god_zone', motion: 'kakuhen-zoom', duration: 1550, bgmMode: 'KEEP', sfx: 'GOD ZONE!!' },
    { id: 'stk_4', name: '連勝ストップ・ガラス砕け', gimmick: 'streak_break', motion: 'drop-tremble', duration: 1000, bgmMode: 'DUCK', sfx: 'BROKEN...' }
  ],
  ending_mode: [
    { id: 'end_1', name: '0円破産・無音粉雪モノクロ', gimmick: 'bust_snow', motion: 'drop-tremble', duration: 1800, bgmMode: 'MUTE_CUT', sfx: 'GAME OVER' },
    { id: 'end_2', name: '通常持ち帰り・サンバースト', gimmick: 'normal_end', motion: 'slow-reveal', duration: 1600, bgmMode: 'DUCK', sfx: 'FINISH!!' },
    { id: 'end_3', name: '高額持ち帰り・黄金花火', gimmick: 'high_end', motion: 'kakuhen-zoom', duration: 2000, bgmMode: 'KEEP', sfx: 'MILLIONAIRE!!' },
    { id: 'end_4', name: '2,000万円突破・2秒フリーズ真エンド', gimmick: 'freeze_2s', motion: 'kakuhen-zoom', duration: 2400, bgmMode: 'FREEZE_SILENCE', sfx: 'LEGEND BREAK!!' }
  ],
  debt_crash: [
    { id: 'debt_1', name: '借用書スタンプ直撃＆画面ヒビ', gimmick: 'debt_stamp', motion: 'drop-tremble', duration: 1550, bgmMode: 'KEEP', sfx: 'DEBT!!' },
    { id: 'debt_2', name: '紫電クラッシュ＋紅黒集中線', gimmick: 'debt_thunder', motion: 'shutter-slam', duration: 1750, bgmMode: 'KEEP', sfx: 'CRASH!!' },
    { id: 'debt_3', name: '差し押さえ鎖ドロップ＋警告灯', gimmick: 'debt_chain', motion: 'drop-tremble', duration: 1950, bgmMode: 'KEEP', sfx: 'SEIZED!!' },
    { id: 'debt_4', name: '破滅級デットヘル巨大ズーム', gimmick: 'debt_hell', motion: 'kakuhen-zoom', duration: 2200, bgmMode: 'KEEP', sfx: 'DEBT HELL!!' }
  ]
});

export const TOTAL_FX_PATTERNS = Object.values(FX_CATALOG).reduce((sum, list) => sum + list.length, 0);

const recentBySit = new Map();

export function pickFxPattern(situation, customMode = 'normal', rng = Math.random) {
  const list = FX_CATALOG[situation];
  if (!list || !list.length) return null;

  // Custom Mode weighting (2022-2026 Pachinko custom modes)
  if (customMode === 'sakibare') {
    const saki = list.find(p => p.gimmick === 'sakibare' || p.gimmick === 'percent_badge');
    if (saki && rng() < 0.72) return saki;
  } else if (customMode === 'vib_flash') {
    const vib = list.find(p => ['levaburu', 'freeze_2s', 'blackout', 'step_upgrade'].includes(p.gimmick));
    if (vib && rng() < 0.72) return vib;
  } else if (customMode === 'iwakan') {
    const iwa = list.find(p => ['air_blow', 'illumi_sm', 'illumi_full', 'freeze_2s', 'dokkun'].includes(p.gimmick));
    if (iwa && rng() < 0.72) return iwa;
  }

  const used = recentBySit.get(situation) ?? [];
  const cap = Math.min(2, list.length - 1);
  const pool = list.filter(p => !used.includes(p.id));
  const src = pool.length ? pool : list;
  const chosen = src[Math.floor(rng() * src.length)];
  used.push(chosen.id);
  if (used.length > cap) used.shift();
  recentBySit.set(situation, used);
  return chosen;
}
