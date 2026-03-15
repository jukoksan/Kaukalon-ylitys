// ============================================
// KAUKALON YLITYS v3 – Frogger-tyylinen
// Pystykaukalo, pelaaja alhaalta ylös
// Esteet liikkuvat vaakasuunnassa kaistoissa
// Vain SEURAAVA-nappi
// ============================================

(function () {
    'use strict';

    var STATE = { MENU: 0, SELECT: 1, PLAYING: 2, LEVEL_COMPLETE: 3, GAME_OVER: 4 };
    var NUM_LANES = 6; // estekaistat (1–6), lane 0 = aloitus, lane 7 = maali

    // ---- Värit ----
    var HUD_BG = '#1B2838';
    var CTRL_BG = '#0D1520';
    var BOARD_BLUE = '#1B3A6B';
    var RED_LINE = '#CC0000';
    var BLUE_LINE = '#003893';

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

    // ---- Este ----
    function Obstacle(lane, x, dir, team, speed, size) {
        this.lane = lane; this.x = x; this.dir = dir;
        this.team = team; this.speed = speed; this.size = size;
        this.y = 0; // lasketaan päivityksessä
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

        // Pelaaja
        this.playerLane = 0;
        this.playerSize = 0;

        // Data
        this.obstacles = [];
        this.particles = [];
        this.level = 1;
        this.lives = 3;
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('kaukaloPeliHighScore')) || 0;

        // Kaistakonfiguraatiot (per estekaista)
        this.laneConfigs = [];

        // Ajastimet
        this.lastTime = 0;
        this.stateTimer = 0;
        this.invincibleTimer = 0;
        this.stepCooldown = 0;
        this.hitFlashTimer = 0;

        // Layout
        this.w = 0; this.h = 0;
        this.hudH = 0; this.ctrlH = 0;
        this.rinkTop = 0; this.rinkBot = 0; this.rinkH = 0;
        this.rinkLeft = 0; this.rinkRight = 0; this.rinkW = 0;
        this.logoSize = 0;

        // Napit
        this.nextBtn = null;
        this.menuPlayBtn = null;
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
                img.onerror = function() { /* fallback piirrettyyn logoon */ };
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
        this.rinkTop = this.hudH;
        this.rinkBot = this.h - this.ctrlH;
        this.rinkH = this.rinkBot - this.rinkTop;

        var pad = Math.max(4, this.w * 0.02);
        this.rinkLeft = pad;
        this.rinkRight = this.w - pad;
        this.rinkW = this.rinkRight - this.rinkLeft;

        this.logoSize = Math.max(20, Math.min(this.rinkW / 9, this.rinkH / (NUM_LANES + 3)));
        this.playerSize = this.logoSize * 1.2;
    };

    // Kaistan Y-keskikohta (lane 0 = alhaalla, lane 7 = ylhäällä)
    Game.prototype.getLaneY = function(lane) {
        var total = NUM_LANES + 2;
        return this.rinkBot - (lane + 0.5) * (this.rinkH / total);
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
                break;
            case STATE.LEVEL_COMPLETE: this.stateTimer = 0; break;
            case STATE.GAME_OVER: this.handleGOInput(p.x, p.y); break;
        }
    };

    Game.prototype.onKey = function(e) {
        if (this.state === STATE.PLAYING) {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === ' ' || e.key === 'd' || e.key === 'w') {
                this.stepForward();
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
        // Partikkelit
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

        if (this.state === STATE.PLAYING) this.updatePlaying(dt);
        else if (this.state === STATE.LEVEL_COMPLETE) this.updateLevelComplete(dt);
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
        ctx.fillText('\u{1F3D2} KAUKALON', w/2, h*0.15);
        ctx.fillText('YLITYS \u{1F3D2}', w/2, h*0.15 + ts*1.2);

        ctx.font = Math.max(12, w*0.035) + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillStyle = '#7BAACC';
        ctx.fillText('J\u00E4\u00E4kiekkoseikkailupeli lapsille', w/2, h*0.32);

        var pulse = 1 + Math.sin(this.menuPulse*2)*0.06;
        this.drawTeamLogo(TEAMS[0], w/2, h*0.45, 50*pulse, true);

        var bw = w*0.55, bh = Math.max(48, h*0.065), bx = (w-bw)/2, by = h*0.60;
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
        this.obstacles = []; this.particles = [];
        this.invincibleTimer = 0; this.stepCooldown = 0; this.hitFlashTimer = 0;
        this.playerLane = 0;
        this.initLanes();
        sfxSelect();
    };

    Game.prototype.initLanes = function() {
        this.laneConfigs = [];
        for (var i = 0; i < NUM_LANES; i++) {
            this.laneConfigs.push({
                dir: (i % 2 === 0) ? 1 : -1,
                timer: 0.3 + Math.random() * 1.0
            });
        }
    };

    // =============================================
    // PELAAMINEN
    // =============================================
    Game.prototype.updatePlaying = function(dt) {
        if (this.invincibleTimer > 0) this.invincibleTimer -= dt;

        // Spawnaus ja liikutus
        var baseSpeed = this.rinkW * 0.18;
        var lvlSpeed  = baseSpeed + (this.level - 1) * this.rinkW * 0.02;
        var baseIntv  = 2.8;
        var lvlIntv   = Math.max(0.7, baseIntv - (this.level - 1) * 0.15);

        for (var i = 0; i < this.laneConfigs.length; i++) {
            var lc = this.laneConfigs[i];
            lc.timer -= dt;
            if (lc.timer <= 0) {
                this.spawnInLane(i + 1, lc.dir, lvlSpeed);
                lc.timer = lvlIntv * (0.5 + Math.random() * 1.0);
            }
        }

        // Päivitä esteet
        for (var j = 0; j < this.obstacles.length; j++) {
            var o = this.obstacles[j];
            o.x += o.dir * o.speed * dt;
            o.y = this.getLaneY(o.lane);
        }

        // Poista näkymättömät
        var visible = [];
        for (var k = 0; k < this.obstacles.length; k++) {
            var ob = this.obstacles[k];
            if (ob.x > -ob.size && ob.x < this.w + ob.size) visible.push(ob);
        }
        this.obstacles = visible;

        // Törmäys
        if (this.invincibleTimer <= 0 && this.playerLane >= 1 && this.playerLane <= NUM_LANES) {
            var px = this.w / 2;
            var py = this.getLaneY(this.playerLane);
            for (var m = 0; m < this.obstacles.length; m++) {
                var obs = this.obstacles[m];
                if (obs.lane !== this.playerLane) continue;
                var dx = px - obs.x;
                var dy = py - obs.y;
                var dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < (this.playerSize + obs.size) * 0.4) {
                    this.loseLife();
                    break;
                }
            }
        }
    };

    Game.prototype.spawnInLane = function(lane, dir, speed) {
        var others = [];
        for (var i = 0; i < TEAMS.length; i++) {
            if (TEAMS[i].id !== this.selectedTeam.id) others.push(TEAMS[i]);
        }
        var team = others[Math.floor(Math.random() * others.length)];
        var spd = speed * (0.8 + Math.random() * 0.4);
        var x = (dir > 0) ? (this.rinkLeft - this.logoSize) : (this.rinkRight + this.logoSize);
        this.obstacles.push(new Obstacle(lane, x, dir, team, spd, this.logoSize));
    };

    Game.prototype.stepForward = function() {
        if (this.stepCooldown > 0 || this.hitFlashTimer > 0.5) return;
        if (this.playerLane > NUM_LANES) return;
        this.playerLane++;
        this.stepCooldown = 0.2;
        sfxStep();
        if (this.playerLane > NUM_LANES) this.completeLevel();
    };

    Game.prototype.completeLevel = function() {
        this.state = STATE.LEVEL_COMPLETE;
        this.stateTimer = 2.0;
        this.score += this.level * 100;
        var cx = this.w / 2, cy = this.getLaneY(this.playerLane);
        var colors = ['#FFD700','#FF6B6B','#4ECDC4','#45B7D1','#96CEB4','#FFFFFF'];
        for (var i = 0; i < 40; i++) this.particles.push(new Particle(cx, cy, colors[Math.floor(Math.random()*colors.length)]));
        sfxLevel();
    };

    Game.prototype.loseLife = function() {
        this.lives--;
        this.invincibleTimer = 1.5;
        this.hitFlashTimer = 1.2;
        this.shakeAmt = 14; this.shakeDur = 0.35;
        var cx = this.w / 2, cy = this.getLaneY(this.playerLane);
        for (var i = 0; i < 20; i++) this.particles.push(new Particle(cx, cy, '#FF3333'));
        sfxHit();
        if (this.lives <= 0) {
            this.state = STATE.GAME_OVER;
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('kaukaloPeliHighScore', this.highScore.toString());
            }
            sfxGameOver();
        } else {
            this.playerLane = 0;
        }
    };

    // =============================================
    // PIIRTÄMINEN: PELAAMINEN
    // =============================================
    Game.prototype.renderPlaying = function() {
        var ctx = this.ctx;

        // Tausta HUD:n ja controlsien ulkopuolella
        ctx.fillStyle = '#0a1628';
        ctx.fillRect(0, 0, this.w, this.h);

        this.drawRink();
        this.drawObstacles();
        this.drawPlayer();
        this.drawParticles();
        this.drawHitFlash();
        this.drawHUD();
        this.drawControls();
    };

    // ---- KAUKALO (oikeat merkinnät) ----
    Game.prototype.drawRink = function() {
        var ctx = this.ctx;
        var rl = this.rinkLeft, rt = this.rinkTop, rw = this.rinkW, rh = this.rinkH;
        var rr = this.rinkRight, rb = this.rinkBot;
        var cr = Math.min(rw * 0.07, rh * 0.03);

        // ---- Jää (rounded rect) ----
        ctx.save();
        ctx.beginPath();
        this.buildRR(rl, rt, rw, rh, cr);
        ctx.clip();

        var ice = ctx.createLinearGradient(rl, rt, rr, rb);
        ice.addColorStop(0, '#D8EEF8'); ice.addColorStop(0.3, '#E4F2FC');
        ice.addColorStop(0.5, '#EDF7FF'); ice.addColorStop(0.7, '#E4F2FC');
        ice.addColorStop(1, '#D8EEF8');
        ctx.fillStyle = ice;
        ctx.fillRect(rl, rt, rw, rh);

        // ---- Kaistojen korostus ----
        var total = NUM_LANES + 2;
        var laneH = rh / total;

        // Aloituskaista (alhaalla) ja maalikaista (ylhäällä)
        // lane 0 = alhaalla
        ctx.fillStyle = 'rgba(80,150,220,0.12)';
        ctx.fillRect(rl, rb - laneH, rw, laneH);
        // lane 7 = ylhäällä
        ctx.fillStyle = 'rgba(80,200,120,0.15)';
        ctx.fillRect(rl, rt, rw, laneH);

        // ---- Maalit (punainen viiva + crease) ----
        var goalTopY = rt + laneH;
        var goalBotY = rb - laneH;

        // Maaliviivat
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(rl, goalTopY); ctx.lineTo(rr, goalTopY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rl, goalBotY); ctx.lineTo(rr, goalBotY); ctx.stroke();

        // Maalin crease (puoliympyrä)
        var creaseR = Math.min(rw * 0.08, laneH * 0.5);
        var cx = rl + rw / 2;
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 2;
        // Ylämaali
        ctx.beginPath(); ctx.arc(cx, goalTopY, creaseR, 0, Math.PI); ctx.stroke();
        // Alamaali
        ctx.beginPath(); ctx.arc(cx, goalBotY, creaseR, Math.PI, Math.PI * 2); ctx.stroke();

        // Maaliverkkoristi
        ctx.strokeStyle = 'rgba(200,0,0,0.15)'; ctx.lineWidth = 1;
        var gNetW = creaseR * 1.4, gNetH = creaseR * 0.7, gNetStep = 5;
        // Ylämaali verkko
        for (var gy = goalTopY - gNetH; gy < goalTopY; gy += gNetStep) { ctx.beginPath(); ctx.moveTo(cx-gNetW/2, gy); ctx.lineTo(cx+gNetW/2, gy); ctx.stroke(); }
        for (var gx = cx - gNetW/2; gx <= cx + gNetW/2; gx += gNetStep) { ctx.beginPath(); ctx.moveTo(gx, goalTopY-gNetH); ctx.lineTo(gx, goalTopY); ctx.stroke(); }
        // Alamaali verkko
        for (var gy2 = goalBotY; gy2 < goalBotY + gNetH; gy2 += gNetStep) { ctx.beginPath(); ctx.moveTo(cx-gNetW/2, gy2); ctx.lineTo(cx+gNetW/2, gy2); ctx.stroke(); }
        for (var gx2 = cx - gNetW/2; gx2 <= cx + gNetW/2; gx2 += gNetStep) { ctx.beginPath(); ctx.moveTo(gx2, goalBotY); ctx.lineTo(gx2, goalBotY+gNetH); ctx.stroke(); }

        // ---- Siniset viivat ----
        var blueTop = rt + laneH * 2.5;  // noin kaistojen 2 ja 3 välissä
        var blueBot = rb - laneH * 2.5;
        ctx.strokeStyle = BLUE_LINE; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(rl, blueTop); ctx.lineTo(rr, blueTop); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rl, blueBot); ctx.lineTo(rr, blueBot); ctx.stroke();

        // ---- Punainen keskiviiva ----
        var centerY = (rt + rb) / 2;
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(rl, centerY); ctx.lineTo(rr, centerY); ctx.stroke();

        // ---- Keskiympyrä ----
        var circR = Math.min(rw * 0.12, rh * 0.06);
        ctx.strokeStyle = BLUE_LINE; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(cx, centerY, circR, 0, Math.PI * 2); ctx.stroke();
        // Keskipiste
        ctx.fillStyle = BLUE_LINE;
        ctx.beginPath(); ctx.arc(cx, centerY, 4, 0, Math.PI * 2); ctx.fill();

        // ---- Aloitusympyrät (faceoff circles) ----
        var foR = Math.min(rw * 0.1, rh * 0.05);
        var foX1 = rl + rw * 0.28, foX2 = rl + rw * 0.72;
        var foLocs = [
            { x: foX1, y: (goalTopY + blueTop) / 2 },
            { x: foX2, y: (goalTopY + blueTop) / 2 },
            { x: foX1, y: (goalBotY + blueBot) / 2 },
            { x: foX2, y: (goalBotY + blueBot) / 2 }
        ];
        ctx.strokeStyle = RED_LINE; ctx.lineWidth = 2;
        for (var fi = 0; fi < foLocs.length; fi++) {
            var foc = foLocs[fi];
            ctx.beginPath(); ctx.arc(foc.x, foc.y, foR, 0, Math.PI * 2); ctx.stroke();
            // Keskipiste
            ctx.fillStyle = RED_LINE;
            ctx.beginPath(); ctx.arc(foc.x, foc.y, 3, 0, Math.PI * 2); ctx.fill();
            // Hash-merkit (L-muotoiset viivat)
            var hh = foR * 0.45, hw = foR * 0.25;
            ctx.lineWidth = 2;
            // Vasen ylä
            ctx.beginPath(); ctx.moveTo(foc.x - hw, foc.y - foR - 2); ctx.lineTo(foc.x - hw, foc.y - foR + hh); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(foc.x + hw, foc.y - foR - 2); ctx.lineTo(foc.x + hw, foc.y - foR + hh); ctx.stroke();
            // Ala
            ctx.beginPath(); ctx.moveTo(foc.x - hw, foc.y + foR + 2); ctx.lineTo(foc.x - hw, foc.y + foR - hh); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(foc.x + hw, foc.y + foR + 2); ctx.lineTo(foc.x + hw, foc.y + foR - hh); ctx.stroke();
        }

        // Neutraalit aloituspisteet (pieni piste ilman ympyrää)
        var nDots = [
            { x: foX1, y: centerY - rh*0.02 }, { x: foX2, y: centerY - rh*0.02 },
            { x: foX1, y: centerY + rh*0.02 }, { x: foX2, y: centerY + rh*0.02 }
        ];
        ctx.fillStyle = RED_LINE;
        for (var ni = 0; ni < nDots.length; ni++) {
            ctx.beginPath(); ctx.arc(nDots[ni].x, nDots[ni].y, 3, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();

        // ---- Laidat (reunus) ----
        ctx.strokeStyle = BOARD_BLUE; ctx.lineWidth = 5;
        ctx.beginPath();
        this.buildRR(rl, rt, rw, rh, cr);
        ctx.stroke();

        // ---- Tekstit ----
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var zf = Math.max(9, laneH * 0.24);

        // ALOITUS (alhaalla)
        ctx.fillStyle = 'rgba(0,50,100,0.35)';
        ctx.font = 'bold ' + zf + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('ALOITUS', cx, rb - laneH / 2);

        // MAALI (ylhäällä)
        ctx.fillStyle = 'rgba(0,100,0,0.45)';
        ctx.font = 'bold ' + zf + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('\u{1F3D2} MAALI!', cx, rt + laneH / 2);
    };

    Game.prototype.drawObstacles = function() {
        // Vain piirretään ne jotka ovat kaukalon sisällä
        for (var i = 0; i < this.obstacles.length; i++) {
            var o = this.obstacles[i];
            if (o.x > this.rinkLeft - o.size && o.x < this.rinkRight + o.size) {
                this.drawTeamLogo(o.team, o.x, o.y, o.size, false);
            }
        }
    };

    Game.prototype.drawPlayer = function() {
        if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 8) % 2 === 0) return;
        var px = this.w / 2;
        var py = this.getLaneY(this.playerLane);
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

        // Punainen gradient ylhäältä alas
        var grad = ctx.createLinearGradient(0, this.rinkTop, 0, this.rinkBot);
        grad.addColorStop(0, 'rgba(200,0,0,' + alpha + ')');
        grad.addColorStop(0.3, 'rgba(150,0,0,' + (alpha * 0.7) + ')');
        grad.addColorStop(1, 'rgba(80,0,0,' + (alpha * 0.3) + ')');
        ctx.fillStyle = grad;
        ctx.fillRect(this.rinkLeft, this.rinkTop, this.rinkW, this.rinkH);

        // Teksti
        if (this.hitFlashTimer > 0.4) {
            var ta = Math.min(1, (this.hitFlashTimer - 0.4) * 2);
            ctx.globalAlpha = ta;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            var fs = Math.max(28, this.w * 0.09);
            ctx.font = 'bold ' + fs + 'px "Segoe UI",Arial,sans-serif';
            ctx.fillStyle = '#FFFFFF';
            var cy = (this.rinkTop + this.rinkBot) / 2;
            ctx.fillText('T\u00D6RM\u00C4YS!', this.w / 2, cy);

            // Elämät jäljellä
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
        for (var i = 0; i < 3; i++) h += (i < this.lives) ? '\u2764\uFE0F ' : '\u{1F5A4} ';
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
        var w = this.w, ctop = this.rinkBot, ch = this.ctrlH;
        ctx.fillStyle = CTRL_BG; ctx.fillRect(0, ctop, w, ch);

        // Iso SEURAAVA-nappi
        var pad = 10;
        var bw = w - pad * 2, bh = ch - pad * 2;
        var bx = pad, by = ctop + pad;
        this.nextBtn = { x: bx, y: by, w: bw, h: bh };

        var canStep = this.playerLane <= NUM_LANES && this.stepCooldown <= 0 && this.hitFlashTimer < 0.5;
        ctx.fillStyle = canStep ? '#1a8a2e' : 'rgba(26,138,46,0.3)';
        this.rrFill(bx, by, bw, bh, 14);

        // Reunus
        if (canStep) {
            ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2;
            this.rrStroke(bx, by, bw, bh, 14);
        }

        ctx.fillStyle = canStep ? '#FFF' : 'rgba(255,255,255,0.3)';
        var bf = Math.max(16, bh * 0.4);
        ctx.font = 'bold ' + bf + 'px "Segoe UI",Arial,sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('SEURAAVA \u25B6', w / 2, by + bh / 2);

        // Kaista-ilmaisin pallot (HUD:n ja kaukalon väliin ei mahu, laitetaan napin sisälle pieneksi)
        var dotR = Math.min(4, bh * 0.06);
        var totalDots = NUM_LANES + 2;
        var dotW = dotR * 2.8 * totalDots;
        var dotStartX = w / 2 - dotW / 2;
        var dotY = by + bh - dotR * 3;
        for (var d = 0; d < totalDots; d++) {
            var dx = dotStartX + d * dotR * 2.8 + dotR;
            ctx.beginPath(); ctx.arc(dx, dotY, dotR, 0, Math.PI * 2);
            if (d === this.playerLane) {
                ctx.fillStyle = this.selectedTeam ? this.selectedTeam.primary : '#FFF';
            } else if (d === 0) {
                ctx.fillStyle = 'rgba(80,150,220,0.5)';
            } else if (d === totalDots - 1) {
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
        if (this.stateTimer <= 0) {
            this.level++;
            this.obstacles = [];
            this.playerLane = 0;
            this.initLanes();
            this.state = STATE.PLAYING;
        }
    };

    Game.prototype.renderLevelComplete = function() {
        this.renderPlaying();
        var ctx = this.ctx;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, this.w, this.h);
        var cy = (this.rinkTop + this.rinkBot) / 2;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD700';
        var big = Math.max(24, this.w * 0.08);
        ctx.font = 'bold ' + big + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('KENTT\u00C4 ' + this.level, this.w / 2, cy - big * 0.6);
        ctx.fillText('L\u00C4P\u00C4ISTY! \u2B50', this.w / 2, cy + big * 0.6);
        ctx.fillStyle = '#FFF';
        ctx.font = Math.max(16, this.w * 0.05) + 'px "Segoe UI",Arial,sans-serif';
        ctx.fillText('+' + (this.level * 100) + ' pistett\u00E4', this.w / 2, cy + big * 2);
        this.drawParticles();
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
    // LOGO-PIIRTO (eri muodot per joukkue)
    // =============================================
    Game.prototype.drawTeamLogo = function(team, x, y, size, glow) {
        var ctx = this.ctx;
        var r = size / 2;
        var img = this.logoImages[team.id];

        // Jos kuva ladattu, käytä sitä
        if (img) {
            if (glow) { ctx.shadowColor = team.primary; ctx.shadowBlur = 14; }
            // Säilytä kuvasuhde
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

        // Fallback: piirretty logo
        var shape = team.logo || 'circle';

        if (glow) { ctx.shadowColor = team.primary; ctx.shadowBlur = 14; }

        ctx.fillStyle = team.secondary;
        this.drawShape(ctx, shape, x, y, r);
        ctx.fill();

        ctx.fillStyle = team.primary;
        this.drawShape(ctx, shape, x, y, r * 0.82);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
        this.drawShape(ctx, shape, x, y, r);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
        this.drawShape(ctx, shape, x, y, r * 0.7);
        ctx.stroke();

        ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';

        ctx.fillStyle = team.text;
        var fs = r * 0.65;
        ctx.font = 'bold ' + fs + 'px "Segoe UI",Arial,sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(team.abbr, x, y + 1);
    };

    Game.prototype.drawShape = function(ctx, shape, x, y, r) {
        ctx.beginPath();
        if (shape === 'shield') {
            // Kilpimäinen muoto
            ctx.moveTo(x, y - r);
            ctx.quadraticCurveTo(x + r, y - r, x + r, y - r * 0.3);
            ctx.lineTo(x + r * 0.8, y + r * 0.5);
            ctx.quadraticCurveTo(x, y + r * 1.1, x, y + r * 1.1);
            ctx.quadraticCurveTo(x, y + r * 1.1, x - r * 0.8, y + r * 0.5);
            ctx.lineTo(x - r, y - r * 0.3);
            ctx.quadraticCurveTo(x - r, y - r, x, y - r);
        } else if (shape === 'diamond') {
            // Timanttimuoto
            ctx.moveTo(x, y - r);
            ctx.lineTo(x + r * 0.85, y);
            ctx.lineTo(x, y + r);
            ctx.lineTo(x - r * 0.85, y);
        } else if (shape === 'spade') {
            // Patamuoto
            ctx.moveTo(x, y - r);
            ctx.bezierCurveTo(x + r * 1.3, y - r * 0.6, x + r * 1.1, y + r * 0.5, x, y + r * 0.3);
            ctx.bezierCurveTo(x - r * 1.1, y + r * 0.5, x - r * 1.3, y - r * 0.6, x, y - r);
            // Varsi
            ctx.moveTo(x - r * 0.2, y + r * 0.3);
            ctx.lineTo(x, y + r);
            ctx.lineTo(x + r * 0.2, y + r * 0.3);
        } else {
            // Ympyrä (oletus)
            ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.closePath();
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
