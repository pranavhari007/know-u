import Card from './Card';
import Badge from './Badge';

export function ScoreTrendChart({ data = [] }) {
  if (!data.length) return null;

  const width = 520;
  const height = 180;
  const padX = 36;
  const padY = 20;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const toCoords = (key) =>
    data.map((d, idx) => {
      const x = padX + (idx / Math.max(data.length - 1, 1)) * usableW;
      const y = padY + usableH - (Math.min(Math.max(d[key], 0), 100) / 100) * usableH;
      return { x, y, val: d[key], label: d.label };
    });

  const scorePts = toCoords('score');
  const accPts = toCoords('accuracy');
  const toPath = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Score Progression & Accuracy Trend</h3>
          <p className="text-xs text-slate-500">Percentage score vs. answer accuracy across recent mocks</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Score %
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600" /> Accuracy %
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full min-w-[360px] h-52">
          {[25, 50, 75, 100].map((tick) => {
            const y = padY + usableH - (tick / 100) * usableH;
            return (
              <g key={tick}>
                <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                <text x={6} y={y + 4} fontSize="10" fill="#64748b">
                  {tick}%
                </text>
              </g>
            );
          })}

          <path d={toPath(accPts)} fill="none" stroke="#0d9488" strokeWidth="2.5" strokeLinecap="round" />
          <path d={toPath(scorePts)} fill="none" stroke="#1d4ed8" strokeWidth="2.5" strokeLinecap="round" />

          {scorePts.map((p) => (
            <g key={`s-${p.label}`}>
              <circle cx={p.x} cy={p.y} r="4" fill="#1d4ed8" stroke="#ffffff" strokeWidth="1.5" />
              <text x={p.x} y={height + 12} textAnchor="middle" fontSize="10" fill="#475569">
                {p.label}
              </text>
            </g>
          ))}
          {accPts.map((p) => (
            <circle key={`a-${p.label}`} cx={p.x} cy={p.y} r="3.5" fill="#0d9488" stroke="#ffffff" strokeWidth="1.5" />
          ))}
        </svg>
      </div>
    </Card>
  );
}

export function TopicAccuracyBars({ items = [] }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Topic-Wise Performance</h3>
          <p className="text-xs text-slate-500">Accuracy and average solve time per topic</p>
        </div>
      </div>

      <div className="space-y-3.5">
        {items.map((item) => {
          const barColor =
            item.accuracy >= 80 ? 'bg-teal-600' : item.accuracy >= 70 ? 'bg-blue-600' : 'bg-amber-500';
          const tone =
            item.status === 'strong' ? 'teal' : item.status === 'moderate' ? 'blue' : 'amber';

          return (
            <div key={item.topic} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-medium text-slate-800 truncate">{item.topic}</span>
                  <Badge tone={tone}>{item.status}</Badge>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono-metric text-xs text-slate-600">
                  <span>{item.avgSeconds}s/q</span>
                  <span className="font-semibold text-slate-900">{item.accuracy}%</span>
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${item.accuracy}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function DifficultyBreakdownCard({ items = [] }) {
  return (
    <Card>
      <h3 className="text-base font-semibold text-slate-900">Difficulty-Wise Performance</h3>
      <p className="text-xs text-slate-500 mb-4">Accuracy and pacing across question tiers</p>
      <div className="space-y-4">
        {items.map((d) => (
          <div key={d.level} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">{d.level}</span>
              <span className="text-xs font-mono-metric text-slate-600">
                {d.attempted} Qs · {d.avgSeconds}s avg
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    d.level === 'Easy' ? 'bg-teal-600' : d.level === 'Medium' ? 'bg-blue-600' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${d.accuracy}%` }}
                />
              </div>
              <span className="text-xs font-bold font-mono-metric text-slate-900 w-10 text-right">
                {d.accuracy}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
