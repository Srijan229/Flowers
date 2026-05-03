import { useEffect, useRef } from 'react';
import type { TrackedHand } from '../hooks/useHandTracking';

type FlowerOverlayCanvasProps = {
  hands: TrackedHand[];
  grow: number;
  bloom: number;
  showDebug: boolean;
  showFinalMessage: boolean;
};

type BranchConfig = {
  spread: number;
  lift: number;
  bend: number;
  phase: number;
  flowerScale: number;
};

const MAIN_BRANCHES: BranchConfig[] = [
  { spread: -0.52, lift: 0.58, bend: -0.04, phase: 0.4, flowerScale: 0.86 },
  { spread: -0.34, lift: 0.8, bend: -0.03, phase: 1.3, flowerScale: 0.94 },
  { spread: -0.12, lift: 0.62, bend: -0.015, phase: 2.5, flowerScale: 0.82 },
  { spread: 0.08, lift: 0.84, bend: 0.02, phase: 3.4, flowerScale: 0.96 },
  { spread: 0.3, lift: 0.7, bend: 0.035, phase: 4.2, flowerScale: 0.86 },
  { spread: 0.52, lift: 0.88, bend: 0.04, phase: 5.4, flowerScale: 1.02 },
];

function lerp(current: number, target: number, amount: number) {
  return current + (target - current) * amount;
}

function easeOutCubic(value: number) {
  return 1 - (1 - value) ** 3;
}

function drawSparkles(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  intensity: number,
  time: number,
) {
  for (let index = 0; index < 4; index += 1) {
    const angle = (Math.PI * 2 * index) / 4 + time * 0.0007;
    const radius = 16 + intensity * 18 + index * 3;
    const sx = x + Math.cos(angle) * radius;
    const sy = y + Math.sin(angle) * radius;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 201, 96, ${0.16 + intensity * 0.2})`;
    ctx.lineWidth = 1.05;
    ctx.shadowColor = 'rgba(255, 160, 48, 0.5)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(sx - 2.5, sy);
    ctx.lineTo(sx + 2.5, sy);
    ctx.moveTo(sx, sy - 2.5);
    ctx.lineTo(sx, sy + 2.5);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPinchConnector(
  ctx: CanvasRenderingContext2D,
  thumbX: number,
  thumbY: number,
  indexX: number,
  indexY: number,
  pinch: number,
) {
  const gradient = ctx.createLinearGradient(thumbX, thumbY, indexX, indexY);
  gradient.addColorStop(0, 'rgba(111, 154, 255, 0.88)');
  gradient.addColorStop(0.55, 'rgba(79, 132, 255, 0.92)');
  gradient.addColorStop(1, 'rgba(123, 77, 255, 0.88)');

  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 2.2 + pinch * 1.6;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(60, 110, 255, 0.72)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(thumbX, thumbY);
  ctx.lineTo(indexX, indexY);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 177, 68, 0.92)';
  ctx.beginPath();
  ctx.arc(thumbX, thumbY, 2.2, 0, Math.PI * 2);
  ctx.arc(indexX, indexY, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFlowerHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  bloom: number,
  rotation: number,
) {
  const open = easeOutCubic(bloom);
  const petalLength = size * (0.82 + open * 0.58);
  const petalWidth = size * (0.24 + open * 0.12);
  const ringRadius = size * (0.12 + open * 0.06);
  const petalAngles = [-2.46, -2.02, -1.57, -1.12, -0.67, -0.22];
  const petalOrder = [0, 5, 1, 4, 2, 3];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(0.92 + open * 0.18, 0.88 + open * 0.22);

  for (const orderIndex of petalOrder) {
    const index = orderIndex;
    const angle = petalAngles[index] * (0.86 + open * 0.16);
    const curl = Math.sin(index * 1.2) * 0.05;
    const px = Math.cos(angle) * ringRadius;
    const py = Math.sin(angle) * ringRadius - size * 0.02;
    const fillGradient = ctx.createLinearGradient(0, 0, 0, -petalLength);
    const isBackPetal = index <= 1 || index >= 4;
    fillGradient.addColorStop(0, isBackPetal ? '#FF7A1A' : '#FF8A1F');
    fillGradient.addColorStop(0.38, isBackPetal ? '#FF621A' : '#FF6A1F');
    fillGradient.addColorStop(0.78, isBackPetal ? '#FF9430' : '#FF9F38');
    fillGradient.addColorStop(1, '#FFD15A');

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle + Math.PI / 2 + curl + (index - 2.5) * 0.012 * open);
    ctx.shadowColor = 'rgba(255, 122, 34, 0.9)';
    ctx.shadowBlur = 14 + open * 8;
    ctx.fillStyle = fillGradient;
    ctx.strokeStyle = '#FFB347';
    ctx.lineWidth = Math.max(1.1, size * 0.026);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      -petalWidth * (isBackPetal ? 0.64 : 0.78),
      -petalLength * 0.1,
      -petalWidth * (isBackPetal ? 0.9 : 1.02),
      -petalLength * (isBackPetal ? 0.66 : 0.76),
      0,
      -petalLength,
    );
    ctx.bezierCurveTo(
      petalWidth * (isBackPetal ? 0.86 : 0.96),
      -petalLength * (isBackPetal ? 0.7 : 0.78),
      petalWidth * (isBackPetal ? 0.62 : 0.72),
      -petalLength * 0.12,
      0,
      0,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 201, 120, 0.42)';
    ctx.lineWidth = Math.max(0.8, size * 0.014);
    ctx.beginPath();
    ctx.moveTo(0, -petalLength * 0.06);
    ctx.bezierCurveTo(
      -petalWidth * 0.12,
      -petalLength * 0.34,
      -petalWidth * 0.06,
      -petalLength * 0.66,
      0,
      -petalLength * 0.92,
    );
    ctx.stroke();
    ctx.restore();
  }

  const centerRadius = size * (0.1 + open * 0.08);
  const centerGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, centerRadius * 2.2);
  centerGlow.addColorStop(0, 'rgba(255, 220, 110, 0.98)');
  centerGlow.addColorStop(0.45, 'rgba(255, 151, 42, 0.95)');
  centerGlow.addColorStop(1, 'rgba(255, 92, 24, 0.25)');
  ctx.fillStyle = centerGlow;
  ctx.beginPath();
  ctx.arc(0, 0, centerRadius * 1.7, 0, Math.PI * 2);
  ctx.fill();

  for (let index = 0; index < 14; index += 1) {
    const angle = (Math.PI * 2 * index) / 14 + rotation * 0.3;
    const stamenLength = size * (0.18 + open * 0.12 + (index % 3) * 0.02);
    const sx = Math.cos(angle) * centerRadius * 0.4;
    const sy = Math.sin(angle) * centerRadius * 0.2;
    const ex = Math.cos(angle) * stamenLength;
    const ey = Math.sin(angle) * stamenLength - size * 0.02;

    ctx.save();
    ctx.strokeStyle = 'rgba(126, 42, 18, 0.95)';
    ctx.lineWidth = Math.max(0.7, size * 0.012);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = '#FFC45C';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(1, size * 0.018), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawStem(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  tipX: number,
  tipY: number,
  bend: number,
  time: number,
) {
  const controlX1 = rootX + (tipX - rootX) * 0.24 + bend * 90;
  const controlY1 = rootY + (tipY - rootY) * 0.28;
  const controlX2 =
    rootX + (tipX - rootX) * 0.72 + bend * 110 + Math.sin(time * 0.0009 + bend) * 4;
  const controlY2 = rootY + (tipY - rootY) * 0.8;

  const gradient = ctx.createLinearGradient(rootX, rootY, tipX, tipY);
  gradient.addColorStop(0, '#2F6BFF');
  gradient.addColorStop(0.55, '#66A6FF');
  gradient.addColorStop(1, '#7B4DFF');

  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(60, 110, 255, 0.75)';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.bezierCurveTo(controlX1, controlY1, controlX2, controlY2, tipX, tipY);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(205, 225, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.bezierCurveTo(controlX1, controlY1, controlX2, controlY2, tipX, tipY);
  ctx.stroke();
  ctx.restore();
}

function drawBouquet(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  grow: number,
  bloom: number,
  branches: BranchConfig[],
  time: number,
) {
  const growth = easeOutCubic(grow);

  branches.forEach((branch) => {
    const sway = Math.sin(time * 0.0011 + branch.phase) * 3.5;
    const tipX = baseX + branch.spread * 190 * growth + sway;
    const tipY = baseY - branch.lift * (250 + bloom * 18) * growth;

    drawStem(ctx, baseX, baseY, tipX, tipY, branch.bend, time);
    drawFlowerHead(
      ctx,
      tipX,
      tipY,
      20 * branch.flowerScale * (0.92 + grow * 0.82),
      bloom,
      Math.sin(time * 0.0008 + branch.phase) * 0.006,
    );
    drawSparkles(ctx, tipX, tipY, bloom, time + branch.phase * 1000);
  });
}

function FlowerOverlayCanvas({
  hands,
  grow,
  bloom,
  showDebug,
  showFinalMessage,
}: FlowerOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const easedRef = useRef({ grow: 0, bloom: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const time = performance.now();
      easedRef.current.grow = lerp(easedRef.current.grow, grow, 0.12);
      easedRef.current.bloom = lerp(easedRef.current.bloom, bloom, 0.12);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const pixelHands = hands.map((hand) => ({
        ...hand,
        pinchMid: {
          x: hand.pinchMid.x * rect.width,
          y: hand.pinchMid.y * rect.height,
        },
        thumbTip: {
          x: hand.thumbTip.x * rect.width,
          y: hand.thumbTip.y * rect.height,
        },
        indexTip: {
          x: hand.indexTip.x * rect.width,
          y: hand.indexTip.y * rect.height,
        },
      }));

      pixelHands.forEach((hand) => {
        drawPinchConnector(
          ctx,
          hand.thumbTip.x,
          hand.thumbTip.y,
          hand.indexTip.x,
          hand.indexTip.y,
          hand.pinch,
        );
      });

      const bouquetBaseX = rect.width * 0.39;
      const bouquetBaseY = rect.height * 0.82;

      if (pixelHands.length >= 1) {
        drawBouquet(
          ctx,
          bouquetBaseX,
          bouquetBaseY,
          easedRef.current.grow,
          easedRef.current.bloom,
          MAIN_BRANCHES,
          time,
        );
      }

      if (showDebug && pixelHands.length > 0) {
        ctx.save();
        ctx.font = '600 28px Georgia, serif';
        ctx.fillStyle = 'rgba(198, 98, 255, 0.92)';
        ctx.shadowColor = 'rgba(198, 98, 255, 0.28)';
        ctx.shadowBlur = 16;
        const growAnchor = pixelHands[0].pinchMid;
        ctx.fillText(
          `Grow: ${easedRef.current.grow.toFixed(2)}`,
          growAnchor.x + 24,
          growAnchor.y - 16,
        );

        const bloomSource = pixelHands[pixelHands.length - 1];
        const bloomAnchor = bloomSource.pinchMid;
        ctx.fillText(
          `Bloom: ${easedRef.current.bloom.toFixed(2)}`,
          bloomAnchor.x + 26,
          bloomAnchor.y + 18,
        );
        ctx.restore();
      }

      if (showFinalMessage) {
        const boxWidth = Math.min(rect.width * 0.62, 520);
        const boxHeight = 108;
        const boxX = rect.width / 2 - boxWidth / 2;
        const boxY = rect.height * 0.74;

        ctx.save();
        ctx.fillStyle = 'rgba(63, 28, 19, 0.42)';
        ctx.strokeStyle = 'rgba(255, 179, 125, 0.24)';
        ctx.lineWidth = 1;
        ctx.shadowColor = 'rgba(255, 137, 61, 0.28)';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 22);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff4eb';
        ctx.textAlign = 'center';
        ctx.font = '600 24px Georgia, serif';
        ctx.fillText(
          'Some people give flowers. I wanted to grow one for you.',
          rect.width / 2,
          boxY + 38,
        );
        ctx.font = '500 22px Georgia, serif';
        ctx.fillText(
          "This flower blooms only when you're here <3",
          rect.width / 2,
          boxY + 74,
        );
        ctx.restore();
      }

      animationRef.current = window.requestAnimationFrame(render);
    };

    animationRef.current = window.requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animationRef.current) {
        window.cancelAnimationFrame(animationRef.current);
      }
    };
  }, [bloom, grow, hands, showDebug, showFinalMessage]);

  return <canvas ref={canvasRef} className="overlay-canvas" />;
}

export default FlowerOverlayCanvas;
