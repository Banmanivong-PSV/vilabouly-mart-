import { Transaction, Debtor } from '../types';
import { formatKip } from '../utils';
import { TrendingUp, TrendingDown, Wallet, Users, Calendar, ArrowRight } from 'lucide-react';

interface DashboardStatsProps {
  transactions: Transaction[];
  debtors: Debtor[];
  filterType: 'daily' | 'monthly' | 'yearly';
  setFilterType: (type: 'daily' | 'monthly' | 'yearly') => void;
  filterDate: string; // YYYY-MM-DD, YYYY-MM, or YYYY
  setFilterDate: (date: string) => void;
}

export default function DashboardStats({
  transactions,
  debtors,
  filterType,
  setFilterType,
  filterDate,
  setFilterDate,
}: DashboardStatsProps) {
  
  // Calculate current date info
  const today = new Date().toISOString().split('T')[0];
  const thisMonth = today.substring(0, 7);
  const thisYear = today.substring(0, 4);

  // When filter type changes, set default date
  const handleFilterTypeChange = (type: 'daily' | 'monthly' | 'yearly') => {
    setFilterType(type);
    if (type === 'daily') {
      setFilterDate(today);
    } else if (type === 'monthly') {
      setFilterDate(thisMonth);
    } else {
      setFilterDate(thisYear);
    }
  };

  // Filter transactions based on type and selected date
  const filteredTransactions = transactions.filter((t) => {
    if (filterType === 'daily') {
      return t.date === filterDate;
    } else if (filterType === 'monthly') {
      return t.date.substring(0, 7) === filterDate;
    } else {
      return t.date.substring(0, 4) === filterDate;
    }
  });

  // Calculate totals
  const income = filteredTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = filteredTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netProfit = income - expense;

  // Active debtors (Total remaining debt across ALL debtors) - persistent and doesn't filter out by date
  // since debt is an ongoing balance sheet item. However, we can highlight it.
  const totalActiveDebt = debtors.reduce((sum, d) => sum + d.remainingDebt, 0);
  const totalDebtorsCount = debtors.filter(d => d.remainingDebt > 0).length;

  return (
    <div className="space-y-6 font-sans">
      {/* Filter Section */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">ສະຫຼຸບຜົນງານຮ້ານ</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ຕິດຕາມສະຖານະລາຍຮັບ, ລາຍຈ່າຍ ແລະ ໜີ້ສິນຂອງຮ້ານ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Daily / Monthly / Yearly Selector */}
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1">
            <button
              onClick={() => handleFilterTypeChange('daily')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filterType === 'daily'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              ລາຍວັນ
            </button>
            <button
              onClick={() => handleFilterTypeChange('monthly')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filterType === 'monthly'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              ລາຍເດືອນ
            </button>
            <button
              onClick={() => handleFilterTypeChange('yearly')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filterType === 'yearly'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              ລາຍປີ
            </button>
          </div>

          {/* Date Picker Input */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs text-slate-700">
            <Calendar className="w-4 h-4 text-slate-400" />
            {filterType === 'daily' && (
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="bg-transparent border-none outline-none focus:ring-0 text-xs font-medium text-slate-700 cursor-pointer"
              />
            )}
            {filterType === 'monthly' && (
              <input
                type="month"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="bg-transparent border-none outline-none focus:ring-0 text-xs font-medium text-slate-700 cursor-pointer"
              />
            )}
            {filterType === 'yearly' && (
              <select
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="bg-transparent border-none outline-none focus:ring-0 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {[2024, 2025, 2026, 2027, 2028].map((y) => (
                  <option key={y} value={y.toString()}>
                    ປີ {y + 543} (ພ.ສ)
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Income */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">ລາຍຮັບທັງໝົດ</p>
            <h3 className="text-xl font-bold text-emerald-600 tracking-tight">
              {formatKip(income)}
            </h3>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              ສະຫຼຸບແບບ {filterType === 'daily' ? 'ລາຍວັນ' : filterType === 'monthly' ? 'ລາຍເດືອນ' : 'ລາຍປີ'}
            </span>
          </div>
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Expense */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">ລາຍຈ່າຍທັງໝົດ</p>
            <h3 className="text-xl font-bold text-rose-600 tracking-tight">
              {formatKip(expense)}
            </h3>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              ສະຫຼຸບແບບ {filterType === 'daily' ? 'ລາຍວັນ' : filterType === 'monthly' ? 'ລາຍເດືອນ' : 'ລາຍປີ'}
            </span>
          </div>
          <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
            <TrendingDown className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Net Cash / Profit */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">ຍອດເຫຼືອ / ກຳໄລ</p>
            <h3 className={`text-xl font-bold tracking-tight ${netProfit >= 0 ? 'text-blue-600' : 'text-amber-600'}`}>
              {formatKip(netProfit)}
            </h3>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              {netProfit >= 0 ? 'ກຳໄລເປັນບວກ' : 'ຕິດລົບ/ຂາດທຶນ'}
            </span>
          </div>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${netProfit >= 0 ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600'}`}>
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Debtor Total */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">ຍອດໜີ້ຕິດຄ້າງທັງໝົດ</p>
            <h3 className="text-xl font-bold text-amber-600 tracking-tight">
              {formatKip(totalActiveDebt)}
            </h3>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              {totalDebtorsCount} ຄົນທີ່ຕິດໜີ້ຮ້ານ
            </span>
          </div>
          <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>
    </div>
  );
}
