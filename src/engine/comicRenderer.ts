import { FIGHTERS } from '../data/fighters';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CombatEngine,
  FighterRuntime,
  GROUND_Y,
  ProjectileEntity,
} from './combatEngine';
import type { StagePreset } from '../types/game';

const INK_BLACK = '#07080B';

export function renderCombatScene(
  ctx: CanvasRenderingContext2D,
  engine: CombatEngine,
  stage: StagePreset,
  bgImage: HTMLImageElement | null,
) {
  ctx.save();

  // Screen shake transform
  if (engine.screenShake > 0.3) {
    const sx = (Math.random() - 0.5) * engine.screenShake * 1.4;
    const sy = (Math.random() - 0.5) * engine.screenShake * 1.1;
    ctx.translate(sx, sy);
  }

  // 1. Background stage art or cel-shaded procedural ink backdrop
  drawStageBackdrop(ctx, stage, bgImage, engine);

  // Darken arena dramatically during FINISH THEM or FINISHER CINEMATIC
  if (engine.phase === 'FINISH_WINDOW' || engine.phase === 'FINISHER_CINEMATIC') {
    ctx.fillStyle =
      engine.phase === 'FINISHER_CINEMATIC' ? 'rgba(7, 8, 12, 0.78)' : 'rgba(7, 8, 12, 0.52)';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    if (engine.phase === 'FINISHER_CINEMATIC') {
      drawFinisherBackdropEffects(ctx, engine);
    }
  }

  // 2. Ground shadows
  drawGroundShadow(ctx, engine.p1);
  drawGroundShadow(ctx, engine.p2);

  // 3. Fighters (draw active attacker in front)
  const p1Front =
    engine.p1.action === 'special' ||
    engine.p1.action === 'super' ||
    engine.p1.action === 'finisher_cast';
  if (p1Front) {
    drawComicFighter(ctx, engine.p2);
    drawComicFighter(ctx, engine.p1);
  } else {
    drawComicFighter(ctx, engine.p1);
    drawComicFighter(ctx, engine.p2);
  }

  // 4. Elemental Projectiles
  for (const proj of engine.projectiles) {
    drawProjectile(ctx, proj);
  }

  // 5. Particles
  for (const p of engine.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (2.5 - alpha), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'shard') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK_BLACK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.size);
      ctx.lineTo(p.x + p.size * 0.7, p.y);
      ctx.lineTo(p.x, p.y + p.size);
      ctx.lineTo(p.x - p.size * 0.7, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK_BLACK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Comic-book action callout stamps ("CRACK!", "FROZEN!", "FATALITY!")
  for (const c of engine.callouts) {
    drawComicCallout(ctx, c.text, c.x, c.y, c.color, c.scale, c.life / c.maxLife);
  }

  // 7. Super / Finisher flash overlay
  if (engine.flashAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = engine.flashAlpha;
    ctx.fillStyle = engine.flashColor;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    ctx.restore();
  }

  // 8. Subtle comic-panel ink frame inside canvas perimeter
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, ARENA_WIDTH - 6, ARENA_HEIGHT - 6);

  ctx.restore();
}

function drawStageBackdrop(
  ctx: CanvasRenderingContext2D,
  stage: StagePreset,
  bgImage: HTMLImageElement | null,
  engine: CombatEngine,
) {
  if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    // Cover-fit image cleanly into 960x540
    const imgRatio = bgImage.naturalWidth / bgImage.naturalHeight;
    const canvasRatio = ARENA_WIDTH / ARENA_HEIGHT;
    let drawW = ARENA_WIDTH;
    let drawH = ARENA_HEIGHT;
    let ox = 0;
    let oy = 0;
    if (imgRatio > canvasRatio) {
      drawW = ARENA_HEIGHT * imgRatio;
      ox = -(drawW - ARENA_WIDTH) / 2;
    } else {
      drawH = ARENA_WIDTH / imgRatio;
      oy = -(drawH - ARENA_HEIGHT) / 2;
    }
    ctx.drawImage(bgImage, ox, oy, drawW, drawH);

    // Subtle legibility scrim along the fighting floor and top HUD zone
    const topGrad = ctx.createLinearGradient(0, 0, 0, 125);
    topGrad.addColorStop(0, 'rgba(9, 11, 16, 0.72)');
    topGrad.addColorStop(1, 'rgba(9, 11, 16, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, 125);

    const floorGrad = ctx.createLinearGradient(0, GROUND_Y - 40, 0, ARENA_HEIGHT);
    floorGrad.addColorStop(0, 'rgba(10, 12, 18, 0)');
    floorGrad.addColorStop(0.55, 'rgba(10, 12, 18, 0.42)');
    floorGrad.addColorStop(1, 'rgba(10, 12, 18, 0.85)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, GROUND_Y - 40, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y + 40);
  } else {
    // Rich cel-shaded comic procedural stage
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, stage.skyTop);
    sky.addColorStop(1, stage.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Graphic-novel crescent moon / horizon sun
    ctx.save();
    ctx.fillStyle = stage.accentColor;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(ARENA_WIDTH * 0.5, 225, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant jagged mountains with bold ink outlines
    ctx.fillStyle = '#111520';
    ctx.strokeStyle = INK_BLACK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(130, 260);
    ctx.lineTo(270, 340);
    ctx.lineTo(440, 210);
    ctx.lineTo(620, 330);
    ctx.lineTo(790, 235);
    ctx.lineTo(ARENA_WIDTH, 320);
    ctx.lineTo(ARENA_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Temple pillars framing the battlefield
    [120, ARENA_WIDTH - 160].forEach((px) => {
      ctx.fillStyle = '#1B202E';
      ctx.fillRect(px, 165, 42, GROUND_Y - 165);
      ctx.strokeRect(px, 165, 42, GROUND_Y - 165);
      // Glowing lantern accent
      ctx.fillStyle = stage.accentColor;
      ctx.fillRect(px + 12, 220, 18, 28);
      ctx.strokeRect(px + 12, 220, 18, 28);
    });

    // Cel-shaded stone fighting deck
    ctx.fillStyle = stage.floorColor;
    ctx.fillRect(0, GROUND_Y - 12, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y + 12);
    ctx.strokeStyle = INK_BLACK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 12);
    ctx.lineTo(ARENA_WIDTH, GROUND_Y - 12);
    ctx.stroke();

    // Perspective floor flagstones
    ctx.strokeStyle = 'rgba(7, 8, 11, 0.55)';
    ctx.lineWidth = 2;
    for (let x = -80; x <= ARENA_WIDTH + 80; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 12);
      ctx.lineTo(x + (x - ARENA_WIDTH / 2) * 0.25, ARENA_HEIGHT);
      ctx.stroke();
    }
  }

  // Crisp ink ground reference line for exact foot placement readability
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(40, GROUND_Y + 2);
  ctx.lineTo(ARENA_WIDTH - 40, GROUND_Y + 2);
  ctx.stroke();

  // Ambient drifting embers / snow motes
  const t = engine.p1.animTime;
  ctx.save();
  ctx.fillStyle = stage.accentColor;
  for (let i = 0; i < 14; i++) {
    const mx = ((i * 97 + t * (28 + (i % 4) * 9)) % (ARENA_WIDTH + 40)) - 20;
    const my = ((i * 63 - t * (22 + (i % 3) * 11)) % GROUND_Y + GROUND_Y) % GROUND_Y;
    ctx.globalAlpha = 0.28 + (i % 3) * 0.12;
    ctx.fillRect(mx, my, 3, 3);
  }
  ctx.restore();
}

function drawFinisherBackdropEffects(ctx: CanvasRenderingContext2D, engine: CombatEngine) {
  const victor = engine.winnerSide === 'p1' ? engine.p1 : engine.p2;
  const victim = engine.winnerSide === 'p1' ? engine.p2 : engine.p1;
  const profile = FIGHTERS[victor.fighterId];

  // Comic radial ink speed lines converging on victim
  ctx.save();
  ctx.strokeStyle = profile.primaryColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 + engine.finisherProgress * 1.4;
    const r1 = 85 + (i % 3) * 28;
    const r2 = 540;
    ctx.beginPath();
    ctx.moveTo(victim.x + Math.cos(angle) * r1, victim.y - 75 + Math.sin(angle) * r1);
    ctx.lineTo(victim.x + Math.cos(angle) * r2, victim.y - 75 + Math.sin(angle) * r2);
    ctx.stroke();
  }

  // Elemental Finishing Pillar / Slash / Thunder / Monoliths!
  ctx.globalAlpha = 0.92;
  if (profile.element === 'flame') {
    const pillarW = 70 + Math.sin(engine.finisherProgress * Math.PI) * 95;
    ctx.fillStyle = '#F97316';
    ctx.fillRect(victim.x - pillarW / 2, 0, pillarW, GROUND_Y + 8);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(victim.x - pillarW / 4, 0, pillarW / 2, GROUND_Y + 8);
    ctx.strokeStyle = INK_BLACK;
    ctx.lineWidth = 4;
    ctx.strokeRect(victim.x - pillarW / 2, 0, pillarW, GROUND_Y + 8);
  } else if (profile.element === 'cryo') {
    // Giant crystalline glacier cage & diagonal katana slash
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(victim.x, victim.y - 195);
    ctx.lineTo(victim.x + 68, victim.y - 110);
    ctx.lineTo(victim.x + 56, GROUND_Y + 4);
    ctx.lineTo(victim.x - 56, GROUND_Y + 4);
    ctx.lineTo(victim.x - 68, victim.y - 110);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (engine.finisherProgress > 0.45) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(victim.x - 160, victim.y - 180);
      ctx.lineTo(victim.x + 160, victim.y - 10);
      ctx.stroke();
    }
  } else if (profile.element === 'storm') {
    // Jagged sky-splitting lightning bolt
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(victim.x - 24, 0);
    ctx.lineTo(victim.x + 34, 125);
    ctx.lineTo(victim.x - 28, 250);
    ctx.lineTo(victim.x + 18, 360);
    ctx.lineTo(victim.x, GROUND_Y);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else {
    // Twin slamming obsidian monoliths
    const gap = Math.max(12, (1 - engine.finisherProgress * 1.4) * 140);
    ctx.fillStyle = '#27312B';
    ctx.strokeStyle = INK_BLACK;
    ctx.lineWidth = 5;
    ctx.fillRect(victim.x - gap - 72, GROUND_Y - 190, 72, 194);
    ctx.strokeRect(victim.x - gap - 72, GROUND_Y - 190, 72, 194);
    ctx.fillRect(victim.x + gap, GROUND_Y - 190, 72, 194);
    ctx.strokeRect(victim.x + gap, GROUND_Y - 190, 72, 194);
  }
  ctx.restore();
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, f: FighterRuntime) {
  const heightRatio = Math.max(0.35, 1 - (GROUND_Y - f.y) / 260);
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 10, 0.58)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 4, 42 * heightRatio, 10 * heightRatio, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawComicFighter(ctx: CanvasRenderingContext2D, f: FighterRuntime) {
  const profile = FIGHTERS[f.fighterId];
  const isHeavyBuild = f.fighterId === 'terrakhan';
  const scale = isHeavyBuild ? 1.14 : 1.0;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing * scale, scale);

  // Hitstun wobble / dazed sway / KO collapse
  const t = f.animTime;
  let torsoLean = 0;
  let bobY = Math.sin(t * 7.5) * 3;
  let crouchDrop = 0;

  if (f.action === 'walk_fwd' || f.action === 'walk_back') {
    torsoLean = f.action === 'walk_fwd' ? 0.14 : -0.1;
    bobY = Math.abs(Math.sin(t * 14)) * -5;
  } else if (f.action === 'crouch') {
    crouchDrop = 34;
    bobY = 0;
  } else if (f.action === 'block') {
    torsoLean = -0.14;
    crouchDrop = 10;
  } else if (f.action === 'hitstun') {
    torsoLean = -0.34;
    bobY = -4;
  } else if (f.action === 'dazed' || f.action === 'finisher_victim') {
    torsoLean = Math.sin(t * 9) * 0.22;
    bobY = 4;
  } else if (f.action === 'ko') {
    ctx.translate(0, -14);
    ctx.rotate(-Math.PI / 2);
    bobY = 0;
  } else if (f.action === 'light') {
    torsoLean = 0.22;
  } else if (f.action === 'heavy' || f.action === 'special' || f.action === 'super') {
    torsoLean = 0.34;
  }

  // Flowing comic scarf / cape behind character
  drawScarf(ctx, profile.primaryColor, profile.secondaryColor, t, crouchDrop);

  // Articulated legs
  const stride =
    f.action === 'walk_fwd' || f.action === 'walk_back' ? Math.sin(t * 14) * 20 : 12;
  const kneeY = -44 + crouchDrop * 0.55;
  const hipY = -74 + crouchDrop;

  // Back leg
  drawInkedLimb(ctx, -6, hipY, -14 - stride * 0.6, kneeY, -18 - stride, -4, 15, '#191D29', '#10131C');
  // Front leg (or kicking leg on heavy!)
  if (f.action === 'heavy') {
    drawInkedLimb(ctx, 8, hipY, 44, hipY - 12, 82, hipY - 22, 16, '#23293A', profile.primaryColor);
    drawStrikeArc(ctx, 64, hipY - 22, 34, profile.inkHighlight);
  } else {
    drawInkedLimb(ctx, 8, hipY, 18 + stride * 0.6, kneeY, 20 + stride, -4, 16, '#23293A', profile.secondaryColor);
  }

  // Torso group
  ctx.save();
  ctx.translate(0, hipY + bobY);
  ctx.rotate(torsoLean);

  // Back arm
  drawInkedLimb(ctx, -10, -40, -26, -24, -10, -14, 12, '#1B2130', profile.secondaryColor);

  // Cel-shaded armored torso
  ctx.fillStyle = isHeavyBuild ? '#28332B' : '#1E2434';
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-22, -48);
  ctx.lineTo(24, -48);
  ctx.lineTo(16, 4);
  ctx.lineTo(-16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cel shadow split on torso
  ctx.fillStyle = 'rgba(7, 8, 11, 0.35)';
  ctx.beginPath();
  ctx.moveTo(-22, -48);
  ctx.lineTo(0, -48);
  ctx.lineTo(-2, 4);
  ctx.lineTo(-16, 4);
  ctx.closePath();
  ctx.fill();

  // Elemental chest sash / mineral veins
  ctx.fillStyle = profile.primaryColor;
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-18, -44);
  ctx.lineTo(18, -8);
  ctx.lineTo(12, 2);
  ctx.lineTo(-20, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoulder pauldrons
  ctx.fillStyle = profile.secondaryColor;
  ctx.beginPath();
  ctx.roundRect(-29, -52, 20, 16, 4);
  ctx.roundRect(11, -52, 20, 16, 4);
  ctx.fill();
  ctx.stroke();

  // Head + unique silhouette per fighter!
  drawFighterHead(ctx, f.fighterId, profile.primaryColor, profile.inkHighlight);

  // Front arm (punching, blocking, casting, or ready stance)
  if (f.action === 'light') {
    drawInkedLimb(ctx, 14, -40, 44, -42, 76, -42, 13, '#272E40', profile.primaryColor);
    drawStrikeArc(ctx, 74, -42, 22, profile.inkHighlight);
  } else if (f.action === 'projectile' || f.action === 'finisher_cast') {
    drawInkedLimb(ctx, 14, -40, 42, -38, 66, -38, 13, '#272E40', profile.inkHighlight);
    // Glowing elemental orb at palm
    ctx.fillStyle = profile.inkHighlight;
    ctx.strokeStyle = INK_BLACK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(72, -38, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (f.action === 'special' || f.action === 'super') {
    drawInkedLimb(ctx, 14, -42, 46, -64, 72, -88, 14, '#272E40', profile.inkHighlight);
    drawStrikeArc(ctx, 64, -76, 42, profile.primaryColor);
  } else if (f.action === 'block') {
    drawInkedLimb(ctx, 12, -36, 26, -46, 22, -62, 13, '#272E40', '#93C5FD');
    // Comic guard energy arc
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(28, -42, 34, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
  } else {
    drawInkedLimb(ctx, 14, -38, 28, -22, 40, -34, 12, '#272E40', profile.primaryColor);
    // Frostveil holds gleaming ice katana in stance
    if (f.fighterId === 'frostveil') {
      ctx.strokeStyle = INK_BLACK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(36, -32);
      ctx.lineTo(74, -62);
      ctx.stroke();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }

  ctx.restore();

  // Frozen solid ice crystal encasement
  if (f.frozenTimer > 0) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-36, -4);
    ctx.lineTo(-42, -98);
    ctx.lineTo(0, -148);
    ctx.lineTo(42, -98);
    ctx.lineTo(36, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Player indicator triangle overhead (P1 crimson, P2 cryo-amber)
  ctx.scale(f.facing, 1); // unflip text
  const badgeColor = f.side === 'p1' ? '#E11D48' : '#38BDF8';
  ctx.fillStyle = badgeColor;
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -152);
  ctx.lineTo(-7, -163);
  ctx.lineTo(7, -163);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawScarf(
  ctx: CanvasRenderingContext2D,
  primary: string,
  secondary: string,
  t: number,
  crouchDrop: number,
) {
  const wave = Math.sin(t * 10) * 10;
  ctx.save();
  ctx.fillStyle = primary;
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -112 + crouchDrop);
  ctx.quadraticCurveTo(-48, -120 + crouchDrop + wave, -72, -96 + crouchDrop - wave * 0.6);
  ctx.lineTo(-60, -82 + crouchDrop - wave * 0.4);
  ctx.quadraticCurveTo(-36, -100 + crouchDrop + wave * 0.5, -10, -96 + crouchDrop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.45;
  ctx.fill();
  ctx.restore();
}

function drawFighterHead(
  ctx: CanvasRenderingContext2D,
  id: FighterRuntime['fighterId'],
  primary: string,
  highlight: string,
) {
  ctx.save();
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 3.2;

  // Base head
  ctx.fillStyle = id === 'terrakhan' ? '#3C4F41' : '#1B1F2B';
  ctx.beginPath();
  ctx.arc(2, -66, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing comic eyes
  ctx.fillStyle = highlight;
  ctx.beginPath();
  ctx.moveTo(6, -69);
  ctx.lineTo(16, -71);
  ctx.lineTo(14, -65);
  ctx.closePath();
  ctx.fill();

  if (id === 'ignis') {
    // Crimson headband + spiky silhouette
    ctx.fillStyle = primary;
    ctx.fillRect(-15, -76, 33, 6);
    ctx.strokeRect(-15, -76, 33, 6);
  } else if (id === 'frostveil') {
    // Horned glacier samurai crest
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-10, -78);
    ctx.lineTo(2, -96);
    ctx.lineTo(15, -78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'voltshogun') {
    // Iconic wide conical storm-iron straw hat
    ctx.fillStyle = '#333042';
    ctx.beginPath();
    ctx.moveTo(-36, -74);
    ctx.lineTo(2, -98);
    ctx.lineTo(40, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, -75);
    ctx.lineTo(30, -75);
    ctx.stroke();
  } else if (id === 'terrakhan') {
    // Glowing mineral brow diamond
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.moveTo(7, -81);
    ctx.lineTo(13, -75);
    ctx.lineTo(7, -69);
    ctx.lineTo(1, -75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawInkedLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  width: number,
  upperColor: string,
  lowerColor: string,
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Bold ink outline pass
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = width + 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();

  // Upper segment fill
  ctx.strokeStyle = upperColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Lower forearm/shin fill
  ctx.strokeStyle = lowerColor;
  ctx.lineWidth = width - 1;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();

  ctx.restore();
}

function drawStrikeArc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(x - 10, y, r, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: ProjectileEntity) {
  ctx.save();
  ctx.translate(proj.x, proj.y);
  const dir = proj.vx >= 0 ? 1 : -1;
  ctx.scale(dir, 1);

  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 3.5;

  if (proj.element === 'flame') {
    // Blazing Kunai Spear
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(proj.radius + 14, 0);
    ctx.lineTo(-proj.radius, -14);
    ctx.lineTo(-proj.radius - 12, 0);
    ctx.lineTo(-proj.radius, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(proj.radius + 4, 0);
    ctx.lineTo(-proj.radius + 6, -6);
    ctx.lineTo(-proj.radius + 6, 6);
    ctx.closePath();
    ctx.fill();
  } else if (proj.element === 'cryo') {
    // Sharp Crystalline Ice Lance
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(proj.radius + 18, 0);
    ctx.lineTo(0, -12);
    ctx.lineTo(-proj.radius - 10, 0);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.moveTo(proj.radius + 8, 0);
    ctx.lineTo(0, -5);
    ctx.lineTo(-proj.radius, 0);
    ctx.closePath();
    ctx.fill();
  } else if (proj.element === 'storm') {
    // Jagged Arc Lightning Bolt
    ctx.strokeStyle = INK_BLACK;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.lineTo(-6, 8);
    ctx.lineTo(8, -9);
    ctx.lineTo(28, 2);
    ctx.stroke();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else {
    // Jagged Obsidian Boulder with jade core
    ctx.fillStyle = '#2B352D';
    ctx.beginPath();
    ctx.moveTo(proj.radius, -4);
    ctx.lineTo(10, -proj.radius);
    ctx.lineTo(-14, -proj.radius + 4);
    ctx.lineTo(-proj.radius, 6);
    ctx.lineTo(-8, proj.radius);
    ctx.lineTo(14, proj.radius - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(4, 2);
    ctx.lineTo(12, -6);
    ctx.stroke();
  }

  ctx.restore();
}

function drawComicCallout(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  ctx.globalAlpha = Math.min(1, alpha * 1.4);
  ctx.scale(scale, scale);

  ctx.font = '800 32px "Big Shoulders Display", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Hard black comic ink drop shadow
  ctx.fillStyle = INK_BLACK;
  ctx.fillText(text, 4, 4);

  ctx.strokeStyle = INK_BLACK;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, 0, 0);

  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
