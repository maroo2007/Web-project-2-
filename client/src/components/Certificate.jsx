import { useEffect, useRef } from 'react';
import { Download } from 'lucide-react';

// Draws the completion certificate on a canvas so it can be saved as a PNG.
export function Certificate({ name, quest, museum, points }) {
  const ref = useRef(null);

  useEffect(() => {
    const c = ref.current;
    const x = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    x.fillStyle = '#081633';
    x.fillRect(0, 0, W, H);
    // gold stars of a tomb ceiling
    x.fillStyle = 'rgba(227,184,92,0.35)';
    for (let i = 0; i < 70; i++) {
      const sx = (i * 137.5) % W;
      const sy = (i * 71.3) % H;
      star(x, sx, sy, 3.2);
    }
    x.strokeStyle = '#e3b85c';
    x.lineWidth = 3;
    x.strokeRect(24, 24, W - 48, H - 48);
    x.lineWidth = 1;
    x.strokeRect(34, 34, W - 68, H - 68);
    x.textAlign = 'center';
    x.fillStyle = '#e3b85c';
    x.font = '800 30px "Bricolage Grotesque", sans-serif';
    x.fillText('MuseQuest', W / 2, 96);
    x.fillStyle = '#c4cde3';
    x.font = '20px "Atkinson Hyperlegible Next", sans-serif';
    x.fillText('This certifies that', W / 2, 160);
    x.fillStyle = '#f6eedc';
    x.font = '800 46px "Bricolage Grotesque", sans-serif';
    x.fillText(name, W / 2, 222);
    x.fillStyle = '#c4cde3';
    x.font = '20px "Atkinson Hyperlegible Next", sans-serif';
    x.fillText('completed the trail', W / 2, 270);
    x.fillStyle = '#f3d58b';
    x.font = '700 30px "Bricolage Grotesque", sans-serif';
    x.fillText(quest, W / 2, 316);
    x.fillStyle = '#c4cde3';
    x.font = '18px "Atkinson Hyperlegible Next", sans-serif';
    x.fillText(`${museum} · ${points.toLocaleString()} points · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, 366);
  }, [name, quest, museum, points]);

  function download() {
    const a = document.createElement('a');
    a.download = `musequest-${quest.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.href = ref.current.toDataURL('image/png');
    a.click();
  }

  return (
    <div className="certificate">
      <canvas ref={ref} width={800} height={440} role="img" aria-label={`Certificate: ${name} completed ${quest} at ${museum} with ${points} points`} />
      <button type="button" className="btn btn-primary" onClick={download}>
        <Download aria-hidden="true" /> Download certificate
      </button>
    </div>
  );
}

function star(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.4 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}
