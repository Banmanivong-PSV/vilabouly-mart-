import { useState, useEffect } from 'react';
import { 
  collection, query, where, onSnapshot, addDoc, 
  doc, deleteDoc, updateDoc, writeBatch 
} from 'firebase/firestore';
import { db, auth, signOut, OperationType, handleFirestoreError, setAccessToken } from './firebase';
import { Transaction, Debtor, DebtRecord } from './types';
import { formatKip, cleanFirestoreData } from './utils';
import Login from './components/Login';
import DashboardStats from './components/DashboardStats';
import TransactionTab from './components/TransactionTab';
import DebtorTab from './components/DebtorTab';
import AnalyticsTab from './components/AnalyticsTab';
import { 
  Store, LogOut, BarChart2, DollarSign, Users, 
  TrendingUp, Sparkles, User, HelpCircle, ArrowUpRight 
} from 'lucide-react';

export default function App() {
  // Authentication State
  const [user, setUser] = useState<{ uid: string; displayName: string; email: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Active Tab: 'dashboard' | 'transactions' | 'debtors' | 'analytics'
  const [activeTab, setActiveTab] = useState<'dashboard' | 'transactions' | 'debtors' | 'analytics'>('dashboard');

  // Firestore Synchronized State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debtors, setDebtors] = useState<Debtor[]>([]);
  const [dbLoading, setDbLoading] = useState(false);

  // Global Dashboard Filter State (shared with stats and quick widgets)
  const [filterType, setFilterType] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [filterDate, setFilterDate] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    return today.substring(0, 7); // Default to current month YYYY-MM
  });

  // Listen for Firebase Auth State Changes
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'ຜູ້ໃຊ້ Google',
          email: firebaseUser.email || '',
        });
        // Clear local storage guest values if we are logging in via Google
        localStorage.removeItem('guestUser');
      } else {
        // Check if there is a guest session stored in local storage
        const savedGuest = localStorage.getItem('guestUser');
        if (savedGuest) {
          setUser(JSON.parse(savedGuest));
        } else {
          setUser(null);
        }
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Sync with Firestore real-time when user login status changes
  useEffect(() => {
    if (!user) {
      setTransactions([]);
      setDebtors([]);
      return;
    }

    setDbLoading(true);

    const isGuest = user.uid.startsWith('guest_');

    // 1. Sync Transactions
    const txQuery = isGuest
      ? query(collection(db, 'transactions'), where('userId', '==', user.uid))
      : query(collection(db, 'transactions'));

    const unsubTx = onSnapshot(txQuery, (snapshot) => {
      const txList: Transaction[] = [];
      snapshot.forEach((docSnapshot) => {
        const data = docSnapshot.data();
        txList.push({
          id: docSnapshot.id,
          type: data.type,
          amount: data.amount,
          category: data.category,
          description: data.description || '',
          date: data.date,
          imageUrl: data.imageUrl || '',
          userId: data.userId,
          userName: data.userName || '',
          createdAt: data.createdAt || '',
        });
      });

      // Sort client-side by date (newest first) and then createdAt
      txList.sort((a, b) => {
        const dateCompare = b.date.localeCompare(a.date);
        if (dateCompare !== 0) return dateCompare;
        return b.createdAt.localeCompare(a.createdAt);
      });

      setTransactions(txList);
      setDbLoading(false);
    }, (error) => {
      setDbLoading(false);
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    });

    // 2. Sync Debtors
    const debtorQuery = isGuest
      ? query(collection(db, 'debtors'), where('userId', '==', user.uid))
      : query(collection(db, 'debtors'));

    const unsubDebtors = onSnapshot(debtorQuery, (snapshot) => {
      const debtorList: Debtor[] = [];
      snapshot.forEach((docSnapshot) => {
        const data = docSnapshot.data();
        debtorList.push({
          id: docSnapshot.id,
          name: data.name,
          phone: data.phone || '',
          totalDebt: data.totalDebt || 0,
          remainingDebt: data.remainingDebt || 0,
          status: data.status || 'unpaid',
          createdAt: data.createdAt || '',
          userId: data.userId,
          history: data.history || [],
        });
      });

      // Sort client-side by name or newest
      debtorList.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      setDebtors(debtorList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'debtors');
    });

    return () => {
      unsubTx();
      unsubDebtors();
    };
  }, [user]);

  // Handle Sign Out (support Google and Guest)
  const handleSignOut = () => {
    setShowLogoutConfirm(true);
  };

  const executeSignOut = async () => {
    try {
      await signOut(auth);
      setAccessToken(null);
    } catch (err) {
      console.error("Firebase Signout failed:", err);
    }
    localStorage.removeItem('guestUser');
    setUser(null);
    setActiveTab('dashboard');
    setShowLogoutConfirm(false);
  };

  // Handle Guest Login
  const handleGuestLogin = (guestName: string, guestEmail: string) => {
    const guestData = {
      uid: `guest_${guestEmail.replace(/[^a-zA-Z0-9]/g, '')}`,
      displayName: guestName,
      email: guestEmail,
    };
    localStorage.setItem('guestUser', JSON.stringify(guestData));
    setUser(guestData);
  };

  // Database Action: ADD TRANSACTION
  const handleAddTransaction = async (txData: Omit<Transaction, 'id' | 'createdAt'>) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'transactions'), cleanFirestoreData({
        ...txData,
        userId: user.uid,
        userName: user.displayName,
        createdAt: new Date().toISOString(),
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'transactions');
    }
  };

  // Database Action: DELETE TRANSACTION
  const handleDeleteTransaction = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `transactions/${id}`);
    }
  };

  // Database Action: ADD DEBTOR
  const handleAddDebtor = async (
    debtorData: Omit<Debtor, 'id' | 'createdAt' | 'remainingDebt' | 'status' | 'history'> & {
      initialDebt: number;
      initialDesc: string;
      initialDate: string;
      initialImage?: string;
    }
  ) => {
    if (!user) return;
    try {
      const { initialDebt, initialDesc, initialDate, initialImage, ...cleanData } = debtorData;

      // Create debtor record with initial history
      const initialRecord: DebtRecord = {
        id: `${Date.now()}_init`,
        type: 'borrow',
        amount: initialDebt,
        date: initialDate,
        description: initialDesc || 'ຕິດໜີ້ທຳອິດ',
        imageUrl: initialImage || undefined,
        createdBy: user.displayName,
      };

      const debtorDocRef = await addDoc(collection(db, 'debtors'), cleanFirestoreData({
        ...cleanData,
        totalDebt: initialDebt,
        remainingDebt: initialDebt,
        status: initialDebt === 0 ? 'paid' : 'unpaid',
        userId: user.uid,
        userName: user.displayName,
        createdAt: new Date().toISOString(),
        history: [initialRecord],
      }));

      // Also create a transaction in the Income/Expense collection as an 'expense' (shop gave goods/debt)
      // or record as transaction if desired. For now, let's keep the balance sheet item separate
      // but let's give the user the choice. Usually, titting debt doesn't hit cash income immediately,
      // but it's recorded beautifully.
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'debtors');
    }
  };

  // Database Action: ADD DEBT RECORD (Borrow or Pay)
  const handleAddDebtRecord = async (debtorId: string, record: Omit<DebtRecord, 'id'>) => {
    const debtor = debtors.find((d) => d.id === debtorId);
    if (!debtor || !user) return;

    try {
      const newRecord: DebtRecord = {
        ...record,
        id: Date.now().toString(),
        createdBy: user.displayName,
      };

      const newHistory = [newRecord, ...debtor.history];
      
      let newRemainingDebt = debtor.remainingDebt;
      let newTotalDebt = debtor.totalDebt;

      if (record.type === 'borrow') {
        newRemainingDebt += record.amount;
        newTotalDebt += record.amount;
      } else {
        newRemainingDebt -= record.amount;
      }

      // Safeguard negative debt
      if (newRemainingDebt < 0) newRemainingDebt = 0;

      // Update status
      let newStatus: 'unpaid' | 'partially_paid' | 'paid' = 'unpaid';
      if (newRemainingDebt === 0) {
        newStatus = 'paid';
      } else if (newRemainingDebt < newTotalDebt) {
        newStatus = 'partially_paid';
      }

      const debtorDocRef = doc(db, 'debtors', debtorId);
      await updateDoc(debtorDocRef, cleanFirestoreData({
        totalDebt: newTotalDebt,
        remainingDebt: newRemainingDebt,
        status: newStatus,
        history: newHistory,
      }));

      // If user paid back (Pay / ຊຳລະໜີ້), this is recorded as a CASH INCOME (ລາຍຮັບ) into our transactions automatically!
      // This is a brilliant full-stack workflow! When they pay back, cash enters the store.
      if (record.type === 'pay') {
        await addDoc(collection(db, 'transactions'), cleanFirestoreData({
          type: 'income',
          amount: record.amount,
          category: 'ຂາຍສິນຄ້າທົ່ວໄປ',
          description: `ຊຳລະໜີ້ຈາກ: ${debtor.name} (${record.description || 'ຈ່າຍໜີ້'})`,
          date: record.date,
          imageUrl: record.imageUrl || undefined,
          userId: user.uid,
          userName: user.displayName,
          createdAt: new Date().toISOString(),
        }));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `debtors/${debtorId}`);
    }
  };

  // Database Action: DELETE DEBTOR
  const handleDeleteDebtor = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'debtors', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `debtors/${id}`);
    }
  };

  // Render Auth Loader
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center font-sans">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-semibold text-slate-500 mt-4">ກຳລັງໂຫຼດຂໍ້ມູນລະບົບ...</p>
      </div>
    );
  }

  // Render Login Screen if not authenticated
  if (!user) {
    return <Login onGuestLogin={handleGuestLogin} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row font-sans">
      
      {/* Sidebar Navigation (Large Screens) / Bottom Nav (Mobile) */}
      <aside className="w-full lg:w-72 bg-slate-900 text-slate-300 flex flex-col shrink-0 lg:sticky lg:top-0 lg:h-screen z-30">
        {/* Brand Banner */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between lg:justify-start gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-black text-white tracking-wide">ວິລະບູລີ ມາດ</h1>
              <span className="text-[10px] text-emerald-400 font-bold block mt-0.5">Vilabouly Mart</span>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg transition hover:bg-slate-800 cursor-pointer"
            title="ອອກຈາກລະບົບ"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>

        {/* User Card */}
        <div className="px-6 py-4 border-b border-slate-800/60 hidden lg:flex items-center gap-3 bg-slate-950/20">
          <div className="w-9 h-9 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-sm shrink-0">
            {user.displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">{user.displayName}</p>
            <span className="text-[9px] text-slate-400 block truncate">{user.email}</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="p-4 flex-1 space-y-1 hidden lg:block">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign className="w-4 h-4 shrink-0" />
            <span>ສະຫຼຸບ & ຄວບຄຸມ</span>
          </button>

          <button
            onClick={() => setActiveTab('transactions')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'transactions'
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>ລາຍຮັບ - ລາຍຈ່າຍ</span>
          </button>

          <button
            onClick={() => setActiveTab('debtors')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'debtors'
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>ຄົນຕິດໜີ້</span>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart2 className="w-4 h-4 shrink-0" />
            <span>ກຣາຟວິເຄາະ</span>
          </button>
        </nav>

        {/* Footer Actions / Info */}
        <div className="p-4 border-t border-slate-800 hidden lg:block">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded-xl transition text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>ອອກຈາກລະບົບ</span>
          </button>
        </div>
      </aside>

      {/* Main Panel Content Area */}
      <main className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        
        {/* Header (Lg screens only has titles/filters) */}
        <header className="bg-white px-6 py-4 border-b border-slate-100 hidden lg:flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {activeTab === 'dashboard' && 'Dashboard ສະຫຼຸບຜົນງານ'}
              {activeTab === 'transactions' && 'ລາຍການທຸລະກຳລາຍຮັບ-ລາຍຈ່າຍ'}
              {activeTab === 'debtors' && 'ຈັດການຂໍ້ມູນຄົນຕິດໜີ້'}
              {activeTab === 'analytics' && 'ວິເຄາະຂໍ້ມູນ ແລະ ກຣາຟ'}
            </h2>
            <span className="text-[10px] text-slate-400">
              {user.email.startsWith('guest_') ? 'ໃຊ້ງານໃນໂໝດທົດລອງ' : 'ລະບົບເຊື່ອມຕໍ່ກັບ Cloud (Firebase)'}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold text-slate-600">
            <span className="bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              ເຊື່ອມຕໍ່ແລ້ວ
            </span>
          </div>
        </header>

        {/* Dynamic Inner Tab Router */}
        <div className="p-4 md:p-6 flex-1 space-y-6">
          {dbLoading && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 p-3.5 rounded-xl text-emerald-800 text-xs font-semibold">
              <span className="w-4 h-4 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin"></span>
              <span>ກຳລັງຊິງຄ໌ຂໍ້ມູນຫຼ້າສຸດຈາກ Cloud...</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Stats overview dashboard with dynamic filter state shared directly */}
              <DashboardStats
                transactions={transactions}
                debtors={debtors}
                filterType={filterType}
                setFilterType={setFilterType}
                filterDate={filterDate}
                setFilterDate={setFilterDate}
              />

              {/* Grid with quick-glance modules */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Module 1: Recent Transactions */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-800">ລາຍການຫຼ້າສຸດ</h3>
                    <button 
                      onClick={() => setActiveTab('transactions')}
                      className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    >
                      ເບິ່ງທັງໝົດ
                    </button>
                  </div>

                  <div className="divide-y divide-slate-50">
                    {transactions.slice(0, 5).map((t) => (
                      <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold text-slate-700">{t.description || t.category}</p>
                          <span className="text-[10px] text-slate-400">{t.category}</span>
                        </div>
                        <span className={`font-bold ${t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {t.type === 'income' ? '+' : '-'} {formatKip(t.amount)}
                        </span>
                      </div>
                    ))}
                    {transactions.length === 0 && (
                      <p className="text-xs text-slate-400 text-center py-6">ບໍ່ມີຂໍ້ມູນທຸລະກຳ</p>
                    )}
                  </div>
                </div>

                {/* Module 2: Quick Debtors overview */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-800">ຄົນຕິດໜີ້ສູງສຸດ</h3>
                    <button 
                      onClick={() => setActiveTab('debtors')}
                      className="text-[10px] font-bold text-amber-500 hover:text-amber-600 cursor-pointer"
                    >
                      ເບິ່ງທັງໝົດ
                    </button>
                  </div>

                  <div className="divide-y divide-slate-50">
                    {debtors
                      .filter((d) => d.remainingDebt > 0)
                      .slice(0, 5)
                      .map((d) => (
                        <div key={d.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-slate-700">{d.name}</p>
                            <span className="text-[10px] text-slate-400">{d.phone || 'ບໍ່ມີເບີໂທ'}</span>
                          </div>
                          <span className="font-bold text-amber-600">{formatKip(d.remainingDebt)}</span>
                        </div>
                      ))}
                    {debtors.filter((d) => d.remainingDebt > 0).length === 0 && (
                      <p className="text-xs text-slate-400 text-center py-6">ບໍ່ມີຄົນຕິດໜີ້ຄ້າງຊຳລະ</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'transactions' && (
            <TransactionTab
              transactions={transactions}
              onAddTransaction={handleAddTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              userName={user.displayName}
            />
          )}

          {activeTab === 'debtors' && (
            <DebtorTab
              debtors={debtors}
              onAddDebtor={handleAddDebtor}
              onAddDebtRecord={handleAddDebtRecord}
              onDeleteDebtor={handleDeleteDebtor}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab transactions={transactions} debtors={debtors} />
          )}
        </div>
      </main>

      {/* Mobile Tab-Bar Navigation (Fixed bottom) */}
      <footer className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 flex justify-around items-center py-2.5 px-3 lg:hidden z-40">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-1 cursor-pointer transition ${
            activeTab === 'dashboard' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <DollarSign className="w-5 h-5" />
          <span className="text-[9px] font-bold">ສະຫຼຸບຜົນ</span>
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`flex flex-col items-center gap-1 cursor-pointer transition ${
            activeTab === 'transactions' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span className="text-[9px] font-bold">ລາຍຮັບ-ຈ່າຍ</span>
        </button>

        <button
          onClick={() => setActiveTab('debtors')}
          className={`flex flex-col items-center gap-1 cursor-pointer transition ${
            activeTab === 'debtors' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[9px] font-bold">ຕິດໜີ້</span>
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex flex-col items-center gap-1 cursor-pointer transition ${
            activeTab === 'analytics' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BarChart2 className="w-5 h-5" />
          <span className="text-[9px] font-bold">ວິເຄາະ</span>
        </button>
      </footer>

      {/* Custom Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 mx-auto">
              <LogOut className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-extrabold text-slate-800">
                ຕ້ອງການອອກຈາກລະບົບແທ້ບໍ?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການອອກຈາກລະບົບ? ຂໍ້ມູນທັງໝົດຈະຖືກຮັກສາໄວ້ຢ່າງປອດໄພເທິງລະບົບ Cloud.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                onClick={executeSignOut}
                className="py-2.5 px-4 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-rose-500/10 cursor-pointer"
              >
                ອອກຈາກລະບົບ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
