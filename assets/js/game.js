// 音效引擎恢复原版：读取 Beneath_The_Sleeping_Hall.mp3
        const MusicEngine = {
            audio: null, isMuted: false, _started: false,
            init() { 
                if (this.audio) return; 
                this.audio = new Audio('Beneath_The_Sleeping_Hall.mp3'); 
                this.audio.loop = true; 
                this.audio.volume = 0.35; 
            },
            start() { 
                this.init(); 
                if (this._started) return; 
                this._started = true; 
                this.audio.play().catch(() => {}); 
            },
            stop() { 
                if (this.audio) { this.audio.pause(); this._started = false; } 
            },
            toggleMute() {
                if (!this._started) { this.start(); return; }
                this.isMuted = !this.isMuted; 
                this.audio.volume = this.isMuted ? 0 : 0.35;
                document.getElementById('music-toggle').textContent = this.isMuted ? '🔇' : '🔊';
            }
        };

        const SFX = {
            ctx: null,
            init() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); },
            _beep(freq, start, dur, vol, type) {
                if (!this.ctx) this.init(); if (this.ctx.state === 'suspended') this.ctx.resume();
                const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
                o.type = type || 'square'; o.frequency.setValueAtTime(freq, start);
                g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.001, start + dur);
                o.connect(g); g.connect(this.ctx.destination); o.start(start); o.stop(start + dur + 0.05);
            },
            coin() { const t = this.ctx?this.ctx.currentTime:0; this._beep(988, t, 0.07, 0.06, 'square'); this._beep(1319, t + 0.07, 0.14, 0.06, 'square'); },
            powerup() { const t = this.ctx?this.ctx.currentTime:0; const notes = [523, 659, 784, 1047, 1319, 1568]; notes.forEach((f, i) => this._beep(f, t + i * 0.06, 0.1, 0.05, 'square')); },
            pickup() { const t = this.ctx?this.ctx.currentTime:0; this._beep(660, t, 0.08, 0.05, 'triangle'); this._beep(880, t + 0.08, 0.12, 0.05, 'triangle'); },
            bonfire() { const t = this.ctx?this.ctx.currentTime:0; const notes = [440, 554, 659, 880]; notes.forEach((f, i) => this._beep(f, t + i * 0.12, 0.25, 0.04, 'sine')); }
        };

        // --- 核心绘图引擎 (Canvas 纯代码美术资源) ---
        const DrawEngine = {
            player: function(ctx, x, y, radius, angle, fear, isChased, isSprinting, buffTimer, invincibleTimer) {
                ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
                // 呼吸动画
                let breath = Math.sin(performance.now() * (isSprinting ? 0.015 : 0.005)) * 0.1;
                let scale = 1 + breath;
                ctx.scale(scale, scale);

                // 护盾特效
                if (invincibleTimer > 0) {
                    ctx.beginPath(); ctx.arc(0, 0, radius * 1.5, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(0, 255, 255, ${0.3 + Math.sin(performance.now() * 0.02)*0.2})`; ctx.fill();
                    ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 2; ctx.stroke();
                } else if (buffTimer > 0) {
                    ctx.beginPath(); ctx.arc(0, 0, radius * 1.3, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(255, 204, 0, 0.8)`; ctx.lineWidth = 2; ctx.stroke();
                }

                // 背包
                ctx.fillStyle = '#222'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.roundRect(-radius*1.2, -radius*0.6, radius*0.8, radius*1.2, 3); ctx.fill(); ctx.stroke();
                
                // 身体 (肩膀)
                let suitColor = fear > 80 ? '#aa5555' : '#336655';
                ctx.fillStyle = suitColor; ctx.strokeStyle = '#112211';
                ctx.beginPath(); ctx.ellipse(0, 0, radius*0.7, radius*1.1, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();

                // 头部
                ctx.fillStyle = '#ffccaa'; ctx.strokeStyle = '#885533';
                ctx.beginPath(); ctx.arc(radius*0.2, 0, radius*0.5, 0, Math.PI*2); ctx.fill(); ctx.stroke();

                // 手电筒 & 手
                ctx.fillStyle = '#ffccaa'; ctx.beginPath(); ctx.arc(radius*0.5, radius*0.8, radius*0.25, 0, Math.PI*2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#111'; ctx.strokeStyle = '#444'; 
                ctx.fillRect(radius*0.4, radius*0.7, radius, radius*0.3); ctx.strokeRect(radius*0.4, radius*0.7, radius, radius*0.3);
                // 镜头光效
                ctx.fillStyle = '#fff'; ctx.fillRect(radius*1.3, radius*0.72, 3, radius*0.26);

                // 惊恐标记
                if (isChased) {
                    ctx.rotate(-angle);
                    ctx.fillStyle = '#ff3333'; ctx.font = "bold 20px Arial"; ctx.textAlign = "center";
                    if (Math.floor(performance.now() / 150) % 2 === 0) ctx.fillText("!", 0, -radius - 10);
                }
                ctx.restore();
            },
            
            spider: function(ctx, x, y, radius, color, darkColor, state) {
                ctx.save(); ctx.translate(x, y);
                let t = performance.now() * (state === 'CHASE' ? 0.02 : 0.005);
                let drawColor = state === 'WANDER' ? darkColor : color;
                
                // 8条腿 (动态摆动)
                ctx.strokeStyle = drawColor; ctx.lineWidth = 3; ctx.lineCap = 'round';
                for(let i=0; i<8; i++) {
                    ctx.save();
                    let legAngle = (i * Math.PI / 4) + (Math.sin(t + i) * 0.3);
                    ctx.rotate(legAngle);
                    ctx.beginPath(); ctx.moveTo(0,0);
                    ctx.quadraticCurveTo(radius, -radius, radius*1.8, 0);
                    ctx.stroke();
                    ctx.restore();
                }
                // 身体核心
                let grad = ctx.createRadialGradient(0,0,0, 0,0,radius);
                grad.addColorStop(0, state === 'CHASE' ? '#ff88aa' : '#553344'); grad.addColorStop(1, drawColor);
                ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, radius*0.8, 0, Math.PI*2); ctx.fill();
                // 眼睛
                if (state !== 'WANDER') {
                    ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 10;
                    ctx.beginPath(); ctx.arc(radius*0.4, -radius*0.3, 2.5, 0, Math.PI*2); ctx.fill();
                    ctx.beginPath(); ctx.arc(radius*0.4, radius*0.3, 2.5, 0, Math.PI*2); ctx.fill();
                }
                ctx.restore();
            },

            brute: function(ctx, x, y, radius, color, darkColor, state) {
                ctx.save(); ctx.translate(x, y);
                let t = performance.now() * 0.005;
                let drawColor = state === 'WANDER' ? darkColor : color;
                let scale = 1 + Math.sin(t) * 0.05; ctx.scale(scale, scale);

                // 巨大身躯
                ctx.fillStyle = drawColor; ctx.strokeStyle = '#220000'; ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(radius, 0);
                for(let i=0; i<8; i++) {
                    let a = i * Math.PI/4;
                    let r = radius + Math.sin(t*2 + i)*3; // 肌肉蠕动感
                    ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
                }
                ctx.closePath(); ctx.fill(); ctx.stroke();

                // 核心发光点
                if (state !== 'WANDER') {
                    let coreR = radius * 0.4 + Math.sin(t*4)*2;
                    ctx.fillStyle = '#ff3300'; ctx.shadowColor = '#ff5500'; ctx.shadowBlur = 15;
                    ctx.beginPath(); ctx.arc(0, 0, coreR, 0, Math.PI*2); ctx.fill();
                }
                ctx.restore();
            },

            ghost: function(ctx, x, y, radius, color, darkColor, state) {
                ctx.save(); ctx.translate(x, y);
                let t = performance.now() * 0.003;
                let drawColor = state === 'WANDER' ? darkColor : color;

                // 幽灵尾迹波动
                ctx.fillStyle = drawColor; ctx.globalAlpha = 0.8;
                ctx.beginPath();
                ctx.arc(0, 0, radius, Math.PI, 0);
                ctx.quadraticCurveTo(radius*0.5, radius*1.5 + Math.sin(t)*5, 0, radius*2);
                ctx.quadraticCurveTo(-radius*0.5, radius*1.5 + Math.cos(t)*5, -radius, 0);
                ctx.fill();

                // 虚空眼窝
                ctx.globalAlpha = 1.0; ctx.fillStyle = '#000';
                ctx.beginPath(); ctx.ellipse(-radius*0.3, -radius*0.2, 3, 5, 0, 0, Math.PI*2); ctx.fill();
                ctx.beginPath(); ctx.ellipse(radius*0.3, -radius*0.2, 3, 5, 0, 0, Math.PI*2); ctx.fill();
                
                if (state === 'CHASE') {
                    ctx.fillStyle = '#ff00ff'; ctx.shadowColor = '#ff00ff'; ctx.shadowBlur = 10;
                    ctx.beginPath(); ctx.arc(0, radius*0.3, 3, 0, Math.PI*2); ctx.fill(); // 发光嘴巴
                }
                ctx.restore();
            },

            weeper: function(ctx, x, y, radius, color, darkColor, state) {
                ctx.save(); ctx.translate(x, y);
                
                // 冻结状态变成灰色石头
                let isFrozen = state === 'FROZEN';
                let mainColor = isFrozen ? '#888899' : (state === 'WANDER' ? darkColor : color);
                
                // 雕像底座/肩膀
                ctx.fillStyle = mainColor; ctx.strokeStyle = isFrozen ? '#444' : '#111'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(-radius, radius*0.8); ctx.lineTo(radius, radius*0.8);
                ctx.lineTo(radius*0.6, -radius*0.8); ctx.lineTo(-radius*0.6, -radius*0.8); ctx.closePath();
                ctx.fill(); ctx.stroke();

                // 雕像头部 (菱形)
                ctx.beginPath(); ctx.moveTo(0, -radius*1.2); ctx.lineTo(radius*0.5, -radius*0.5);
                ctx.lineTo(0, radius*0.2); ctx.lineTo(-radius*0.5, -radius*0.5); ctx.closePath();
                ctx.fillStyle = isFrozen ? '#aaaaaa' : '#bbbbbb'; ctx.fill(); ctx.stroke();

                // 眼睛
                if (!isFrozen && state === 'CHASE') {
                    ctx.fillStyle = '#ff0000'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 15;
                    ctx.beginPath(); ctx.arc(-radius*0.2, -radius*0.5, 2.5, 0, Math.PI*2); ctx.fill();
                    ctx.beginPath(); ctx.arc(radius*0.2, -radius*0.5, 2.5, 0, Math.PI*2); ctx.fill();
                } else if (isFrozen) {
                    ctx.fillStyle = '#333';
                    ctx.fillRect(-radius*0.3, -radius*0.55, radius*0.2, 2);
                    ctx.fillRect(radius*0.1, -radius*0.55, radius*0.2, 2);
                }
                ctx.restore();
            },

            trap: function(ctx, x, y, radius, active) {
                ctx.save(); ctx.translate(x, y);
                ctx.strokeStyle = active ? '#778899' : '#444'; ctx.lineWidth = 3;
                // 外圈
                ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI*2); ctx.stroke();
                // 锯齿
                ctx.fillStyle = active ? '#99aabb' : '#555';
                for(let i=0; i<8; i++) {
                    ctx.rotate(Math.PI/4);
                    ctx.beginPath(); ctx.moveTo(radius-2, -3); ctx.lineTo(radius+4, 0); ctx.lineTo(radius-2, 3); ctx.fill();
                }
                // 触发盘
                ctx.fillStyle = active ? '#556677' : '#333';
                ctx.beginPath(); ctx.arc(0, 0, radius*0.4, 0, Math.PI*2); ctx.fill();
                if(active) { ctx.fillStyle = '#ff3333'; ctx.beginPath(); ctx.arc(0,0, 2, 0, Math.PI*2); ctx.fill(); }
                ctx.restore();
            },

            key: function(ctx, x, y, active) {
                if(!active) return;
                ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); 
                ctx.fillStyle = '#33ffaa'; ctx.strokeStyle = '#11aa77'; ctx.lineWidth = 1;
                ctx.shadowColor = '#33ffaa'; ctx.shadowBlur = 10;
                // 钥匙环
                ctx.beginPath(); ctx.arc(-8, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#050508'; ctx.beginPath(); ctx.arc(-8, 0, 2, 0, Math.PI * 2); ctx.fill(); // 镂空
                // 钥匙杆
                ctx.fillStyle = '#33ffaa'; ctx.fillRect(-3, -1.5, 14, 3);
                // 钥匙齿
                ctx.fillRect(5, 1.5, 3, 4); ctx.fillRect(10, 1.5, 2, 4);
                ctx.restore();
            },

            coin: function(ctx, x, y, radius) {
                ctx.save(); ctx.translate(x, y);
                let shine = Math.sin(performance.now() * 0.005) * 0.5 + 0.5;
                ctx.fillStyle = '#ffd700'; ctx.shadowColor = '#ffaa00'; ctx.shadowBlur = 10 + shine * 10;
                ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI*2); ctx.fill(); ctx.shadowBlur = 0;
                ctx.fillStyle = '#daa520'; ctx.beginPath(); ctx.arc(0, 0, radius - 2, 0, Math.PI*2); ctx.fill();
                ctx.fillStyle = '#fff'; ctx.font = "bold 12px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
                ctx.fillText("G", 0, 1); ctx.restore();
            },

            fuel: function(ctx, x, y) {
                ctx.save(); ctx.translate(x, y);
                ctx.fillStyle = '#cc2222'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 5;
                ctx.beginPath(); ctx.roundRect(-7, -8, 14, 16, 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#fff'; ctx.fillRect(-3, -11, 6, 3); // 瓶盖
                ctx.fillStyle = '#ffaa00'; ctx.fillRect(-4, -2, 8, 4); // 标签
                ctx.restore();
            },

            bonfire: function(ctx, x, y, lit, pulse) {
                ctx.save(); ctx.translate(x, y);
                // 柴火
                ctx.fillStyle = '#4a3018'; ctx.strokeStyle = '#2a1508'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.roundRect(-12, 4, 24, 6, 2); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.roundRect(-8, 0, 16, 6, 2); ctx.fill(); ctx.stroke();

                if (lit) {
                    let flicker = Math.sin(pulse * 3) * 3 + Math.sin(pulse * 7) * 2;
                    ctx.shadowColor = '#ff6600'; ctx.shadowBlur = 25 + flicker * 2;
                    
                    // 火焰外焰
                    ctx.fillStyle = 'rgba(255, 100, 0, 0.8)';
                    ctx.beginPath(); ctx.moveTo(-10, 2); ctx.quadraticCurveTo(0, -20 - flicker, 10, 2); ctx.fill();
                    // 火焰内焰
                    ctx.fillStyle = 'rgba(255, 200, 50, 0.9)';
                    ctx.beginPath(); ctx.moveTo(-6, 2); ctx.quadraticCurveTo(0, -12 - flicker*0.5, 6, 2); ctx.fill();
                    // 火焰核心
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI*2); ctx.fill();
                } else {
                    ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI*2); ctx.fill(); // 余烬
                }
                ctx.restore();
            },

            generator: function(ctx, x, y, active) {
                ctx.save(); ctx.translate(x, y);
                ctx.fillStyle = '#222'; ctx.strokeStyle = '#444'; ctx.lineWidth = 2;
                ctx.fillRect(-22, -22, 44, 44); ctx.strokeRect(-22, -22, 44, 44);
                // 内部机械结构
                ctx.fillStyle = '#111'; ctx.fillRect(-15, -15, 30, 30);
                // 运行状态指示灯
                if (active) {
                    let glow = Math.sin(performance.now() * 0.01) * 0.5 + 0.5;
                    ctx.fillStyle = `rgba(0, 255, 100, ${0.5 + glow*0.5})`;
                    ctx.shadowColor = '#00ff66'; ctx.shadowBlur = 15;
                    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI*2); ctx.fill();
                    
                    ctx.strokeStyle = '#00ff66'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
                } else {
                    ctx.fillStyle = '#500'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI*2); ctx.fill();
                }
                ctx.restore();
            }
        };


        // DOM 获取
        const canvas = document.getElementById('gameCanvas'); const ctx = canvas.getContext('2d');
        const lightCanvas = document.createElement('canvas'); const lctx = lightCanvas.getContext('2d');
        const exploreCanvas = document.createElement('canvas'); const eCtx = exploreCanvas.getContext('2d');

        const screens = document.getElementById('screens'); const deviceScreen = document.getElementById('device-screen');
        const shopScreen = document.getElementById('shop-screen'); const gameOverScreen = document.getElementById('game-over-screen'); 
        const levelClearScreen = document.getElementById('level-clear-screen'); const gameCompleteScreen = document.getElementById('game-complete-screen');
        const challengeLevelSelect = document.getElementById('challenge-level');
        
        const hud = document.getElementById('hud'); const fearBar = document.getElementById('fear-bar'); 
        const batteryBar = document.getElementById('battery-bar'); const batteryOvercharge = document.getElementById('battery-overcharge');
        const genBar = document.getElementById('gen-bar'); const staminaBar = document.getElementById('stamina-bar');
        const vignette = document.getElementById('vignette'); const wrapper = document.getElementById('game-wrapper'); 
        const msgBox = document.getElementById('msg-box'); const fearImmuneText = document.getElementById('fear-immune-text');
        
        const mobileControls = document.getElementById('mobile-controls'); const zoneLeft = document.getElementById('zone-left'); const zoneRight = document.getElementById('zone-right');
        const joyLBase = document.getElementById('joy-l-base'); const joyLStick = document.getElementById('joy-l-stick');
        const joyRBase = document.getElementById('joy-r-base'); const joyRStick = document.getElementById('joy-r-stick');
        const btnTrap = document.getElementById('btn-trap'); const btnFlash = document.getElementById('btn-flash'); const btnSprint = document.getElementById('btn-sprint');

        // 地图数据
        const LEVELS = [
            { title: "第 0 层：潜入深渊", subtitle: "教学区域", w: 1000, h: 800, keysReq: 1, fuelRate: 0.5, fuelSpawns: 2, coinSpawns: 5, allySpawns: 0, trapSpawns: 2, genRadiusBase: 320, airdropMin: 18, airdropMax: 28, openness: 0.50, theme: { bg: '#0b0c10', grid: '#1f2833', wallFill: '#11151c', wallStroke: '#45a29e', safe: '#66fcf1' }, gens: [{x: 500, y: 400}], mSpawns: [] },
            { title: "第 1 层：裂隙仓库", subtitle: "双区拉扯", w: 1200, h: 900, keysReq: 2, fuelRate: 0.78, fuelSpawns: 4, coinSpawns: 12, allySpawns: 1, trapSpawns: 3, genRadiusBase: 315, airdropMin: 17, airdropMax: 25, openness: 0.40, theme: { bg: '#10121a', grid: '#1c2230', wallFill: '#1a202c', wallStroke: '#3a506b', safe: '#5bc0be' }, gens: [{x: 300, y: 300}, {x: 900, y: 600}], mSpawns: ['STANDARD'] },
            { title: "第 2 层：锈桥工区", subtitle: "横梁穿插", w: 1400, h: 1000, keysReq: 3, fuelRate: 0.95, fuelSpawns: 4, coinSpawns: 16, allySpawns: 1, trapSpawns: 3, genRadiusBase: 305, airdropMin: 16, airdropMax: 24, openness: 0.34, theme: { bg: '#171210', grid: '#2c221c', wallFill: '#241a15', wallStroke: '#a8765b', safe: '#f6c35e' }, gens: [{x: 400, y: 400}, {x: 1000, y: 800}], mSpawns: ['STANDARD', 'RUNNER'] },
            { title: "第 3 层：恶鬼回廊", subtitle: "三纵线追逐", w: 1600, h: 1200, keysReq: 3, fuelRate: 1.18, fuelSpawns: 4, coinSpawns: 20, allySpawns: 2, trapSpawns: 4, genRadiusBase: 300, airdropMin: 15, airdropMax: 23, openness: 0.28, theme: { bg: '#16101c', grid: '#2a1f35', wallFill: '#201828', wallStroke: '#8e5ea2', safe: '#d094ea' }, gens: [{x: 300, y: 300}, {x: 1300, y: 900}], mSpawns: ['RUNNER', 'RUNNER', 'BRUTE'] },
            { title: "第 4 层：凝视者之渊", subtitle: "直视冻结", w: 1600, h: 1200, keysReq: 4, fuelRate: 1.45, fuelSpawns: 5, coinSpawns: 25, allySpawns: 2, trapSpawns: 4, genRadiusBase: 295, airdropMin: 15, airdropMax: 22, openness: 0.25, theme: { bg: '#0e151c', grid: '#1a2633', wallFill: '#141e28', wallStroke: '#5a8296', safe: '#8ecae6' }, gens: [{x: 500, y: 500}, {x: 1100, y: 500}], mSpawns: ['WEEPER', 'STANDARD', 'RUNNER'] },
            { title: "第 5 层：幽灵庭院", subtitle: "四角驻防", w: 2000, h: 1600, keysReq: 4, fuelRate: 1.72, fuelSpawns: 5, coinSpawns: 32, allySpawns: 2, trapSpawns: 4, genRadiusBase: 290, airdropMin: 14, airdropMax: 22, openness: 0.22, theme: { bg: '#0d1a12', grid: '#1a3324', wallFill: '#13261a', wallStroke: '#4b7f52', safe: '#7fd189' }, gens: [{x: 400, y: 400}, {x: 1600, y: 400}, {x: 400, y: 1200}, {x: 1600, y: 1200}], mSpawns: ['GHOST', 'GHOST', 'RUNNER'] },
            { title: "第 6 层：狂奔迷宫", subtitle: "长廊冲刺", w: 2200, h: 1600, keysReq: 5, fuelRate: 1.95, fuelSpawns: 6, coinSpawns: 38, allySpawns: 3, trapSpawns: 5, genRadiusBase: 285, airdropMin: 14, airdropMax: 21, openness: 0.20, theme: { bg: '#1a101a', grid: '#332033', wallFill: '#261826', wallStroke: '#a64d79', safe: '#e06666' }, gens: [{x: 400, y: 400}, {x: 1200, y: 900}, {x: 1800, y: 400}], mSpawns: ['RUNNER', 'RUNNER', 'RUNNER', 'WEEPER'] },
            { title: "第 7 层：盲角地堡", subtitle: "转角伏击", w: 2400, h: 1800, keysReq: 5, fuelRate: 2.18, fuelSpawns: 6, coinSpawns: 42, allySpawns: 3, trapSpawns: 5, genRadiusBase: 280, airdropMin: 13, airdropMax: 21, openness: 0.18, theme: { bg: '#1c1510', grid: '#35281e', wallFill: '#281e17', wallStroke: '#bc6c25', safe: '#dda15e' }, gens: [{x: 500, y: 900}, {x: 1900, y: 900}], mSpawns: ['WEEPER', 'WEEPER', 'GHOST', 'BRUTE'] },
            { title: "第 8 层：回字迷宫", subtitle: "外环内核", w: 2600, h: 2000, keysReq: 6, fuelRate: 2.45, fuelSpawns: 7, coinSpawns: 48, allySpawns: 3, trapSpawns: 6, genRadiusBase: 275, airdropMin: 13, airdropMax: 20, openness: 0.16, theme: { bg: '#0f141a', grid: '#1e2835', wallFill: '#171e28', wallStroke: '#457b9d', safe: '#a8dadc' }, gens: [{x: 1300, y: 1000}, {x: 400, y: 400}, {x: 2200, y: 1600}], mSpawns: ['RUNNER', 'RUNNER', 'BRUTE', 'GHOST', 'WEEPER'] },
            { title: "第 9 层：百鬼夜行", subtitle: "十字交火", w: 2800, h: 2200, keysReq: 7, fuelRate: 2.72, fuelSpawns: 8, coinSpawns: 54, allySpawns: 4, trapSpawns: 6, genRadiusBase: 270, airdropMin: 12, airdropMax: 20, openness: 0.14, theme: { bg: '#1a0b10', grid: '#331620', wallFill: '#261018', wallStroke: '#9b2226', safe: '#e9d8a6' }, gens: [{x: 500, y: 1100}, {x: 1500, y: 400}, {x: 2300, y: 1100}, {x: 1500, y: 1800}], mSpawns: ['WEEPER', 'WEEPER', 'GHOST', 'RUNNER', 'RUNNER', 'BRUTE', 'BRUTE'] },
            { title: "第 10 层：无底深渊", subtitle: "最终围猎", w: 3200, h: 2400, keysReq: 8, fuelRate: 2.95, fuelSpawns: 9, coinSpawns: 65, allySpawns: 5, trapSpawns: 7, genRadiusBase: 265, airdropMin: 12, airdropMax: 19, openness: 0.12, theme: { bg: '#0a0a0d', grid: '#14141a', wallFill: '#0f0f14', wallStroke: '#555577', safe: '#aaccff' }, gens: [{x: 1600, y: 1200}, {x: 400, y: 400}, {x: 2800, y: 400}, {x: 400, y: 2000}, {x: 2800, y: 2000}], mSpawns: ['WEEPER', 'WEEPER', 'WEEPER', 'GHOST', 'GHOST', 'RUNNER', 'RUNNER', 'RUNNER', 'BRUTE', 'BRUTE'] }
        ];

        let currentLevelIdx = 0; const MAX_LEVELS = 11;
        let selectedChallengeLevelIdx = 1;
        let WORLD_W = 1000; let WORLD_H = 800;
        let globalCoins = 0; let roundBuffs = { upgradedFlashlight: false, staminaBoost: false };
        let currentLevelTheme = LEVELS[0].theme;
        let currentLevelRules = { genRadiusBase: 300, airdropMin: 15, airdropMax: 30 };

        let camera = { x: 0, y: 0 }; let gameState = 'DEVICE_SELECT'; let controlMode = 'pc'; let lastTime = 0;
        const keysInput = { w: false, a: false, s: false, d: false, shift: false };
        let screenMouseX = 400, screenMouseY = 300;
        let joyMove = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 }; 
        let joyAim = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0, angle: 0 };

        const player = { 
            x: 0, y: 0, radius: 12, baseSpeed: 140, speed: 140, fear: 0, keys: 0, 
            battery: 100, maxBattery: 100, isFlashlightOn: true, angle: 0, trapsCount: 0, 
            buffTimer: 0, flareTimer: 0, fearImmuneTimer: 0, isChased: false, 
            lives: 1, invincibleTimer: 0,
            stamina: 100, maxStamina: 100, isSprinting: false, exhausted: false, hasMoved: false, hasMap: true
        };

        const powerGrid = { fuel: 100, maxFuel: 100, depletionRate: 1.0 };
        const exitDoor = { x: 0, y: 0, w: 80, h: 80, isOpen: false };

        let generators = []; let walls = []; let wallSegments = []; 
        let keys = []; let monsters = []; let items = []; 
        let deployedTraps = []; let airdrops = []; let airdropTimer = 0; let allies = [];
        let bonfires = [];
        let savedState = null;

        if (challengeLevelSelect) {
            challengeLevelSelect.addEventListener('change', () => {
                const levelNum = parseInt(challengeLevelSelect.value, 10);
                if (!Number.isNaN(levelNum)) selectedChallengeLevelIdx = Math.min(10, Math.max(1, levelNum));
            });
            challengeLevelSelect.value = String(selectedChallengeLevelIdx);
        }

        function showMessage(text, color = '#fff') { 
            msgBox.innerHTML = `<span style="border-color:${color}; color:${color}">${text}</span>`; 
            msgBox.style.opacity = 1; setTimeout(() => { msgBox.style.opacity = 0; }, 3000); 
        }

        function withAlpha(hexColor, alpha) {
            if (!hexColor || hexColor[0] !== '#' || (hexColor.length !== 7 && hexColor.length !== 4)) return `rgba(0, 255, 0, ${alpha})`;
            let hex = hexColor.length === 4 ? `#${hexColor[1]}${hexColor[1]}${hexColor[2]}${hexColor[2]}${hexColor[3]}${hexColor[3]}` : hexColor;
            let r = parseInt(hex.slice(1, 3), 16); let g = parseInt(hex.slice(3, 5), 16); let b = parseInt(hex.slice(5, 7), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }

        function circleRectCollide(cx, cy, radius, rect) {
            let testX = cx, testY = cy;
            if (cx < rect.x) testX = rect.x; else if (cx > rect.x + rect.w) testX = rect.x + rect.w;
            if (cy < rect.y) testY = rect.y; else if (cy > rect.y + rect.h) testY = rect.y + rect.h;
            return Math.sqrt((cx - testX)**2 + (cy - testY)**2) < radius;
        }

        function getRandomWalkablePos(padding = 25) {
            for (let attempts = 0; attempts < 2000; attempts++) {
                let rx = 50 + Math.random() * (WORLD_W - 100);  let ry = 50 + Math.random() * (WORLD_H - 100);
                if (!walls.some(w => circleRectCollide(rx, ry, padding, w))) { return {x: rx, y: ry}; }
            }
            return {x: generators[0].x, y: generators[0].y}; 
        }

        function getSafePosNear(tx, ty, radius) {
            for (let r = 0; r < 300; r += 15) {
                for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
                    let testX = tx + Math.cos(angle) * r; let testY = ty + Math.sin(angle) * r;
                    testX = Math.max(radius, Math.min(WORLD_W - radius, testX)); testY = Math.max(radius, Math.min(WORLD_H - radius, testY));
                    if (!walls.some(w => circleRectCollide(testX, testY, radius + 5, w))) return {x: testX, y: testY};
                }
            }
            return getRandomWalkablePos(radius + 5);
        }

        function getIntersection(rx, ry, rdx, rdy, wx1, wy1, wx2, wy2) {
            let rpx = rx, rpy = ry; let rqx = rx + rdx, rqy = ry + rdy;
            let denom = (rpx - rqx) * (wy1 - wy2) - (rpy - rqy) * (wx1 - wx2);
            if (denom === 0) return null; 
            let t = ((rpx - wx1) * (wy1 - wy2) - (rpy - wy1) * (wx1 - wx2)) / denom;
            let u = -((rpx - rqx) * (rpy - wy1) - (rpy - rqy) * (rpx - wx1)) / denom;
            if (t > 0 && t <= 1 && u >= 0 && u <= 1) return { x: rpx + t * (rqx - rpx), y: rpy + t * (rqy - rpy), t: t };
            return null;
        }

        function openShop() {
            gameState = 'SHOP'; screens.classList.remove('hidden'); deviceScreen.classList.add('hidden'); 
            gameOverScreen.classList.add('hidden'); levelClearScreen.classList.add('hidden'); gameCompleteScreen.classList.add('hidden');
            shopScreen.classList.remove('hidden'); hud.classList.add('hidden'); mobileControls.style.display = 'none'; 
            updateShopUI(); roundBuffs.upgradedFlashlight = false; roundBuffs.staminaBoost = false; 
            player.stamina = 100; player.exhausted = false; player.hasMoved = false; player.hasMap = true;
        }

        function updateShopUI() {
            document.getElementById('shop-coins').innerText = globalCoins;
            document.getElementById('buy-trap').disabled = globalCoins < 10;
            let btnLight = document.getElementById('buy-light');
            if (roundBuffs.upgradedFlashlight) { btnLight.innerText = "已加装"; btnLight.disabled = true; }
            else { btnLight.innerText = "25 G"; btnLight.disabled = globalCoins < 25; }
            let btnSpeed = document.getElementById('buy-speed');
            if (roundBuffs.staminaBoost) { btnSpeed.innerText = "已注射"; btnSpeed.disabled = true; }
            else { btnSpeed.innerText = "30 G"; btnSpeed.disabled = globalCoins < 30; }
        }

        window.buyItem = function(type, cost) { 
            if (globalCoins >= cost) {
                globalCoins -= cost;
                if (type === 'TRAP') { player.trapsCount += 3; showMessage("重型捕兽夹 +3！", "#ffcc00"); }
                else if (type === 'LIGHT') { roundBuffs.upgradedFlashlight = true; } 
                else if (type === 'STAMINA') { roundBuffs.staminaBoost = true; }
                updateShopUI();
            }
        };

        function generateMaze(worldW, worldH, openness) {
            const margin = 22; const innerW = worldW - margin * 2; const innerH = worldH - margin * 2;
            let cellSize = Math.floor(Math.max(innerW, innerH) / 10); cellSize = Math.max(130, Math.min(260, cellSize));
            const cols = Math.floor(innerW / cellSize); const rows = Math.floor(innerH / cellSize);
            if (cols < 3 || rows < 3) return [];
            const ox = margin + Math.floor((innerW - cols * cellSize) / 2); const oy = margin + Math.floor((innerH - rows * cellSize) / 2);
            const grid = [];
            for (let r = 0; r < rows; r++) { grid[r] = []; for (let c = 0; c < cols; c++) grid[r][c] = { vis: false, N: true, S: true, E: true, W: true }; }
            let cr = 0, cc = 0; grid[cr][cc].vis = true; const stack = [[cr, cc]];
            while (stack.length > 0) {
                const nb = [];
                if (cr > 0 && !grid[cr-1][cc].vis) nb.push([cr-1, cc, 'N', 'S']);
                if (cr < rows-1 && !grid[cr+1][cc].vis) nb.push([cr+1, cc, 'S', 'N']);
                if (cc > 0 && !grid[cr][cc-1].vis) nb.push([cr, cc-1, 'W', 'E']);
                if (cc < cols-1 && !grid[cr][cc+1].vis) nb.push([cr, cc+1, 'E', 'W']);
                if (nb.length > 0) {
                    const pick = nb[Math.floor(Math.random() * nb.length)];
                    grid[cr][cc][pick[2]] = false; grid[pick[0]][pick[1]][pick[3]] = false; grid[pick[0]][pick[1]].vis = true;
                    stack.push([cr, cc]); cr = pick[0]; cc = pick[1];
                } else { const back = stack.pop(); cr = back[0]; cc = back[1]; }
            }
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (r > 0 && grid[r][c].N && Math.random() < openness) { grid[r][c].N = false; grid[r-1][c].S = false; }
                    if (c > 0 && grid[r][c].W && Math.random() < openness) { grid[r][c].W = false; grid[r][c-1].E = false; }
                }
            }
            const wt = 22; const result = [];
            for (let r = 1; r < rows; r++) { for (let c = 0; c < cols; c++) { if (grid[r][c].N) result.push({ x: ox + c * cellSize, y: oy + r * cellSize - wt / 2, w: cellSize, h: wt }); } }
            for (let r = 0; r < rows; r++) { for (let c = 1; c < cols; c++) { if (grid[r][c].W) result.push({ x: ox + c * cellSize - wt / 2, y: oy + r * cellSize, w: wt, h: cellSize }); } }
            return result;
        }

        function prepareWorld(levelIndex) {
            const config = LEVELS[levelIndex]; WORLD_W = config.w; WORLD_H = config.h;
            
            document.getElementById('level-display').innerText = config.title;
            document.getElementById('key-total').innerText = config.keysReq;
            document.getElementById('coin-count').innerText = globalCoins;
            document.getElementById('trap-count').innerText = player.trapsCount;
            document.getElementById('life-count').innerText = player.lives;

            powerGrid.fuel = 100; powerGrid.depletionRate = config.fuelRate; generators = config.gens.map(g => ({...g}));
            currentLevelTheme = config.theme;
            currentLevelRules = { genRadiusBase: config.genRadiusBase || 300, airdropMin: config.airdropMin || 15, airdropMax: config.airdropMax || 30 };

            const mazeOpenness = config.openness !== undefined ? config.openness : 0.25;
            let mazeWalls = generateMaze(WORLD_W, WORLD_H, mazeOpenness);
            const clearZones = config.gens.map(g => ({ x: g.x, y: g.y, r: 130 }));
            clearZones.push({ x: WORLD_W - 80, y: WORLD_H - 80, r: 120 });
            mazeWalls = mazeWalls.filter(wall => {
                const cx = wall.x + wall.w / 2; const cy = wall.y + wall.h / 2;
                for (const zone of clearZones) if (Math.abs(cx - zone.x) < zone.r && Math.abs(cy - zone.y) < zone.r) return false;
                return true;
            });

            walls = [
                {x: 0, y: 0, w: WORLD_W, h: 20}, {x: 0, y: WORLD_H-20, w: WORLD_W, h: 20},
                {x: 0, y: 0, w: 20, h: WORLD_H}, {x: WORLD_W-20, y: 0, w: 20, h: WORLD_H}
            ].concat(mazeWalls);

            wallSegments = [];
            walls.forEach(w => {
                wallSegments.push({x1: w.x, y1: w.y, x2: w.x+w.w, y2: w.y}); wallSegments.push({x1: w.x+w.w, y1: w.y, x2: w.x+w.w, y2: w.y+w.h}); 
                wallSegments.push({x1: w.x+w.w, y1: w.y+w.h, x2: w.x, y2: w.y+w.h}); wallSegments.push({x1: w.x, y1: w.y+w.h, x2: w.x, y2: w.y}); 
            });

            keys = []; for(let i=0; i<config.keysReq; i++) keys.push({...getRandomWalkablePos(), active: true});
            items = [];
            for(let i=0; i<config.fuelSpawns; i++) items.push({ ...getRandomWalkablePos(), type: 'FUEL', radius: 12 });
            for(let i=0; i<config.coinSpawns; i++) items.push({ ...getRandomWalkablePos(), type: 'COIN', radius: 10 });
            
            allies = []; for(let i=0; i<config.allySpawns; i++) allies.push({ ...getRandomWalkablePos(), active: true, radius: 14, pulse: Math.random()*Math.PI });
            monsters = []; config.mSpawns.forEach(type => { monsters.push(createMonster(type, getRandomWalkablePos().x, getRandomWalkablePos().y)); });
            
            deployedTraps = []; exitDoor.x = WORLD_W - 120; exitDoor.y = WORLD_H - 120; exitDoor.isOpen = false; airdrops = [];
            airdropTimer = Math.max(5, currentLevelRules.airdropMin - 2);

            bonfires = [];
            const bonfireCount = currentLevelIdx === 0 ? 1 : 2;
            for (let i = 0; i < bonfireCount; i++) bonfires.push({ ...getRandomWalkablePos(), radius: 22, lit: true, pulse: Math.random() * Math.PI * 2 });

            exploreCanvas.width = WORLD_W; exploreCanvas.height = WORLD_H;
            eCtx.fillStyle = 'rgba(0, 0, 0, 1)'; eCtx.fillRect(0, 0, WORLD_W, WORLD_H);
        }

        function createMonster(type, x, y) {
            let m = { x: x, y: y, type: type, state: 'WANDER', wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 0, stunTimer: 0, lightImmune: false };
            switch(type) {
                case 'RUNNER': m.radius = 12; m.baseSpeed = 50; m.chaseSpeed = 220; m.aggroRadius = 180; m.escapeRadius = 320; m.color = '#ff0066'; m.darkColor = '#660033'; break;
                case 'BRUTE': m.radius = 24; m.baseSpeed = 25; m.chaseSpeed = 120; m.aggroRadius = 400; m.escapeRadius = 650; m.color = '#cc4400'; m.darkColor = '#552200'; break;
                case 'GHOST': m.radius = 14; m.baseSpeed = 35; m.chaseSpeed = 160; m.aggroRadius = 250; m.escapeRadius = 450; m.color = '#9900ff'; m.darkColor = '#330055'; m.lightImmune = true; break;
                case 'WEEPER': m.radius = 16; m.baseSpeed = 0; m.chaseSpeed = 320; m.aggroRadius = 220; m.escapeRadius = 420; m.color = '#aa3333'; m.darkColor = '#444'; break; 
                default: m.radius = 14; m.baseSpeed = 30; m.chaseSpeed = 150; m.aggroRadius = 250; m.escapeRadius = 450; m.color = '#ff0000'; m.darkColor = '#550000'; break;
            }
            return m;
        }

        function placeTrap() {
            if (player.trapsCount > 0) {
                player.trapsCount--; deployedTraps.push({ x: player.x, y: player.y, radius: 15, active: true });
                showMessage("陷阱已部署！", "#aaaaaa"); document.getElementById('trap-count').innerText = player.trapsCount; 
            } else { showMessage("没有捕兽夹了！", "#ff3333"); }
        }

        function spawnAirdrop() {
            let pos = getRandomWalkablePos();
            const types = [
                { id: 'BATTERY', color: '#00ccff', text: '超载电池(电量200%)' }, { id: 'SANITY', color: '#00ff00', text: '强效镇静(无惧黑暗15秒)' },
                { id: 'SPEED', color: '#ffcc00', text: '高纯肾上腺(极速15秒)' }, { id: 'FLARE', color: '#ffffff', text: '照明弹(永久点亮全图迷雾)' },
                { id: 'EMP', color: '#ff33ff', text: '电磁脉冲(全图瘫痪10秒)' }
            ];
            let type = types[Math.floor(Math.random() * types.length)];
            airdrops.push({ x: pos.x, y: pos.y, radius: 12, type: type, pulse: 0 });
            showMessage("【空降警告】 强力补给已投放！", type.color);
        }

        // --- 主更新循环 ---
        function update(dt) {
            if (gameState !== 'PLAYING') return;

            powerGrid.fuel -= powerGrid.depletionRate * dt; if (powerGrid.fuel < 0) powerGrid.fuel = 0;
            let currentGenRadius = (powerGrid.fuel / powerGrid.maxFuel) * currentLevelRules.genRadiusBase;

            if (player.buffTimer > 0) player.buffTimer -= dt;
            if (player.flareTimer > 0) player.flareTimer -= dt;
            if (player.invincibleTimer > 0) player.invincibleTimer -= dt;
            
            if (player.fearImmuneTimer > 0) { player.fearImmuneTimer -= dt; player.fear = 0; fearImmuneText.style.display = 'inline'; } 
            else { fearImmuneText.style.display = 'none'; }
            
            let dx = 0, dy = 0;
            if (controlMode === 'pc') {
                if (keysInput.w) dy -= 1; if (keysInput.s) dy += 1; if (keysInput.a) dx -= 1; if (keysInput.d) dx += 1;
                if (dx !== 0 && dy !== 0) { let length = Math.sqrt(dx*dx + dy*dy); dx /= length; dy /= length; }
                player.angle = Math.atan2((screenMouseY + camera.y) - player.y, (screenMouseX + camera.x) - player.x);
            } else {
                dx = joyMove.dx; dy = joyMove.dy;
                if (joyAim.active && (joyAim.dx !== 0 || joyAim.dy !== 0)) player.angle = joyAim.angle;
                else if (dx !== 0 || dy !== 0) player.angle = Math.atan2(dy, dx);
            }

            let isMoving = (dx !== 0 || dy !== 0);
            if (!player.hasMoved && isMoving) player.hasMoved = true;

            let staminaCost = roundBuffs.staminaBoost ? 15 : 30;
            let staminaRegen = roundBuffs.staminaBoost ? 25 : 15;

            if (keysInput.shift && player.stamina > 0 && !player.exhausted && isMoving) {
                player.isSprinting = true; player.stamina -= staminaCost * dt;
                if (player.stamina <= 0) { player.stamina = 0; player.exhausted = true; }
            } else {
                player.isSprinting = false;
                if (!keysInput.shift || !isMoving) {
                    player.stamina += staminaRegen * dt;
                    if (player.stamina > 30) player.exhausted = false; 
                    if (player.stamina > player.maxStamina) player.stamina = player.maxStamina;
                }
            }

            let currentSpeed = player.baseSpeed;
            if (player.isSprinting) currentSpeed *= 1.8;
            else if (player.exhausted) currentSpeed *= 0.65; 
            if (player.buffTimer > 0) currentSpeed *= 2.0; 

            // 物理步进防穿模
            let moveX = dx * currentSpeed * dt; let moveY = dy * currentSpeed * dt;
            let steps = Math.ceil(Math.max(Math.abs(moveX), Math.abs(moveY)) / 5) || 1;
            
            for(let i = 0; i < steps; i++) {
                let nextX = player.x + (moveX / steps);
                if (!walls.some(w => circleRectCollide(nextX, player.y, player.radius, w))) player.x = nextX;
                let nextY = player.y + (moveY / steps);
                if (!walls.some(w => circleRectCollide(player.x, nextY, player.radius, w))) player.y = nextY;
            }

            player.x = Math.max(player.radius, Math.min(WORLD_W - player.radius, player.x));
            player.y = Math.max(player.radius, Math.min(WORLD_H - player.radius, player.y));

            camera.x = Math.max(0, Math.min(WORLD_W - canvas.width, player.x - canvas.width / 2));
            camera.y = Math.max(0, Math.min(WORLD_H - canvas.height, player.y - canvas.height / 2));

            let inSafeZone = false;
            if (powerGrid.fuel > 0) {
                for (let gen of generators) {
                    if (Math.sqrt((player.x - gen.x)**2 + (player.y - gen.y)**2) < currentGenRadius - player.radius) {
                        let isBlocked = false;
                        for (let seg of wallSegments) if (getIntersection(gen.x, gen.y, player.x-gen.x, player.y-gen.y, seg.x1, seg.y1, seg.x2, seg.y2)) { isBlocked = true; break; }
                        if (!isBlocked) { inSafeZone = true; break; }
                    }
                }
            }

            if (player.fearImmuneTimer <= 0) {
                if (inSafeZone) { player.fear -= 50 * dt; player.battery += 20 * dt; } 
                else {
                    if (player.isFlashlightOn && player.battery > 0) { player.battery -= 3 * dt; player.fear += 2 * dt; } 
                    else { player.fear += 15 * dt; }
                }
            } else {
                if (inSafeZone) player.battery += 20 * dt;
                else if (player.isFlashlightOn && player.battery > 0) player.battery -= 3 * dt;
            }
            if (player.battery <= 0) { player.battery = 0; player.isFlashlightOn = false; }
            player.fear = Math.max(0, Math.min(100, player.fear)); player.battery = Math.max(0, Math.min(player.maxBattery, player.battery));

            // 迷雾驱散
            eCtx.globalCompositeOperation = 'destination-out';
            if (player.flareTimer > 0) {
                eCtx.fillRect(0, 0, WORLD_W, WORLD_H);
            } else {
                let clearRadius = 120 + (isMoving ? 35 : 0) + (roundBuffs.upgradedFlashlight ? 45 : 0);
                let grad = eCtx.createRadialGradient(player.x, player.y, 0, player.x, player.y, clearRadius);
                grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
                eCtx.fillStyle = grad; eCtx.beginPath(); eCtx.arc(player.x, player.y, clearRadius, 0, Math.PI * 2); eCtx.fill();
            }
            eCtx.globalCompositeOperation = 'source-over';

            airdropTimer -= dt;
            if (airdropTimer <= 0) {
                if (airdrops.length < 5) spawnAirdrop();
                airdropTimer = currentLevelRules.airdropMin + Math.random() * (currentLevelRules.airdropMax - currentLevelRules.airdropMin);
            }

            allies.forEach(ally => {
                if (ally.active) {
                    ally.pulse += dt * 3;
                    if (Math.sqrt((player.x - ally.x)**2 + (player.y - ally.y)**2) < player.radius + ally.radius + 15) {
                        ally.active = false; player.lives++; document.getElementById('life-count').innerText = player.lives;
                        showMessage("成功救出生还者！生命 +1", "#00ffff"); SFX.powerup();
                    }
                }
            });

            items = items.filter(item => {
                if (Math.sqrt((player.x - item.x)**2 + (player.y - item.y)**2) < player.radius + item.radius + 15) {
                    if (item.type === 'FUEL') { powerGrid.fuel = Math.min(powerGrid.maxFuel, powerGrid.fuel + 35); showMessage("电网燃油补充！", "#00ff00"); SFX.pickup(); } 
                    else if (item.type === 'COIN') { globalCoins++; document.getElementById('coin-count').innerText = globalCoins; SFX.coin(); }
                    return false;
                }
                return true;
            });

            airdrops = airdrops.filter(drop => {
                drop.pulse += dt * 5;
                if (Math.sqrt((player.x - drop.x)**2 + (player.y - drop.y)**2) < player.radius + drop.radius + 15) {
                    if (drop.type.id === 'BATTERY') { player.maxBattery = 200; player.battery = 200; }
                    if (drop.type.id === 'SANITY') { player.fear = 0; player.fearImmuneTimer = 15; }
                    if (drop.type.id === 'SPEED') { player.buffTimer = 15; } 
                    if (drop.type.id === 'FLARE') { player.flareTimer = 20; }
                    if (drop.type.id === 'EMP') { monsters.forEach(m => m.stunTimer = 10); }
                    showMessage(`补给激活：${drop.type.text}！`, drop.type.color);
                    SFX.powerup(); return false;
                }
                return true;
            });

            keys.forEach(key => {
                if (key.active && Math.sqrt((player.x - key.x)**2 + (player.y - key.y)**2) < player.radius + 15) {
                    key.active = false; player.keys++; document.getElementById('key-count').innerText = player.keys;
                    SFX.powerup();
                    if (player.keys >= LEVELS[currentLevelIdx].keysReq) { exitDoor.isOpen = true; showMessage("电梯权限解锁！快逃！", "#00ff00"); }
                }
            });

            bonfires.forEach(bf => {
                bf.pulse += dt * 2.5;
                if (bf.lit && Math.sqrt((player.x - bf.x)**2 + (player.y - bf.y)**2) < player.radius + bf.radius + 10) {
                    savedState = { levelIdx: currentLevelIdx, px: player.x, py: player.y, keys: player.keys, coins: globalCoins, traps: player.trapsCount, lives: player.lives, fuel: powerGrid.fuel };
                    player.fear = 0; player.battery = Math.min(player.maxBattery, player.battery + 50); player.stamina = player.maxStamina; player.exhausted = false;
                    if (player.fearImmuneTimer < 3) player.fearImmuneTimer = 3;
                    SFX.bonfire(); showMessage("🔥 篝火休憩 — 恐惧清零 · 体力恢复 · 已记录节点", "#ffaa44");
                    bf.lit = false; setTimeout(() => { bf.lit = true; }, 30000);
                }
            });

            let localSegments = wallSegments.filter(seg => {
                let minX = Math.min(seg.x1, seg.x2); let maxX = Math.max(seg.x1, seg.x2);
                let minY = Math.min(seg.y1, seg.y2); let maxY = Math.max(seg.y1, seg.y2);
                return !(maxX < player.x - 600 || minX > player.x + 600 || maxY < player.y - 600 || minY > player.y + 600);
            });

            let anyChasing = false;
            monsters.forEach(m => {
                if (m.stunTimer > 0) { m.stunTimer -= dt; return; }
                let distToPlayer = Math.sqrt((player.x - m.x)**2 + (player.y - m.y)**2);
                
                deployedTraps.forEach(trap => {
                    if (trap.active && Math.sqrt((m.x - trap.x)**2 + (m.y - trap.y)**2) < m.radius + trap.radius) {
                        trap.active = false; m.stunTimer = 4; m.state = 'WANDER';
                        showMessage("怪物踩中陷阱！被定身4秒！", "#00ffcc"); 
                    }
                });
                if (m.stunTimer > 0) return;

                let inGenLight = false;
                if (powerGrid.fuel > 0) {
                    for (let gen of generators) {
                        if (Math.sqrt((m.x - gen.x)**2 + (m.y - gen.y)**2) < currentGenRadius + m.radius) {
                            let isBlocked = false;
                            for (let seg of localSegments) if (getIntersection(gen.x, gen.y, m.x-gen.x, m.y-gen.y, seg.x1, seg.y1, seg.x2, seg.y2)) { isBlocked = true; break; }
                            if (!isBlocked) { inGenLight = true; break; }
                        }
                    }
                }
                
                let speedMultiplier = (inGenLight && !m.lightImmune) ? 0.35 : 1.0;
                let hasLOS = false; let isLookedAt = false;
                
                if (distToPlayer < m.aggroRadius + (player.fear/100)*100 || (m.type === 'WEEPER' && distToPlayer < 360)) {
                    hasLOS = true;
                    for (let seg of localSegments) if (getIntersection(m.x, m.y, player.x - m.x, player.y - m.y, seg.x1, seg.y1, seg.x2, seg.y2)) { hasLOS = false; break; }
                    if (player.fear > 90) hasLOS = true; 
                    
                    if (hasLOS && player.isFlashlightOn && player.battery > 0) {
                        let angleToM = Math.atan2(m.y - player.y, m.x - player.x);
                        let diff = player.angle - angleToM;
                        while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
                        let fov = roundBuffs.upgradedFlashlight ? (Math.PI / 1.5) : (Math.PI / 1.8);
                        if (Math.abs(diff) < fov / 2) isLookedAt = true;
                    }
                }

                if (m.type === 'WEEPER') {
                    if (isLookedAt) m.state = 'FROZEN'; 
                    else if (hasLOS) { m.state = 'CHASE'; anyChasing = true; } 
                    else m.state = 'WANDER';
                } else {
                    if (hasLOS) { m.state = 'CHASE'; anyChasing = true; } 
                    else m.state = 'WANDER';
                }

                if (m.state === 'WANDER') {
                    m.wanderTimer -= dt;
                    if (m.wanderTimer <= 0) { m.wanderAngle = Math.random() * Math.PI * 2; m.wanderTimer = 1 + Math.random() * 3; }
                    let mdx = Math.cos(m.wanderAngle), mdy = Math.sin(m.wanderAngle);
                    let actualWanderSpeed = m.baseSpeed * speedMultiplier;
                    let mMoveX = mdx * actualWanderSpeed * dt; let mMoveY = mdy * actualWanderSpeed * dt;
                    let mSteps = Math.ceil(Math.max(Math.abs(mMoveX), Math.abs(mMoveY)) / 5) || 1;
                    
                    let colX = false, colY = false;
                    for(let i=0; i<mSteps; i++) {
                        let nX = m.x + (mMoveX/mSteps);
                        if (!walls.some(w => circleRectCollide(nX, m.y, m.radius, w))) m.x = nX; else colX = true;
                        let nY = m.y + (mMoveY/mSteps);
                        if (!walls.some(w => circleRectCollide(m.x, nY, m.radius, w))) m.y = nY; else colY = true;
                    }
                    if (colX || colY) m.wanderAngle += Math.PI; 
                } 
                else if (m.state === 'CHASE') {
                    if (distToPlayer > m.escapeRadius || (!hasLOS && distToPlayer > 300)) {
                        m.state = 'WANDER'; 
                    } else {
                        let fearBonus = (player.fear / 100) * 40;
                        if (m.type === 'RUNNER') fearBonus = (player.fear / 100) * 60; 
                        let currentChaseSpeed = m.chaseSpeed + fearBonus; 
                        let actualChaseSpeed = currentChaseSpeed * speedMultiplier; 
                        
                        let mdx = (player.x - m.x) / distToPlayer, mdy = (player.y - m.y) / distToPlayer;
                        let mMoveX = mdx * actualChaseSpeed * dt; let mMoveY = mdy * actualChaseSpeed * dt;
                        let mSteps = Math.ceil(Math.max(Math.abs(mMoveX), Math.abs(mMoveY)) / 5) || 1;

                        for(let i=0; i<mSteps; i++) {
                            let nX = m.x + (mMoveX/mSteps); if (!walls.some(w => circleRectCollide(nX, m.y, m.radius, w))) m.x = nX;
                            let nY = m.y + (mMoveY/mSteps); if (!walls.some(w => circleRectCollide(m.x, nY, m.radius, w))) m.y = nY;
                        }
                    }
                }

                if (distToPlayer < player.radius + m.radius && player.invincibleTimer <= 0) { 
                    if (player.lives > 1) {
                        player.lives--; document.getElementById('life-count').innerText = player.lives;
                        player.invincibleTimer = 3; player.fear = 0;
                        let nearestZone = generators[0]; let minDist = Infinity;
                        generators.forEach(zone => { let d = Math.sqrt((player.x - zone.x)**2 + (player.y - zone.y)**2); if (d < minDist) { minDist = d; nearestZone = zone; } });
                        let safePos = getSafePosNear(nearestZone.x, nearestZone.y, player.radius);
                        player.x = safePos.x; player.y = safePos.y; showMessage("护盾激活！折跃回安全区！", "#ffaa00"); m.state = 'WANDER';
                    } else { gameOver(); return; }
                }
            });

            player.isChased = anyChasing; 
            if (exitDoor.isOpen && player.x > exitDoor.x && player.x < exitDoor.x + exitDoor.w && player.y > exitDoor.y && player.y < exitDoor.y + exitDoor.h) levelClear();

            updateUI();
        }

        function drawMinimap() {
            const mmW = 150; const mmH = mmW * (WORLD_H / WORLD_W); 
            const mmX = canvas.width - mmW - 20; const mmY = 20;
            const scaleX = mmW / WORLD_W; const scaleY = mmH / WORLD_H;

            let glitchOffsetX = 0, glitchOffsetY = 0;
            if (player.fear > 50) { glitchOffsetX = (Math.random() - 0.5) * (player.fear / 100) * 10; glitchOffsetY = (Math.random() - 0.5) * (player.fear / 100) * 10; }

            ctx.save(); ctx.translate(glitchOffsetX, glitchOffsetY);
            
            // 边框质感
            ctx.fillStyle = 'rgba(10, 15, 20, 0.9)'; ctx.fillRect(mmX, mmY, mmW, mmH); 
            ctx.strokeStyle = player.fear > 80 ? '#ff0000' : '#00ffaa'; ctx.lineWidth = 2; ctx.strokeRect(mmX, mmY, mmW, mmH);

            const mmContentCanvas = document.createElement('canvas'); mmContentCanvas.width = mmW; mmContentCanvas.height = mmH;
            const mCtx = mmContentCanvas.getContext('2d');
            
            mCtx.fillStyle = '#445'; walls.forEach(w => mCtx.fillRect(w.x * scaleX, w.y * scaleY, w.w * scaleX, w.h * scaleY));
            mCtx.fillStyle = 'rgba(0, 255, 100, 0.5)'; generators.forEach(sz => { mCtx.beginPath(); mCtx.arc(sz.x * scaleX, sz.y * scaleY, 6, 0, Math.PI*2); mCtx.fill(); });
            mCtx.fillStyle = exitDoor.isOpen ? '#00ff00' : '#550000'; mCtx.fillRect(exitDoor.x * scaleX, exitDoor.y * scaleY, exitDoor.w * scaleX, exitDoor.h * scaleY);

            mCtx.globalCompositeOperation = 'destination-out';
            mCtx.drawImage(exploreCanvas, 0, 0, WORLD_W, WORLD_H, 0, 0, mmW, mmH);
            mCtx.globalCompositeOperation = 'source-over';

            ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(mmContentCanvas, mmX, mmY);

            const fogCanvas = document.createElement('canvas'); fogCanvas.width = mmW; fogCanvas.height = mmH; const fCtx = fogCanvas.getContext('2d');
            fCtx.drawImage(exploreCanvas, 0, 0, WORLD_W, WORLD_H, 0, 0, mmW, mmH);
            fCtx.globalCompositeOperation = 'source-in'; fCtx.fillStyle = 'rgba(10, 15, 25, 0.85)'; fCtx.fillRect(0, 0, mmW, mmH);
            ctx.drawImage(fogCanvas, mmX, mmY);

            airdrops.forEach(drop => { ctx.fillStyle = (Math.sin(drop.pulse) > 0) ? drop.type.color : '#fff'; ctx.beginPath(); ctx.arc(mmX + drop.x * scaleX, mmY + drop.y * scaleY, 3, 0, Math.PI*2); ctx.fill(); });
            allies.forEach(ally => { if (ally.active) { ctx.fillStyle = '#00ffff'; ctx.beginPath(); ctx.arc(mmX + ally.x * scaleX, mmY + ally.y * scaleY, 3, 0, Math.PI*2); ctx.fill(); } });
            bonfires.forEach(bf => { ctx.fillStyle = bf.lit ? '#ff8800' : '#553300'; ctx.beginPath(); ctx.arc(mmX + bf.x * scaleX, mmY + bf.y * scaleY, 3, 0, Math.PI*2); ctx.fill(); });

            if (player.fear < 90 || Math.random() > 0.2) {
                ctx.fillStyle = player.invincibleTimer > 0 ? '#fff' : '#00ffaa';
                ctx.beginPath(); ctx.arc(mmX + player.x * scaleX, mmY + player.y * scaleY, 3, 0, Math.PI*2); ctx.fill();
            }

            ctx.restore();
            if (player.fear > 70) { ctx.fillStyle = `rgba(255, 0, 0, ${(player.fear-70)/100})`; ctx.fillRect(mmX, mmY, mmW, mmH); }
        }

        function draw() {
            ctx.fillStyle = currentLevelTheme.bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            if (gameState === 'SPAWN_SELECTION') {
                ctx.save(); 
                let scaleRatioX = canvas.width / WORLD_W; let scaleRatioY = canvas.height / WORLD_H;
                let scaleRatio = Math.min(scaleRatioX, scaleRatioY) * 0.9; 
                ctx.translate((canvas.width - WORLD_W * scaleRatio) / 2, (canvas.height - WORLD_H * scaleRatio) / 2); ctx.scale(scaleRatio, scaleRatio); 
                
                ctx.strokeStyle = currentLevelTheme.grid; ctx.lineWidth = 1;
                for(let i = 0; i <= WORLD_W; i+=40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, WORLD_H); ctx.stroke(); }
                for(let i = 0; i <= WORLD_H; i+=40) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(WORLD_W, i); ctx.stroke(); }

                ctx.fillStyle = currentLevelTheme.wallFill; ctx.strokeStyle = currentLevelTheme.wallStroke; ctx.lineWidth = 2;
                walls.forEach(w => { ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x+2, w.y+2, w.w-4, w.h-4); });
                
                ctx.fillStyle = withAlpha(currentLevelTheme.safe, 0.15); generators.forEach(gen => { ctx.beginPath(); ctx.arc(gen.x, gen.y, 100, 0, Math.PI*2); ctx.fill(); });

                let targetX = 0, targetY = 0;
                if (controlMode === 'pc') {
                    let viewOffsetLeft = (canvas.width - WORLD_W * scaleRatio) / 2; let viewOffsetTop = (canvas.height - WORLD_H * scaleRatio) / 2;
                    targetX = (screenMouseX - viewOffsetLeft) / scaleRatio; targetY = (screenMouseY - viewOffsetTop) / scaleRatio;
                    let isWallHit = walls.some(w => circleRectCollide(targetX, targetY, player.radius, w));
                    ctx.fillStyle = isWallHit ? 'rgba(255, 0, 0, 0.6)' : 'rgba(0, 255, 255, 0.8)';
                    ctx.beginPath(); ctx.arc(targetX, targetY, 15, 0, Math.PI*2); ctx.fill();
                }

                ctx.restore();
                ctx.fillStyle = '#fff'; ctx.font = "24px 'ZCOOL QingKe HuangYou'"; ctx.textAlign = 'center'; 
                ctx.fillText(controlMode === 'mobile' ? "触碰雷达屏幕进行空降 (绿色为发电机)" : "点击战术地图空降 (绿色为发电机)", canvas.width/2, 50);
                return; 
            }

            let offsetX = -(camera.x % 40); let offsetY = -(camera.y % 40);
            ctx.strokeStyle = currentLevelTheme.grid; ctx.lineWidth = 1;
            for(let i = offsetX; i < canvas.width; i+=40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke(); }
            for(let i = offsetY; i < canvas.height; i+=40) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke(); }

            // 绘制出口电梯
            ctx.fillStyle = exitDoor.isOpen ? '#113311' : '#221111'; ctx.strokeStyle = exitDoor.isOpen ? '#00ff00' : '#550000'; ctx.lineWidth = 4;
            ctx.fillRect(exitDoor.x - camera.x, exitDoor.y - camera.y, exitDoor.w, exitDoor.h);
            ctx.strokeRect(exitDoor.x - camera.x, exitDoor.y - camera.y, exitDoor.w, exitDoor.h);
            if (exitDoor.isOpen) {
                ctx.fillStyle = '#00ff00'; ctx.font = "bold 16px Courier"; ctx.textAlign = "center";
                ctx.fillText("ELEVATOR", exitDoor.x - camera.x + exitDoor.w/2, exitDoor.y - camera.y + exitDoor.h/2);
            }

            generators.forEach(gen => DrawEngine.generator(ctx, gen.x - camera.x, gen.y - camera.y, powerGrid.fuel > 0));
            keys.forEach(k => DrawEngine.key(ctx, k.x - camera.x, k.y - camera.y, k.active));
            items.forEach(item => {
                if (item.type === 'FUEL') DrawEngine.fuel(ctx, item.x - camera.x, item.y - camera.y);
                else if (item.type === 'COIN') DrawEngine.coin(ctx, item.x - camera.x, item.y - camera.y, item.radius);
            });

            allies.forEach(ally => {
                if (ally.active) {
                    ctx.fillStyle = '#00ffff'; ctx.shadowColor = '#00ffff'; ctx.shadowBlur = 15 + Math.sin(ally.pulse) * 10;
                    ctx.beginPath(); ctx.arc(ally.x - camera.x, ally.y - camera.y, ally.radius, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
                    ctx.fillStyle = '#fff'; ctx.font = "bold 14px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("👤", ally.x - camera.x, ally.y - camera.y);
                }
            });

            bonfires.forEach(bf => DrawEngine.bonfire(ctx, bf.x - camera.x, bf.y - camera.y, bf.lit, bf.pulse));
            deployedTraps.forEach(trap => DrawEngine.trap(ctx, trap.x - camera.x, trap.y - camera.y, trap.radius, trap.active));
            
            airdrops.forEach(drop => {
                ctx.fillStyle = drop.type.color; ctx.shadowColor = drop.type.color; ctx.shadowBlur = 15 + Math.sin(drop.pulse) * 10;
                ctx.beginPath(); ctx.moveTo(drop.x-camera.x, drop.y-camera.y-10); ctx.lineTo(drop.x-camera.x+10, drop.y-camera.y); ctx.lineTo(drop.x-camera.x, drop.y-camera.y+10); ctx.lineTo(drop.x-camera.x-10, drop.y-camera.y); ctx.fill();
                ctx.shadowBlur = 0;
            });

            monsters.forEach(m => {
                if (m.type === 'RUNNER') DrawEngine.spider(ctx, m.x - camera.x, m.y - camera.y, m.radius, m.color, m.darkColor, m.stunTimer > 0 ? 'WANDER' : m.state);
                else if (m.type === 'BRUTE') DrawEngine.brute(ctx, m.x - camera.x, m.y - camera.y, m.radius, m.color, m.darkColor, m.stunTimer > 0 ? 'WANDER' : m.state);
                else if (m.type === 'GHOST') DrawEngine.ghost(ctx, m.x - camera.x, m.y - camera.y, m.radius, m.color, m.darkColor, m.stunTimer > 0 ? 'WANDER' : m.state);
                else if (m.type === 'WEEPER') DrawEngine.weeper(ctx, m.x - camera.x, m.y - camera.y, m.radius, m.color, m.darkColor, m.state);
                else DrawEngine.spider(ctx, m.x - camera.x, m.y - camera.y, m.radius, m.color, m.darkColor, m.state); // Fallback
            });

            DrawEngine.player(ctx, player.x - camera.x, player.y - camera.y, player.radius, player.angle, player.fear, player.isChased, player.isSprinting, player.buffTimer, player.invincibleTimer);

            if (currentLevelIdx === 0) {
                ctx.fillStyle = "rgba(0, 255, 255, 0.7)"; ctx.font = "20px 'ZCOOL QingKe HuangYou'"; ctx.textAlign = "center";
                ctx.fillText("移动即测绘，右上角查看战术地图", player.x - camera.x, player.y - camera.y - 70);
                if(player.hasMoved) ctx.fillText("【Shift】或【双击摇杆】开启外骨骼冲刺", player.x - camera.x, player.y - camera.y + 70);
            }

            // 绘制墙体 (带有内阴影纹理)
            walls.forEach(w => { 
                if (w.x + w.w > camera.x && w.x < camera.x + canvas.width && w.y + w.h > camera.y && w.y < camera.y + canvas.height) {
                    ctx.fillStyle = currentLevelTheme.wallFill; ctx.fillRect(w.x - camera.x, w.y - camera.y, w.w, w.h); 
                    // 内部纹理线
                    ctx.strokeStyle = currentLevelTheme.wallStroke; ctx.lineWidth = 1;
                    ctx.strokeRect(w.x - camera.x + 3, w.y - camera.y + 3, w.w - 6, w.h - 6);
                    ctx.fillStyle = 'rgba(0,0,0,0.5)';
                    ctx.fillRect(w.x - camera.x, w.y - camera.y + w.h - 4, w.w, 4); // 底部阴影
                    ctx.fillRect(w.x - camera.x + w.w - 4, w.y - camera.y, 4, w.h); // 右侧阴影
                }
            });

            // --- 光影层 ---
            lctx.globalCompositeOperation = 'source-over';
            let darkAlpha = player.flareTimer > 0 ? 0.15 : 0.92; 
            if (player.flareTimer > 0) lctx.fillStyle = `rgba(200, 220, 255, ${darkAlpha})`; 
            else lctx.fillStyle = `rgba(3, 3, 5, ${darkAlpha})`;
            lctx.fillRect(0, 0, canvas.width, canvas.height);
            lctx.globalCompositeOperation = 'destination-out';

            if (powerGrid.fuel > 0) {
                let currentGenRadius = (powerGrid.fuel / powerGrid.maxFuel) * currentLevelRules.genRadiusBase;
                generators.forEach(gen => {
                    let gx = gen.x - camera.x; let gy = gen.y - camera.y;
                    if (gx > -currentGenRadius && gx < canvas.width + currentGenRadius && gy > -currentGenRadius && gy < canvas.height + currentGenRadius) {
                        let genGrad = lctx.createRadialGradient(gx, gy, 0, gx, gy, currentGenRadius);
                        genGrad.addColorStop(0, withAlpha(currentLevelTheme.safe, 1));
                        genGrad.addColorStop(0.5, withAlpha(currentLevelTheme.safe, 0.6));
                        genGrad.addColorStop(1, withAlpha(currentLevelTheme.safe, 0));
                        lctx.fillStyle = genGrad; lctx.beginPath(); lctx.arc(gx, gy, currentGenRadius, 0, Math.PI * 2); lctx.fill();
                    }
                });
            }

            airdrops.forEach(drop => {
                let dx = drop.x - camera.x; let dy = drop.y - camera.y;
                let dropGrad = lctx.createRadialGradient(dx, dy, 0, dx, dy, 60);
                dropGrad.addColorStop(0, 'rgba(200, 255, 255, 0.8)'); dropGrad.addColorStop(1, 'rgba(200, 255, 255, 0)');
                lctx.fillStyle = dropGrad; lctx.beginPath(); lctx.arc(dx, dy, 60, 0, Math.PI * 2); lctx.fill();
            });

            bonfires.forEach(bf => {
                if (bf.lit) {
                    let bfx = bf.x - camera.x, bfy = bf.y - camera.y;
                    let bfGrad = lctx.createRadialGradient(bfx, bfy, 0, bfx, bfy, 100);
                    bfGrad.addColorStop(0, 'rgba(255, 180, 80, 0.9)'); bfGrad.addColorStop(0.5, 'rgba(255, 120, 40, 0.5)'); bfGrad.addColorStop(1, 'rgba(255, 80, 0, 0)');
                    lctx.fillStyle = bfGrad; lctx.beginPath(); lctx.arc(bfx, bfy, 100, 0, Math.PI * 2); lctx.fill();
                }
            });

            let px = player.x - camera.x; let py = player.y - camera.y;
            let selfGrad = lctx.createRadialGradient(px, py, 0, px, py, 90);
            selfGrad.addColorStop(0, 'rgba(255,255,255,0.9)'); selfGrad.addColorStop(1, 'rgba(255,255,255,0)');
            lctx.fillStyle = selfGrad; lctx.beginPath(); lctx.arc(px, py, 90, 0, Math.PI * 2); lctx.fill();

            // 手电筒改进版 (核心高光 + 边缘泛光)
            if (player.isFlashlightOn && player.battery > 0) {
                let baseLightLength = roundBuffs.upgradedFlashlight ? 700 : 500;
                let baseFov = roundBuffs.upgradedFlashlight ? (Math.PI / 1.8) : (Math.PI / 2);
                let lightLength = baseLightLength - (player.fear / 100) * 150; 
                let fov = baseFov - (player.fear / 100) * (Math.PI / 8); 
                let startAngle = player.angle - fov / 2; let endAngle = player.angle + fov / 2;
                
                let lightLocalSegments = wallSegments.filter(seg => {
                    let minX = Math.min(seg.x1, seg.x2); let maxX = Math.max(seg.x1, seg.x2);
                    let minY = Math.min(seg.y1, seg.y2); let maxY = Math.max(seg.y1, seg.y2);
                    return !(maxX < player.x - lightLength || minX > player.x + lightLength || maxY < player.y - lightLength || minY > player.y + lightLength);
                });
                
                // 绘制外层泛光
                lctx.beginPath(); lctx.moveTo(px, py);
                for(let i = 0; i <= 40; i++) {
                    let angle = startAngle + (i / 40) * fov;
                    let rdx = Math.cos(angle) * lightLength; let rdy = Math.sin(angle) * lightLength;
                    let minT = 1.0;
                    for(let seg of lightLocalSegments) {
                        let intersect = getIntersection(player.x, player.y, rdx, rdy, seg.x1, seg.y1, seg.x2, seg.y2);
                        if (intersect && intersect.t < minT) minT = intersect.t;
                    }
                    lctx.lineTo(px + rdx * minT, py + rdy * minT);
                }
                lctx.lineTo(px, py);
                let flashGrad = lctx.createRadialGradient(px, py, 0, px, py, lightLength);
                flashGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)'); flashGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.4)'); flashGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
                lctx.fillStyle = flashGrad; lctx.fill();
                
                // 绘制中心聚焦高光 (更亮更远)
                let coreFov = fov * 0.3;
                lctx.beginPath(); lctx.moveTo(px, py);
                for(let i = 0; i <= 10; i++) {
                    let angle = player.angle - coreFov/2 + (i / 10) * coreFov;
                    let rdx = Math.cos(angle) * lightLength; let rdy = Math.sin(angle) * lightLength;
                    let minT = 1.0;
                    for(let seg of lightLocalSegments) {
                        let intersect = getIntersection(player.x, player.y, rdx, rdy, seg.x1, seg.y1, seg.x2, seg.y2);
                        if (intersect && intersect.t < minT) minT = intersect.t;
                    }
                    lctx.lineTo(px + rdx * minT, py + rdy * minT);
                }
                lctx.lineTo(px, py);
                lctx.fillStyle = 'rgba(255, 255, 255, 0.6)'; lctx.fill();
            }

            ctx.drawImage(lightCanvas, 0, 0);

            airdrops.forEach(drop => {
                let dx = drop.x - player.x; let dy = drop.y - player.y; let distance = Math.sqrt(dx*dx + dy*dy);
                if (distance > 150) {
                    let angle = Math.atan2(dy, dx); let orbitRadius = 90; 
                    let indX = px + Math.cos(angle) * orbitRadius; let indY = py + Math.sin(angle) * orbitRadius;
                    ctx.save(); ctx.translate(indX, indY); ctx.rotate(angle);
                    ctx.globalAlpha = 0.5 + Math.sin(drop.pulse * 2) * 0.5;
                    ctx.fillStyle = drop.type.color; ctx.shadowColor = drop.type.color; ctx.shadowBlur = 10;
                    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-6, 8); ctx.lineTo(-6, -8); ctx.fill();
                    ctx.rotate(-angle); ctx.font = 'bold 12px Courier'; ctx.textAlign = 'center';
                    ctx.fillText(Math.floor(distance/10) + 'm', 0, (Math.sin(angle) > 0) ? 20 : -15); ctx.restore();
                }
            });

            drawMinimap();
        }

        function updateUI() {
            genBar.style.width = (powerGrid.fuel / powerGrid.maxFuel * 100) + '%';
            fearBar.style.width = player.fear + '%';
            
            staminaBar.style.width = (player.stamina / player.maxStamina * 100) + '%';
            if(player.exhausted) staminaBar.style.background = 'linear-gradient(90deg, #555, #888)';
            else staminaBar.style.background = 'linear-gradient(90deg, #aa8800, #ffcc00)';

            let baseBat = Math.min(100, player.battery); let overBat = Math.max(0, player.battery - 100);
            batteryBar.style.width = baseBat + '%'; batteryOvercharge.style.width = overBat + '%';
            
            if (powerGrid.fuel < 20) genBar.style.background = 'linear-gradient(90deg, #aa0000, #ff0000)'; else genBar.style.background = 'linear-gradient(90deg, #00aa00, #00ff00)';
            if (player.battery < 20) batteryBar.style.background = 'linear-gradient(90deg, #aa8800, #ffcc00)'; else batteryBar.style.background = 'linear-gradient(90deg, #0077aa, #00ccff)';
            
            let chasePulse = player.isChased ? Math.abs(Math.sin(performance.now() / 150)) * 60 : 0;

            if (player.flareTimer > 0) {
                vignette.style.boxShadow = `inset 0 0 100px rgba(200, 220, 255, 0.5)`; wrapper.classList.remove('shake');
            } else {
                if (player.fear > 80 && player.fearImmuneTimer <= 0) { fearBar.style.background = 'linear-gradient(90deg, #550000, #990000)'; wrapper.classList.add('shake'); } 
                else { fearBar.style.background = 'linear-gradient(90deg, #aa0000, #ff3333)'; wrapper.classList.remove('shake'); }
                
                let vignetteAlpha = (player.fear / 100) * 0.9;
                let fearShadow = `inset 0 0 ${80 + player.fear}px rgba(200, 0, 0, ${vignetteAlpha})`;
                let chaseShadow = player.isChased ? `, inset 0 0 ${50 + chasePulse}px rgba(255, 0, 0, 0.9)` : "";
                vignette.style.boxShadow = fearShadow + chaseShadow;
            }
        }

        window.addEventListener('resize', () => {
            if (gameState !== 'DEVICE_SELECT' && gameState !== 'SHOP') {
                let rect = wrapper.getBoundingClientRect();
                if(rect.width > 0 && rect.height > 0) {
                    canvas.width = rect.width; canvas.height = rect.height; 
                    lightCanvas.width = canvas.width; lightCanvas.height = canvas.height;
                    if (gameState === 'PLAYING' || gameState === 'SPAWN_SELECTION') draw();
                }
            }
        });

        function selectDevice(mode) { controlMode = mode; deviceScreen.classList.add('hidden'); openShop(); MusicEngine.start(); }

        function startSpawnPhase() {
            currentLevelIdx = selectedChallengeLevelIdx; prepareWorld(currentLevelIdx); gameState = 'SPAWN_SELECTION';
            screens.classList.add('hidden'); hud.classList.add('hidden'); mobileControls.style.display = 'none';
            let rect = wrapper.getBoundingClientRect();
            if(rect.width > 0 && rect.height > 0) { canvas.width = rect.width; canvas.height = rect.height; lightCanvas.width = canvas.width; lightCanvas.height = canvas.height; }
            lastTime = performance.now(); requestAnimationFrame(gameLoop);
        }

        function finishSpawn(x, y) {
            let safePos = getSafePosNear(x, y, player.radius); player.x = safePos.x; player.y = safePos.y; 
            player.fear = 0; player.battery = 100; player.keys = 0; player.buffTimer = 0; player.flareTimer = 0; player.fearImmuneTimer = 0; player.maxBattery = 100;
            player.isChased = false; player.lives = 1; player.invincibleTimer = 0; player.stamina = 100; player.exhausted = false; player.hasMoved = false; player.hasMap = true;
            gameState = 'PLAYING'; hud.classList.remove('hidden'); if (controlMode === 'mobile') mobileControls.style.display = 'block';
            document.getElementById('key-count').innerText = "0"; document.getElementById('trap-count').innerText = player.trapsCount; document.getElementById('life-count').innerText = player.lives;
            if(currentLevelIdx > 0) {
                const levelInfo = LEVELS[currentLevelIdx]; const extraTag = levelInfo.subtitle ? ` · ${levelInfo.subtitle}` : '';
                showMessage(`战术空降成功！当前坐标：${levelInfo.title}${extraTag}`, "#00ffcc");
            }
        }

        function gameOver() {
            gameState = 'GAMEOVER'; screens.classList.remove('hidden'); document.getElementById('game-over-screen').classList.remove('hidden');
            hud.classList.add('hidden'); wrapper.classList.remove('shake'); vignette.style.boxShadow = 'inset 0 0 250px rgba(255, 0, 0, 1)'; mobileControls.style.display = 'none';
            const bfBtn = document.getElementById('bonfire-load-btn'); if (savedState) bfBtn.classList.remove('hidden'); else bfBtn.classList.add('hidden');
        }

        function loadFromBonfire() {
            if (!savedState) return; const s = savedState;
            gameOverScreen.classList.add('hidden'); screens.classList.add('hidden');
            currentLevelIdx = s.levelIdx; player.x = s.px; player.y = s.py; player.fear = 0; player.battery = 100; player.keys = s.keys;
            globalCoins = s.coins; player.trapsCount = s.traps; player.lives = Math.max(1, s.lives); player.buffTimer = 0; player.flareTimer = 0; player.fearImmuneTimer = 3; player.maxBattery = 100;
            player.isChased = false; player.invincibleTimer = 3; player.stamina = 100; player.exhausted = false; player.hasMap = true; powerGrid.fuel = Math.max(30, s.fuel);
            document.getElementById('key-count').innerText = player.keys; document.getElementById('coin-count').innerText = globalCoins; document.getElementById('trap-count').innerText = player.trapsCount; document.getElementById('life-count').innerText = player.lives;
            gameState = 'PLAYING'; hud.classList.remove('hidden'); wrapper.classList.remove('shake'); vignette.style.boxShadow = 'inset 0 0 0px rgba(0,0,0,0)';
            if (controlMode === 'mobile') mobileControls.style.display = 'block';
            camera.x = Math.max(0, Math.min(WORLD_W - canvas.width, player.x - canvas.width / 2)); camera.y = Math.max(0, Math.min(WORLD_H - canvas.height, player.y - canvas.height / 2));
            showMessage("🔥 篝火协议启动！护盾充能中...", "#ffaa44");
            lastTime = performance.now(); requestAnimationFrame(gameLoop);
        }

        function levelClear() {
            gameState = 'LEVEL_CLEAR'; screens.classList.remove('hidden'); hud.classList.add('hidden'); wrapper.classList.remove('shake'); vignette.style.boxShadow = 'inset 0 0 0px rgba(255, 0, 0, 0)';
            mobileControls.style.display = 'none'; 
            if (currentLevelIdx >= MAX_LEVELS - 1) gameCompleteScreen.classList.remove('hidden'); else levelClearScreen.classList.remove('hidden');
        }

        function nextLevel() { currentLevelIdx++; levelClearScreen.classList.add('hidden'); openShop(); }
        function resetGame() { currentLevelIdx = 0; gameOverScreen.classList.add('hidden'); gameCompleteScreen.classList.add('hidden'); openShop(); }

        function gameLoop(timestamp) {
            if (gameState === 'GAMEOVER' || gameState === 'LEVEL_CLEAR' || gameState === 'WIN' || gameState === 'DEVICE_SELECT' || gameState === 'START' || gameState === 'SHOP') return;
            let dt = (timestamp - lastTime) / 1000; if (dt > 0.1) dt = 0.1; lastTime = timestamp;
            if (gameState === 'PLAYING') update(dt);
            draw(); requestAnimationFrame(gameLoop);
        }

        window.addEventListener('keydown', e => { 
            if (controlMode !== 'pc') return; let key = e.key.toLowerCase(); if (key === ' ') key = " ";
            if (keysInput.hasOwnProperty(key)) keysInput[key] = true; 
            if (e.key === 'Shift') keysInput.shift = true;
        });
        window.addEventListener('keyup', e => { 
            if (controlMode !== 'pc') return; let key = e.key.toLowerCase(); if (key === ' ') key = " ";
            if (keysInput.hasOwnProperty(key)) keysInput[key] = false; 
            if (e.key === 'Shift') keysInput.shift = false;
            if (e.key === ' ' && gameState === 'PLAYING') placeTrap();
        });

        wrapper.addEventListener('mousemove', e => {
            if (controlMode !== 'pc') return;
            const rect = canvas.getBoundingClientRect(); const scaleX = canvas.width / rect.width; const scaleY = canvas.height / rect.height;
            screenMouseX = (e.clientX - rect.left) * scaleX; screenMouseY = (e.clientY - rect.top) * scaleY;
        });

        wrapper.addEventListener('mousedown', e => {
            if (controlMode !== 'pc') return;
            if (gameState === 'SPAWN_SELECTION') {
                let scaleRatioX = canvas.width / WORLD_W; let scaleRatioY = canvas.height / WORLD_H; let scaleRatio = Math.min(scaleRatioX, scaleRatioY) * 0.9;
                let viewOffsetLeft = (canvas.width - WORLD_W * scaleRatio) / 2; let viewOffsetTop = (canvas.height - WORLD_H * scaleRatio) / 2;
                let targetX = (screenMouseX - viewOffsetLeft) / scaleRatio; let targetY = (screenMouseY - viewOffsetTop) / scaleRatio;
                if(targetX < 0 || targetX > WORLD_W || targetY < 0 || targetY > WORLD_H) return; finishSpawn(targetX, targetY); 
            } else if (gameState === 'PLAYING' && player.battery > 0) { player.isFlashlightOn = !player.isFlashlightOn; }
        });

        wrapper.addEventListener('touchstart', e => {
            if (controlMode === 'mobile' && gameState === 'SPAWN_SELECTION') {
                e.preventDefault(); const rect = canvas.getBoundingClientRect(); if (rect.width === 0 || rect.height === 0) return; 
                const scaleX = canvas.width / rect.width; const scaleY = canvas.height / rect.height;
                let touchX = (e.touches[0].clientX - rect.left) * scaleX; let touchY = (e.touches[0].clientY - rect.top) * scaleY;
                let scaleRatioX = canvas.width / WORLD_W; let scaleRatioY = canvas.height / WORLD_H; let scaleRatio = Math.min(scaleRatioX, scaleRatioY) * 0.9;
                let viewOffsetLeft = (canvas.width - WORLD_W * scaleRatio) / 2; let viewOffsetTop = (canvas.height - WORLD_H * scaleRatio) / 2;
                let targetX = (touchX - viewOffsetLeft) / scaleRatio; let targetY = (touchY - viewOffsetTop) / scaleRatio;
                if(targetX < 0 || targetX > WORLD_W || targetY < 0 || targetY > WORLD_H) return; finishSpawn(targetX, targetY); 
            }
        }, {passive: false});

        let lastJoyTap = 0;
        function handleJoystickStart(e, joyState, joyBase, joyStick, isLeft) {
            e.preventDefault(); let touch = e.changedTouches[0];
            if(isLeft) { let now = performance.now(); if (now - lastJoyTap < 300) keysInput.shift = true; lastJoyTap = now; }
            joyState.id = touch.identifier; joyState.active = true; joyState.ox = touch.clientX; joyState.oy = touch.clientY;
            joyBase.style.display = 'block'; joyBase.style.left = touch.clientX + 'px'; joyBase.style.top = touch.clientY + 'px';
            joyStick.style.transform = `translate(-50%, -50%)`;
        }
        function handleJoystickMove(e, joyState, joyStick, isAim) {
            e.preventDefault();
            for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joyState.id) {
                    let touch = e.changedTouches[i]; let maxRadius = 40; let dx = touch.clientX - joyState.ox; let dy = touch.clientY - joyState.oy;
                    let dist = Math.sqrt(dx*dx + dy*dy);
                    if (isAim) joyState.angle = Math.atan2(dy, dx);
                    if (dist > maxRadius) { dx = (dx/dist)*maxRadius; dy = (dy/dist)*maxRadius; dist = maxRadius; }
                    joyState.dx = dx / maxRadius; joyState.dy = dy / maxRadius;
                    joyStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
                }
            }
        }
        function handleJoystickEnd(e, joyState, joyBase, joyStick, isLeft) {
            e.preventDefault();
            for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joyState.id) {
                    joyState.active = false; joyState.id = null; joyState.dx = 0; joyState.dy = 0; joyBase.style.display = 'none';
                    if(isLeft) keysInput.shift = false;
                }
            }
        }

        zoneLeft.addEventListener('touchstart', e => handleJoystickStart(e, joyMove, joyLBase, joyLStick, true), {passive: false}); 
        zoneLeft.addEventListener('touchmove', e => handleJoystickMove(e, joyMove, joyLStick, false), {passive: false}); 
        zoneLeft.addEventListener('touchend', e => handleJoystickEnd(e, joyMove, joyLBase, joyLStick, true), {passive: false}); 
        zoneLeft.addEventListener('touchcancel', e => handleJoystickEnd(e, joyMove, joyLBase, joyLStick, true), {passive: false});
        
        zoneRight.addEventListener('touchstart', e => handleJoystickStart(e, joyAim, joyRBase, joyRStick, false), {passive: false}); 
        zoneRight.addEventListener('touchmove', e => handleJoystickMove(e, joyAim, joyRStick, true), {passive: false}); 
        zoneRight.addEventListener('touchend', e => handleJoystickEnd(e, joyAim, joyRBase, joyRStick, false), {passive: false}); 
        zoneRight.addEventListener('touchcancel', e => handleJoystickEnd(e, joyAim, joyRBase, joyRStick, false), {passive: false});

        btnTrap.addEventListener('touchstart', (e) => { e.stopPropagation(); e.preventDefault(); placeTrap(); }, {passive: false});
        btnFlash.addEventListener('touchstart', (e) => { e.stopPropagation(); e.preventDefault(); if (player.battery > 0) player.isFlashlightOn = !player.isFlashlightOn; }, {passive: false});
        btnSprint.addEventListener('touchstart', (e) => { e.stopPropagation(); e.preventDefault(); keysInput.shift = true; }, {passive: false});
        btnSprint.addEventListener('touchend', (e) => { e.stopPropagation(); e.preventDefault(); keysInput.shift = false; }, {passive: false});
        btnSprint.addEventListener('touchcancel', (e) => { e.stopPropagation(); e.preventDefault(); keysInput.shift = false; }, {passive: false});

        document.getElementById('btn-pc').addEventListener('click', () => selectDevice('pc')); document.getElementById('btn-mobile').addEventListener('click', () => selectDevice('mobile'));
        document.getElementById('shop-ready-btn').addEventListener('click', startSpawnPhase); document.getElementById('restart-btn').addEventListener('click', resetGame);
        document.getElementById('next-level-btn').addEventListener('click', nextLevel); document.getElementById('play-again-btn').addEventListener('click', resetGame);

