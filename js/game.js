// ============================================
// KAUKALON YLITYS v4 – Frogger-tyylinen
// Vaakakaukalo, pelaaja vasemmalta oikealle
// Esteet liikkuvat pystysuunnassa kaistoissa
// Vain SEURAAVA-nappi, kamera scrollaa
// ============================================

(function () {
    'use strict';

    var STATE = { MENU: 0, SELECT: 1, PLAYING: 2, LEVEL_COMPLETE: 3, GAME_OVER: 4 };
    var NUM_OBSTACLE_LANES = 16;
    var TOTAL_STEPS = NUM_OBSTACLE_LANES + 2; // 0=aloitus, 1-16=esteet, 17=maali

    // ---- Joukkueet ----
    var TEAMS = [
        { id: 'ilves',    name: 'Ilves',    logoFile: 'Ilves.png' },
        { id: 'assat',    name: 'Ässät',    logoFile: 'Ässät.png' },
        { id: 'hifk',     name: 'HIFK',     logoFile: 'IFK.png' },
        { id: 'pelicans', name: 'Pelicans', logoFile: 'Pelicans.png' },
        { id: 'saipa',    name: 'SaiPa',    logoFile: 'Saipa.png' },
        { id: 'karpat',   name: 'Kärpät',   logoFile: 'Kärpät.png' },
        { id: 'hpk',      name: 'HPK',      logoFile: 'HPK.png' },
        { id: 'lukko',    name: 'Lukko',    logoFile: 'Lukko.png' },
        { id: 'tps',      name: 'TPS',      logoFile: 'TPS.png' },
        { id: 'tappara',  name: 'Tappara',  logoFile: 'Tappara.png' },
        { id: 'jyp',      name: 'JYP',      logoFile: 'JYP.png' },
        { id: 'kalpa',    name: 'KalPa',    logoFile: 'Kalpa.png' },
        { id: 'sport',    name: 'Sport',    logoFile: 'Sport.png' },
        { id: 'jukurit',  name: 'Jukurit',  logoFile: 'Jukurit.png' },
        { id: 'jokerit',  name: 'Jokerit',  logoFile: 'Jokerit.png' }
    ];

    // ---- Värit ----
    var HUD_BG = '#1B2838';
    var CTRL_BG = '#0D1520';
    var RED_LINE = '#CC0000';
    var BLUE_LINE = '#003893';
    var BOARD_COLOR = '#222';

    // ---- Äänet ----
    var audioCtx = null;
    function tone(freq, dur, type) {
        try {
            if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            var o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.connect(g); g.connect(audioCtx.destination);
            o.type = type || 'sine';
            o.frequency.setValueAtTime(freq, audioCtx.currentTime);
            g.gain.setValueAtTime(0.06, audioCtx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
            o.start(); o.stop(audioCtx.currentTime + dur);
        } catch (e) {}
    }
    function sfxStep()  { tone(520, 0.06); }
    function sfxHit()   { tone(150, 0.35, 'sawtooth'); }
    function sfxSelect(){ tone(660, 0.08); }
    function sfxLevel() { tone(523, 0.12); setTimeout(function(){ tone(659, 0.12); }, 120); setTimeout(function(){ tone(784, 0.25); }, 240); }
    function sfxGameOver() { tone(400, 0.15, 'square'); setTimeout(function(){ tone(300, 0.15, 'square'); }, 160); setTimeout(function(){ tone(200, 0.4, 'square'); }, 320); }
    function sfxHeart() { tone(880, 0.08); setTimeout(function(){ tone(1100, 0.15); }, 80); }

    var MAX_LIVES = 5;
    var HEART_SPAWN_CHANCE = 0.08; // 8% mahdollisuus per este-spawn

    // ---- Sydän (lisäelämä) ----
    function Heart(step, y, dir, speed, size) {
        this.step = step;
        this.y = y;
        this.dir = dir;
        this.speed = speed;
        this.size = size;
    }

    // ---- Partikkeli ----
    function Particle(x, y, color) {
        this.x = x; this.y = y;
        this.vx = (Math.random() - 0.5) * 300;
        this.vy = (Math.random() - 0.5) * 300;
        this.life = 1; this.decay = 1.2 + Math.random() * 1.5;
        this.color = color; this.size = 2 + Math.random() * 5;
    }
    Particle.prototype.update = function(dt) {
        this.x += this.vx * dt; this.y += this.vy * dt;
        this.vy += 200 * dt; this.life -= this.decay * dt;
    };
    Particle.prototype.alive = function() { return this.life > 0; };
    Particle.prototype.draw = function(ctx) {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
    };

    // ---- Este (pystysuuntainen liike) ----
    function Obstacle(step, y, dir, team, speed, size) {
        this.step = step; // sarake 1-8
        this.y = y;       // pystyasema pelialueella
        this.dir = dir;   // +1 = alas, -1 = ylös
        this.team = team;
        this.speed = speed;
        this.size = size;
    }

    // ============================================
    // PELI
    // ============================================
    function Game() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.state = STATE.MENU;
        this.selectedTeam = null;
        this.selectedTeamIndex = -1;
        this.difficulty = 'normal'; // 'easy', 'normal' tai 'hard'

        // Pelaaja
        this.playerStep = 0;

        // Data
        this.obstacles = [];
        this.particles = [];
        this.level = 1;
        this.lives = 3;
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('kaukaloPeliHighScore')) || 0;

        // Kaistakonfiguraatiot (per estesarake)
        this.stepConfigs = [];

        // Ajastimet
        this.lastTime = 0;
        this.stateTimer = 0;
        this.invincibleTimer = 0;
        this.stepCooldown = 0;
        this.hitFlashTimer = 0;

        // Layout
        this.w = 0; this.h = 0;
        this.hudH = 0; this.ctrlH = 0;
        this.playTop = 0; this.playH = 0;

        // Maailma (scrollaava kaukalo)
        this.stepWidth = 0;
        this.rinkWorldW = 0;
        this.cameraX = 0;
        this.targetCameraX = 0;
        this.logoSize = 0;
        this.playerSize = 0;

        // Napit
        this.nextBtn = null;
        this.backBtn = null;
        this.menuPlayBtn = null;
        this.menuEasyBtn = null;
        this.menuNormalBtn = null;
        this.selectPlayBtn = null;
        this.goRestartBtn = null;
        this.goMenuBtn = null;

        // Efektit
        this.shakeAmt = 0; this.shakeDur = 0;
        this.menuPulse = 0;

        // Logokuvat
        this.logoImages = {};
        this.preloadLogos();

        this.dpr = window.devicePixelRatio || 1;
        this.resize();
        this.setupInput();

        var self = this;
        window.addEventListener('resize', function() { self.resize(); });
        window.addEventListener('orientationchange', function() { setTimeout(function() { self.resize(); }, 150); });
        requestAnimationFrame(function(t) { self.loop(t); });
    }

    // ---- Logojen esilataus ----
    Game.prototype.preloadLogos = function() {
        var self = this;
        for (var i = 0; i < TEAMS.length; i++) {
            (function(team) {
                if (!team.logoFile) return;
                var img = new Image();
                img.onload = function() { self.logoImages[team.id] = img; };
                img.onerror = function() {};
                img.src = 'logos/' + team.logoFile;
            })(TEAMS[i]);
        }
    };

    // ---- Layout ----
    Game.prototype.resize = function() {
        this.dpr = window.devicePixelRatio || 1;
        this.w = window.innerWidth;
        this.h = window.innerHeight;
        this.canvas.width = this.w * this.dpr;
        this.canvas.height = this.h * this.dpr;
        this.canvas.style.width = this.w + 'px';
        this.canvas.style.height = this.h + 'px';
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.hudH = Math.max(38, this.h * 0.052);
        this.ctrlH = Math.max(70, this.h * 0.10);
        this.playTop = this.hudH;
        this.playH = this.h - this.hudH - this.ctrlH;

        // Maailman mitat
        this.stepWidth = this.w * 0.12;
        this.rinkWorldW = this.stepWidth * TOTAL_STEPS;

        this.logoSize = Math.max(22, Math.min(this.stepWidth * 0.32, this.playH * 0.08));
        this.playerSize = this.logoSize * 1.2;
    };

    // Stepin X-keskikohta maailmakoordinaateissa
    Game.prototype.getStepX = function(step) {
        return this.stepWidth * (step + 0.5);
    };

    // ---- Input ----
    Game.prototype.setupInput = function() {
        var self = this;
        this.canvas.addEventListener('touchstart', function(e) { e.preventDefault(); self.onInput(e); }, { passive: false });
        this.canvas.addEventListener('touchmove', function(e) { e.preventDefault(); }, { passive: false });
        this.canvas.addEventListener('mousedown', function(e) { self.onInput(e); });
        window.addEventListener('keydown', function(e) { self.onKey(e); });
    };

    Game.prototype.getPos = function(e) {
        var r = this.canvas.getBoundingClientRect();
        var src = e.changedTouches ? e.changedTouches[0] : e;
        return { x: src.clientX - r.left, y: src.clientY - r.top };
    };

    Game.prototype.hit = function(btn, x, y) {
        return btn && x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
    };

    Game.prototype.onInput = function(e) {
        var p = this.getPos(e);
        switch (this.state) {
            case STATE.MENU: this.handleMenuInput(p.x, p.y); break;
            case STATE.SELECT: this.handleSelectInput(p.x, p.y); break;
            case STATE.PLAYING:
                if (this.hit(this.nextBtn, p.x, p.y)) this.stepForward();
                else if (this.difficulty === 'easy' && this.hit(this.backBtn, p.x, p.y)) this.stepBack();
                break;
            case STATE.LEVEL_COMPLETE: this.stateTimer = 0; break;
            case STATE.GAME_OVER: this.handleGOInput(p.x, p.y); break;
        }
    };

    Game.prototype.onKey = function(e) {
        if (this.state === STATE.PLAYING) {
            if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'd') {
                this.stepForward();
                e.preventDefault();
            } else if (this.difficulty === 'easy' && (e.key === 'ArrowLeft' || e.key === 'a')) {
                this.stepBack();
                e.preventDefault();
            }
        } else if (e.key === 'Enter' || e.key === ' ') {
            this.onInput({ clientX: this.w / 2 + this.canvas.getBoundingClientRect().left,
                           clientY: this.h * 0.65 + this.canvas.getBoundingClientRect().top });
            e.preventDefault();
        }
    };

    // ---- Silmukka ----
    Game.prototype.loop = function(ts) {
        var dt = Math.min((ts - this.lastTime) / 1000, 0.05);
        this.lastTime = ts;
        this.update(dt);
        this.render();
        var self = this;
        requestAnimationFrame(function(t) { self.loop(t); });
    };

    Game.prototype.update = function(dt) {
        var alive = [];
        for (var i = 0; i < this.particles.length; i++) {
            this.particles[i].update(dt);
            if (this.particles[i].alive()) alive.push(this.particles[i]);
        }
        this.particles = alive;

        if (this.shakeDur > 0) { this.shakeDur -= dt; this.shakeAmt *= 0.85; }
        else this.shakeAmt = 0;
        this.menuPulse += dt;
        if (this.stepCooldown > 0) this.stepCooldown -= dt;
        if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;

        if (this.state === STATE.PLAYING) {
            this.cameraX += (this.targetCameraX - this.cameraX) * 5 * dt;
            this.updatePlaying(dt);
        } else if (this.state === STATE.LEVEL_COMPLETE) {
            this.cameraX += (this.targetCameraX - this.cameraX) * 5 * dt;
            this.updateLevelComplete(dt);
        }
    };

    Game.prototype.render = function() {
        var ctx = this.ctx;
        ctx.save();
        if (this.shakeAmt > 0.5) ctx.translate((Math.random()-0.5)*this.shakeAmt, (Math.random()-0.5)*this.shakeAmt);
        switch (this.state) {
            case STATE.MENU: this.renderMenu(); break;
            case STATE.SELECT: this.renderSelect(); break;
            case STATE.PLAYING: this.renderPlaying(); break;
            case STATE.LEVEL_COMPLETE: this.renderLevelComplete(); break;
            case STATE.GAME_OVER: this.renderGameOver(); break;
        }
        ctx.restore();
    };

    // =============================================
    // VALIKKO
    // =============================================
    Game.prototype.renderMenu = function() {
        var ctx = this.ctx, w = this.w, h = this.h;
        var bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0a1628'); bg.addColorStop(0.5, '#152a45'); bg.addColorStop(1, '#0a1628');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(100,180,255,0.06)'; ctx.lineWidth = 2;
        for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(w/2, h*0.33, 40+i*35, 0, Math.PI*2); ctx.stroke(); }

        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var ts = Math.max(24, w * 0.08);
        ctx.font = 'bold ' + ts + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillStyle = '#FFF';
        ctx.fillText('KAUKALON YLITYS', w/2, h*0.15);

        // Vaikeusaste-valinta
        var dfs = Math.max(13, w * 0.035);
        ctx.font = dfs + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillText('VAIKEUSASTE', w/2, h*0.30);

        var dbw = w * 0.28, dbh = Math.max(40, h * 0.055);
        var gap = w * 0.02;
        var totalW = dbw * 3 + gap * 2;
        var startX = (w - totalW) / 2;
        var ebx = startX, eby = h * 0.34;
        var nbx = startX + dbw + gap, nby = h * 0.34;
        var hbx = startX + (dbw + gap) * 2, hby = h * 0.34;
        this.menuEasyBtn = { x: ebx, y: eby, w: dbw, h: dbh };
        this.menuNormalBtn = { x: nbx, y: nby, w: dbw, h: dbh };
        this.menuHardBtn = { x: hbx, y: hby, w: dbw, h: dbh };

        var isEasy = this.difficulty === 'easy';
        var isNormal = this.difficulty === 'normal';
        var isHard = this.difficulty === 'hard';
        var btnFont = 'bold ' + Math.max(12, dbh*0.38) + 'px "Segoe UI",Arial,sans-serif';
        // Helppo-nappi
        ctx.fillStyle = isEasy ? '#228822' : 'rgba(255,255,255,0.08)';
        this.rrFill(ebx, eby, dbw, dbh, dbh/2);
        if (isEasy) { ctx.strokeStyle = '#44DD44'; ctx.lineWidth = 2; this.rrStroke(ebx, eby, dbw, dbh, dbh/2); }
        ctx.fillStyle = isEasy ? '#FFF' : 'rgba(255,255,255,0.5)';
        ctx.font = btnFont;
        ctx.fillText('HELPPO', ebx + dbw/2, eby + dbh/2);

        // Normaali-nappi
        ctx.fillStyle = isNormal ? '#2266AA' : 'rgba(255,255,255,0.08)';
        this.rrFill(nbx, nby, dbw, dbh, dbh/2);
        if (isNormal) { ctx.strokeStyle = '#4488FF'; ctx.lineWidth = 2; this.rrStroke(nbx, nby, dbw, dbh, dbh/2); }
        ctx.fillStyle = isNormal ? '#FFF' : 'rgba(255,255,255,0.5)';
        ctx.font = btnFont;
        ctx.fillText('NORMAALI', nbx + dbw/2, nby + dbh/2);

        // Vaikea-nappi
        ctx.fillStyle = isHard ? '#AA2222' : 'rgba(255,255,255,0.08)';
        this.rrFill(hbx, hby, dbw, dbh, dbh/2);
        if (isHard) { ctx.strokeStyle = '#FF4444'; ctx.lineWidth = 2; this.rrStroke(hbx, hby, dbw, dbh, dbh/2); }
        ctx.fillStyle = isHard ? '#FFF' : 'rgba(255,255,255,0.5)';
        ctx.font = btnFont;
        ctx.fillText('VAIKEA', hbx + dbw/2, hby + dbh/2);

        // Kuvaus
        var descFs = Math.max(10, w * 0.025);
        ctx.font = descFs + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        if (isEasy) {
            ctx.fillText('Voit liikkua eteen ja taakse', w/2, h*0.44);
        } else if (isNormal) {
            ctx.fillText('Vain eteenp\u00E4in \u2013 ei per\u00E4\u00E4ntymist\u00E4!', w/2, h*0.44);
        } else {
            ctx.fillText('Ei turva-alueita \u2013 t\u00E4ysi haaste!', w/2, h*0.44);
        }

        // PELAA-nappi
        var pulse = 1 + Math.sin(this.menuPulse*2)*0.06;
        var bw = w*0.55, bh = Math.max(48, h*0.065), bx = (w-bw)/2, by = h*0.53;
        this.menuPlayBtn = { x: bx, y: by, w: bw, h: bh };
        var gl = 0.5+Math.sin(this.menuPulse*3)*0.4;
        ctx.shadowColor = 'rgba(68,136,204,'+gl+')'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#2266AA'; this.rrFill(bx, by, bw, bh, bh/2);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#FFF'; ctx.font = 'bold '+Math.max(17,bh*0.44)+'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('PELAA \u25B6', w/2, by+bh/2);

        if (this.highScore > 0) {
            ctx.fillStyle = '#FFD700'; ctx.font = Math.max(14,w*0.04)+'px "Segoe UI",Arial,sans-serif';
            ctx.fillText('\u{1F3C6} Enn\u00E4tys: '+this.highScore, w/2, h*0.73);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.font = Math.max(11,w*0.028)+'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('Paina SEURAAVA ylitt\u00E4\u00E4ksesi kaukalo!', w/2, h*0.86);
        ctx.fillText('V\u00E4istele vastustajia \u2013 ajoitus ratkaisee!', w/2, h*0.90);
    };

    Game.prototype.handleMenuInput = function(x, y) {
        if (this.hit(this.menuEasyBtn, x, y)) { this.difficulty = 'easy'; sfxSelect(); return; }
        if (this.hit(this.menuNormalBtn, x, y)) { this.difficulty = 'normal'; sfxSelect(); return; }
        if (this.hit(this.menuHardBtn, x, y)) { this.difficulty = 'hard'; sfxSelect(); return; }
        if (this.hit(this.menuPlayBtn, x, y)) { this.state = STATE.SELECT; sfxSelect(); }
    };

    // =============================================
    // JOUKKUEEN VALINTA
    // =============================================
    Game.prototype.getSelectLayout = function() {
        var cols = 3, rows = Math.ceil(TEAMS.length / cols), pad = 6;
        var hH = this.h * 0.08, fH = this.h * 0.085;
        var gTop = hH + pad, gBot = this.h - fH - pad, gH = gBot - gTop;
        var cW = (this.w - pad*(cols+1)) / cols;
        var cH = Math.min(gH / rows, cW * 1.25);
        var aH = cH * rows, sY = gTop + (gH - aH) / 2;
        var cells = [];
        for (var i = 0; i < TEAMS.length; i++) {
            cells.push({ team: TEAMS[i], x: pad + (i%cols)*(cW+pad), y: sY + Math.floor(i/cols)*cH, w: cW, h: cH, idx: i });
        }
        return { cells: cells, hH: hH, fH: fH, btnY: this.h - fH };
    };

    Game.prototype.renderSelect = function() {
        var ctx = this.ctx, w = this.w, h = this.h;
        var bg = ctx.createLinearGradient(0,0,0,h);
        bg.addColorStop(0,'#0a1628'); bg.addColorStop(1,'#142840');
        ctx.fillStyle = bg; ctx.fillRect(0,0,w,h);
        var L = this.getSelectLayout();

        ctx.fillStyle='#FFF'; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.font = 'bold '+Math.max(15,w*0.045)+'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('VALITSE JOUKKUEESI', w/2, L.hH/2);

        for (var i = 0; i < L.cells.length; i++) {
            var c = L.cells[i], sel = (this.selectedTeamIndex === c.idx);
            ctx.fillStyle = sel ? 'rgba(100,180,255,0.25)' : 'rgba(255,255,255,0.04)';
            this.rrFill(c.x, c.y+2, c.w, c.h-4, 8);
            if (sel) { ctx.strokeStyle='#4488FF'; ctx.lineWidth=2.5; this.rrStroke(c.x, c.y+2, c.w, c.h-4, 8); }
            var ls = Math.min(c.w*0.44, (c.h-20)*0.5);
            this.drawTeamLogo(c.team, c.x+c.w/2, c.y+c.h*0.36, ls, sel);
            ctx.fillStyle = sel ? '#FFF' : 'rgba(255,255,255,0.6)';
            ctx.font = Math.max(8,ls*0.35)+'px "Segoe UI",Arial,sans-serif';
            ctx.textAlign='center'; ctx.fillText(c.team.name, c.x+c.w/2, c.y+c.h*0.82);
        }

        if (this.selectedTeamIndex >= 0) {
            var bw=w*0.5, bh=Math.max(40,L.fH*0.65), bx=(w-bw)/2, by=L.btnY+(L.fH-bh)/2;
            this.selectPlayBtn = { x:bx, y:by, w:bw, h:bh };
            ctx.shadowColor='#44CC44'; ctx.shadowBlur=12;
            ctx.fillStyle='#228822'; this.rrFill(bx,by,bw,bh,bh/2);
            ctx.shadowBlur=0;
            ctx.fillStyle='#FFF'; ctx.font='bold '+Math.max(14,bh*0.42)+'px "Segoe UI",Arial,sans-serif';
            ctx.textAlign='center'; ctx.textBaseline='middle';
            ctx.fillText('PELAA \u25B6', w/2, by+bh/2);
        }
    };

    Game.prototype.handleSelectInput = function(x, y) {
        var L = this.getSelectLayout();
        for (var i = 0; i < L.cells.length; i++) {
            var c = L.cells[i];
            if (x>=c.x && x<=c.x+c.w && y>=c.y && y<=c.y+c.h) {
                this.selectedTeamIndex = c.idx; this.selectedTeam = c.team; sfxSelect(); return;
            }
        }
        if (this.selectedTeamIndex >= 0 && this.hit(this.selectPlayBtn, x, y)) this.startGame();
    };

    // =============================================
    // PELIN ALOITUS
    // =============================================
    Game.prototype.startGame = function() {
        this.state = STATE.PLAYING;
        this.level = 1; this.lives = 3; this.score = 0;
        this.obstacles = []; this.hearts = []; this.particles = [];
        this.invincibleTimer = 0; this.stepCooldown = 0; this.hitFlashTimer = 0;
        this.playerStep = 0;
        this.cameraX = 0;
        this.targetCameraX = 0;
        this.initStepConfigs();
        sfxSelect();
    };

    Game.prototype.initStepConfigs = function() {
        // Vaikealla kaikki sarakkeet aktiivisia alusta asti
        var allActive = this.difficulty === 'hard';
        // Aktiivisten estesarakkeiden määrä kasvaa kentittäin
        var activeLanes = allActive ? NUM_OBSTACLE_LANES : Math.min(NUM_OBSTACLE_LANES, Math.floor(NUM_OBSTACLE_LANES * 0.4) + (this.level - 1) * 2);
        // Valitaan tasaisesti jakautuneet sarakkeet
        var activeSet = {};
        var spacing = NUM_OBSTACLE_LANES / activeLanes;
        for (var a = 0; a < activeLanes; a++) {
            activeSet[Math.floor(a * spacing)] = true;
        }
        this.stepConfigs = [];
        for (var i = 0; i < NUM_OBSTACLE_LANES; i++) {
            this.stepConfigs.push({
                dir: (i % 2 === 0) ? 1 : -1,
                timer: 0.3 + Math.random() * 1.0,
                active: !!activeSet[i]
            });
        }
    };

    // =============================================
    // PELAAMINEN
    // =============================================
    Game.prototype.updatePlaying = function(dt) {
        if (this.invincibleTimer > 0) this.invincibleTimer -= dt;

        // Esteiden nopeus ja tiheys kasvaen kentittäin
        var baseSpeed = this.playH * 0.10;
        var lvlSpeed = baseSpeed + (this.level - 1) * this.playH * 0.025;
        var baseIntv = 4.0;
        var lvlIntv = Math.max(0.6, baseIntv - (this.level - 1) * 0.2);

        for (var i = 0; i < this.stepConfigs.length; i++) {
            var sc = this.stepConfigs[i];
            if (!sc.active) continue;
            sc.timer -= dt;
            if (sc.timer <= 0) {
                this.spawnInStep(i + 1, sc.dir, lvlSpeed);
                sc.timer = lvlIntv * (0.5 + Math.random() * 1.0);
            }
        }

        // Päivitä esteet (pystyliike)
        for (var j = 0; j < this.obstacles.length; j++) {
            var o = this.obstacles[j];
            o.y += o.dir * o.speed * dt;
        }

        // Päivitä sydämet (pystyliike)
        for (var hj = 0; hj < this.hearts.length; hj++) {
            var ht = this.hearts[hj];
            ht.y += ht.dir * ht.speed * dt;
        }

        // Poista pelialueen ulkopuoliset
        var visible = [];
        for (var k = 0; k < this.obstacles.length; k++) {
            var ob = this.obstacles[k];
            if (ob.y > -ob.size * 2 && ob.y < this.playH + ob.size * 2) visible.push(ob);
        }
        this.obstacles = visible;

        var visibleH = [];
        for (var hk = 0; hk < this.hearts.length; hk++) {
            var hob = this.hearts[hk];
            if (hob.y > -hob.size * 2 && hob.y < this.playH + hob.size * 2) visibleH.push(hob);
        }
        this.hearts = visibleH;

        // Sydämen keräystarkistus
        if (this.playerStep >= 1 && this.playerStep <= NUM_OBSTACLE_LANES) {
            var phY = this.playH / 2;
            for (var hm = this.hearts.length - 1; hm >= 0; hm--) {
                var hrt = this.hearts[hm];
                if (hrt.step !== this.playerStep) continue;
                var hdy = phY - hrt.y;
                if (Math.abs(hdy) < (this.playerSize + hrt.size) * 0.45) {
                    if (this.lives < MAX_LIVES) {
                        this.lives++;
                        sfxHeart();
                        // Partikkeliefekti (vaaleanpunainen)
                        var hpx = this.getStepX(hrt.step);
                        for (var hp = 0; hp < 12; hp++) this.particles.push(new Particle(hpx, hrt.y, '#FF69B4'));
                    }
                    this.hearts.splice(hm, 1);
                }
            }
        }

        // Törmäystarkistus
        if (this.invincibleTimer <= 0 && this.playerStep >= 1 && this.playerStep <= NUM_OBSTACLE_LANES) {
            var py = this.playH / 2;
            for (var m = 0; m < this.obstacles.length; m++) {
                var obs = this.obstacles[m];
                if (obs.step !== this.playerStep) continue;
                var dy = py - obs.y;
                if (Math.abs(dy) < (this.playerSize + obs.size) * 0.4) {
                    this.loseLife();
                    break;
                }
            }
        }
    };

    Game.prototype.spawnInStep = function(step, dir, speed) {
        // Sydän-spawni (jos elämät < max)
        if (this.lives < MAX_LIVES && Math.random() < HEART_SPAWN_CHANCE) {
            var hSpd = speed * (0.6 + Math.random() * 0.3);
            var hY = (dir > 0) ? -this.logoSize : (this.playH + this.logoSize);
            this.hearts.push(new Heart(step, hY, dir, hSpd, this.logoSize * 0.8));
            return; // Sydän korvaa yhden esteen
        }
        var others = [];
        for (var i = 0; i < TEAMS.length; i++) {
            if (TEAMS[i].id !== this.selectedTeam.id) others.push(TEAMS[i]);
        }
        var team = others[Math.floor(Math.random() * others.length)];
        var spd = speed * (0.8 + Math.random() * 0.4);
        var y = (dir > 0) ? -this.logoSize : (this.playH + this.logoSize);
        this.obstacles.push(new Obstacle(step, y, dir, team, spd, this.logoSize));
    };

    Game.prototype.stepForward = function() {
        if (this.stepCooldown > 0 || this.hitFlashTimer > 0.5) return;
        if (this.playerStep >= TOTAL_STEPS - 1) return;
        this.playerStep++;
        this.stepCooldown = 0.2;

        // Kamera seuraa pelaajaa (pelaaja ~30% vasemmasta reunasta)
        this.targetCameraX = Math.max(0, Math.min(
            this.getStepX(this.playerStep) - this.w * 0.3,
            this.rinkWorldW - this.w
        ));

        sfxStep();
        if (this.playerStep >= TOTAL_STEPS - 1) this.completeLevel();
    };

    Game.prototype.stepBack = function() {
        if (this.stepCooldown > 0 || this.hitFlashTimer > 0.5) return;
        if (this.playerStep <= 0) return;
        this.playerStep--;
        this.stepCooldown = 0.2;

        this.targetCameraX = Math.max(0, Math.min(
            this.getStepX(this.playerStep) - this.w * 0.3,
            this.rinkWorldW - this.w
        ));

        sfxStep();
    };

    Game.prototype.completeLevel = function() {
        this.state = STATE.LEVEL_COMPLETE;
        this.stateTimer = 3.0;
        this.levelCompletePhase = 'scroll'; // 'scroll' -> 'show'
        var multiplier = this.difficulty === 'hard' ? 3 : 1;
        this.score += this.level * 100 * multiplier;

        // Scrollaa kamera kaukalon oikeaan reunaan
        this.targetCameraX = Math.max(0, this.rinkWorldW - this.w);
        sfxLevel();
    };

    Game.prototype.loseLife = function() {
        this.lives--;
        this.invincibleTimer = 1.5;
        this.hitFlashTimer = 1.2;
        this.shakeAmt = 14; this.shakeDur = 0.35;

        var px = this.getStepX(this.playerStep);
        var py = this.playH / 2;
        for (var i = 0; i < 20; i++) this.particles.push(new Particle(px, py, '#FF3333'));

        sfxHit();

        if (this.lives <= 0) {
            this.state = STATE.GAME_OVER;
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('kaukaloPeliHighScore', this.highScore.toString());
            }
            sfxGameOver();
        } else {
            this.playerStep = 0;
            this.targetCameraX = 0;
        }
    };

    // =============================================
    // PIIRTÄMINEN: PELAAMINEN
    // =============================================
    Game.prototype.renderPlaying = function() {
        var ctx = this.ctx;

        // Tausta
        ctx.fillStyle = '#0a1628';
        ctx.fillRect(0, 0, this.w, this.h);

        // Pelialue clipattu + kamera-transform
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, this.playTop, this.w, this.playH);
        ctx.clip();
        ctx.translate(-this.cameraX, this.playTop);

        this.drawRink();
        this.drawSafeZones();
        this.drawObstacles();
        this.drawHearts();
        this.drawPlayer();
        this.drawParticles();

        ctx.restore();

        // UI-elementit (ruutukoordinaatit)
        this.drawHitFlash();
        this.drawHUD();
        this.drawControls();
    };

    // ---- KAUKALO (vaaka, scrollaava) ----
    Game.prototype.drawRink = function() {
        var ctx = this.ctx;
        var rw = this.rinkWorldW;
        var rh = this.playH;
        var cr = Math.min(rw * 0.012, rh * 0.08);
        var sw = this.stepWidth;
        var cx = rw / 2;
        var cy = rh / 2;

        // Jää (rounded rect + clip)
        ctx.save();
        ctx.beginPath();
        this.buildRR(0, 0, rw, rh, cr);
        ctx.clip();

        // Jään gradient
        var ice = ctx.createLinearGradient(0, 0, 0, rh);
        ice.addColorStop(0, '#D8EEF8');
        ice.addColorStop(0.5, '#EDF7FF');
        ice.addColorStop(1, '#D8EEF8');
        ctx.fillStyle = ice;
        ctx.fillRect(0, 0, rw, rh);

        // Aloitusalue (vasen, sinertävä)
        ctx.fillStyle = 'rgba(80,150,220,0.12)';
        ctx.fillRect(0, 0, sw, rh);

        // Maalialue (oikea, vihertävä)
        ctx.fillStyle = 'rgba(80,200,120,0.15)';
        ctx.fillRect(rw - sw, 0, sw, rh);

        // ---- Maaliviivat (pystyt, punaiset) ----
        var goalLineL = sw;
        var goalLineR = rw - sw;
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(goalLineL, 0); ctx.lineTo(goalLineL, rh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(goalLineR, 0); ctx.lineTo(goalLineR, rh); ctx.stroke();

        // ---- Maalin crease (puolikaaret) ----
        var creaseR = Math.min(sw * 0.35, rh * 0.12);
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 2;
        // Vasen maali (kaari oikealle)
        ctx.beginPath(); ctx.arc(goalLineL, cy, creaseR, -Math.PI/2, Math.PI/2); ctx.stroke();
        // Oikea maali (kaari vasemmalle)
        ctx.beginPath(); ctx.arc(goalLineR, cy, creaseR, Math.PI/2, -Math.PI/2); ctx.stroke();

        // Maaliverkot (ristikko)
        ctx.strokeStyle = 'rgba(200,0,0,0.15)'; ctx.lineWidth = 1;
        var netW = creaseR * 0.7, netH = creaseR * 1.4, netStep = 5;
        // Vasen verkko
        var ny, nx;
        for (ny = cy - netH/2; ny <= cy + netH/2; ny += netStep) {
            ctx.beginPath(); ctx.moveTo(goalLineL - netW, ny); ctx.lineTo(goalLineL, ny); ctx.stroke();
        }
        for (nx = goalLineL - netW; nx <= goalLineL; nx += netStep) {
            ctx.beginPath(); ctx.moveTo(nx, cy - netH/2); ctx.lineTo(nx, cy + netH/2); ctx.stroke();
        }
        // Oikea verkko
        for (ny = cy - netH/2; ny <= cy + netH/2; ny += netStep) {
            ctx.beginPath(); ctx.moveTo(goalLineR, ny); ctx.lineTo(goalLineR + netW, ny); ctx.stroke();
        }
        for (nx = goalLineR; nx <= goalLineR + netW; nx += netStep) {
            ctx.beginPath(); ctx.moveTo(nx, cy - netH/2); ctx.lineTo(nx, cy + netH/2); ctx.stroke();
        }

        // ---- Siniset viivat ----
        var blueLineL = rw * 0.30;
        var blueLineR = rw * 0.70;
        ctx.strokeStyle = BLUE_LINE; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(blueLineL, 0); ctx.lineTo(blueLineL, rh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(blueLineR, 0); ctx.lineTo(blueLineR, rh); ctx.stroke();

        // ---- Punainen keskiviiva (katkoviiva) ----
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, rh); ctx.stroke();
        ctx.setLineDash([]);

        // ---- Keskiympyrä ----
        var circR = Math.min(rw * 0.04, rh * 0.12);
        ctx.strokeStyle = BLUE_LINE; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(cx, cy, circR, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = BLUE_LINE;
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

        // ---- Aloitusympyrät (4 kpl) ----
        var foR = Math.min(rw * 0.03, rh * 0.10);
        var foLocs = [
            { x: (goalLineL + blueLineL) / 2, y: rh * 0.28 },
            { x: (goalLineL + blueLineL) / 2, y: rh * 0.72 },
            { x: (goalLineR + blueLineR) / 2, y: rh * 0.28 },
            { x: (goalLineR + blueLineR) / 2, y: rh * 0.72 }
        ];
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 2;
        for (var fi = 0; fi < foLocs.length; fi++) {
            var foc = foLocs[fi];
            ctx.beginPath(); ctx.arc(foc.x, foc.y, foR, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = RED_LINE;
            ctx.beginPath(); ctx.arc(foc.x, foc.y, 3, 0, Math.PI * 2); ctx.fill();
            // Hash-merkit
            var hh = foR * 0.45, hw = foR * 0.3;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(foc.x - foR - 2, foc.y - hw); ctx.lineTo(foc.x - foR + hh, foc.y - hw); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(foc.x - foR - 2, foc.y + hw); ctx.lineTo(foc.x - foR + hh, foc.y + hw); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(foc.x + foR + 2, foc.y - hw); ctx.lineTo(foc.x + foR - hh, foc.y - hw); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(foc.x + foR + 2, foc.y + hw); ctx.lineTo(foc.x + foR - hh, foc.y + hw); ctx.stroke();
        }

        // Neutraalit aloituspisteet
        var nDots = [
            { x: cx - rw * 0.04, y: rh * 0.28 }, { x: cx + rw * 0.04, y: rh * 0.28 },
            { x: cx - rw * 0.04, y: rh * 0.72 }, { x: cx + rw * 0.04, y: rh * 0.72 }
        ];
        ctx.fillStyle = RED_LINE;
        for (var ni = 0; ni < nDots.length; ni++) {
            ctx.beginPath(); ctx.arc(nDots[ni].x, nDots[ni].y, 3, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();

        // ---- Laidat (reunus) ----
        ctx.strokeStyle = BOARD_COLOR; ctx.lineWidth = 5;
        ctx.beginPath();
        this.buildRR(0, 0, rw, rh, cr);
        ctx.stroke();

        // ---- Tekstit ----
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var zf = Math.max(10, rh * 0.03);

        ctx.fillStyle = 'rgba(0,50,100,0.35)';
        ctx.font = 'bold ' + zf + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('ALOITUS', sw / 2, cy);

        ctx.fillStyle = 'rgba(0,100,0,0.45)';
        ctx.font = 'bold ' + zf + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('MAALI!', rw - sw / 2, cy);
    };

    // ---- TURVA-ALUEET (tyhjät sarakkeet) ----
    Game.prototype.drawSafeZones = function() {
        var ctx = this.ctx;
        var sw = this.stepWidth;
        var rh = this.playH;
        var cy = rh / 2;

        for (var i = 0; i < this.stepConfigs.length; i++) {
            if (this.stepConfigs[i].active) continue;

            var step = i + 1; // stepConfigs[0] = step 1
            var cx = this.getStepX(step);

            // Vihreä läpinäkyvä raita
            ctx.fillStyle = 'rgba(60,200,100,0.08)';
            ctx.fillRect(cx - sw / 2, 0, sw, rh);

            // Katkoviivareuna
            ctx.strokeStyle = 'rgba(60,200,100,0.25)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(cx - sw / 2, 0);
            ctx.lineTo(cx - sw / 2, rh);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + sw / 2, 0);
            ctx.lineTo(cx + sw / 2, rh);
            ctx.stroke();
            ctx.setLineDash([]);

            // Tähti-ikoni keskellä
            var starR = Math.max(8, sw * 0.12);
            this.drawStar(ctx, cx, cy, starR, 5, 0.5);
        }
    };

    // Piirtää tähden
    Game.prototype.drawStar = function(ctx, cx, cy, r, points, innerRatio) {
        ctx.fillStyle = 'rgba(60,200,100,0.3)';
        ctx.beginPath();
        for (var i = 0; i <= points * 2; i++) {
            var angle = -Math.PI / 2 + (i * Math.PI / points);
            var radius = (i % 2 === 0) ? r : r * innerRatio;
            var px = cx + Math.cos(angle) * radius;
            var py = cy + Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
    };

    Game.prototype.drawObstacles = function() {
        for (var i = 0; i < this.obstacles.length; i++) {
            var o = this.obstacles[i];
            var ox = this.getStepX(o.step);
            this.drawTeamLogo(o.team, ox, o.y, o.size, false);
        }
    };

    Game.prototype.drawHearts = function() {
        var ctx = this.ctx;
        for (var i = 0; i < this.hearts.length; i++) {
            var h = this.hearts[i];
            var hx = this.getStepX(h.step);
            var hs = h.size * 0.5;
            this.drawHeartShape(ctx, hx, h.y, hs);
        }
    };

    // Piirtää sydämen muodon
    Game.prototype.drawHeartShape = function(ctx, cx, cy, size) {
        ctx.save();
        ctx.translate(cx, cy);

        // Hehku
        ctx.shadowColor = '#FF69B4';
        ctx.shadowBlur = size * 0.6;

        ctx.fillStyle = '#FF2D55';
        ctx.beginPath();
        var s = size;
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s * 0.05, s * 0.15, -s * 0.55, s * 0.1, -s * 0.55, -s * 0.2);
        ctx.bezierCurveTo(-s * 0.55, -s * 0.55, -s * 0.2, -s * 0.65, 0, -s * 0.35);
        ctx.bezierCurveTo(s * 0.2, -s * 0.65, s * 0.55, -s * 0.55, s * 0.55, -s * 0.2);
        ctx.bezierCurveTo(s * 0.55, s * 0.1, s * 0.05, s * 0.15, 0, s * 0.35);
        ctx.closePath();
        ctx.fill();

        // Kiilto
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.ellipse(-s * 0.2, -s * 0.25, s * 0.12, s * 0.08, -0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.restore();
    };

    Game.prototype.drawPlayer = function() {
        if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 8) % 2 === 0) return;
        var px = this.getStepX(this.playerStep);
        var py = this.playH / 2;
        this.drawTeamLogo(this.selectedTeam, px, py, this.playerSize, true);
    };

    Game.prototype.drawParticles = function() {
        for (var i = 0; i < this.particles.length; i++) this.particles[i].draw(this.ctx);
    };

    // ---- Törmäysefekti (punainen välähdys) ----
    Game.prototype.drawHitFlash = function() {
        if (this.hitFlashTimer <= 0) return;
        var ctx = this.ctx;
        var alpha = Math.min(0.6, this.hitFlashTimer * 0.6);

        var grad = ctx.createLinearGradient(0, this.playTop, 0, this.playTop + this.playH);
        grad.addColorStop(0, 'rgba(200,0,0,' + alpha + ')');
        grad.addColorStop(0.5, 'rgba(150,0,0,' + (alpha * 0.7) + ')');
        grad.addColorStop(1, 'rgba(80,0,0,' + (alpha * 0.3) + ')');
        ctx.fillStyle = grad;
        ctx.fillRect(0, this.playTop, this.w, this.playH);

        if (this.hitFlashTimer > 0.4) {
            var ta = Math.min(1, (this.hitFlashTimer - 0.4) * 2);
            ctx.globalAlpha = ta;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            var fs = Math.max(28, this.w * 0.09);
            ctx.font = 'bold ' + fs + 'px "Segoe UI",Arial,sans-serif';
            ctx.fillStyle = '#FFFFFF';
            var cy = this.playTop + this.playH / 2;
            ctx.fillText('T\u00D6RM\u00C4YS!', this.w / 2, cy);

            if (this.lives > 0) {
                ctx.font = Math.max(16, fs * 0.5) + 'px "Segoe UI",Arial,sans-serif';
                ctx.fillText('El\u00E4mi\u00E4 j\u00E4ljell\u00E4: ' + this.lives, this.w / 2, cy + fs * 1.2);
            }
            ctx.globalAlpha = 1;
        }
    };

    Game.prototype.drawHUD = function() {
        var ctx = this.ctx;
        ctx.fillStyle = HUD_BG; ctx.fillRect(0, 0, this.w, this.hudH);
        var py = this.hudH / 2, fs = Math.max(12, this.hudH * 0.42);

        ctx.textBaseline = 'middle';
        // Elämät
        ctx.font = fs + 'px Arial'; ctx.textAlign = 'left';
        var h = '';
        for (var i = 0; i < MAX_LIVES; i++) h += (i < this.lives) ? '\u2764\uFE0F ' : '\u{1F5A4} ';
        ctx.fillStyle = '#FFF'; ctx.fillText(h, 8, py);

        // Kenttä
        ctx.font = 'bold ' + fs + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillStyle = '#FFF'; ctx.textAlign = 'center';
        ctx.fillText('KENTT\u00C4 ' + this.level, this.w / 2, py);

        // Pisteet
        ctx.textAlign = 'right';
        ctx.fillText('' + this.score, this.w - 8, py);
    };

    Game.prototype.drawControls = function() {
        var ctx = this.ctx;
        var w = this.w, ctop = this.h - this.ctrlH, ch = this.ctrlH;
        ctx.fillStyle = CTRL_BG; ctx.fillRect(0, ctop, w, ch);

        var pad = 10;
        var by = ctop + pad, bh = ch - pad * 2;
        var canStep = this.playerStep < TOTAL_STEPS - 1 && this.stepCooldown <= 0 && this.hitFlashTimer < 0.5;
        var canBack = this.playerStep > 0 && this.stepCooldown <= 0 && this.hitFlashTimer < 0.5;
        var bf = Math.max(16, bh * 0.4);

        if (this.difficulty === 'easy') {
            // Kaksi nappia: TAKAISIN (30%) | SEURAAVA (70%)
            var backW = (w - pad * 3) * 0.30;
            var nextW = (w - pad * 3) * 0.70;
            var backX = pad, nextX = pad * 2 + backW;

            // TAKAISIN
            this.backBtn = { x: backX, y: by, w: backW, h: bh };
            ctx.fillStyle = canBack ? '#8a4a1a' : 'rgba(138,74,26,0.3)';
            this.rrFill(backX, by, backW, bh, 14);
            if (canBack) { ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; this.rrStroke(backX, by, backW, bh, 14); }
            ctx.fillStyle = canBack ? '#FFF' : 'rgba(255,255,255,0.3)';
            ctx.font = 'bold ' + Math.max(14, bh * 0.35) + 'px "Segoe UI",Arial,sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('\u25C0', backX + backW / 2, by + bh / 2);

            // SEURAAVA
            this.nextBtn = { x: nextX, y: by, w: nextW, h: bh };
            ctx.fillStyle = canStep ? '#1a8a2e' : 'rgba(26,138,46,0.3)';
            this.rrFill(nextX, by, nextW, bh, 14);
            if (canStep) { ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; this.rrStroke(nextX, by, nextW, bh, 14); }
            ctx.fillStyle = canStep ? '#FFF' : 'rgba(255,255,255,0.3)';
            ctx.font = 'bold ' + bf + 'px "Segoe UI",Arial,sans-serif';
            ctx.fillText('SEURAAVA \u25B6', nextX + nextW / 2, by + bh / 2);
        } else {
            // Yksi iso SEURAAVA-nappi
            var bw = w - pad * 2;
            this.nextBtn = { x: pad, y: by, w: bw, h: bh };
            this.backBtn = null;
            ctx.fillStyle = canStep ? '#1a8a2e' : 'rgba(26,138,46,0.3)';
            this.rrFill(pad, by, bw, bh, 14);
            if (canStep) { ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; this.rrStroke(pad, by, bw, bh, 14); }
            ctx.fillStyle = canStep ? '#FFF' : 'rgba(255,255,255,0.3)';
            ctx.font = 'bold ' + bf + 'px "Segoe UI",Arial,sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('SEURAAVA \u25B6', w / 2, by + bh / 2);
        }

        // Etenemispallot
        var dotR = Math.min(4, bh * 0.06);
        var dotW = dotR * 2.8 * TOTAL_STEPS;
        var dotStartX = w / 2 - dotW / 2;
        var dotY = by + bh - dotR * 3;
        for (var d = 0; d < TOTAL_STEPS; d++) {
            var dx = dotStartX + d * dotR * 2.8 + dotR;
            ctx.beginPath(); ctx.arc(dx, dotY, dotR, 0, Math.PI * 2);
            if (d === this.playerStep) {
                ctx.fillStyle = '#FFD700';
            } else if (d === 0) {
                ctx.fillStyle = 'rgba(80,150,220,0.5)';
            } else if (d === TOTAL_STEPS - 1) {
                ctx.fillStyle = 'rgba(80,200,120,0.5)';
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.18)';
            }
            ctx.fill();
        }
    };

    // =============================================
    // KENTTÄ LÄPÄISTY
    // =============================================
    Game.prototype.updateLevelComplete = function(dt) {
        this.stateTimer -= dt;

        // Scroll-vaihe: kamera liikkuu maaliin, sitten partikkelit + overlay
        if (this.levelCompletePhase === 'scroll') {
            var diff = Math.abs(this.cameraX - this.targetCameraX);
            if (diff < 2 || this.stateTimer < 1.5) {
                this.levelCompletePhase = 'show';
                // Partikkelit maalissa
                var px = this.getStepX(this.playerStep);
                var py = this.playH / 2;
                var colors = ['#FFD700','#FF6B6B','#4ECDC4','#45B7D1','#96CEB4','#FFFFFF'];
                for (var i = 0; i < 40; i++) this.particles.push(new Particle(px, py, colors[Math.floor(Math.random()*colors.length)]));
            }
        }

        if (this.stateTimer <= 0) {
            this.level++;
            this.obstacles = [];
            this.playerStep = 0;
            this.cameraX = 0;
            this.targetCameraX = 0;
            this.initStepConfigs();
            this.state = STATE.PLAYING;
        }
    };

    Game.prototype.renderLevelComplete = function() {
        this.renderPlaying();

        // Näytä overlay vasta kun scroll-vaihe ohi
        if (this.levelCompletePhase !== 'show') return;

        var ctx = this.ctx;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, this.w, this.h);
        var cy = this.playTop + this.playH / 2;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD700';
        var big = Math.max(24, this.w * 0.08);
        ctx.font = 'bold ' + big + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('KENTT\u00C4 ' + this.level, this.w / 2, cy - big * 0.6);
        ctx.fillText('L\u00C4P\u00C4ISTY! \u2B50', this.w / 2, cy + big * 0.6);
        ctx.fillStyle = '#FFF';
        ctx.font = Math.max(16, this.w * 0.05) + 'px "Segoe UI",Arial,sans-serif';
        var multiplier = this.difficulty === 'hard' ? 3 : 1;
        ctx.fillText('+' + (this.level * 100 * multiplier) + ' pistett\u00E4', this.w / 2, cy + big * 2);
    };

    // =============================================
    // PELI OHI
    // =============================================
    Game.prototype.renderGameOver = function() {
        var ctx = this.ctx, w = this.w, h = this.h;
        var bg = ctx.createLinearGradient(0,0,0,h);
        bg.addColorStop(0,'#1a0505'); bg.addColorStop(0.3,'#3a1010'); bg.addColorStop(0.7,'#2a0808'); bg.addColorStop(1,'#1a0505');
        ctx.fillStyle = bg; ctx.fillRect(0,0,w,h);

        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var ts = Math.max(26, w*0.09);
        ctx.fillStyle = '#FF4444'; ctx.font = 'bold '+ts+'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('PELI OHI!', w/2, h*0.12);

        if (this.selectedTeam) this.drawTeamLogo(this.selectedTeam, w/2, h*0.27, 55, true);

        var ss = Math.max(16, w*0.048);
        ctx.font = ss+'px "Segoe UI",Arial,sans-serif'; ctx.fillStyle='#FFF';
        ctx.fillText('Pisteet: '+this.score, w/2, h*0.42);
        ctx.fillText('Kentt\u00E4: '+this.level, w/2, h*0.49);
        ctx.fillStyle = '#FFD700'; ctx.font = 'bold '+ss+'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('\u{1F3C6} Enn\u00E4tys: '+this.highScore, w/2, h*0.59);

        var bw = w*0.6, bh = Math.max(42, h*0.06);
        var ry = h*0.71;
        this.goRestartBtn = { x:(w-bw)/2, y:ry, w:bw, h:bh };
        ctx.fillStyle = '#228822'; this.rrFill((w-bw)/2, ry, bw, bh, bh/2);
        ctx.fillStyle = '#FFF'; ctx.font = 'bold '+Math.max(14,bh*0.42)+'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('PELAA UUDESTAAN', w/2, ry+bh/2);

        var my = h*0.82;
        this.goMenuBtn = { x:(w-bw)/2, y:my, w:bw, h:bh };
        ctx.fillStyle = '#2266AA'; this.rrFill((w-bw)/2, my, bw, bh, bh/2);
        ctx.fillStyle = '#FFF'; ctx.fillText('VALIKKO', w/2, my+bh/2);
        this.drawParticles();
    };

    Game.prototype.handleGOInput = function(x, y) {
        if (this.hit(this.goRestartBtn, x, y)) { this.startGame(); return; }
        if (this.hit(this.goMenuBtn, x, y)) { this.state = STATE.MENU; sfxSelect(); }
    };

    // =============================================
    // LOGO-PIIRTO
    // =============================================
    Game.prototype.drawTeamLogo = function(team, x, y, size, glow) {
        var ctx = this.ctx;
        var img = this.logoImages[team.id];

        if (img) {
            if (glow) { ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 14; }
            var aspect = img.width / img.height;
            var drawW, drawH;
            if (aspect >= 1) {
                drawW = size;
                drawH = size / aspect;
            } else {
                drawH = size;
                drawW = size * aspect;
            }
            ctx.drawImage(img, x - drawW / 2, y - drawH / 2, drawW, drawH);
            ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
            return;
        }

        // Fallback: yksinkertainen ympyrä + nimi
        var r = size / 2;
        ctx.fillStyle = '#555';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        var fs = r * 0.5;
        ctx.font = 'bold ' + fs + 'px "Segoe UI",Arial,sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(team.name, x, y);
    };

    // =============================================
    // APURIT
    // =============================================
    Game.prototype.buildRR = function(x, y, w, h, r) {
        var ctx = this.ctx;
        ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
        ctx.quadraticCurveTo(x+w,y, x+w,y+r); ctx.lineTo(x+w,y+h-r);
        ctx.quadraticCurveTo(x+w,y+h, x+w-r,y+h); ctx.lineTo(x+r,y+h);
        ctx.quadraticCurveTo(x,y+h, x,y+h-r); ctx.lineTo(x,y+r);
        ctx.quadraticCurveTo(x,y, x+r,y);
        ctx.closePath();
    };

    Game.prototype.rrFill = function(x, y, w, h, r) {
        this.ctx.beginPath(); this.buildRR(x,y,w,h,r); this.ctx.fill();
    };

    Game.prototype.rrStroke = function(x, y, w, h, r) {
        this.ctx.beginPath(); this.buildRR(x,y,w,h,r); this.ctx.stroke();
    };

    // ---- Käynnistys ----
    window.addEventListener('load', function() { new Game(); });

})();
