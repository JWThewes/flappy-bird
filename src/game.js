// Steampunk Flappy: a brass clockwork bird flapping between riveted pipes.
// All art is drawn procedurally into textures, so there are no asset files.
(function () {
  const { CONFIG: C, pickGapCenter, hasPassedPipe, nextBest, medalFor } = window.SteamLogic;
  const BEST_KEY = 'steampunk-flappy-best';
  const FONT = 'Georgia, "Times New Roman", serif';
  const PALETTE = { brass: 0xb5883e, brassDark: 0x6e4f1f, copper: 0xb25a32, iron: 0x3a3430, steam: 0xe8dcc0 };

  function loadBest() {
    try { return nextBest(parseInt(localStorage.getItem(BEST_KEY), 10), 0); } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { console.warn('Could not save best score', e); }
  }

  class GameScene extends Phaser.Scene {
    constructor() { super('GameScene'); }

    preload() { this.makeTextures(); }

    makeTextures() {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      // Bird: brass gear body with a copper wing and a rivet eye.
      g.fillStyle(PALETTE.brassDark); g.fillCircle(20, 20, 19);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.fillRect(20 + Math.cos(a) * 17 - 3, 20 + Math.sin(a) * 17 - 3, 6, 6);
      }
      g.fillStyle(PALETTE.brass); g.fillCircle(20, 20, 15);
      g.fillStyle(PALETTE.copper); g.fillEllipse(15, 24, 18, 10);
      g.fillStyle(PALETTE.steam); g.fillCircle(26, 14, 5);
      g.fillStyle(PALETTE.iron); g.fillCircle(27, 14, 2.5);
      g.fillStyle(0xd9a441); g.fillTriangle(34, 18, 42, 22, 34, 26);
      g.generateTexture('bird', 44, 40); g.clear();
      // Pipe body: riveted brass tube tile.
      g.fillStyle(PALETTE.brass); g.fillRect(0, 0, C.pipeWidth, 32);
      g.fillStyle(PALETTE.brassDark); g.fillRect(0, 0, 6, 32); g.fillRect(C.pipeWidth - 6, 0, 6, 32);
      g.fillStyle(0xd9a441); g.fillRect(10, 0, 8, 32);
      g.fillStyle(PALETTE.iron); g.fillCircle(C.pipeWidth / 2, 16, 3);
      g.generateTexture('pipe', C.pipeWidth, 32); g.clear();
      // Pipe cap: flanged ring.
      g.fillStyle(PALETTE.brassDark); g.fillRect(0, 0, C.pipeWidth + 12, 26);
      g.fillStyle(PALETTE.copper); g.fillRect(3, 3, C.pipeWidth + 6, 20);
      g.fillStyle(PALETTE.iron);
      [8, (C.pipeWidth + 12) / 2, C.pipeWidth + 4].forEach((x) => g.fillCircle(x, 13, 2.5));
      g.generateTexture('cap', C.pipeWidth + 12, 26); g.clear();
      // Ground: iron plating with rivets.
      g.fillStyle(PALETTE.iron); g.fillRect(0, 0, 64, C.groundHeight);
      g.fillStyle(PALETTE.brassDark); g.fillRect(0, 0, 64, 8);
      g.fillStyle(PALETTE.brass); [8, 32, 56].forEach((x) => g.fillCircle(x, 4, 2));
      g.lineStyle(2, 0x1f1b18); g.strokeRect(0, 8, 64, C.groundHeight - 8);
      g.generateTexture('ground', 64, C.groundHeight); g.clear();
      // Background gear.
      g.fillStyle(0xffffff);
      g.fillCircle(60, 60, 44);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        g.fillRect(60 + Math.cos(a) * 46 - 7, 60 + Math.sin(a) * 46 - 7, 14, 14);
      }
      g.fillStyle(0x000000); g.fillCircle(60, 60, 16);
      g.generateTexture('gear-solid', 120, 120); g.destroy();
    }

    create() {
      this.best = loadBest();
      this.state = 'ready';
      this.score = 0;

      this.cameras.main.setBackgroundColor('#c9a56b');
      this.add.rectangle(C.width / 2, C.height / 2, C.width, C.height, 0xd9b77e);
      this.gears = [];
      [[80, 140, 1.2, 0x8a6a35, 12000], [320, 260, 0.8, 0x7a5a2c, -9000], [200, 420, 1.5, 0x9b7a42, 15000]].forEach(
        ([x, y, s, tint, dur]) => {
          const gear = this.add.image(x, y, 'gear-solid').setScale(s).setTint(tint).setAlpha(0.45);
          this.tweens.add({ targets: gear, angle: dur > 0 ? 360 : -360, duration: Math.abs(dur), repeat: -1 });
          this.gears.push(gear);
        }
      );

      this.pipes = this.physics.add.group({ allowGravity: false, immovable: true });
      this.ground = this.add.tileSprite(C.width / 2, C.height - C.groundHeight / 2, C.width, C.groundHeight, 'ground').setDepth(5);
      this.physics.add.existing(this.ground, true);

      this.bird = this.physics.add.sprite(100, C.height / 2 - 40, 'bird').setDepth(4);
      this.bird.body.setCircle(15, 5, 5);
      this.bird.body.setAllowGravity(false);
      this.hoverTween = this.tweens.add({ targets: this.bird, y: this.bird.y + 12, yoyo: true, repeat: -1, duration: 600 });

      this.steam = this.add.particles(0, 0, 'gear-solid', {
        scale: { start: 0.05, end: 0.12 }, alpha: { start: 0.5, end: 0 }, lifespan: 500,
        speed: { min: 10, max: 30 }, tint: 0xe8dcc0, emitting: false,
      }).setDepth(3);

      this.scoreText = this.add.text(C.width / 2, 40, '0', { fontFamily: FONT, fontSize: '48px', color: '#2b1d0e', stroke: '#e8dcc0', strokeThickness: 5 })
        .setOrigin(0.5).setDepth(10);
      this.hint = this.add.text(C.width / 2, 170, 'Tap / Space / Click\nto stoke the boiler', {
        fontFamily: FONT, fontSize: '22px', color: '#2b1d0e', align: 'center', stroke: '#e8dcc0', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(10);

      this.input.on('pointerdown', () => this.flap());
      this.input.keyboard.on('keydown-SPACE', () => this.flap());
      this.input.keyboard.on('keydown-UP', () => this.flap());

      this.physics.add.overlap(this.bird, this.pipes, () => this.endGame());
      this.physics.add.collider(this.bird, this.ground, () => this.endGame());
    }

    flap() {
      if (this.state === 'over') return;
      if (this.state === 'ready') this.startGame();
      this.bird.setVelocityY(C.flapVelocity);
      this.steam.emitParticleAt(this.bird.x - 18, this.bird.y + 10, 3);
    }

    startGame() {
      this.state = 'playing';
      this.hoverTween.stop();
      this.hint.setVisible(false);
      this.bird.body.setAllowGravity(true);
      this.bird.body.setGravityY(C.gravity);
      this.spawnPipes();
      this.spawnTimer = this.time.addEvent({ delay: C.pipeInterval, loop: true, callback: () => this.spawnPipes() });
    }

    spawnPipes() {
      const x = C.width + C.pipeWidth;
      const center = pickGapCenter(Math.random);
      const topEnd = center - C.gapSize / 2;
      const bottomStart = center + C.gapSize / 2;
      const groundTop = C.height - C.groundHeight;
      const pair = { scored: false, parts: [] };
      const add = (sprite) => {
        this.pipes.add(sprite);
        sprite.body.setVelocityX(C.pipeSpeed);
        pair.parts.push(sprite);
      };
      const top = this.add.tileSprite(x, topEnd / 2, C.pipeWidth, topEnd, 'pipe');
      const bottom = this.add.tileSprite(x, bottomStart + (groundTop - bottomStart) / 2, C.pipeWidth, groundTop - bottomStart, 'pipe');
      const topCap = this.add.image(x, topEnd - 13, 'cap');
      const bottomCap = this.add.image(x, bottomStart + 13, 'cap');
      [top, bottom, topCap, bottomCap].forEach((s) => { this.physics.add.existing(s); add(s); s.setDepth(2); });
      this.pairs = this.pairs || [];
      this.pairs.push(pair);
    }

    endGame() {
      if (this.state !== 'playing') return;
      this.state = 'over';
      this.spawnTimer.remove();
      this.pipes.setVelocityX(0);
      this.bird.setTint(0xaa4422);
      this.cameras.main.shake(200, 0.01);
      this.best = nextBest(this.best, this.score);
      saveBest(this.best);
      this.time.delayedCall(400, () => this.showGameOver());
    }

    showGameOver() {
      const medal = medalFor(this.score);
      const lines = ['Boiler Burst!', `Score: ${this.score}`, `Best: ${this.best}`];
      if (medal) lines.push(`${medal[0].toUpperCase()}${medal.slice(1)} cog earned`);
      this.add.rectangle(C.width / 2, 260, 300, 200, PALETTE.iron, 0.88).setStrokeStyle(4, PALETTE.brass).setDepth(20);
      this.add.text(C.width / 2, 260, lines.join('\n'), {
        fontFamily: FONT, fontSize: '26px', color: '#e8dcc0', align: 'center', lineSpacing: 8,
      }).setOrigin(0.5).setDepth(21);
      const btn = this.add.text(C.width / 2, 400, '[ Restart ]', {
        fontFamily: FONT, fontSize: '28px', color: '#2b1d0e', backgroundColor: '#d9a441', padding: { x: 14, y: 8 },
      }).setOrigin(0.5).setDepth(21).setInteractive({ useHandCursor: true });
      btn.setData('testid', 'restart-button');
      btn.on('pointerdown', (p, x, y, ev) => { ev.stopPropagation(); this.scene.restart(); });
      this.input.keyboard.once('keydown-SPACE', () => this.scene.restart());
    }

    update() {
      if (this.state === 'ready') { this.ground.tilePositionX += 1.5; return; }
      if (this.state !== 'playing') return;
      this.ground.tilePositionX += -C.pipeSpeed / 60;
      this.bird.setAngle(Phaser.Math.Clamp(this.bird.body.velocity.y / 8 - 10, -25, 70));
      if (this.bird.y < -20) this.endGame();
      this.pairs = this.pairs.filter((pair) => {
        const ref = pair.parts[0];
        if (hasPassedPipe(ref.x, C.pipeWidth, this.bird.x, pair.scored)) {
          pair.scored = true;
          this.score += 1;
          this.scoreText.setText(String(this.score));
        }
        if (ref.x < -C.pipeWidth * 2) { pair.parts.forEach((s) => s.destroy()); return false; }
        return true;
      });
    }
  }

  new Phaser.Game({
    type: Phaser.AUTO,
    width: C.width,
    height: C.height,
    parent: 'game-container',
    backgroundColor: '#c9a56b',
    physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [GameScene],
  });
})();
