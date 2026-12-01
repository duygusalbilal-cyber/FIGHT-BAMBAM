// 8 oyun modu: iki kişilik, yapay zekâya karşı, hikâye, turnuva, antrenman, rövanş, zamana karşı, hayatta kalma
import { getCharacter, shadowVariant, ROSTER } from '../characters/roster.js';
import { ARENAS } from '../arenas/arenas.js';
import { Save, Settings } from '../core/settings.js';

export const MODES = [
  { id: 'versus', name: 'İki Kişilik Dövüş', desc: 'Aynı cihazda arkadaşına karşı. Klavye, iki gamepad veya bölünmüş dokunmatik ekran.', icon: '👥', twoPlayer: true, pickArena: true },
  { id: 'arcade', name: 'Yapay Zekâya Karşı', desc: 'Zorluk seviyesini seç ve bilgisayara karşı dövüş.', icon: '🤖', pickArena: true, pickOpponent: true },
  { id: 'story', name: 'Hikâye Modu', desc: 'Seçtiğin dövüşçünün hikâyesi. 6 bölüm, 6 farklı arena.', icon: '📖' },
  { id: 'tournament', name: 'Turnuva Modu', desc: '8 kişilik eleme turnuvası. Şampiyonluk kemeri için 3 galibiyet.', icon: '🏆' },
  { id: 'training', name: 'Antrenman Modu', desc: 'Sınırsız can ve güç. Kukla ayarları ve kombinasyon hasarı.', icon: '🥊', pickArena: true, pickOpponent: true },
  { id: 'rematch', name: 'Rövanş Modu', desc: '5 maçlık seri. 3 maç kazanan seriyi alır.', icon: '🔁', pickArena: true, pickOpponent: true, allow2p: true },
  { id: 'timeattack', name: 'Zamana Karşı', desc: '3 rakibi en kısa sürede yen. Rekorunu kır.', icon: '⏱️' },
  { id: 'survival', name: 'Hayatta Kalma', desc: 'Tek can çubuğu, bitmeyen rakipler. Kaç kişiyi yenebilirsin?', icon: '💀' },
];

const pickArena = (exclude) => {
  const list = ARENAS.filter(a => a.id !== exclude);
  return list[Math.floor(Math.random() * list.length)].id;
};

export class ModeManager {
  constructor(game) { this.game = game; this.session = null; }

  // sel: { mode, p1, p2, arena, twoPlayer, level }
  start(sel) {
    this.sel = sel;
    const fn = this['start_' + sel.mode];
    this.session = { wins: 0, losses: 0, stage: 0, time: 0, log: [] };
    fn.call(this, sel);
  }

  rival(id) {
    const d = ROSTER.find(c => c.id === id);
    return (d && d.rival) || ROSTER.find(c => c.id !== id).id;
  }
  others(id) { return ROSTER.filter(c => c.id !== id).sort(() => Math.random() - 0.5).map(c => getCharacter(c.id)); }

  fight(opts) {
    const s = this.sel;
    const cfg = Object.assign({
      p1: getCharacter(s.p1), p2: getCharacter(s.p2 || this.rival(s.p1)),
      p1Ai: false, p2Ai: !s.twoPlayer, aiLevel: s.level || Settings.get('difficulty'),
      arena: s.arena || Settings.get('arena'),
    }, opts);
    this.game.startMatch(cfg);
  }

  // ---- 1. İki kişilik ----
  start_versus(sel) {
    this.fight({ p2Ai: false, onEnd: r => this.game.ui.results(r, { rematch: () => this.start(sel) }) });
  }
  // ---- 2. Yapay zekâ ----
  start_arcade(sel) {
    this.fight({ onEnd: r => this.game.ui.results(r, { rematch: () => this.start(sel) }) });
  }
  // ---- 5. Antrenman ----
  start_training(sel) {
    this.fight({ training: true, dummy: 'stand', rounds: 1, roundTime: Infinity, onEnd: () => {} });
  }
  // ---- 6. Rövanş serisi ----
  start_rematch(sel) {
    const ses = this.session;
    ses.score = [0, 0];
    const next = () => {
      this.fight({
        p2Ai: !sel.twoPlayer, rounds: 1,
        onEnd: r => {
          ses.score[r.winnerIndex]++;
          const done = ses.score[0] >= 3 || ses.score[1] >= 3;
          this.game.ui.results(r, {
            title: done ? 'SERİ BİTTİ' : 'RÖVANŞ SERİSİ',
            extra: `Seri skoru: <b>${ses.score[0]} - ${ses.score[1]}</b> (3 galibiyet alan kazanır)`,
            primary: done ? null : { label: 'Sonraki Maç', fn: next },
            rematch: done ? () => this.start(sel) : null,
          });
          if (!done) this.game.audio.say('rematch');
        },
      });
    };
    next();
  }
  // ---- 3. Hikâye ----
  start_story(sel) {
    const me = getCharacter(sel.p1), rv = getCharacter(this.rival(sel.p1));
    const pool = this.others(sel.p1).filter(c => c.id !== rv.id);
    const mid = pool[0], heavy = pool.find(c => c.stats.power >= 9 && c.id !== mid.id) || pool[1];
    const chapters = [
      { arena: 'gym', level: 'easy', opp: rv, title: 'Bölüm 1 — Eski Dostlar', text: `${me.name} ve ${rv.name} aynı salonda büyüdü. Bir sabah kapıda bir davetiye bulurlar: "Şehrin en iyisi, Gece Turnuvası'nda belli olacak." İkisi de gitmek ister ama yalnızca biri hocanın tavsiyesini alabilir. Hoca kararını verir: "Ringde konuşun."` },
      { arena: 'roof', level: 'normal', opp: shadowVariant(rv, 1), title: 'Bölüm 2 — Çatıdaki Gölge', text: `Turnuvaya giden yolda ${me.name}, ${rv.name}'a tıpatıp benzeyen maskeli bir dövüşçüyle karşılaşır. "Gölge" adını taşıyan bu adam, birinin rakiplerin stillerini kopyalayıp turnuvayı ele geçirmek istediğini fısıldar.` },
      { arena: 'club', level: 'normal', opp: mid, title: 'Bölüm 3 — Yeraltı', text: `İzler ${me.name}'ı bir yeraltı kulübüne götürür. Kalabalığın ortasında ${mid.name} (${mid.title}) bekliyordur: "Gölgeleri kimin gönderdiğini biliyorum. Ama önce beni geçmen lazım."` },
      { arena: 'pro', level: 'hard', opp: heavy, title: 'Bölüm 4 — Büyük Gece', text: `${mid.name} sözünü tutar ve ${me.name}'ı turnuvanın ana ringine sokar. Karşısında ${heavy.name} (${heavy.title}) var: ${heavy.bio}` },
      { arena: 'outdoor', level: 'hard', opp: shadowVariant(me, 2), title: 'Bölüm 5 — Kendi Gölgen', text: `Dağlardaki eski kampta ${me.name} kendi hareketlerini ezbere bilen bir gölgeyle yüz yüze gelir. Her yumruğunu önceden görüyor. Kendini yenmeden finale çıkamaz.` },
      { arena: 'cinematic', level: 'hard', opp: rv, rounds: 3, title: 'Final — Son Söz', text: `Gölgelerin ustası yenildi ama turnuvanın kuralı değişmedi: tek bir şampiyon olacak. ${me.name} ve ${rv.name}, en başta başladıkları dövüşü bitirmek için son kez karşı karşıya.` },
    ];
    const ses = this.session;
    const play = () => {
      const ch = chapters[ses.stage];
      this.game.ui.story(ch.title, ch.text, me, ch.opp, () => {
        this.fight({
          p2: ch.opp, arena: ch.arena, aiLevel: ch.level, rounds: ch.rounds || 1, p2Ai: true,
          onEnd: r => {
            if (r.winnerIndex === 0) {
              ses.stage++;
              if (ses.stage >= chapters.length) {
                Save.set('storyDone.' + me.id, true);
                this.game.ui.story('SON', `${me.name} şampiyonluk kemerini kaldırır. ${rv.name} gülümseyerek elini uzatır: "Bu dövüş burada bitmedi." Kalabalık iki ismi birden haykırır. Hikâye tamamlandı!`, me, rv, () => this.game.ui.results(r, { title: 'HİKÂYE TAMAMLANDI', rematch: () => this.start(sel) }), true);
              } else this.game.ui.results(r, { title: ch.title.split('—')[0].trim() + ' TAMAMLANDI', primary: { label: 'Sonraki Bölüm', fn: play } });
            } else {
              this.game.ui.results(r, { title: 'YENİLDİN', extra: 'Bölümü tekrar dene.', primary: { label: 'Tekrar Dene', fn: play } });
            }
          },
        });
      });
    };
    play();
  }
  // ---- 4. Turnuva ----
  start_tournament(sel) {
    const me = getCharacter(sel.p1);
    // 8 kişilik kadronun tamamı katılır; oyuncu her zaman ilk sırada
    const bracket = [me, ...this.others(sel.p1)];
    const ses = this.session;
    ses.rounds = [bracket];
    const levels = ['normal', 'hard', 'expert'];
    const arenas = ['gym', 'club', 'pro'];
    const nextRound = () => {
      const cur = ses.rounds[ses.rounds.length - 1];
      const opp = cur[1];
      const stage = ses.rounds.length - 1;
      this.game.ui.bracket(ses.rounds, stage, () => {
        this.fight({
          p2: opp, arena: arenas[stage], aiLevel: levels[stage], rounds: stage === 2 ? 3 : Settings.get('rounds'), p2Ai: true,
          onEnd: r => {
            if (r.winnerIndex !== 0) {
              this.game.ui.results(r, { title: 'TURNUVADAN ELENDİN', extra: `${['Çeyrek final', 'Yarı final', 'Final'][stage]}de kaybettin.`, rematch: () => this.start(sel) });
              return;
            }
            // Diğer eşleşmeleri simüle et
            const winners = [me];
            for (let i = 2; i < cur.length; i += 2) winners.push(Math.random() < 0.5 ? cur[i] : cur[i + 1]);
            if (winners.length === 1) {
              const best = Save.get('tournamentWins', 0) + 1; Save.set('tournamentWins', best);
              this.game.ui.results(r, { title: '🏆 ŞAMPİYON!', extra: `Turnuvayı kazandın! Toplam şampiyonluk: <b>${best}</b>`, rematch: () => this.start(sel) });
              return;
            }
            ses.rounds.push(winners);
            this.game.ui.results(r, { title: ['ÇEYREK FİNAL', 'YARI FİNAL'][stage] + ' GEÇİLDİ', primary: { label: 'Sonraki Tur', fn: nextRound } });
          },
        });
      });
    };
    nextRound();
  }
  // ---- 7. Zamana karşı ----
  start_timeattack(sel) {
    const me = getCharacter(sel.p1);
    const o = this.others(sel.p1);
    const opps = [[o[0], 'normal'], [o[1], 'hard'], [o[2], 'hard']];
    const ses = this.session; ses.time = 0;
    const play = () => {
      const [opp, lvl] = opps[ses.stage];
      this.fight({
        p2: opp, aiLevel: lvl, rounds: 1, roundTime: 99, arena: pickArena(), p2Ai: true,
        onEnd: r => {
          ses.time += r.time;
          if (r.winnerIndex !== 0) {
            this.game.ui.results(r, { title: 'SÜRE KOŞUSU BİTTİ', extra: `${ses.stage} rakip yenildi. Toplam süre: <b>${ses.time.toFixed(1)} sn</b>`, rematch: () => this.start(sel) });
            return;
          }
          ses.stage++;
          if (ses.stage >= opps.length) {
            const best = Save.get('bestTime', null);
            const rec = best === null || ses.time < best;
            if (rec) { Save.set('bestTime', ses.time); this.game.audio.say('newRecord'); }
            this.game.ui.results(r, { title: rec ? '⏱️ YENİ REKOR!' : 'TAMAMLANDI', extra: `Toplam süre: <b>${ses.time.toFixed(1)} sn</b> · En iyi: <b>${(rec ? ses.time : best).toFixed(1)} sn</b>`, rematch: () => this.start(sel) });
          } else this.game.ui.results(r, { title: `${ses.stage}/3 RAKİP`, extra: `Geçen süre: <b>${ses.time.toFixed(1)} sn</b>`, primary: { label: 'Sıradaki Rakip', fn: play } });
        },
      });
    };
    play();
  }
  // ---- 8. Hayatta kalma ----
  start_survival(sel) {
    const me = getCharacter(sel.p1), rv = getCharacter(this.rival(sel.p1));
    const ses = this.session;
    ses.hp = undefined;
    const levels = ['easy', 'normal', 'normal', 'hard', 'hard', 'expert'];
    const play = () => {
      const n = ses.wins;
      const others = ROSTER.filter(c => c.id !== me.id);
      const base = getCharacter(others[n % others.length].id);
      const opp = n < others.length ? base : shadowVariant(base, Math.min(3, 1 + (n - others.length) / 2));
      this.fight({
        p2: opp, aiLevel: levels[Math.min(n, levels.length - 1)], rounds: 1, roundTime: 99, arena: pickArena(), p2Ai: true,
        p1Health: ses.hp,
        onEnd: r => {
          if (r.winnerIndex === 0) {
            ses.wins++;
            ses.hp = Math.min(me.stats.health, r.p1Health + me.stats.health * 0.25);
            this.game.ui.results(r, { title: `${ses.wins}. GALİBİYET`, extra: `Canın %25 yenilendi. Sıradaki rakip daha güçlü!`, primary: { label: 'Devam Et', fn: () => { this.game.audio.say('nextOpponent'); play(); } } });
          } else {
            const best = Save.get('bestSurvival', 0);
            const rec = ses.wins > best;
            if (rec) { Save.set('bestSurvival', ses.wins); this.game.audio.say('newRecord'); }
            this.game.ui.results(r, { title: 'HAYATTA KALMA BİTTİ', extra: `Yenilen rakip: <b>${ses.wins}</b> · Rekor: <b>${Math.max(best, ses.wins)}</b>${rec ? ' (YENİ!)' : ''}`, rematch: () => this.start(sel) });
          }
        },
      });
    };
    play();
  }
}
