import React, { useEffect, useRef } from 'react';

const LOGICAL_SIZE = 800;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawLaneArrow(ctx, x, y, angle, type) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 2;

  if (type === 'left') {
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -2);
    ctx.quadraticCurveTo(0, -8, -8, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, -8);
    ctx.lineTo(-5, -12);
    ctx.lineTo(-5, -4);
    ctx.closePath();
    ctx.fill();
  } else {
    // Straight + Right arrow
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(-4, -6);
    ctx.lineTo(4, -6);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(0, -3, 7, -3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -3);
    ctx.lineTo(5, -6.5);
    ctx.lineTo(5, 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSignalHead(ctx, x, y, rotation, aspectLeft, aspectStraight, isDark) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Housing box
  ctx.fillStyle = isDark ? '#0f172a' : '#1e293b';
  ctx.strokeStyle = isDark ? '#334155' : '#475569';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, -20, -10, 40, 20, 5);
  ctx.fill();
  ctx.stroke();

  const colorFor = (aspect) => {
    if (aspect === 'green') return '#10b981';
    if (aspect === 'yellow') return '#f59e0b';
    return '#ef4444';
  };

  // Left-lane signal lamp
  const leftColor = colorFor(aspectLeft);
  ctx.save();
  ctx.fillStyle = leftColor;
  ctx.shadowColor = leftColor;
  ctx.shadowBlur = aspectLeft === 'green' ? 12 : 7;
  ctx.beginPath();
  ctx.arc(-9, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Straight/Right-lane signal lamp
  const rightColor = colorFor(aspectStraight);
  ctx.save();
  ctx.fillStyle = rightColor;
  ctx.shadowColor = rightColor;
  ctx.shadowBlur = aspectStraight === 'green' ? 12 : 7;
  ctx.beginPath();
  ctx.arc(9, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawVehicle(ctx, v, simTime) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const halfL = v.length / 2;
  const halfW = v.width / 2;

  // Soft shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  drawRoundedRect(ctx, -halfL + 1.5, -halfW + 2, v.length, v.width, 4);
  ctx.fill();

  if (v.type === 'motorcycle') {
    ctx.fillStyle = v.color;
    drawRoundedRect(ctx, -halfL, -halfW, v.length, v.width, 4);
    ctx.fill();
    // Rider helmet
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(1, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // Headlight
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(halfL - 2, -2, 2, 4);
  } else if (v.type === 'bus') {
    ctx.fillStyle = v.color;
    drawRoundedRect(ctx, -halfL, -halfW, v.length, v.width, 4);
    ctx.fill();
    // Roof AC pods & windshield
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    drawRoundedRect(ctx, halfL - 7, -halfW + 2, 5, v.width - 4, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    drawRoundedRect(ctx, -halfL + 6, -halfW + 3, 12, v.width - 6, 2);
    ctx.fill();
    drawRoundedRect(ctx, -2, -halfW + 3, 10, v.width - 6, 2);
    ctx.fill();
  } else if (v.type === 'ambulance') {
    // Emergency glow aura
    const pulse = 0.5 + 0.5 * Math.sin(simTime * 14);
    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.arc(0, 0, halfL + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, -halfL, -halfW, v.length, v.width, 4);
    ctx.fill();
    // Red stripe & cross
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-halfL + 3, -2, v.length - 12, 4);
    ctx.fillRect(-5, -5, 4, 10);
    // Windshield
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, halfL - 8, -halfW + 2.5, 5.5, v.width - 5, 2);
    ctx.fill();

    // Flashing red/blue strobe lights
    const flashRed = Math.floor(simTime * 10) % 2 === 0;
    ctx.fillStyle = flashRed ? '#ef4444' : '#3b82f6';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(2, -3.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flashRed ? '#3b82f6' : '#ef4444';
    ctx.shadowColor = ctx.fillStyle;
    ctx.beginPath();
    ctx.arc(2, 3.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    // Standard Car
    ctx.fillStyle = v.color;
    drawRoundedRect(ctx, -halfL, -halfW, v.length, v.width, 4.5);
    ctx.fill();
    // Cabin & windshield
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    drawRoundedRect(ctx, -halfL + 6, -halfW + 2.5, v.length - 13, v.width - 5, 3);
    ctx.fill();
    // Roof tint
    ctx.fillStyle = v.color;
    drawRoundedRect(ctx, -halfL + 8, -halfW + 3.5, v.length - 19, v.width - 7, 2);
    ctx.fill();
  }

  // Headlights & brake lights
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(halfL - 1.8, -halfW + 2.5, 2, 3);
  ctx.fillRect(halfL - 1.8, halfW - 5.5, 2, 3);

  if (v.speed < 18) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-halfL - 0.5, -halfW + 2.5, 2, 3);
    ctx.fillRect(-halfL - 0.5, halfW - 5.5, 2, 3);
  }

  ctx.restore();
}

function drawDirectionBadge(ctx, label, queueCount, density, x, y, isDark, isEmergency) {
  ctx.save();
  const w = 112;
  const h = 44;
  ctx.fillStyle = isEmergency
    ? 'rgba(127, 29, 29, 0.92)'
    : isDark
    ? 'rgba(15, 23, 42, 0.88)'
    : 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = isEmergency
    ? '#ef4444'
    : isDark
    ? 'rgba(51, 65, 85, 0.9)'
    : 'rgba(203, 213, 225, 0.95)';
  ctx.lineWidth = 1.5;

  drawRoundedRect(ctx, x - w / 2, y - h / 2, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isEmergency ? '#fecaca' : isDark ? '#e2e8f0' : '#0f172a';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 5);

  const pct = Math.round(density * 100);
  const densityColor =
    pct >= 70 ? '#f87171' : pct >= 40 ? '#fbbf24' : '#34d399';
  ctx.fillStyle = isEmergency ? '#ffffff' : densityColor;
  ctx.font = '600 11px JetBrains Mono, monospace';
  ctx.fillText(`Q: ${queueCount}  •  ${pct}%`, x, y + 12);
  ctx.restore();
}

export default function TrafficCanvas({ renderState, isDark }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !renderState) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssSize = Math.max(320, Math.min(rect.width || 680, rect.height || 680));

    if (canvas.width !== Math.round(cssSize * dpr) || canvas.height !== Math.round(cssSize * dpr)) {
      canvas.width = Math.round(cssSize * dpr);
      canvas.height = Math.round(cssSize * dpr);
    }

    const ctx = canvas.getContext('2d');
    const scale = (cssSize * dpr) / LOGICAL_SIZE;
    ctx.save();
    ctx.scale(scale, scale);

    // 1. Background urban terrain
    ctx.fillStyle = isDark ? '#0b1322' : '#dbe4ee';
    ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    // 4 Corner city blocks with subtle parks & building pads
    const blockColor = isDark ? '#111c2d' : '#cbd5e1';
    const padColor = isDark ? '#162438' : '#b8c5d6';
    const grassColor = isDark ? '#0d2622' : '#bbf7d0';
    const blocks = [
      [16, 16, 296, 296],
      [488, 16, 296, 296],
      [16, 488, 296, 296],
      [488, 488, 296, 296],
    ];
    for (const [bx, by, bw, bh] of blocks) {
      ctx.fillStyle = blockColor;
      drawRoundedRect(ctx, bx, by, bw, bh, 18);
      ctx.fill();

      ctx.fillStyle = grassColor;
      drawRoundedRect(ctx, bx + 16, by + 16, bw - 32, bh - 32, 12);
      ctx.fill();

      ctx.fillStyle = padColor;
      drawRoundedRect(ctx, bx + 36, by + 36, bw - 96, bh - 96, 10);
      ctx.fill();
    }

    // 2. Asphalt Roads (North-South and East-West)
    const roadColor = isDark ? '#1e293b' : '#334155';
    const boxColor = isDark ? '#243247' : '#3d4c63';
    ctx.fillStyle = roadColor;
    ctx.fillRect(328, 0, 144, LOGICAL_SIZE);
    ctx.fillRect(0, 328, LOGICAL_SIZE, 144);
    ctx.fillStyle = boxColor;
    ctx.fillRect(328, 328, 144, 144);

    // Curb borders
    ctx.strokeStyle = isDark ? '#475569' : '#64748b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    // Top-left, Top-right, Bottom-left, Bottom-right road edges
    ctx.moveTo(328, 0); ctx.lineTo(328, 328); ctx.lineTo(0, 328);
    ctx.moveTo(472, 0); ctx.lineTo(472, 328); ctx.lineTo(800, 328);
    ctx.moveTo(0, 472); ctx.lineTo(328, 472); ctx.lineTo(328, 800);
    ctx.moveTo(800, 472); ctx.lineTo(472, 472); ctx.lineTo(472, 800);
    ctx.stroke();

    // 3. Double Yellow Centerlines
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    const drawDoubleLine = (x1, y1, x2, y2, vertical) => {
      const ox = vertical ? 2.5 : 0;
      const oy = vertical ? 0 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x1 - ox, y1 - oy);
      ctx.lineTo(x2 - ox, y2 - oy);
      ctx.moveTo(x1 + ox, y1 + oy);
      ctx.lineTo(x2 + ox, y2 + oy);
      ctx.stroke();
    };
    drawDoubleLine(400, 0, 400, 298, true);
    drawDoubleLine(400, 502, 400, 800, true);
    drawDoubleLine(0, 400, 298, 400, false);
    drawDoubleLine(502, 400, 800, 400, false);

    // 4. Dashed White Lane Dividers
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 12]);
    const laneDivs = [
      [364, 0, 364, 298],
      [436, 0, 436, 298],
      [364, 502, 364, 800],
      [436, 502, 436, 800],
      [0, 364, 298, 364],
      [0, 436, 298, 436],
      [502, 364, 800, 364],
      [502, 436, 800, 436],
    ];
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of laneDivs) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.restore();

    // 5. Pedestrian Crosswalks (Zebra stripes)
    ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
    for (let i = 0; i < 7; i++) {
      const offset = 334 + i * 20;
      ctx.fillRect(offset, 306, 11, 18); // North crosswalk
      ctx.fillRect(offset, 476, 11, 18); // South crosswalk
      ctx.fillRect(306, offset, 18, 11); // West crosswalk
      ctx.fillRect(476, offset, 18, 11); // East crosswalk
    }

    // 6. Stop Lines
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(329, 298, 70, 4); // North incoming stop line
    ctx.fillRect(401, 498, 70, 4); // South incoming stop line
    ctx.fillRect(298, 401, 4, 70); // West incoming stop line
    ctx.fillRect(498, 329, 4, 70); // East incoming stop line

    // 7. Lane Directional Arrows
    drawLaneArrow(ctx, 382, 265, Math.PI, 'left');
    drawLaneArrow(ctx, 346, 265, Math.PI, 'straight');
    drawLaneArrow(ctx, 418, 535, 0, 'left');
    drawLaneArrow(ctx, 454, 535, 0, 'straight');
    drawLaneArrow(ctx, 265, 418, Math.PI / 2, 'left');
    drawLaneArrow(ctx, 265, 454, Math.PI / 2, 'straight');
    drawLaneArrow(ctx, 535, 382, -Math.PI / 2, 'left');
    drawLaneArrow(ctx, 535, 346, -Math.PI / 2, 'straight');

    // 8. Vehicles
    for (const v of renderState.vehicles || []) {
      drawVehicle(ctx, v, renderState.simTime || 0);
    }

    // 9. Traffic Signals at stop-line corners
    const sig = renderState.signals || {
      N: ['red', 'red'],
      S: ['red', 'red'],
      E: ['red', 'red'],
      W: ['red', 'red'],
    };
    drawSignalHead(ctx, 305, 292, 0, sig.N[1], sig.N[0], isDark); // North incoming
    drawSignalHead(ctx, 495, 508, Math.PI, sig.S[1], sig.S[0], isDark); // South incoming
    drawSignalHead(ctx, 292, 495, -Math.PI / 2, sig.W[1], sig.W[0], isDark); // West incoming
    drawSignalHead(ctx, 508, 305, Math.PI / 2, sig.E[1], sig.E[0], isDark); // East incoming

    // 10. Direction Density & Queue Badges
    const q = renderState.queues || { N: 0, S: 0, E: 0, W: 0 };
    const d = renderState.densities || { N: 0, S: 0, E: 0, W: 0 };
    const eDir = renderState.emergency?.active ? renderState.emergency.direction : null;

    drawDirectionBadge(ctx, 'NORTH INBOUND', q.N, d.N, 250, 62, isDark, eDir === 'N');
    drawDirectionBadge(ctx, 'SOUTH INBOUND', q.S, d.S, 550, 738, isDark, eDir === 'S');
    drawDirectionBadge(ctx, 'WEST INBOUND', q.W, d.W, 74, 536, isDark, eDir === 'W');
    drawDirectionBadge(ctx, 'EAST INBOUND', q.E, d.E, 726, 264, isDark, eDir === 'E');

    ctx.restore();
  }, [renderState, isDark]);

  return (
    <div className="relative flex items-center justify-center w-full aspect-square max-h-[680px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 shadow-inner">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />
    </div>
  );
}
