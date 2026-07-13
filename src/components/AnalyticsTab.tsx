import { Transaction, Debtor } from '../types';
import { formatKip } from '../utils';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  Legend, ResponsiveContainer, PieChart, Pie, Cell 
} from 'recharts';
import { TrendingUp, TrendingDown, Users, PieChart as PieIcon, BarChart2 } from 'lucide-react';

interface AnalyticsTabProps {
  transactions: Transaction[];
  debtors: Debtor[];
}

export default function AnalyticsTab({ transactions, debtors }: AnalyticsTabProps) {
  // 1. Prepare monthly comparison data (Current Year)
  const currentYear = new Date().getFullYear().toString();
  const monthsLao = [
    'ມັງກອນ (Jan)', 'ກຸມພາ (Feb)', 'ມີນາ (Mar)', 'ເມສາ (Apr)', 'ພຶດສະພາ (May)', 'ມິຖຸນາ (Jun)',
    'ກໍລະກົດ (Jul)', 'ສິງຫາ (Aug)', 'ກັນຍາ (Sep)', 'ຕຸລາ (Oct)', 'ພະຈິກ (Nov)', 'ທັນວາ (Dec)'
  ];

  const monthlyData = monthsLao.map((monthName, index) => {
    const monthStr = (index + 1).toString().padStart(2, '0');
    const targetMonthPrefix = `${currentYear}-${monthStr}`;

    const monthTxs = transactions.filter((t) => t.date.startsWith(targetMonthPrefix));
    const income = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      name: monthName.split(' ')[0], // short Lao name
      ລາຍຮັບ: income,
      ລາຍຈ່າຍ: expense,
    };
  });

  // 2. Prepare Category breakdown data (Expenses)
  const expenseByCategory: { [key: string]: number } = {};
  const expenseTxs = transactions.filter((t) => t.type === 'expense');
  
  expenseTxs.forEach((t) => {
    expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
  });

  const categoryPieData = Object.keys(expenseByCategory).map((cat) => ({
    name: cat,
    value: expenseByCategory[cat],
  }));

  // Colors for category pie chart
  const COLORS = ['#f43f5e', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#64748b'];

  // Calculate totals
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const profitLoss = totalIncome - totalExpense;

  const totalActiveDebt = debtors.reduce((sum, d) => sum + d.remainingDebt, 0);

  // Custom tooltips for Recharts
  const CustomTooltipKip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 shadow-xl text-xs space-y-1">
          <p className="font-bold border-b border-slate-800 pb-1 mb-1">{label}</p>
          {payload.map((entry: any, i: number) => (
            <p key={i} style={{ color: entry.color || '#38bdf8' }} className="font-medium">
              {entry.name}: {formatKip(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 shadow-xl text-xs">
          <p className="font-bold text-slate-300">{data.name}</p>
          <p className="font-extrabold text-rose-400 mt-0.5">{formatKip(data.value)}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">ລາຍຮັບສະສົມທັງໝົດ</span>
            <span className="text-base font-extrabold text-emerald-600">{formatKip(totalIncome)}</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">ລາຍຈ່າຍສະສົມທັງໝົດ</span>
            <span className="text-base font-extrabold text-rose-600">{formatKip(totalExpense)}</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            profitLoss >= 0 ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-500'
          }`}>
            <BarChart2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">ກຳໄລສະສົມທັງໝົດ</span>
            <span className={`text-base font-extrabold ${profitLoss >= 0 ? 'text-blue-600' : 'text-amber-600'}`}>
              {formatKip(profitLoss)}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">ໜີ້ສິນຕິດຄ້າງສະສົມ</span>
            <span className="text-base font-extrabold text-amber-600">{formatKip(totalActiveDebt)}</span>
          </div>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Income vs Expense Monthly Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">ປຽບທຽບລາຍຮັບ-ລາຍຈ່າຍ</h3>
              <p className="text-[11px] text-slate-400">ສະແດງຂໍ້ມູນປຽບທຽບລາຍເດືອນຕະຫຼອດປີ {Number(currentYear) + 543}</p>
            </div>
            <BarChart2 className="w-4 h-4 text-slate-400" />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  tickLine={false} 
                  axisLine={false}
                  tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'medium' }}
                />
                <YAxis 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => `${(val / 1000000).toFixed(0)}M`}
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                />
                <Tooltip content={<CustomTooltipKip />} cursor={{ fill: '#f8fafc' }} />
                <Legend 
                  verticalAlign="top" 
                  height={36} 
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: '11px', fontWeight: 'bold', color: '#64748b' }}
                />
                <Bar dataKey="ລາຍຮັບ" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={30} />
                <Bar dataKey="ລາຍຈ່າຍ" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Expense Breakdown Pie Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">ໝວດໝູ່ລາຍຈ່າຍສູງສຸດ</h3>
              <p className="text-[11px] text-slate-400">ວິເຄາະລາຍຈ່າຍທີ່ຈ່າຍອອກຫຼາຍທີ່ສຸດ</p>
            </div>
            <PieIcon className="w-4 h-4 text-slate-400" />
          </div>

          {categoryPieData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-300 text-xs font-semibold">
              <PieIcon className="w-8 h-8 text-slate-200 mb-2" />
              <span>ຍັງບໍ່ມີຂໍ້ມູນລາຍຈ່າຍເພື່ອວິເຄາະ</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-44 w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categoryPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                
                {/* Center visual label */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">ລາຍຈ່າຍລວມ</span>
                  <span className="text-xs font-black text-slate-700 mt-0.5">
                    {formatKip(totalExpense).split(' ')[0]}
                  </span>
                </div>
              </div>

              {/* Pie Legends list with values */}
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {categoryPieData.map((data, index) => (
                  <div key={data.name} className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                    <div className="flex items-center gap-2 min-w-0">
                      <div 
                        className="w-2.5 h-2.5 rounded-full shrink-0" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      ></div>
                      <span className="truncate">{data.name}</span>
                    </div>
                    <span className="font-bold text-slate-700 shrink-0">{formatKip(data.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
