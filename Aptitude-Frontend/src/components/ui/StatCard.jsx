import Card from './Card';

export default function StatCard({ title, value, subtitle, icon: Icon, trend, tone = 'blue' }) {
  const iconBg = {
    blue: 'bg-blue-50 text-blue-700',
    teal: 'bg-teal-50 text-teal-700',
    indigo: 'bg-indigo-50 text-indigo-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <Card className="flex items-start justify-between gap-4 hover:border-slate-300 transition-colors">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
        <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-metric">{value}</p>
        {(subtitle || trend) && (
          <p className="mt-1.5 text-xs text-slate-500">
            {trend && <span className="font-semibold text-teal-700 mr-1.5">{trend}</span>}
            {subtitle}
          </p>
        )}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-lg shrink-0 ${iconBg[tone] || iconBg.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </Card>
  );
}
