// ============================================
// KAUKALON YLITYS - Jääkiekkopeli
// Selainpohjainen mobiilipeli (portrait)
// ============================================

(function () {
    'use strict';

    // ---- Pelitilat ----
    const STATE = {
        MENU: 0,
        SELECT: 1,
        PLAYING: 2,
        LEVEL_COMPLETE: 3,
        GAME_OVER: 4
    };

    // ---- Värit ----
    const ICE_TOP = '#D8EEF8';
    const ICE_MID = '#F0F8FF';
    const BOARD_COLOR = '#2C3E50';
    const RED_LINE = '#CC0000';
    const BLUE_LINE = '#003893';
    const SAFE_GREEN = 'rgba(80, 200, 120, 0.22)';
    const START_BLUE = 'rgba(80, 150, 220, 0.15)';
    const HUD_BG = '#1B2838';
    const CTRL_BG = '#111D2B';

    // ---- Äänet (Web Audio API) ----
    let audioCtx = null;

    function playTone(freq, duration, type) {
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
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

    function sfxMove() { playTone(520, 0.04, 'sine'); }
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

    // ---- Partikkeli (visuaalinen efekti) ----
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
    function Obstacle(x, y, team, speed, size) {
        this.x = x;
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

        // Pelaaja
        this.playerX = 0;
        this.playerY = 0;
        this.playerSize = 0;
        this.playerSpeed = 0;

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

        // Ohjaus
        this.activeDirections = { up: false, down: false, left: false, right: false };
        this.activeTouches = {};

        // Layout (lasketaan resize:ssa)
        this.w = 0;
        this.h = 0;
        this.hudHeight = 0;
        this.controlHeight = 0;
        this.rinkTop = 0;
        this.rinkBottom = 0;
        this.rinkHeight = 0;
        this.logoSize = 0;
        this.safeZoneHeight = 0;
        this.buttons = {};
        this.btnSize = 0;

        // UI-nappien viitteet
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
        this.controlHeight = Math.max(130, this.h * 0.22);
        this.rinkTop = this.hudHeight;
        this.rinkBottom = this.h - this.controlHeight;
        this.rinkHeight = this.rinkBottom - this.rinkTop;

        this.logoSize = Math.max(28, Math.min(this.w / 8, this.rinkHeight / 13));
        this.playerSize = this.logoSize * 1.15;
        this.safeZoneHeight = this.playerSize * 1.6;
        this.playerSpeed = this.rinkHeight * 0.5;

        // Ohjauspainikkeet (ristikkäin)
        var cx = this.w / 2;
        var cy = this.rinkBottom + this.controlHeight / 2;
        var bs = Math.min(this.controlHeight * 0.34, this.w * 0.16);
        var gap = bs * 0.12;
        this.btnSize = bs;

        this.buttons = {
            up: { x: cx - bs / 2, y: cy - bs - gap / 2, w: bs, h: bs },
            down: { x: cx - bs / 2, y: cy + gap / 2, w: bs, h: bs },
            left: { x: cx - bs * 1.5 - gap, y: cy - bs / 2, w: bs, h: bs },
            right: { x: cx + bs * 0.5 + gap, y: cy - bs / 2, w: bs, h: bs }
        };

        // Pidä pelaaja rajoissa
        if (this.state === STATE.PLAYING) {
            var hs = this.playerSize / 2;
            this.playerX = Math.max(hs + 4, Math.min(this.w - hs - 4, this.playerX));
            this.playerY = Math.max(this.rinkTop + hs, Math.min(this.rinkBottom - hs, this.playerY));
        }
    };

    // ---- Syötteiden alustus ----
    Game.prototype.setupInput = function () {
        var self = this;
        var opts = { passive: false };

        this.canvas.addEventListener('touchstart', function (e) { self.onTouchStart(e); }, opts);
        this.canvas.addEventListener('touchmove', function (e) { self.onTouchMove(e); }, opts);
        this.canvas.addEventListener('touchend', function (e) { self.onTouchEnd(e); }, opts);
        this.canvas.addEventListener('touchcancel', function (e) { self.onTouchEnd(e); }, opts);

        this.canvas.addEventListener('mousedown', function (e) { self.onMouseDown(e); });
        this.canvas.addEventListener('mouseup', function (e) { self.onMouseUp(e); });

        window.addEventListener('keydown', function (e) { self.onKeyDown(e); });
        window.addEventListener('keyup', function (e) { self.onKeyUp(e); });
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

        // Menu-pulssi
        this.menuPulse += dt;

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

        // Tausta
        var bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0a1628');
        bg.addColorStop(0.5, '#152a45');
        bg.addColorStop(1, '#0a1628');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Koristeelliset jääkuviot taustalla
        ctx.strokeStyle = 'rgba(100,180,255,0.06)';
        ctx.lineWidth = 2;
        for (var i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.35, 40 + i * 35, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Otsikko
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        var titleSize = Math.max(26, w * 0.085);
        ctx.font = 'bold ' + titleSize + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('\u{1F3D2} KAUKALON', w / 2, h * 0.18);
        ctx.fillText('YLITYS \u{1F3D2}', w / 2, h * 0.18 + titleSize * 1.2);

        // Alaotsikko
        var subSize = Math.max(13, w * 0.038);
        ctx.font = subSize + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#7BAACC';
        ctx.fillText('Jääkiekkoseikkailupeli', w / 2, h * 0.35);

        // Animoitu joukkuelogo (esimerkki)
        var demoTeam = TEAMS[0]; // Ilves
        var pulse = 1 + Math.sin(this.menuPulse * 2) * 0.06;
        this.drawTeamLogo(demoTeam, w / 2, h * 0.48, this.logoSize * 2 * pulse, true);

        // PELAA-nappi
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

        // Ennätys
        if (this.highScore > 0) {
            ctx.fillStyle = '#FFD700';
            ctx.font = (Math.max(14, w * 0.04)) + 'px "Segoe UI", Arial, sans-serif';
            ctx.fillText('\u{1F3C6} Ennätys: ' + this.highScore, w / 2, h * 0.76);
        }

        // Ohje
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = (Math.max(11, w * 0.03)) + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('Ylitä kaukalo väistelemällä vastustajia!', w / 2, h * 0.88);
        ctx.fillText('Peli on tarkoitettu lapsille \u2764\uFE0F', w / 2, h * 0.92);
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

        // Tausta
        var bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0a1628');
        bg.addColorStop(1, '#142840');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        var layout = this.getSelectLayout();

        // Otsikko
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var headSize = Math.max(16, w * 0.05);
        ctx.font = 'bold ' + headSize + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('VALITSE JOUKKUEESI', w / 2, layout.headerH / 2);

        // Joukkueruudukko
        for (var i = 0; i < layout.cells.length; i++) {
            var cell = layout.cells[i];
            var sel = (this.selectedTeamIndex === cell.index);

            // Ruudun tausta
            ctx.fillStyle = sel ? 'rgba(100,180,255,0.25)' : 'rgba(255,255,255,0.04)';
            this.roundRect(cell.x, cell.y + 2, cell.w, cell.h - 4, 8);
            ctx.fill();

            if (sel) {
                ctx.strokeStyle = '#4488FF';
                ctx.lineWidth = 2.5;
                this.roundRect(cell.x, cell.y + 2, cell.w, cell.h - 4, 8);
                ctx.stroke();
            }

            // Logo
            var logoS = Math.min(cell.w * 0.48, (cell.h - 22) * 0.55);
            var lcx = cell.x + cell.w / 2;
            var lcy = cell.y + cell.h * 0.38;
            this.drawTeamLogo(cell.team, lcx, lcy, logoS, sel);

            // Nimi
            ctx.fillStyle = sel ? '#FFFFFF' : 'rgba(255,255,255,0.65)';
            var nameSize = Math.max(9, logoS * 0.38);
            ctx.font = nameSize + 'px "Segoe UI", Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(cell.team.name, lcx, cell.y + cell.h * 0.82);
        }

        // PELAA-nappi (vain kun joukkue valittu)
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

        // Joukkueruudut
        for (var i = 0; i < layout.cells.length; i++) {
            var c = layout.cells[i];
            if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
                this.selectedTeamIndex = c.index;
                this.selectedTeam = c.team;
                sfxSelect();
                return;
            }
        }

        // PELAA-nappi
        if (this.selectedTeamIndex >= 0 && this.selectPlayBtn) {
            var b = this.selectPlayBtn;
            if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
                this.startGame();
            }
        }
    };

    // =============================================
    // PELIN ALOITUS / NOLLAUS
    // =============================================
    Game.prototype.startGame = function () {
        this.state = STATE.PLAYING;
        this.level = 1;
        this.lives = 3;
        this.score = 0;
        this.obstacles = [];
        this.particles = [];
        this.spawnTimer = 1.5;
        this.invincibleTimer = 0;
        this.clearInput();
        this.resetPlayer();
        sfxSelect();
    };

    Game.prototype.resetPlayer = function () {
        this.playerX = this.w / 2;
        this.playerY = this.rinkBottom - this.safeZoneHeight / 2;
    };

    Game.prototype.clearInput = function () {
        this.activeDirections = { up: false, down: false, left: false, right: false };
        this.activeTouches = {};
    };

    // =============================================
    // PELAAMINEN
    // =============================================
    Game.prototype.updatePlaying = function (dt) {
        var spd = this.playerSpeed;

        // Liikuta pelaajaa
        if (this.activeDirections.up) this.playerY -= spd * dt;
        if (this.activeDirections.down) this.playerY += spd * dt;
        if (this.activeDirections.left) this.playerX -= spd * dt;
        if (this.activeDirections.right) this.playerX += spd * dt;

        // Rajat
        var hs = this.playerSize / 2;
        this.playerX = Math.max(hs + 4, Math.min(this.w - hs - 4, this.playerX));
        this.playerY = Math.max(this.rinkTop + hs, Math.min(this.rinkBottom - hs, this.playerY));

        // Esteiden luonti
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
            this.spawnObstacle();
            var baseInterval = 1.3;
            var factor = Math.max(0.2, 1 - (this.level - 1) * 0.07);
            this.spawnTimer = baseInterval * factor * (0.7 + Math.random() * 0.6);
        }

        // Liikuta esteitä
        for (var i = 0; i < this.obstacles.length; i++) {
            this.obstacles[i].update(dt);
        }

        // Poista ruudulta kadonneet
        var visible = [];
        for (var j = 0; j < this.obstacles.length; j++) {
            if (this.obstacles[j].y < this.rinkBottom + this.obstacles[j].size) {
                visible.push(this.obstacles[j]);
            }
        }
        this.obstacles = visible;

        // Törmäystarkistus
        if (this.invincibleTimer > 0) {
            this.invincibleTimer -= dt;
        } else {
            for (var k = 0; k < this.obstacles.length; k++) {
                var obs = this.obstacles[k];
                var dx = this.playerX - obs.x;
                var dy = this.playerY - obs.y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                var minDist = (this.playerSize + obs.size) * 0.38;
                if (dist < minDist) {
                    this.loseLife();
                    break;
                }
            }
        }

        // Tarkista kentän läpäisy
        if (this.playerY <= this.rinkTop + this.safeZoneHeight) {
            this.completeLevel();
        }
    };

    Game.prototype.spawnObstacle = function () {
        var others = [];
        for (var i = 0; i < TEAMS.length; i++) {
            if (TEAMS[i].id !== this.selectedTeam.id) others.push(TEAMS[i]);
        }
        var team = others[Math.floor(Math.random() * others.length)];
        var size = this.logoSize;
        var x = size / 2 + Math.random() * (this.w - size);
        var y = this.rinkTop - size;

        var baseSpd = this.rinkHeight * 0.28;
        var lvlBonus = (this.level - 1) * this.rinkHeight * 0.025;
        var variation = (Math.random() - 0.5) * this.rinkHeight * 0.08;
        var speed = baseSpd + lvlBonus + variation;

        this.obstacles.push(new Obstacle(x, y, team, speed, size));
    };

    Game.prototype.completeLevel = function () {
        this.state = STATE.LEVEL_COMPLETE;
        this.stateTimer = 2.0;
        this.score += this.level * 100;
        this.clearInput();

        var colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'];
        for (var i = 0; i < 35; i++) {
            this.particles.push(new Particle(
                this.playerX, this.playerY,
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

        for (var i = 0; i < 18; i++) {
            this.particles.push(new Particle(this.playerX, this.playerY, '#FF4444'));
        }
        sfxHit();

        if (this.lives <= 0) {
            this.state = STATE.GAME_OVER;
            this.clearInput();
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('kaukaloPeliHighScore', this.highScore.toString());
            }
            sfxGameOver();
        } else {
            this.resetPlayer();
        }
    };

    Game.prototype.renderPlaying = function () {
        this.drawRink();
        this.drawObstacles();
        this.drawPlayer();
        this.drawParticles();
        this.drawHUD();
        this.drawControls();
    };

    Game.prototype.drawObstacles = function () {
        for (var i = 0; i < this.obstacles.length; i++) {
            var o = this.obstacles[i];
            this.drawTeamLogo(o.team, o.x, o.y, o.size, false);
        }
    };

    Game.prototype.drawPlayer = function () {
        if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 8) % 2 === 0) {
            return; // Vilkkuu kun kuolematon
        }
        this.drawTeamLogo(this.selectedTeam, this.playerX, this.playerY, this.playerSize, true);
    };

    Game.prototype.drawParticles = function () {
        for (var i = 0; i < this.particles.length; i++) {
            this.particles[i].draw(this.ctx);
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
            this.spawnTimer = 1.2;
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

        // Otsikko
        var titleS = Math.max(28, w * 0.09);
        ctx.fillStyle = '#FF4444';
        ctx.font = 'bold ' + titleS + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('PELI OHI!', w / 2, h * 0.13);

        // Pelaajan logo
        if (this.selectedTeam) {
            this.drawTeamLogo(this.selectedTeam, w / 2, h * 0.28, this.logoSize * 1.8, true);
        }

        // Tilastot
        var statS = Math.max(17, w * 0.05);
        ctx.font = statS + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('Pisteet: ' + this.score, w / 2, h * 0.43);
        ctx.fillText('Kentt\u00E4: ' + this.level, w / 2, h * 0.50);

        // Ennätys
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold ' + statS + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('\u{1F3C6} Enn\u00E4tys: ' + this.highScore, w / 2, h * 0.60);

        // Napit
        var btnW = w * 0.6;
        var btnH = Math.max(44, h * 0.065);

        // Uudestaan
        var ry = h * 0.72;
        this.gameOverRestartBtn = { x: (w - btnW) / 2, y: ry, w: btnW, h: btnH };
        ctx.fillStyle = '#228822';
        this.roundRect((w - btnW) / 2, ry, btnW, btnH, btnH / 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        var bf = Math.max(15, btnH * 0.44);
        ctx.font = 'bold ' + bf + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('PELAA UUDESTAAN', w / 2, ry + btnH / 2);

        // Valikko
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
    Game.prototype.drawRink = function () {
        var ctx = this.ctx;
        var w = this.w;
        var rt = this.rinkTop, rb = this.rinkBottom, rh = this.rinkHeight;
        var szh = this.safeZoneHeight;

        // Jää
        var ice = ctx.createLinearGradient(0, rt, 0, rb);
        ice.addColorStop(0, '#D6ECF5');
        ice.addColorStop(0.3, '#E8F4FD');
        ice.addColorStop(0.5, '#F2FAFF');
        ice.addColorStop(0.7, '#E8F4FD');
        ice.addColorStop(1, '#D6ECF5');
        ctx.fillStyle = ice;
        ctx.fillRect(0, rt, w, rh);

        // Maali (yläreuna)
        ctx.fillStyle = SAFE_GREEN;
        ctx.fillRect(0, rt, w, szh);

        // Aloitus (alareuna)
        ctx.fillStyle = START_BLUE;
        ctx.fillRect(0, rb - szh, w, szh);

        // Punainen keskiviiva (katko)
        var centerY = (rt + rb) / 2;
        ctx.strokeStyle = RED_LINE;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        ctx.lineTo(w, centerY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Siniset viivat
        var bY1 = rt + rh * 0.33;
        var bY2 = rt + rh * 0.67;
        ctx.strokeStyle = BLUE_LINE;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(0, bY1); ctx.lineTo(w, bY1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, bY2); ctx.lineTo(w, bY2); ctx.stroke();

        // Aloitusympyrät
        ctx.strokeStyle = RED_LINE;
        ctx.lineWidth = 1.5;
        var cr = Math.min(w * 0.07, 28);
        var spots = [
            { x: w * 0.25, y: bY1 }, { x: w * 0.75, y: bY1 },
            { x: w * 0.5, y: centerY },
            { x: w * 0.25, y: bY2 }, { x: w * 0.75, y: bY2 }
        ];
        for (var i = 0; i < spots.length; i++) {
            ctx.beginPath();
            ctx.arc(spots[i].x, spots[i].y, cr, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(spots[i].x, spots[i].y, 3, 0, Math.PI * 2);
            ctx.fillStyle = RED_LINE;
            ctx.fill();
        }

        // Laidat
        ctx.fillStyle = BOARD_COLOR;
        ctx.fillRect(0, rt, w, 3);
        ctx.fillRect(0, rb - 3, w, 3);
        ctx.fillRect(0, rt, 3, rh);
        ctx.fillRect(w - 3, rt, 3, rh);

        // Vyöhyketekstit
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var zoneFont = Math.max(12, szh * 0.28);

        ctx.fillStyle = 'rgba(0,100,0,0.45)';
        ctx.font = 'bold ' + zoneFont + 'px "Segoe UI", Arial, sans-serif';
        ctx.fillText('\u{1F3D2} MAALI!', w / 2, rt + szh / 2);

        ctx.fillStyle = 'rgba(0,50,100,0.35)';
        ctx.fillText('ALOITUS', w / 2, rb - szh / 2);
    };

    Game.prototype.drawTeamLogo = function (team, x, y, size, glow) {
        var ctx = this.ctx;
        var r = size / 2;

        if (glow) {
            ctx.shadowColor = team.primary;
            ctx.shadowBlur = 12;
        }

        // Ulkokehä
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = team.secondary;
        ctx.fill();

        // Sisäympyrä
        ctx.beginPath();
        ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
        ctx.fillStyle = team.primary;
        ctx.fill();

        // Reunaviiva
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';

        // Lyhenne
        ctx.fillStyle = team.text;
        var fs = r * 0.7;
        ctx.font = 'bold ' + fs + 'px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(team.abbr, x, y + 1);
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

        // Taustaväri
        ctx.fillStyle = CTRL_BG;
        ctx.fillRect(0, this.rinkBottom, this.w, this.controlHeight);

        var dirs = ['up', 'down', 'left', 'right'];
        for (var d = 0; d < dirs.length; d++) {
            var dir = dirs[d];
            var btn = this.buttons[dir];
            var pressed = this.activeDirections[dir];

            // Painikkeen tausta
            ctx.fillStyle = pressed ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)';
            this.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
            ctx.fill();

            ctx.strokeStyle = pressed ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.2)';
            ctx.lineWidth = 2;
            this.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
            ctx.stroke();

            // Nuoli
            var cx = btn.x + btn.w / 2;
            var cy = btn.y + btn.h / 2;
            var as = btn.w * 0.28;

            ctx.fillStyle = pressed ? '#FFFFFF' : 'rgba(255,255,255,0.75)';
            ctx.beginPath();
            if (dir === 'up') {
                ctx.moveTo(cx, cy - as);
                ctx.lineTo(cx + as, cy + as * 0.6);
                ctx.lineTo(cx - as, cy + as * 0.6);
            } else if (dir === 'down') {
                ctx.moveTo(cx, cy + as);
                ctx.lineTo(cx + as, cy - as * 0.6);
                ctx.lineTo(cx - as, cy - as * 0.6);
            } else if (dir === 'left') {
                ctx.moveTo(cx - as, cy);
                ctx.lineTo(cx + as * 0.6, cy - as);
                ctx.lineTo(cx + as * 0.6, cy + as);
            } else {
                ctx.moveTo(cx + as, cy);
                ctx.lineTo(cx - as * 0.6, cy - as);
                ctx.lineTo(cx - as * 0.6, cy + as);
            }
            ctx.closePath();
            ctx.fill();
        }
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
    // SYÖTTEIDEN KÄSITTELY
    // =============================================
    Game.prototype.getTouchPos = function (touch) {
        var rect = this.canvas.getBoundingClientRect();
        return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    };

    Game.prototype.getDirectionAt = function (x, y) {
        var dirs = ['up', 'down', 'left', 'right'];
        for (var i = 0; i < dirs.length; i++) {
            var b = this.buttons[dirs[i]];
            if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
                return dirs[i];
            }
        }
        return null;
    };

    Game.prototype.handleClick = function (x, y) {
        switch (this.state) {
            case STATE.MENU: this.handleMenuInput(x, y); break;
            case STATE.SELECT: this.handleSelectInput(x, y); break;
            case STATE.LEVEL_COMPLETE: this.stateTimer = 0; break;
            case STATE.GAME_OVER: this.handleGameOverInput(x, y); break;
        }
    };

    Game.prototype.onTouchStart = function (e) {
        e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
            var touch = e.changedTouches[i];
            var pos = this.getTouchPos(touch);

            if (this.state === STATE.PLAYING) {
                var dir = this.getDirectionAt(pos.x, pos.y);
                if (dir) {
                    this.activeTouches[touch.identifier] = dir;
                    this.activeDirections[dir] = true;
                }
            } else {
                this.handleClick(pos.x, pos.y);
            }
        }
    };

    Game.prototype.onTouchMove = function (e) {
        e.preventDefault();
        if (this.state !== STATE.PLAYING) return;

        for (var i = 0; i < e.changedTouches.length; i++) {
            var touch = e.changedTouches[i];
            var pos = this.getTouchPos(touch);
            var prev = this.activeTouches[touch.identifier];
            var next = this.getDirectionAt(pos.x, pos.y);

            if (prev !== next) {
                if (prev) {
                    var otherOnPrev = false;
                    for (var id in this.activeTouches) {
                        if (id != touch.identifier && this.activeTouches[id] === prev) {
                            otherOnPrev = true; break;
                        }
                    }
                    if (!otherOnPrev) this.activeDirections[prev] = false;
                }
                if (next) {
                    this.activeTouches[touch.identifier] = next;
                    this.activeDirections[next] = true;
                } else {
                    delete this.activeTouches[touch.identifier];
                }
            }
        }
    };

    Game.prototype.onTouchEnd = function (e) {
        e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
            var touch = e.changedTouches[i];
            var dir = this.activeTouches[touch.identifier];
            if (dir) {
                delete this.activeTouches[touch.identifier];
                var otherOnDir = false;
                for (var id in this.activeTouches) {
                    if (this.activeTouches[id] === dir) { otherOnDir = true; break; }
                }
                if (!otherOnDir) this.activeDirections[dir] = false;
            }
        }
    };

    Game.prototype.onMouseDown = function (e) {
        var rect = this.canvas.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;

        if (this.state === STATE.PLAYING) {
            var dir = this.getDirectionAt(x, y);
            if (dir) {
                this.activeTouches['mouse'] = dir;
                this.activeDirections[dir] = true;
            }
        } else {
            this.handleClick(x, y);
        }
    };

    Game.prototype.onMouseUp = function () {
        var dir = this.activeTouches['mouse'];
        if (dir) {
            delete this.activeTouches['mouse'];
            this.activeDirections[dir] = false;
        }
    };

    Game.prototype.onKeyDown = function (e) {
        var map = {
            ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
            w: 'up', s: 'down', a: 'left', d: 'right',
            W: 'up', S: 'down', A: 'left', D: 'right'
        };
        var dir = map[e.key];
        if (dir && this.state === STATE.PLAYING) {
            this.activeDirections[dir] = true;
            e.preventDefault();
        }
        if ((e.key === 'Enter' || e.key === ' ') && this.state !== STATE.PLAYING) {
            this.handleClick(this.w / 2, this.h * 0.65);
            e.preventDefault();
        }
    };

    Game.prototype.onKeyUp = function (e) {
        var map = {
            ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
            w: 'up', s: 'down', a: 'left', d: 'right',
            W: 'up', S: 'down', A: 'left', D: 'right'
        };
        var dir = map[e.key];
        if (dir) this.activeDirections[dir] = false;
    };

    // ---- Käynnistys ----
    window.addEventListener('load', function () { new Game(); });

})();
