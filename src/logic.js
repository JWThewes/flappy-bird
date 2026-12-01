// Pure game rules, free of Phaser so they can be unit-tested under Node.
(function (root) {
  const CONFIG = {
    width: 400,
    height: 600,
    groundHeight: 70,
    gravity: 1100,
    flapVelocity: -340,
    pipeSpeed: -150,
    pipeWidth: 64,
    gapSize: 150,
    gapMargin: 60,
    pipeInterval: 1600,
  };

  // Random gap centre keeping the whole gap inside the playable area.
  function pickGapCenter(rng, cfg = CONFIG) {
    const playable = cfg.height - cfg.groundHeight;
    const min = cfg.gapMargin + cfg.gapSize / 2;
    const max = playable - cfg.gapMargin - cfg.gapSize / 2;
    if (max < min) throw new Error('gap does not fit in playable area');
    return Math.round(min + rng() * (max - min));
  }

  // pipeX is the pipe centre; true once its right edge is behind the bird and it is unscored.
  function hasPassedPipe(pipeX, pipeWidth, birdX, alreadyScored) {
    return !alreadyScored && pipeX + pipeWidth / 2 < birdX;
  }

  function nextBest(best, score) {
    return Math.max(Number.isFinite(best) ? best : 0, score);
  }

  function medalFor(score) {
    if (score >= 30) return 'gold';
    if (score >= 20) return 'silver';
    if (score >= 10) return 'bronze';
    return null;
  }

  const api = { CONFIG, pickGapCenter, hasPassedPipe, nextBest, medalFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SteamLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
