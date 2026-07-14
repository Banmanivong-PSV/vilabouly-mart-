import React, { useState, useRef } from 'react';
import { Transaction, INCOME_CATEGORIES, EXPENSE_CATEGORIES } from '../types';
import { formatKip, formatLaoDate, compressAndConvertToBase64, sendGmailPin } from '../utils';
import { auth, googleGmailProvider, signInWithPopup, getAccessToken, setAccessToken } from '../firebase';
import { GoogleAuthProvider } from 'firebase/auth';
import { 
  Plus, Search, Filter, Image as ImageIcon, X, Trash2, 
  ChevronRight, Calendar, ArrowUpRight, ArrowDownRight, 
  Tag, FileText, User, Eye, Sparkles, UploadCloud 
} from 'lucide-react';

interface TransactionTabProps {
  transactions: Transaction[];
  onAddTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  userName: string;
}

export default function TransactionTab({
  transactions,
  onAddTransaction,
  onDeleteTransaction,
  userName,
}: TransactionTabProps) {
  // States
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'cash' | 'transfer'>('all');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [deletePin, setDeletePin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [expectedPin, setExpectedPin] = useState<string>('');
  const [emailSending, setEmailSending] = useState(false);
  const [emailSentTo, setEmailSentTo] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Form States
  const [formType, setFormType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer'>('cash');
  const [bankName, setBankName] = useState('BCEL One');
  const [customBank, setCustomBank] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [isCompilingImage, setIsCompilingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Set category when form type changes
  const handleFormTypeChange = (type: 'income' | 'expense') => {
    setFormType(type);
    setCustomCategory('');
    if (type === 'income') {
      setCategory(INCOME_CATEGORIES[0]);
    } else {
      setCategory(EXPENSE_CATEGORIES[0]);
    }
  };

  // Image Upload handler
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompilingImage(true);
    try {
      const compressed = await compressAndConvertToBase64(file);
      setBase64Image(compressed);
    } catch (err) {
      console.error("Image compression error:", err);
      setErrorMsg("ບໍ່ສາມາດແປງໄຟລ໌ຮູບພາບໄດ້, ກະລຸນາລອງໃໝ່");
    } finally {
      setIsCompilingImage(false);
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    setIsCompilingImage(true);
    try {
      const compressed = await compressAndConvertToBase64(file);
      setBase64Image(compressed);
    } catch (err) {
      console.error("Image compression error:", err);
      setErrorMsg("ບໍ່ສາມາດແປງໄຟລ໌ຮູບພາບໄດ້");
    } finally {
      setIsCompilingImage(false);
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount.replace(/,/g, ''));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("ກະລຸນາໃສ່ຈຳນວນເງິນທີ່ຖືກຕ້ອງ");
      return;
    }

    const finalCategory = (category === 'ລາຍຮັບອື່ນໆ' || category === 'ລາຍຈ່າຍອື່ນໆ') && customCategory.trim()
      ? customCategory.trim()
      : category;

    const finalBankName = paymentMethod === 'transfer'
      ? (bankName === 'ທະນາຄານອື່ນໆ' && customBank.trim() ? customBank.trim() : bankName)
      : undefined;

    setSubmitting(true);
    try {
      await onAddTransaction({
        type: formType,
        amount: parsedAmount,
        category: finalCategory,
        description: description.trim(),
        date,
        imageUrl: base64Image || undefined,
        userId: '', // handled by parent with active auth state
        userName: userName,
        paymentMethod,
        bankName: finalBankName,
      });

      // Reset form
      setAmount('');
      setDescription('');
      setBase64Image(null);
      setCustomCategory('');
      setPaymentMethod('cash');
      setBankName('BCEL One');
      setCustomBank('');
      setDate(new Date().toISOString().split('T')[0]);
      setShowForm(false);
    } catch (err) {
      console.error("Failed to add transaction:", err);
      setErrorMsg("ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກຂໍ້ມູນ");
    } finally {
      setSubmitting(false);
    }
  };

  // Send Pin via Email
  const handleSendPinEmail = async (id: string, pin: string) => {
    setEmailSending(true);
    setEmailError(null);
    try {
      const tx = transactions.find(t => t.id === id);
      const itemName = tx 
        ? `${tx.type === 'income' ? 'ລາຍຮັບ' : 'ລາຍຈ່າຍ'} - ${tx.category} (ຈຳນວນ: ${formatKip(tx.amount)})` 
        : 'ລາຍການທຸລະກຳ';

      const currentUser = auth.currentUser;
      const isGuest = currentUser?.uid?.startsWith('guest_');

      if (!currentUser || isGuest) {
        setEmailError("ການລຶບຂໍ້ມູນຕ້ອງການລະຫັດ PIN ທາງອີເມວ Admin, ກະລຸນາເຂົ້າສູ່ລະບົບດ້ວຍ Google.");
        setEmailSending(false);
        return;
      }

      const token = await getAccessToken();
      if (!token) {
        setEmailError("ບໍ່ພົບສິດການໃຊ້ງານ Gmail. ກະລຸນາຄລິກ 'ເຊື່ອມຕໍ່ Gmail' ເພື່ອຂໍສິດສົ່ງອີເມວ.");
        setEmailSending(false);
        return;
      }

      const adminEmail = currentUser.email || 'banmanivon24@gmail.com';
      await sendGmailPin(adminEmail, pin, itemName, token);
      setEmailSentTo(adminEmail);
    } catch (err: any) {
      console.error("Failed to send PIN email:", err);
      setEmailError("ເກີດຂໍ້ຜິດພາດໃນການສົ່ງອີເມວ: " + (err.message || String(err)));
    } finally {
      setEmailSending(false);
    }
  };

  const handleConnectGmail = async () => {
    setEmailSending(true);
    setEmailError(null);
    try {
      const result = await signInWithPopup(auth, googleGmailProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setAccessToken(credential.accessToken);
        if (deleteTxId && expectedPin) {
          const tx = transactions.find(t => t.id === deleteTxId);
          const itemName = tx 
            ? `${tx.type === 'income' ? 'ລາຍຮັບ' : 'ລາຍຈ່າຍ'} - ${tx.category} (ຈຳນວນ: ${formatKip(tx.amount)})` 
            : 'ລາຍການທຸລະກຳ';
          const adminEmail = auth.currentUser?.email || 'banmanivon24@gmail.com';
          await sendGmailPin(adminEmail, expectedPin, itemName, credential.accessToken);
          setEmailSentTo(adminEmail);
        }
      } else {
        throw new Error("Could not obtain access token");
      }
    } catch (err: any) {
      console.error("Failed to connect Gmail:", err);
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setEmailError("ທ່ານໄດ້ປິດໜ້າຕ່າງປ໊ອບອັບກ່ອນການອະນຸຍາດສິດສຳເລັດ. ກະລຸນາລອງໃໝ່ອີກຄັ້ງ.");
      } else {
        setEmailError("ບໍ່ສາມາດເຊື່ອມຕໍ່ Gmail ໄດ້: " + (err.message || String(err)));
      }
    } finally {
      setEmailSending(false);
    }
  };

  // Delete handler
  const handleDelete = (id: string) => {
    const newPin = Math.floor(1000 + Math.random() * 9000).toString();
    setExpectedPin(newPin);
    setDeleteTxId(id);
    setDeletePin('');
    setPinError(false);
    setEmailSentTo(null);
    setEmailError(null);

    // Automatically trigger sending PIN email if logged in with Google
    const isGuest = auth.currentUser?.uid?.startsWith('guest_');
    if (auth.currentUser && !isGuest) {
      handleSendPinEmail(id, newPin);
    }
  };

  const executeDelete = async () => {
    if (!deleteTxId) return;
    
    const isGuest = auth.currentUser?.uid?.startsWith('guest_');
    const correctPin = isGuest ? '9999' : expectedPin;

    if (deletePin !== correctPin) {
      setPinError(true);
      return;
    }
    try {
      await onDeleteTransaction(deleteTxId);
      setSelectedTx(null);
    } catch (err) {
      console.error("Failed to delete transaction:", err);
      setErrorMsg("ບໍ່ສາມາດລຶບລາຍການໄດ້");
    } finally {
      setDeleteTxId(null);
      setDeletePin('');
      setPinError(false);
    }
  };

  // Filter and search transactions
  const filteredTxs = transactions.filter((t) => {
    const matchesSearch =
      t.description.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === 'all' || t.type === typeFilter;
    const matchesCategory = categoryFilter === 'all' || t.category === categoryFilter;
    const matchesPayment = paymentFilter === 'all' || t.paymentMethod === paymentFilter;

    return matchesSearch && matchesType && matchesCategory && matchesPayment;
  });

  return (
    <div className="space-y-6 font-sans">
      {/* Top action row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">ບັນຊີລາຍຮັບ - ລາຍຈ່າຍ</h2>
          <p className="text-xs text-slate-500">
            ເພີ່ມ ແລະ ຕິດຕາມລາຍການທຸລະກຳການເງິນທັງໝົດຂອງຮ້ານ
          </p>
        </div>

        <button
          onClick={() => setShowForm(true)}
          className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/10 hover:shadow-lg transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>ເພີ່ມລາຍການໃໝ່</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="ຄົ້ນຫາຕາມລາຍລະອຽດ ຫຼື ໝວດໝູ່..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition text-slate-700"
            />
          </div>

          {/* Type Filter */}
          <div className="flex bg-slate-50 border border-slate-200 p-1 rounded-xl">
            {(['all', 'income', 'expense'] as const).map((type) => (
              <button
                key={type}
                onClick={() => {
                  setTypeFilter(type);
                  setCategoryFilter('all');
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  typeFilter === type
                    ? 'bg-white text-slate-800 shadow-sm font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {type === 'all' ? 'ທັງໝົດ' : type === 'income' ? 'ລາຍຮັບ' : 'ລາຍຈ່າຍ'}
              </button>
            ))}
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 outline-none cursor-pointer w-full md:w-48 appearance-none pr-8"
            >
              <option value="all">ໝວດໝູ່ທັງໝົດ</option>
              {typeFilter !== 'expense' &&
                INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              {typeFilter !== 'income' &&
                EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              {/* Dynamic categories from existing transactions that are custom */}
              {Array.from(new Set(transactions
                .filter((t) => (typeFilter === 'all' || t.type === typeFilter))
                .map((t) => t.category)))
                .filter((cat) => !INCOME_CATEGORIES.includes(cat) && !EXPENSE_CATEGORIES.includes(cat))
                .map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} (ອື່ນໆ)
                  </option>
                ))
              }
            </select>
            <div className="absolute right-3 top-3.5 pointer-events-none text-slate-400">
              <Filter className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Payment Method Filter */}
          <div className="relative">
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as any)}
              className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 outline-none cursor-pointer w-full md:w-40 appearance-none pr-8"
            >
              <option value="all">ຊ່ອງທາງທັງໝົດ</option>
              <option value="cash">💵 ເງິນສົດ (Cash)</option>
              <option value="transfer">💳 ເງິນໂອນ (Transfer)</option>
            </select>
            <div className="absolute right-3 top-3.5 pointer-events-none text-slate-400">
              <Filter className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {filteredTxs.length === 0 ? (
          <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
              <FileText className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium">ບໍ່ມີລາຍການທີ່ກົງກັບເງື່ອນໄຂການຄົ້ນຫາ</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTxs.map((tx) => (
              <div
                key={tx.id}
                onClick={() => setSelectedTx(tx)}
                className="p-4 hover:bg-slate-50/70 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Icon depending on type */}
                  <div
                    className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${
                      tx.type === 'income'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {tx.type === 'income' ? (
                      <ArrowUpRight className="w-5 h-5" />
                    ) : (
                      <ArrowDownRight className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 text-sm truncate">
                      {tx.description || tx.category}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 font-medium">
                        {tx.category}
                      </span>
                      {tx.paymentMethod && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          tx.paymentMethod === 'cash' 
                            ? 'bg-amber-50 text-amber-700 border border-amber-100/50' 
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-100/50'
                        }`}>
                          {tx.paymentMethod === 'cash' ? '💵 ເງິນສົດ' : `💳 ໂອນ: ${tx.bankName || 'ທະນາຄານ'}`}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatLaoDate(tx.date)}
                      </span>
                      <span className="text-[10px] text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100/70 flex items-center gap-1">
                        <User className="w-2.5 h-2.5 text-slate-400" />
                        ພະນັກງານ: {tx.userName || 'ລະບົບ'}
                      </span>
                      {tx.imageUrl && (
                        <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                          <ImageIcon className="w-3 h-3" />
                          ມີຮູບແນບ
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-bold tracking-tight ${
                      tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'} {formatKip(tx.amount)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Slide-over or Modal for ADDING TRANSACTION */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex justify-end z-50 animate-fade-in">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-slide-left overflow-y-auto">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-800">ເພີ່ມລາຍການໃໝ່</h3>
                <p className="text-xs text-slate-500">ປ້ອນລາຍລະອຽດການເງິນ ແລະ ແນບຫຼັກຖານ</p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-5 flex-1">
              {/* Type selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  ປະເພດທຸລະກຳ
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleFormTypeChange('income')}
                    className={`py-3 px-4 rounded-xl font-bold text-sm transition border flex items-center justify-center gap-2 cursor-pointer ${
                      formType === 'income'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700 ring-2 ring-emerald-500/10'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>ລາຍຮັບ (Income)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFormTypeChange('expense')}
                    className={`py-3 px-4 rounded-xl font-bold text-sm transition border flex items-center justify-center gap-2 cursor-pointer ${
                      formType === 'expense'
                        ? 'bg-rose-50 border-rose-300 text-rose-700 ring-2 ring-rose-500/10'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowDownRight className="w-4 h-4" />
                    <span>ລາຍຈ່າຍ (Expense)</span>
                  </button>
                </div>
              </div>

              {/* Amount input */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  ຈຳນວນເງິນ (ກີບ) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={amount}
                    onChange={(e) => {
                      // Allow only digits
                      const val = e.target.value.replace(/\D/g, '');
                      setAmount(val ? Number(val).toLocaleString('en-US') : '');
                    }}
                    placeholder="0"
                    className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                  <div className="absolute right-4 top-3.5 font-bold text-slate-400 text-sm">
                    ₭
                  </div>
                </div>
              </div>

              {/* Category dropdown */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  ໝວດໝູ່ <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 outline-none cursor-pointer appearance-none"
                  >
                    {formType === 'income'
                      ? INCOME_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))
                      : EXPENSE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                  </select>
                  <div className="absolute right-4 top-4 pointer-events-none text-slate-400">
                    <Tag className="w-4 h-4" />
                  </div>
                </div>

                {/* Custom category input if 'Others' is selected */}
                {(category === 'ລາຍຮັບອື່ນໆ' || category === 'ລາຍຈ່າຍອື່ນໆ') && (
                  <div className="mt-3 animate-fade-in">
                    <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      ລະບຸໝວດໝູ່ທີ່ຕ້ອງການ <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="ພິມໝວດໝູ່ຂອງທ່ານຢູ່ບ່ອນນີ້..."
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                    />
                  </div>
                )}
              </div>

              {/* Payment Method Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  ຊ່ອງທາງການຊຳລະ / ຈ່າຍດ້ວຍ <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('cash');
                    }}
                    className={`py-3 px-4 rounded-xl font-bold text-sm transition border flex items-center justify-center gap-2 cursor-pointer ${
                      paymentMethod === 'cash'
                        ? 'bg-amber-50 border-amber-300 text-amber-700 ring-2 ring-amber-500/10'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <span>💵 ເງິນສົດ (Cash)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('transfer');
                    }}
                    className={`py-3 px-4 rounded-xl font-bold text-sm transition border flex items-center justify-center gap-2 cursor-pointer ${
                      paymentMethod === 'transfer'
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700 ring-2 ring-indigo-500/10'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <span>💳 ເງິນໂອນ (Transfer)</span>
                  </button>
                </div>

                {/* Bank Name Selector if Transfer is selected */}
                {paymentMethod === 'transfer' && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                        ໂອນຜ່ານທະນາຄານໃດ <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={bankName}
                        onChange={(e) => {
                          setBankName(e.target.value);
                          if (e.target.value !== 'ທະນາຄານອື່ນໆ') {
                            setCustomBank('');
                          }
                        }}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 outline-none cursor-pointer"
                      >
                        <option value="BCEL One">BCEL One (ທ.ການຄ້າຕ່າງປະເທດລາວ)</option>
                        <option value="LDB Bank">LDB Bank (ທ.ພັດທະນາລາວ)</option>
                        <option value="JDB Bank">JDB Bank (ທ.ຮ່ວມພັດທະນາ)</option>
                        <option value="APB Bank">APB Bank (ທ.ສົ່ງເສີມກະສິກຳ)</option>
                        <option value="ທະນາຄານອື່ນໆ">ທະນາຄານອື່ນໆ (Other Bank)</option>
                      </select>
                    </div>

                    {bankName === 'ທະນາຄານອື່ນໆ' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                          ລະບຸຊື່ທະນາຄານ <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="ພິມຊື່ທະນາຄານຢູ່ບ່ອນນີ້..."
                          value={customBank}
                          onChange={(e) => setCustomBank(e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Date selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  ວັນທີ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
                />
              </div>

              {/* Description input */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  ລາຍລະອຽດ/ຄຳອະທິບາຍ <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="ຕົວຢ່າງ: ຂາຍເຄື່ອງດື່ມໃຫ້ລູກຄ້າ, ຊື້ສະບູ່ມາເຕີມສະຕັອກຮ້ານ..."
                  rows={3}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition resize-none"
                />
              </div>

              {/* Image Upload Area */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>ແນບຮູບພາບໃບບິນ / ຫຼັກຖານ</span>
                  <span className="text-[10px] text-slate-400 lowercase normal-case">ຮອງຮັບ JPG, PNG (ຈະຖືກບີບອັດອັດຕະໂນມັດ)</span>
                </label>

                {base64Image ? (
                  <div className="relative border border-slate-200 rounded-xl overflow-hidden group">
                    <img
                      src={base64Image}
                      alt="Receipt attached"
                      className="w-full h-48 object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBase64Image(null)}
                        className="p-2 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition cursor-pointer"
                        title="Remove image"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed border-slate-200 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/20 rounded-xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                      isCompilingImage ? 'opacity-60 cursor-wait' : ''
                    }`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageChange}
                      accept="image/*"
                      className="hidden"
                    />
                    {isCompilingImage ? (
                      <>
                        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-xs text-emerald-600 font-semibold mt-1">ກຳລັງບີບອັດຮູບພາບ...</p>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-8 h-8 text-slate-400 group-hover:text-emerald-500" />
                        <p className="text-xs font-semibold text-slate-600">
                          ລາກ ແລະ ວາງໄຟລ໌ຮູບພາບ ຫຼື <span className="text-emerald-600">ຄລິກເພື່ອອັບໂຫຼດ</span>
                        </p>
                        <p className="text-[10px] text-slate-400">
                          ເໝາະສຳລັບຮູບໃບບິນ ຫຼື ຫຼັກຖານການຊື້ຂາຍ
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-500 hover:bg-slate-50 transition cursor-pointer text-sm"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={submitting || isCompilingImage}
                  className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-xl font-bold shadow-md shadow-emerald-500/15 transition flex items-center justify-center gap-2 cursor-pointer text-sm"
                >
                  {submitting ? (
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>ບັນທຶກລາຍການ</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal to VIEW DETAILED TRANSACTION */}
      {selectedTx && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-100 overflow-hidden flex flex-col animate-scale-up max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <span
                className={`text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider ${
                  selectedTx.type === 'income'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {selectedTx.type === 'income' ? 'ລາຍຮັບ (Income)' : 'ລາຍຈ່າຍ (Expense)'}
              </span>
              <button
                onClick={() => setSelectedTx(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Details Content */}
            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Amount display */}
              <div className="text-center py-4 bg-slate-50 rounded-2xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ຍອດເງິນທຸລະກຳ</p>
                <h4
                  className={`text-3xl font-black mt-1 tracking-tight ${
                    selectedTx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {selectedTx.type === 'income' ? '+' : '-'} {formatKip(selectedTx.amount)}
                </h4>
              </div>

              {/* Data Table */}
              <div className="space-y-3.5">
                <div className="flex items-start gap-3 text-sm">
                  <Tag className="w-4.5 h-4.5 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">ໝວດໝູ່</span>
                    <span className="font-semibold text-slate-800">{selectedTx.category}</span>
                  </div>
                </div>

                {selectedTx.paymentMethod && (
                  <div className="flex items-start gap-3 text-sm">
                    <span className="text-base mt-0.5 shrink-0 select-none">
                      {selectedTx.paymentMethod === 'cash' ? '💵' : '💳'}
                    </span>
                    <div>
                      <span className="text-xs text-slate-400 block font-medium">ຊ່ອງທາງການຊຳລະ / ຈ່າຍດ້ວຍ</span>
                      <span className="font-semibold text-slate-800">
                        {selectedTx.paymentMethod === 'cash' ? 'ເງິນສົດ (Cash)' : `ເງິນໂອນ (${selectedTx.bankName || 'ທະນາຄານ'})`}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3 text-sm">
                  <Calendar className="w-4.5 h-4.5 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">ວັນທີເຮັດທຸລະກຳ</span>
                    <span className="font-semibold text-slate-800">{formatLaoDate(selectedTx.date)}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-sm">
                  <FileText className="w-4.5 h-4.5 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">ລາຍລະອຽດ</span>
                    <p className="font-medium text-slate-700 leading-relaxed break-words whitespace-pre-wrap">
                      {selectedTx.description || 'ບໍ່ມີຄຳອະທິບາຍ'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-sm">
                  <User className="w-4.5 h-4.5 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">ຜູ້ບັນທຶກ</span>
                    <span className="font-semibold text-slate-800">
                      {selectedTx.userName || 'ລະບົບ'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Display Image if exists */}
              {selectedTx.imageUrl && (
                <div className="space-y-1.5 pt-2">
                  <span className="text-xs font-semibold text-slate-400 block uppercase tracking-wider">
                    ຮູບພາບໃບບິນ / ຫຼັກຖານລະອຽດ
                  </span>
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 max-h-80 flex items-center justify-center">
                    <img
                      src={selectedTx.imageUrl}
                      alt="Receipt detail"
                      className="max-h-80 w-full object-contain cursor-zoom-in"
                      onClick={() => {
                        // Open image in a new tab for deep inspection
                        const win = window.open();
                        win?.document.write(`<img src="${selectedTx.imageUrl}" style="max-width:100%; max-height:100vh; display:block; margin:auto;"/>`);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer with actions */}
            <div className="p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
              <button
                onClick={() => handleDelete(selectedTx.id)}
                className="flex items-center gap-1.5 text-rose-600 hover:text-rose-800 font-bold text-xs py-2 px-3.5 hover:bg-rose-50 rounded-lg transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ລຶບລາຍການນີ້</span>
              </button>
              <button
                onClick={() => setSelectedTx(null)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2 px-4 rounded-lg transition cursor-pointer"
              >
                ປິດໜ້າຕ່າງ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Transaction Deletion Confirmation Modal */}
      {deleteTxId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-extrabold text-slate-800">
                ຕ້ອງການລຶບລາຍການນີ້ແທ້ບໍ?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                ການລຶບຂໍ້ມູນຕ້ອງການລະຫັດ PIN ຜູ້ດູແລລະບົບ (Admin PIN) ເພື່ອຄວາມປອດໄພ.
              </p>
            </div>

            {/* Status of Email sending */}
            {emailSending ? (
              <div className="flex flex-col items-center justify-center py-4 space-y-2 bg-slate-50 rounded-xl border border-slate-100">
                <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs text-slate-500 font-medium">ກຳລັງສົ່ງລະຫັດ PIN ໄປທາງອີເມວ Admin...</p>
              </div>
            ) : emailSentTo ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex flex-col gap-1.5 leading-relaxed">
                <div className="flex items-start gap-2">
                  <span className="text-sm">📧</span>
                  <p className="font-bold">ສົ່ງລະຫັດ PIN ສໍາເລັດແລ້ວ!</p>
                </div>
                <p className="text-emerald-700">ລະຫັດ PIN 4 ຫຼັກ ໄດ້ຖືກສົ່ງໄປທາງອີເມວ Admin: <span className="font-bold underline">{emailSentTo}</span> ແລ້ວ. ກະລຸນາກວດສອບກ່ອງຈົດໝາຍຂອງທ່ານ.</p>
                <button 
                  type="button" 
                  onClick={() => handleSendPinEmail(deleteTxId, expectedPin)}
                  className="text-emerald-700 hover:text-emerald-900 underline text-[10px] font-bold text-left self-start mt-1"
                >
                  🔄 ສົ່ງລະຫັດຄືນໃໝ່ (Resend)
                </button>
              </div>
            ) : emailError ? (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex flex-col gap-2 leading-relaxed">
                <div className="flex items-start gap-2">
                  <span className="text-sm">⚠️</span>
                  <p className="font-bold">ບໍ່ສາມາດສົ່ງອີເມວ PIN ໄດ້:</p>
                </div>
                <p className="text-amber-700 text-[11px]">{emailError}</p>
                
                {auth.currentUser && !auth.currentUser.uid.startsWith('guest_') && (
                  <button
                    type="button"
                    onClick={handleConnectGmail}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1.5"
                  >
                    🔐 ເຊື່ອມຕໍ່ Gmail ເພື່ອຮັບລະຫັດ PIN
                  </button>
                )}
              </div>
            ) : auth.currentUser?.uid.startsWith('guest_') ? (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-xs leading-relaxed space-y-1">
                <p className="font-bold">⚠️ ເຂົ້າໃຊ້ງານໃນໂໝດທົດລອງ (Guest)</p>
                <p className="text-[11px]">ລະບົບຈະໃຊ້ລະຫັດ PIN ມາດຕະຖານ: <span className="font-black text-slate-950 bg-slate-200 px-1.5 py-0.5 rounded">9999</span></p>
              </div>
            ) : null}

            {/* PIN Input field */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-500">
                ປ້ອນລະຫັດ Admin PIN <span className="text-rose-500">*</span>
              </label>
              <input
                type="password"
                maxLength={4}
                value={deletePin}
                onChange={(e) => {
                  setPinError(false);
                  setDeletePin(e.target.value.replace(/\D/g, ''));
                }}
                placeholder="••••"
                className={`w-full text-center tracking-widest text-lg font-black py-2.5 bg-slate-50 border rounded-xl focus:outline-none transition ${
                  pinError
                    ? 'border-rose-500 bg-rose-50 text-rose-600 focus:ring-2 focus:ring-rose-500/10'
                    : 'border-slate-200 focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500'
                }`}
              />
              {pinError ? (
                <p className="text-[10px] text-rose-500 font-bold text-center">
                  ⚠️ ລະຫັດ PIN ບໍ່ຖືກຕ້ອງ!
                </p>
              ) : (
                <p className="text-[10px] text-slate-400 text-center font-medium">
                  ກະລຸນາປ້ອນລະຫັດ 4 ຫຼັກເພື່ອຢືນຢັນການລຶບ
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTxId(null)}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="py-2.5 px-4 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-rose-500/10 cursor-pointer"
              >
                ຢືນຢັນລຶບ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Error Dialog/Toast */}
      {errorMsg && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 mx-auto">
              <span className="text-2xl">⚠️</span>
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-extrabold text-slate-800">
                ແຈ້ງເຕືອນຂໍ້ຜິດພາດ
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {errorMsg}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                ຕົກລົງ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
