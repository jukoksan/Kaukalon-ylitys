// ============================================
// KAUKALON YLITYS - Jääkiekkopeli v2
// Kaistapohjainen: vasemmalta oikealle askel kerrallaan
// Esteet tulevat ylhäältä alas kaistoissa
// ============================================

(function () {
    'use strict';

    // ---- Pelitilat ----
    var STATE = {
        MENU: 0,
        SELECT: 1,
        PLAYING: 2,
        LEVEL_COMPLETE: 3,
        GAME_OVER: 4
    };

    // ---- Värit ----
    var ICE_COLOR = '#E8F4FD';
    var BOARD_COLOR = '#2C3E50';
    var RED_LINE = '#CC0000';
    var BLUE_LINE = '#003893';
    var LANE_LIGHT = 'rgba(255,255,255,0.04)';
    var LANE_DARK = 'rgba(0,0,0,0.03)';
    var SAFE_COLOR = 'rgba(80, 200, 120, 0.25)';
    var START_COLOR = 'rgba(80, 150, 220, 0.2)';
    var HUD_BG = '#1B2838';
    var CTRL_BG = '#111D2B';

    // ---- Kaistamäärä ----
    var NUM_LANES = 6;

    // ---- Äänet (Web Audio API) ----
    var audioCtx = null;

    function playTone(freq, duration, type) {
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') audioCtx.resume();
            var osc = audioCtx.createOscillator();
            var gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = type || 'square';
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
            osc.start(audioCtx.currentTime);
            osc.stop(audioCtx.currentTime + duration);
        } catch (e) { /* äänet ei tuettuja */ }
    }

    function sfxStep() { playTone(520, 0.06, 'sine'); }
    function sfxBack() { playTone(380, 0.06, 'sine'); }
    function sfxHit() { playTone(150, 0.3, 'sawtooth'); }
    function sfxSelect() { playTone(660, 0.08, 'sine'); }
    function sfxLevel() {
        playTone(523, 0.12, 'sine');
        setTimeout(function () { playTone(659, 0.12, 'sine'); }, 120);
        setTimeout(function () { playTone(784, 0.25, 'sine'); }, 240);
    }
    function sfxGameOver() {
        playTone(400, 0.15, 'square');
        setTimeout(function () { playTone(300, 0.15, 'square'); }, 160);
        setTimeout(function () { playTone(200, 0.4, 'square'); }, 320);
    }

    // ---- Partikkeli ----
    function Particle(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 280;
        this.vy = (Math.random() - 0.5) * 280;
        this.life = 1.0;
        this.decay = 1.4 + Math.random() * 1.4;
        this.color = color;
        this.size = 2 + Math.random() * 4;
    }
    Particle.prototype.update = function (dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vy += 180 * dt;
        this.life -= this.decay * dt;
    };
    Particle.prototype.alive = function () { return this.life > 0; };
    Particle.prototype.draw = function (ctx) {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    };

    // ---- Este (vastustajan logo) ----
    function Obstacle(lane, y, team, speed, size) {
        this.lane = lane;
        this.x = 0; // lasketaan piirrettäessä
        this.y = y;
        this.team = team;
        this.speed = speed;
        this.size = size;
    }
    Obstacle.prototype.update = function (dt) {
        this.y += this.speed * dt;
    };

    // ============================================
    // PELI-LUOKKA
    // ============================================
    function Game() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Tila
        this.state = STATE.MENU;
        this.selectedTeam = null;
        this.selectedTeamIndex = -1;

        // Pelaaja (kaistapohjainen)
        this.playerLane = 0;     // 0 = vasen (aloitus), NUM_LANES+1 = oikea (maali)
        this.playerY = 0;        // pystysijainti kaistalla
        this.playerSize = 0;
        this.playerTargetY = 0;  // animoitu siirto
        this.playerAnimProgress = 1; // 0..1, 1 = valmis

        // Pelidata
        this.obstacles = [];
        this.particles = [];
        this.level = 1;
        this.lives = 3;
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('kaukaloPeliHighScore')) || 0;

        // Ajastimet
        this.lastTime = 0;
        this.spawnTimer = 0;
        this.stateTimer = 0;
        this.invincibleTimer = 0;
        this.stepCooldown = 0;

        // Layout
        this.w = 0;
        this.h = 0;
        this.hudHeight = 0;
        this.controlHeight = 0;
        this.rinkTop = 0;
        this.rinkBottom = 0;
        this.rinkHeight = 0;
        this.rinkLeft = 0;
        this.rinkRight = 0;
        this.rinkWidth = 0;
        this.laneWidth = 0;
        this.logoSize = 0;

        // Nappien viitteet
        this.nextBtn = null;
        this.backBtn = null;
        this.upBtn = null;
        this.downBtn = null;
        this.menuPlayBtn = null;
        this.selectPlayBtn = null;
        this.gameOverRestartBtn = null;
        this.gameOverMenuBtn = null;

        // Efektit
        this.shakeAmount = 0;
        this.shakeDuration = 0;
        this.menuPulse = 0;

        // DPR
        this.dpr = window.devicePixelRatio || 1;

        this.resize();
        this.setupInput();

        var self = this;
        window.addEventListener('resize', function () { self.resize(); });
        window.addEventListener('orientationchange', function () {
            setTimeout(function () { self.resize(); }, 120);
        });

        requestAnimationFrame(function (t) { self.loop(t); });
    }

    // ---- Koon laskenta ----
    Game.prototype.resize = function () {
        var dpr = window.devicePixelRatio || 1;
        this.dpr = dpr;
        this.w = window.innerWidth;
        this.h = window.innerHeight;
        this.canvas.width = this.w * dpr;
        this.canvas.height = this.h * dpr;
        this.canvas.style.width = this.w + 'px';
        this.canvas.style.height = this.h + 'px';
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        this.hudHeight = Math.max(40, this.h * 0.055);
        this.controlHeight = Math.max(110, this.h * 0.18);
        this.rinkTop = this.hudHeight;
        this.rinkBottom = this.h - this.controlHeight;
        this.rinkHeight = this.rinkBottom - this.rinkTop;

        // Kaukalon leveys: koko ruudun leveys
        this.rinkLeft = 0;
        this.rinkRight = this.w;
        this.rinkWidth = this.w;

        // Kaista = aloitus + NUM_LANES estekaistaaa + maali = NUM_LANES + 2 aluetta
        // Mutta kaistalevey-laskussa: aloitus ja maali ovat kapeampia
        var totalSlots = NUM_LANES + 2;
        this.laneWidth = this.rinkWidth / totalSlots;

        this.logoSize = Math.max(22, Math.min(this.laneWidth * 0.6, this.rinkHeight / 14));
        this.playerSize = this.logoSize * 1.15;
    };

    // ---- Kaistan keskikohta X ----
    Game.prototype.getLaneX = function (lane) {
        // lane 0 = aloitus (vasen), lane 1..NUM_LANES = estekaistat, lane NUM_LANES+1 = maali (oikea)
        return this.rinkLeft + this.laneWidth * lane + this.laneWidth / 2;
    };

    // ---- Syötteiden alustus ----
    Game.prototype.setupInput = function () {
        var self = this;
        var opts = { passive: false };

        this.canvas.addEventListener('touchstart', function (e) { self.onTouch(e); }, opts);
        this.canvas.addEventListener('touchmove', function (e) { e.preventDefault(); }, opts);
        this.canvas.addEventListener('touchend', function (e) { e.preventDefault(); }, opts);

        this.canvas.addEventListener('mousedown', function (e) { self.onMouse(e); });

        window.addEventListener('keydown', function (e) { self.onKey(e); });
    };

    // ---- Pelisilmukka ----
    Game.prototype.loop = function (ts) {
        var dt = Math.min((ts - this.lastTime) / 1000, 0.05);
        this.lastTime = ts;

        this.update(dt);
        this.render();

        var self = this;
        requestAnimationFrame(function (t) { self.loop(t); });
    };

    Game.prototype.update = function (dt) {
        // Partikkelit
        var alive = [];
        for (var i = 0; i < this.particles.length; i++) {
            this.particles[i].update(dt);
            if (this.particles[i].alive()) alive.push(this.particles[i]);
        }
        this.particles = alive;

        // Tärinä
        if (this.shakeDuration > 0) {
            this.shakeDuration -= dt;
            this.shakeAmount *= 0.88;
        } else {
            this.shakeAmount = 0;
        }

        this.menuPulse += dt;

        if (this.stepCooldown > 0) this.stepCooldown -= dt;

        if (this.state === STATE.PLAYING) this.updatePlaying(dt);
        else if (this.state === STATE.LEVEL_COMPLETE) this.updateLevelComplete(dt);
    };

    Game.prototype.render = function () {
        var ctx = this.ctx;
        ctx.save();

        if (this.shakeAmount > 0.5) {
            var sx = (Math.random() - 0.5) * this.shakeAmount;
            var sy = (Math.random() - 0.5) * this.shakeAmount;
            ctx.translate(sx, sy);
        }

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
    Game.prototype.renderMenu = function () {
        var ctx = this.ctx;
        var w = this.w, h = this.h;

        var bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0a1628');
        bg.addColorStop(0.5, '#152a45');
        bg.addColorStop(1, '#0a1628');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Koristeympyrät
        ctx.strokeStyle = 'rgba(100,180,255,0.06)';
        ctx.lineWidth = 2;
        for (var i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.35, 40 + i * 35, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        var titleSize = Math.max(26, w * 0.085);
        ctx.font = 'bold ' + titleSize + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('\u{1F3D2} KAUKALON', w / 2, h * 0.18);
        ctx.fillText('YLITYS \u{1F3D2}', w / 2, h * 0.18 + titleSize * 1.2);

        var subSize = Math.max(13, w * 0.038);
        ctx.font = subSize + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#7BAACC';
        ctx.fillText('J\u00E4\u00E4kiekkoseikkailupeli', w / 2, h * 0.35);

        // Esimerkkilogo
        var demoTeam = TEAMS[0];
        var pulse = 1 + Math.sin(this.menuPulse * 2) * 0.06;
        this.drawTeamLogo(demoTeam, w / 2, h * 0.48, 50 * pulse, true);

        // PELAA
        var btnW = w * 0.55;
        var btnH = Math.max(48, h * 0.07);
        var btnX = (w - btnW) / 2;
        var btnY = h * 0.62;
        this.menuPlayBtn = { x: btnX, y: btnY, w: btnW, h: btnH };

        var glow = 0.6 + Math.sin(this.menuPulse * 3) * 0.4;
        ctx.shadowColor = 'rgba(68,136,204,' + glow + ')';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#2266AA';
        this.roundRect(btnX, btnY, btnW, btnH, btnH / 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#FFFFFF';
        var btnFont = Math.max(18, btnH * 0.45);
        ctx.font = 'bold ' + btnFont + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('PELAA \u25B6', w / 2, btnY + btnH / 2);

        if (this.highScore > 0) {
            ctx.fillStyle = '#FFD700';
            ctx.font = (Math.max(14, w * 0.04)) + 'px "Segoe UI", Arial, sans-serif';
            ctx.fillText('\u{1F3C6} Enn\u00E4tys: ' + this.highScore, w / 2, h * 0.76);
        }

        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = (Math.max(11, w * 0.03)) + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('Ylitä kaukalo väistelemällä vastustajia!', w / 2, h * 0.88);
        ctx.fillText('Paina SEURAAVA edetäksesi \u27A1\uFE0F', w / 2, h * 0.92);
    };

    Game.prototype.handleMenuInput = function (x, y) {
        var btn = this.menuPlayBtn;
        if (btn && x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
            this.state = STATE.SELECT;
            sfxSelect();
        }
    };

    // =============================================
    // JOUKKUEEN VALINTA
    // =============================================
    Game.prototype.getSelectLayout = function () {
        var cols = 3;
        var rows = Math.ceil(TEAMS.length / cols);
        var pad = 8;
        var headerH = this.h * 0.09;
        var footerH = this.h * 0.09;
        var gridTop = headerH + pad;
        var gridBottom = this.h - footerH - pad;
        var gridH = gridBottom - gridTop;
        var cellW = (this.w - pad * (cols + 1)) / cols;
        var cellH = Math.min(gridH / rows, cellW * 1.3);
        var actualH = cellH * rows;
        var startY = gridTop + (gridH - actualH) / 2;

        var cells = [];
        for (var i = 0; i < TEAMS.length; i++) {
            var col = i % cols;
            var row = Math.floor(i / cols);
            cells.push({
                team: TEAMS[i],
                x: pad + col * (cellW + pad),
                y: startY + row * cellH,
                w: cellW,
                h: cellH,
                index: i
            });
        }

        return {
            cells: cells,
            headerH: headerH,
            footerH: footerH,
            btnY: this.h - footerH
        };
    };

    Game.prototype.renderSelect = function () {
        var ctx = this.ctx;
        var w = this.w, h = this.h;

        var bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0a1628');
        bg.addColorStop(1, '#142840');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        var layout = this.getSelectLayout();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var headSize = Math.max(16, w * 0.05);
        ctx.font = 'bold ' + headSize + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('VALITSE JOUKKUEESI', w / 2, layout.headerH / 2);

        for (var i = 0; i < layout.cells.length; i++) {
            var cell = layout.cells[i];
            var sel = (this.selectedTeamIndex === cell.index);

            ctx.fillStyle = sel ? 'rgba(100,180,255,0.25)' : 'rgba(255,255,255,0.04)';
            this.roundRect(cell.x, cell.y + 2, cell.w, cell.h - 4, 8);
            ctx.fill();

            if (sel) {
                ctx.strokeStyle = '#4488FF';
                ctx.lineWidth = 2.5;
                this.roundRect(cell.x, cell.y + 2, cell.w, cell.h - 4, 8);
                ctx.stroke();
            }

            var logoS = Math.min(cell.w * 0.48, (cell.h - 22) * 0.55);
            var lcx = cell.x + cell.w / 2;
            var lcy = cell.y + cell.h * 0.38;
            this.drawTeamLogo(cell.team, lcx, lcy, logoS, sel);

            ctx.fillStyle = sel ? '#FFFFFF' : 'rgba(255,255,255,0.65)';
            var nameSize = Math.max(9, logoS * 0.38);
            ctx.font = nameSize + 'px "Segoe UI", Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(cell.team.name, lcx, cell.y + cell.h * 0.82);
        }

        if (this.selectedTeamIndex >= 0) {
            var btnW = w * 0.5;
            var btnH = Math.max(42, layout.footerH * 0.7);
            var btnX = (w - btnW) / 2;
            var btnY = layout.btnY + (layout.footerH - btnH) / 2;
            this.selectPlayBtn = { x: btnX, y: btnY, w: btnW, h: btnH };

            ctx.shadowColor = '#44CC44';
            ctx.shadowBlur = 14;
            ctx.fillStyle = '#228822';
            this.roundRect(btnX, btnY, btnW, btnH, btnH / 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            ctx.fillStyle = '#FFFFFF';
            var bfs = Math.max(15, btnH * 0.44);
            ctx.font = 'bold ' + bfs + 'px "Segoe UI", Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PELAA \u25B6', w / 2, btnY + btnH / 2);
        }
    };

    Game.prototype.handleSelectInput = function (x, y) {
        var layout = this.getSelectLayout();

        for (var i = 0; i < layout.cells.length; i++) {
            var c = layout.cells[i];
            if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
                this.selectedTeamIndex = c.index;
                this.selectedTeam = c.team;
                sfxSelect();
                return;
            }
        }

        if (this.selectedTeamIndex >= 0 && this.selectPlayBtn) {
            var b = this.selectPlayBtn;
            if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
                this.startGame();
            }
        }
    };

    // =============================================
    // PELIN ALOITUS
    // =============================================
    Game.prototype.startGame = function () {
        this.state = STATE.PLAYING;
        this.level = 1;
        this.lives = 3;
        this.score = 0;
        this.obstacles = [];
        this.particles = [];
        this.spawnTimer = 0.8;
        this.invincibleTimer = 0;
        this.stepCooldown = 0;
        this.resetPlayer();
        sfxSelect();
    };

    Game.prototype.resetPlayer = function () {
        this.playerLane = 0; // aloituskaista (vasen laita)
        this.playerY = (this.rinkTop + this.rinkBottom) / 2;
        this.playerTargetY = this.playerY;
        this.playerAnimProgress = 1;
    };

    // =============================================
    // PELAAMINEN
    // =============================================
    Game.prototype.updatePlaying = function (dt) {
        // Suoja-aika
        if (this.invincibleTimer > 0) this.invincibleTimer -= dt;

        // Esteiden luonti
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
            this.spawnObstacle();
            var baseInterval = 1.0;
            var factor = Math.max(0.25, 1 - (this.level - 1) * 0.06);
            this.spawnTimer = baseInterval * factor * (0.6 + Math.random() * 0.8);
        }

        // Liikuta esteitä
        for (var i = 0; i < this.obstacles.length; i++) {
            var obs = this.obstacles[i];
            obs.update(dt);
            obs.x = this.getLaneX(obs.lane);
        }

        // Poista ruudulta kadonneet
        var visible = [];
        for (var j = 0; j < this.obstacles.length; j++) {
            if (this.obstacles[j].y < this.rinkBottom + this.obstacles[j].size) {
                visible.push(this.obstacles[j]);
            }
        }
        this.obstacles = visible;

        // Törmäystarkistus (vain estekaistoilla 1..NUM_LANES)
        if (this.invincibleTimer <= 0 && this.playerLane >= 1 && this.playerLane <= NUM_LANES) {
            var px = this.getLaneX(this.playerLane);
            var py = this.playerY;
            for (var k = 0; k < this.obstacles.length; k++) {
                var o = this.obstacles[k];
                if (o.lane !== this.playerLane) continue;
                var dy = py - o.y;
                var dist = Math.abs(dy);
                var minDist = (this.playerSize + o.size) * 0.4;
                if (dist < minDist) {
                    this.loseLife();
                    break;
                }
            }
        }
    };

    Game.prototype.spawnObstacle = function () {
        var others = [];
        for (var i = 0; i < TEAMS.length; i++) {
            if (TEAMS[i].id !== this.selectedTeam.id) others.push(TEAMS[i]);
        }
        var team = others[Math.floor(Math.random() * others.length)];
        var size = this.logoSize;

        // Valitse satunnainen estekaista (1..NUM_LANES)
        var lane = 1 + Math.floor(Math.random() * NUM_LANES);
        var y = this.rinkTop - size;

        var baseSpd = this.rinkHeight * 0.22;
        var lvlBonus = (this.level - 1) * this.rinkHeight * 0.022;
        var variation = (Math.random() - 0.5) * this.rinkHeight * 0.06;
        var speed = baseSpd + lvlBonus + variation;

        this.obstacles.push(new Obstacle(lane, y, team, speed, size));
    };

    // ---- Pelaajan siirto ----
    Game.prototype.stepForward = function () {
        if (this.stepCooldown > 0) return;
        if (this.playerLane > NUM_LANES) return; // jo maalissa

        this.playerLane++;
        this.stepCooldown = 0.15;
        sfxStep();

        // Tarkista maali
        if (this.playerLane > NUM_LANES) {
            this.completeLevel();
        }
    };

    Game.prototype.stepBack = function () {
        if (this.stepCooldown > 0) return;
        if (this.playerLane <= 0) return;

        this.playerLane--;
        this.stepCooldown = 0.15;
        sfxBack();
    };

    Game.prototype.moveUp = function () {
        if (this.stepCooldown > 0) return;
        var step = this.rinkHeight * 0.12;
        this.playerY = Math.max(this.rinkTop + this.playerSize / 2 + 5, this.playerY - step);
        this.stepCooldown = 0.1;
        sfxStep();
    };

    Game.prototype.moveDown = function () {
        if (this.stepCooldown > 0) return;
        var step = this.rinkHeight * 0.12;
        this.playerY = Math.min(this.rinkBottom - this.playerSize / 2 - 5, this.playerY + step);
        this.stepCooldown = 0.1;
        sfxStep();
    };

    Game.prototype.completeLevel = function () {
        this.state = STATE.LEVEL_COMPLETE;
        this.stateTimer = 2.0;
        this.score += this.level * 100;

        var px = this.getLaneX(this.playerLane);
        var colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'];
        for (var i = 0; i < 35; i++) {
            this.particles.push(new Particle(
                px, this.playerY,
                colors[Math.floor(Math.random() * colors.length)]
            ));
        }
        sfxLevel();
    };

    Game.prototype.loseLife = function () {
        this.lives--;
        this.invincibleTimer = 1.5;
        this.shakeAmount = 12;
        this.shakeDuration = 0.3;

        var px = this.getLaneX(this.playerLane);
        for (var i = 0; i < 18; i++) {
            this.particles.push(new Particle(px, this.playerY, '#FF4444'));
        }
        sfxHit();

        if (this.lives <= 0) {
            this.state = STATE.GAME_OVER;
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('kaukaloPeliHighScore', this.highScore.toString());
            }
            sfxGameOver();
        } else {
            // Palaa aloituskaistalle
            this.playerLane = 0;
        }
    };

    // =============================================
    // PIIRTÄMINEN: PELAAMINEN
    // =============================================
    Game.prototype.renderPlaying = function () {
        this.drawRink();
        this.drawObstacles();
        this.drawPlayer();
        this.drawParticles();
        this.drawHUD();
        this.drawControls();
    };

    Game.prototype.drawRink = function () {
        var ctx = this.ctx;
        var w = this.w;
        var rt = this.rinkTop, rb = this.rinkBottom, rh = this.rinkHeight;
        var rl = this.rinkLeft;

        // Jään taustaväri
        var ice = ctx.createLinearGradient(0, rt, w, rt);
        ice.addColorStop(0, '#D0E8F0');
        ice.addColorStop(0.5, '#E8F4FD');
        ice.addColorStop(1, '#D0E8F0');
        ctx.fillStyle = ice;
        ctx.fillRect(0, rt, w, rh);

        // Aloituskaista (vasen)
        var startX = rl;
        ctx.fillStyle = START_COLOR;
        ctx.fillRect(startX, rt, this.laneWidth, rh);

        // Maalikaista (oikea)
        var goalX = rl + (NUM_LANES + 1) * this.laneWidth;
        ctx.fillStyle = SAFE_COLOR;
        ctx.fillRect(goalX, rt, this.laneWidth, rh);

        // Kaistajako (pystyviivat - katkoviiva)
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        ctx.setLineDash([8, 8]);
        for (var i = 1; i <= NUM_LANES + 1; i++) {
            var lx = rl + i * this.laneWidth;
            ctx.beginPath();
            ctx.moveTo(lx, rt);
            ctx.lineTo(lx, rb);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        // Punainen keskiviiva (vaakasuora)
        var centerY = (rt + rb) / 2;
        ctx.strokeStyle = RED_LINE;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(this.laneWidth, centerY);
        ctx.lineTo(w - this.laneWidth, centerY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Siniset viivat (vaakasuora)
        var bY1 = rt + rh * 0.33;
        var bY2 = rt + rh * 0.67;
        ctx.strokeStyle = BLUE_LINE;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(this.laneWidth, bY1); ctx.lineTo(w - this.laneWidth, bY1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(this.laneWidth, bY2); ctx.lineTo(w - this.laneWidth, bY2); ctx.stroke();

        // Aloitusympyrä (keskellä)
        ctx.strokeStyle = RED_LINE;
        ctx.lineWidth = 1.5;
        var cr = Math.min(this.laneWidth * 0.3, 20);
        ctx.beginPath();
        ctx.arc(w / 2, centerY, cr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w / 2, centerY, 3, 0, Math.PI * 2);
        ctx.fillStyle = RED_LINE;
        ctx.fill();

        // Laidat
        ctx.fillStyle = BOARD_COLOR;
        ctx.fillRect(0, rt, w, 3);
        ctx.fillRect(0, rb - 3, w, 3);

        // Tekstit
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var zoneFont = Math.max(10, this.laneWidth * 0.2);

        // Aloitus-teksti (pystysuora)
        ctx.save();
        ctx.translate(rl + this.laneWidth / 2, (rt + rb) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = 'rgba(0,50,100,0.35)';
        ctx.font = 'bold ' + zoneFont + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('ALOITUS', 0, 0);
        ctx.restore();

        // Maali-teksti (pystysuora)
        ctx.save();
        ctx.translate(goalX + this.laneWidth / 2, (rt + rb) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = 'rgba(0,100,0,0.45)';
        ctx.font = 'bold ' + zoneFont + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('\u{1F3D2} MAALI!', 0, 0);
        ctx.restore();
    };

    Game.prototype.drawObstacles = function () {
        for (var i = 0; i < this.obstacles.length; i++) {
            var o = this.obstacles[i];
            this.drawTeamLogo(o.team, o.x, o.y, o.size, false);
        }
    };

    Game.prototype.drawPlayer = function () {
        if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 8) % 2 === 0) {
            return;
        }
        var px = this.getLaneX(this.playerLane);
        this.drawTeamLogo(this.selectedTeam, px, this.playerY, this.playerSize, true);
    };

    Game.prototype.drawParticles = function () {
        for (var i = 0; i < this.particles.length; i++) {
            this.particles[i].draw(this.ctx);
        }
    };

    Game.prototype.drawHUD = function () {
        var ctx = this.ctx;
        ctx.fillStyle = HUD_BG;
        ctx.fillRect(0, 0, this.w, this.hudHeight);

        var py = this.hudHeight / 2;
        var fs = Math.max(13, this.hudHeight * 0.4);

        // Elämät
        ctx.font = fs + 'px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        var hearts = '';
        for (var i = 0; i < 3; i++) {
            hearts += (i < this.lives) ? '\u2764\uFE0F ' : '\u{1F5A4} ';
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(hearts, 8, py);

        // Kenttä
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold ' + fs + 'px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('KENTT\u00C4 ' + this.level, this.w / 2, py);

        // Pisteet
        ctx.textAlign = 'right';
        ctx.fillText('' + this.score, this.w - 8, py);
    };

    Game.prototype.drawControls = function () {
        var ctx = this.ctx;
        var w = this.w;
        var ctrlTop = this.rinkBottom;
        var ctrlH = this.controlHeight;

        // Tausta
        ctx.fillStyle = CTRL_BG;
        ctx.fillRect(0, ctrlTop, w, ctrlH);

        var pad = 8;
        var btnH = Math.max(44, ctrlH * 0.38);
        var smallBtnW = (w - pad * 5) / 4;

        // Rivi 1: TAKAISIN ja SEURAAVA
        var row1Y = ctrlTop + pad;
        var bigBtnW = (w - pad * 3) / 2;

        // TAKAISIN
        var backX = pad;
        this.backBtn = { x: backX, y: row1Y, w: bigBtnW, h: btnH };
        var canBack = this.playerLane > 0;
        ctx.fillStyle = canBack ? '#884422' : 'rgba(136,68,34,0.3)';
        this.roundRect(backX, row1Y, bigBtnW, btnH, 12);
        ctx.fill();
        ctx.fillStyle = canBack ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
        var bf = Math.max(14, btnH * 0.38);
        ctx.font = 'bold ' + bf + 'px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('\u25C0 TAKAISIN', backX + bigBtnW / 2, row1Y + btnH / 2);

        // SEURAAVA
        var nextX = pad * 2 + bigBtnW;
        this.nextBtn = { x: nextX, y: row1Y, w: bigBtnW, h: btnH };
        var canNext = this.playerLane <= NUM_LANES;
        ctx.fillStyle = canNext ? '#228822' : 'rgba(34,136,34,0.3)';
        this.roundRect(nextX, row1Y, bigBtnW, btnH, 12);
        ctx.fill();
        ctx.fillStyle = canNext ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
        ctx.fillText('SEURAAVA \u25B6', nextX + bigBtnW / 2, row1Y + btnH / 2);

        // Rivi 2: YLÖS ja ALAS
        var row2Y = row1Y + btnH + pad;
        var smallH = Math.max(36, (ctrlH - btnH - pad * 3) * 0.9);

        var upX = pad;
        this.upBtn = { x: upX, y: row2Y, w: bigBtnW, h: smallH };
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        this.roundRect(upX, row2Y, bigBtnW, smallH, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.5;
        this.roundRect(upX, row2Y, bigBtnW, smallH, 10);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        var sf = Math.max(12, smallH * 0.36);
        ctx.font = sf + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('\u25B2 YL\u00D6S', upX + bigBtnW / 2, row2Y + smallH / 2);

        var downX = pad * 2 + bigBtnW;
        this.downBtn = { x: downX, y: row2Y, w: bigBtnW, h: smallH };
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        this.roundRect(downX, row2Y, bigBtnW, smallH, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.5;
        this.roundRect(downX, row2Y, bigBtnW, smallH, 10);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillText('\u25BC ALAS', downX + bigBtnW / 2, row2Y + smallH / 2);

        // Kaistaindikaattori
        var indY = row2Y + smallH + 4;
        var indH = ctrlTop + ctrlH - indY - 3;
        if (indH > 6) {
            var dotR = Math.min(indH / 2 - 1, 5);
            var totalDots = NUM_LANES + 2;
            var dotSpacing = (w - pad * 2) / totalDots;
            for (var i = 0; i < totalDots; i++) {
                var dx = pad + dotSpacing * i + dotSpacing / 2;
                var dy = indY + indH / 2;
                ctx.beginPath();
                ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
                if (i === this.playerLane) {
                    ctx.fillStyle = this.selectedTeam ? this.selectedTeam.primary : '#4488FF';
                } else if (i === 0) {
                    ctx.fillStyle = 'rgba(80,150,220,0.5)';
                } else if (i === totalDots - 1) {
                    ctx.fillStyle = 'rgba(80,200,120,0.5)';
                } else {
                    ctx.fillStyle = 'rgba(255,255,255,0.15)';
                }
                ctx.fill();
            }
        }
    };

    // =============================================
    // KENTTÄ LÄPÄISTY
    // =============================================
    Game.prototype.updateLevelComplete = function (dt) {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
            this.level++;
            this.obstacles = [];
            this.resetPlayer();
            this.spawnTimer = 0.8;
            this.state = STATE.PLAYING;
        }
    };

    Game.prototype.renderLevelComplete = function () {
        this.renderPlaying();

        var ctx = this.ctx;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, this.w, this.h);

        var cy = (this.rinkTop + this.rinkBottom) / 2;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#FFD700';
        var big = Math.max(24, this.w * 0.08);
        ctx.font = 'bold ' + big + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('KENTT\u00C4 ' + this.level, this.w / 2, cy - 25);
        ctx.fillText('L\u00C4P\u00C4ISTY! \u2B50', this.w / 2, cy + big);

        ctx.fillStyle = '#FFFFFF';
        var sm = Math.max(16, this.w * 0.05);
        ctx.font = sm + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('+' + (this.level * 100) + ' pistett\u00E4', this.w / 2, cy + big * 2.2);

        this.drawParticles();
    };

    // =============================================
    // PELI OHI
    // =============================================
    Game.prototype.renderGameOver = function () {
        var ctx = this.ctx;
        var w = this.w, h = this.h;

        var bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#1a0a0a');
        bg.addColorStop(0.5, '#2a1520');
        bg.addColorStop(1, '#1a0a0a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        var titleS = Math.max(28, w * 0.09);
        ctx.fillStyle = '#FF4444';
        ctx.font = 'bold ' + titleS + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('PELI OHI!', w / 2, h * 0.13);

        if (this.selectedTeam) {
            this.drawTeamLogo(this.selectedTeam, w / 2, h * 0.28, 60, true);
        }

        var statS = Math.max(17, w * 0.05);
        ctx.font = statS + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('Pisteet: ' + this.score, w / 2, h * 0.43);
        ctx.fillText('Kentt\u00E4: ' + this.level, w / 2, h * 0.50);

        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold ' + statS + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('\u{1F3C6} Enn\u00E4tys: ' + this.highScore, w / 2, h * 0.60);

        var btnW = w * 0.6;
        var btnH = Math.max(44, h * 0.065);

        var ry = h * 0.72;
        this.gameOverRestartBtn = { x: (w - btnW) / 2, y: ry, w: btnW, h: btnH };
        ctx.fillStyle = '#228822';
        this.roundRect((w - btnW) / 2, ry, btnW, btnH, btnH / 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        var bf = Math.max(15, btnH * 0.44);
        ctx.font = 'bold ' + bf + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('PELAA UUDESTAAN', w / 2, ry + btnH / 2);

        var my = h * 0.83;
        this.gameOverMenuBtn = { x: (w - btnW) / 2, y: my, w: btnW, h: btnH };
        ctx.fillStyle = '#2266AA';
        this.roundRect((w - btnW) / 2, my, btnW, btnH, btnH / 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('VALIKKO', w / 2, my + btnH / 2);

        this.drawParticles();
    };

    Game.prototype.handleGameOverInput = function (x, y) {
        var rb = this.gameOverRestartBtn;
        if (rb && x >= rb.x && x <= rb.x + rb.w && y >= rb.y && y <= rb.y + rb.h) {
            this.startGame();
            return;
        }
        var mb = this.gameOverMenuBtn;
        if (mb && x >= mb.x && x <= mb.x + mb.w && y >= mb.y && y <= mb.y + mb.h) {
            this.state = STATE.MENU;
            sfxSelect();
        }
    };

    // =============================================
    // PIIRTOAPURIT
    // =============================================
    Game.prototype.drawTeamLogo = function (team, x, y, size, glow) {
        var ctx = this.ctx;
        var r = size / 2;

        if (glow) {
            ctx.shadowColor = team.primary;
            ctx.shadowBlur = 12;
        }

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = team.secondary;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
        ctx.fillStyle = team.primary;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';

        ctx.fillStyle = team.text;
        var fs = r * 0.7;
        ctx.font = 'bold ' + fs + 'px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(team.abbr, x, y + 1);
    };

    Game.prototype.roundRect = function (x, y, w, h, r) {
        var ctx = this.ctx;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    };

    // =============================================
    // SYÖTTEET
    // =============================================
    Game.prototype.getClickPos = function (e) {
        var rect = this.canvas.getBoundingClientRect();
        if (e.changedTouches) {
            return { x: e.changedTouches[0].clientX - rect.left, y: e.changedTouches[0].clientY - rect.top };
        }
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    Game.prototype.hitBtn = function (btn, x, y) {
        return btn && x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
    };

    Game.prototype.handlePlayingInput = function (x, y) {
        if (this.hitBtn(this.nextBtn, x, y)) { this.stepForward(); return; }
        if (this.hitBtn(this.backBtn, x, y)) { this.stepBack(); return; }
        if (this.hitBtn(this.upBtn, x, y)) { this.moveUp(); return; }
        if (this.hitBtn(this.downBtn, x, y)) { this.moveDown(); return; }
    };

    Game.prototype.handleInput = function (x, y) {
        switch (this.state) {
            case STATE.MENU: this.handleMenuInput(x, y); break;
            case STATE.SELECT: this.handleSelectInput(x, y); break;
            case STATE.PLAYING: this.handlePlayingInput(x, y); break;
            case STATE.LEVEL_COMPLETE: this.stateTimer = 0; break;
            case STATE.GAME_OVER: this.handleGameOverInput(x, y); break;
        }
    };

    Game.prototype.onTouch = function (e) {
        e.preventDefault();
        var pos = this.getClickPos(e);
        this.handleInput(pos.x, pos.y);
    };

    Game.prototype.onMouse = function (e) {
        var pos = this.getClickPos(e);
        this.handleInput(pos.x, pos.y);
    };

    Game.prototype.onKey = function (e) {
        if (this.state === STATE.PLAYING) {
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                this.stepForward();
                e.preventDefault();
            } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                this.stepBack();
                e.preventDefault();
            } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                this.moveUp();
                e.preventDefault();
            } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                this.moveDown();
                e.preventDefault();
            }
        } else if (e.key === 'Enter' || e.key === ' ') {
            this.handleInput(this.w / 2, this.h * 0.65);
            e.preventDefault();
        }
    };

    // ---- Käynnistys ----
    window.addEventListener('load', function () { new Game(); });

})();
