import React, { useState, useRef } from 'react';
import { Debtor, DebtRecord } from '../types';
import { formatKip, formatLaoDate, compressAndConvertToBase64, sendGmailPin } from '../utils';
import { auth, googleGmailProvider, signInWithPopup, getAccessToken, setAccessToken } from '../firebase';
import { GoogleAuthProvider } from 'firebase/auth';
import { 
  Users, Plus, Search, User, Phone, DollarSign, 
  Calendar, Eye, X, ArrowUpRight, ArrowDownRight, 
  Trash2, ImageIcon, FileText, UploadCloud, Sparkles, AlertCircle 
} from 'lucide-react';

interface DebtorTabProps {
  debtors: Debtor[];
  onAddDebtor: (d: Omit<Debtor, 'id' | 'createdAt' | 'totalDebt' | 'remainingDebt' | 'status' | 'history'> & { initialDebt: number, initialDesc: string, initialDate: string, initialImage?: string }) => Promise<void>;
  onAddDebtRecord: (debtorId: string, record: Omit<DebtRecord, 'id'>) => Promise<void>;
  onDeleteDebtor: (id: string) => Promise<void>;
}

export default function DebtorTab({
  debtors,
  onAddDebtor,
  onAddDebtRecord,
  onDeleteDebtor,
}: DebtorTabProps) {
  // Main states
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedDebtor, setSelectedDebtor] = useState<Debtor | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteDebtorId, setDeleteDebtorId] = useState<string | null>(null);
  const [deletePin, setDeletePin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [expectedPin, setExpectedPin] = useState<string>('');
  const [emailSending, setEmailSending] = useState(false);
  const [emailSentTo, setEmailSentTo] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // New Debtor Form States
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [initialDebt, setInitialDebt] = useState('');
  const [initialDesc, setInitialDesc] = useState('');
  const [initialDate, setInitialDate] = useState(new Date().toISOString().split('T')[0]);
  const [initialImage, setInitialImage] = useState<string | null>(null);

  // Quick Action Form inside Detail View
  const [showActionForm, setShowActionForm] = useState<'borrow' | 'pay' | null>(null);
  const [actionAmount, setActionAmount] = useState('');
  const [actionDesc, setActionDesc] = useState('');
  const [actionDate, setActionDate] = useState(new Date().toISOString().split('T')[0]);
  const [actionImage, setActionImage] = useState<string | null>(null);

  // Loading States
  const [isCompilingImage, setIsCompilingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // View image detail modal
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);

  // Handle Main Image Select
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>, isAction = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompilingImage(true);
    try {
      const compressed = await compressAndConvertToBase64(file);
      if (isAction) {
        setActionImage(compressed);
      } else {
        setInitialImage(compressed);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("ບໍ່ສາມາດແປງໄຟລ໌ຮູບພາບໄດ້");
    } finally {
      setIsCompilingImage(false);
    }
  };

  // Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, isAction = false) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    setIsCompilingImage(true);
    try {
      const compressed = await compressAndConvertToBase64(file);
      if (isAction) {
        setActionImage(compressed);
      } else {
        setInitialImage(compressed);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("ບໍ່ສາມາດແປງໄຟລ໌ຮູບພາບໄດ້");
    } finally {
      setIsCompilingImage(false);
    }
  };

  // Submit New Debtor
  const handleAddDebtorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg("ກະລຸນາໃສ່ຊື່ຜູ້ຕິດໜີ້");
      return;
    }
    const debtVal = parseFloat(initialDebt.replace(/,/g, '')) || 0;

    setSubmitting(true);
    try {
      await onAddDebtor({
        name: name.trim(),
        phone: phone.trim(),
        initialDebt: debtVal,
        initialDesc: initialDesc.trim() || 'ຕິດໜີ້ທຳອິດ',
        initialDate,
        initialImage: initialImage || undefined,
        userId: '', // set in parent
      });

      // Reset
      setName('');
      setPhone('');
      setInitialDebt('');
      setInitialDesc('');
      setInitialImage(null);
      setInitialDate(new Date().toISOString().split('T')[0]);
      setShowAddModal(false);
    } catch (err) {
      console.error(err);
      setErrorMsg("ບໍ່ສາມາດບັນທຶກຂໍ້ມູນຄົນຕິດໜີ້ໄດ້");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Debt Record (Borrow more or Pay)
  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebtor) return;

    const amountVal = parseFloat(actionAmount.replace(/,/g, ''));
    if (isNaN(amountVal) || amountVal <= 0) {
      setErrorMsg("ກະລຸນາໃສ່ຈຳນວນເງິນທີ່ຖືກຕ້ອງ");
      return;
    }

    if (showActionForm === 'pay' && amountVal > selectedDebtor.remainingDebt) {
      setErrorMsg("ຈຳນວນເງິນຊຳລະໜີ້ ບໍ່ສາມາດຫຼາຍກວ່າໜີ້ທີ່ຕິດຄ້າງໄດ້!");
      return;
    }

    setActionSubmitting(true);
    try {
      await onAddDebtRecord(selectedDebtor.id, {
        type: showActionForm!,
        amount: amountVal,
        date: actionDate,
        description: actionDesc.trim() || (showActionForm === 'borrow' ? 'ຕິດໜີ້ເພີ່ມ' : 'ຊຳລະໜີ້'),
        imageUrl: actionImage || undefined,
      });

      // Update local selectedDebtor to show updated state instantly
      const updatedDebtor = debtors.find(d => d.id === selectedDebtor.id);
      if (updatedDebtor) {
        setSelectedDebtor(updatedDebtor);
      } else {
        // Fallback calculation
        const newRecord: DebtRecord = {
          id: Date.now().toString(),
          type: showActionForm!,
          amount: amountVal,
          date: actionDate,
          description: actionDesc.trim(),
          imageUrl: actionImage || undefined
        };
        const newHistory = [newRecord, ...selectedDebtor.history];
        const newRem = showActionForm === 'borrow' 
          ? selectedDebtor.remainingDebt + amountVal 
          : selectedDebtor.remainingDebt - amountVal;
        
        setSelectedDebtor({
          ...selectedDebtor,
          remainingDebt: newRem,
          totalDebt: showActionForm === 'borrow' ? selectedDebtor.totalDebt + amountVal : selectedDebtor.totalDebt,
          status: newRem === 0 ? 'paid' : newRem < selectedDebtor.totalDebt ? 'partially_paid' : 'unpaid',
          history: newHistory
        });
      }

      // Reset
      setActionAmount('');
      setActionDesc('');
      setActionImage(null);
      setActionDate(new Date().toISOString().split('T')[0]);
      setShowActionForm(null);
    } catch (err) {
      console.error(err);
      setErrorMsg("ບໍ່ສາມາດບັນທຶກທຸລະກຳໜີ້ໄດ້");
    } finally {
      setActionSubmitting(false);
    }
  };

  // Send Pin via Email
  const handleSendPinEmail = async (id: string, pin: string) => {
    setEmailSending(true);
    setEmailError(null);
    try {
      const debtor = debtors.find(d => d.id === id);
      const itemName = debtor 
        ? `ຜູ້ຕິດໜີ້: ${debtor.name} (ຍອດໜີ້ຄົງເຫຼືອ: ${formatKip(debtor.remainingDebt)})` 
        : 'ຂໍ້ມູນຜູ້ຕິດໜີ້';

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
        if (deleteDebtorId && expectedPin) {
          const debtor = debtors.find(d => d.id === deleteDebtorId);
          const itemName = debtor 
            ? `ຜູ້ຕິດໜີ້: ${debtor.name} (ຍອດໜີ້ຄົງເຫຼືອ: ${formatKip(debtor.remainingDebt)})` 
            : 'ຂໍ້ມູນຜູ້ຕິດໜີ້';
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

  // Delete Debtor
  const handleDeleteDebtor = (id: string) => {
    const newPin = Math.floor(1000 + Math.random() * 9000).toString();
    setExpectedPin(newPin);
    setDeleteDebtorId(id);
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

  const executeDeleteDebtor = async () => {
    if (!deleteDebtorId) return;
    
    const isGuest = auth.currentUser?.uid?.startsWith('guest_');
    const correctPin = isGuest ? '9999' : expectedPin;

    if (deletePin !== correctPin) {
      setPinError(true);
      return;
    }
    try {
      await onDeleteDebtor(deleteDebtorId);
      setSelectedDebtor(null);
    } catch (err) {
      console.error(err);
      setErrorMsg("ບໍ່ສາມາດລຶບຂໍ້ມູນໄດ້");
    } finally {
      setDeleteDebtorId(null);
      setDeletePin('');
      setPinError(false);
    }
  };

  // Filter & Search Debtors
  const filteredDebtors = debtors.filter((d) => {
    const term = search.toLowerCase();
    return d.name.toLowerCase().includes(term) || d.phone.includes(term);
  });

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">ບັນຊີຄົນຕິດໜີ້ (Debtors)</h2>
          <p className="text-xs text-slate-500">
            ຕິດຕາມລາຍຊື່ຜູ້ຕິດໜີ້, ປະຫວັດການຢືມເຄື່ອງ ແລະ ການຊຳລະໜີ້
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2.5 rounded-xl shadow-md shadow-amber-500/10 hover:shadow-lg transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>ເພີ່ມຜູ້ຕິດໜີ້ໃໝ່</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="ຄົ້ນຫາຕາມຊື່ ຫຼື ເບີໂທຜູ້ຕິດໜີ້..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition text-slate-700"
          />
        </div>
      </div>

      {/* Debtors Bento/Grid */}
      {filteredDebtors.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center text-slate-400 flex flex-col items-center gap-3 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
            <Users className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium">ບໍ່ມີຂໍ້ມູນຜູ້ຕິດໜີ້ທີ່ກົງກັບການຄົ້ນຫາ</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDebtors.map((d) => (
            <div
              key={d.id}
              onClick={() => setSelectedDebtor(d)}
              className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between group relative overflow-hidden"
            >
              {/* Highlight bar dependent on status */}
              <div className={`absolute top-0 left-0 right-0 h-1.5 ${
                d.remainingDebt === 0 
                  ? 'bg-emerald-500' 
                  : d.status === 'partially_paid' 
                    ? 'bg-blue-500' 
                    : 'bg-amber-500'
              }`}></div>

              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <h4 className="font-bold text-slate-800 group-hover:text-amber-600 transition">
                      {d.name}
                    </h4>
                    {d.phone && (
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3.5 h-3.5" />
                        {d.phone}
                      </p>
                    )}
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    d.remainingDebt === 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : d.status === 'partially_paid'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}>
                    {d.remainingDebt === 0 
                      ? 'ຈ່າຍຄົບແລ້ວ' 
                      : d.status === 'partially_paid' 
                        ? 'ຈ່າຍບາງສ່ວນ' 
                        : 'ຍັງບໍ່ທັນຈ່າຍ'}
                  </span>
                </div>

                <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">ໜີ້ທັງໝົດ</span>
                    <span className="font-bold text-slate-700">{formatKip(d.totalDebt)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-1">
                    <span className="text-slate-500">ຈ່າຍກ່ອນແລ້ວ</span>
                    <span className="font-bold text-emerald-600">{formatKip(d.totalDebt - d.remainingDebt)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-1">
                    <span className="text-slate-500">ໜີ້ຍັງຄ້າງ</span>
                    <span className="font-bold text-rose-600">{formatKip(d.remainingDebt)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-4 border-t border-slate-50 pt-3">
                <span>ປະຫວັດທຸລະກຳ: {d.history.length} ຄັ້ງ</span>
                <span className="text-amber-500 group-hover:translate-x-1 transition font-bold flex items-center gap-0.5">
                  ຈັດການໜີ້
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: ADD NEW DEBTOR */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-100 overflow-hidden flex flex-col animate-scale-up max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-800">ເພີ່ມຜູ້ຕິດໜີ້ໃໝ່</h3>
                <p className="text-xs text-slate-500">ເພີ່ມລາຍຊື່ ແລະ ຍອດໜີ້ທຳອິດຂອງລູກຄ້າ</p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddDebtorSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    ຊື່ຜູ້ຕິດໜີ້ <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="ຕົວຢ່າງ: ທ້າວ ຄຳແພງ"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition"
                    />
                    <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    ເບີໂທຕິດຕໍ່
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="ຕົວຢ່າງ: 020 99xxxxxx"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition"
                    />
                    <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  ຍອດໜີ້ທຳອິດ (ກີບ) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={initialDebt}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      setInitialDebt(val ? Number(val).toLocaleString('en-US') : '');
                    }}
                    placeholder="0"
                    className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition"
                  />
                  <span className="absolute right-4 top-3.5 font-bold text-slate-400 text-sm">₭</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    ວັນທີຕິດໜີ້
                  </label>
                  <input
                    type="date"
                    required
                    value={initialDate}
                    onChange={(e) => setInitialDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    ລາຍລະອຽດໜີ້ສິນ
                  </label>
                  <input
                    type="text"
                    value={initialDesc}
                    onChange={(e) => setInitialDesc(e.target.value)}
                    placeholder="ຕົວຢ່າງ: ເອົາເບຍ 2 ແກັດ ແລະ ເຂົ້າໜົມ"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition"
                  />
                </div>
              </div>

              {/* Image Upload Area */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>ແນບຮູບຫຼັກຖານການຕິດໜີ້</span>
                  <span className="text-[10px] text-slate-400">ຮອງຮັບການບີບອັດອັດຕະໂນມັດ</span>
                </label>

                {initialImage ? (
                  <div className="relative border border-slate-200 rounded-xl overflow-hidden group">
                    <img
                      src={initialImage}
                      alt="Initial debt proof"
                      className="w-full h-44 object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInitialImage(null)}
                        className="p-2 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, false)}
                    onClick={() => fileInputRef1.current?.click()}
                    className={`border-2 border-dashed border-slate-200 hover:border-amber-500 bg-slate-50 hover:bg-amber-50/20 rounded-xl p-5 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                      isCompilingImage ? 'opacity-60 cursor-wait' : ''
                    }`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef1}
                      onChange={(e) => handleImageChange(e, false)}
                      accept="image/*"
                      className="hidden"
                    />
                    {isCompilingImage ? (
                      <>
                        <div className="w-7 h-7 border-3 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-xs text-amber-600 font-semibold mt-1">ກຳລັງບີບອັດຮູບພາບ...</p>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-7 h-7 text-slate-400 group-hover:text-amber-500" />
                        <p className="text-xs font-semibold text-slate-600">
                          ລາກ ແລະ ວາງໄຟລ໌ຮູບພາບ ຫຼື <span className="text-amber-500">ຄລິກເພື່ອອັບໂຫຼດ</span>
                        </p>
                        <p className="text-[10px] text-slate-400">
                          ແນະນຳໃຫ້ຖ່າຍຮູບລາຍການສິນຄ້າ ຫຼື ລາຍເຊັນລູກຄ້າ
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Submit Actions */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 px-4 border border-slate-200 rounded-xl font-bold text-slate-500 hover:bg-slate-50 transition cursor-pointer text-sm"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={submitting || isCompilingImage}
                  className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-xl font-bold shadow-md shadow-amber-500/15 transition flex items-center justify-center gap-2 cursor-pointer text-sm"
                >
                  {submitting ? (
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>ບັນທຶກຄົນຕິດໜີ້</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: DEBTOR PROFILE / MANAGEMENT CARD */}
      {selectedDebtor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col animate-scale-up h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">{selectedDebtor.name}</h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 mt-0.5">
                    {selectedDebtor.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {selectedDebtor.phone}
                      </span>
                    )}
                    {selectedDebtor.phone && <span className="text-slate-200 hidden sm:inline">|</span>}
                    <span className="flex items-center gap-1 bg-slate-50 border border-slate-150 px-1.5 py-0.5 rounded text-[10px] text-slate-500">
                      <User className="w-2.5 h-2.5 text-slate-400" />
                      ຜູ້ບັນທຶກ: {selectedDebtor.userName || 'ລະບົບ'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedDebtor(null);
                  setShowActionForm(null);
                }}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Debt status Overview card */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-5 rounded-2xl border border-slate-100 text-center relative overflow-hidden">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">ຍອດໜີ້ທັງໝົດ</span>
                  <p className="text-sm sm:text-base font-bold text-slate-700">{formatKip(selectedDebtor.totalDebt)}</p>
                </div>
                <div className="space-y-1 border-l border-slate-200">
                  <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest block">ຈ່າຍກ່ອນແລ້ວ</span>
                  <p className="text-sm sm:text-base font-bold text-emerald-600">{formatKip(selectedDebtor.totalDebt - selectedDebtor.remainingDebt)}</p>
                </div>
                <div className="space-y-1 border-l border-slate-200">
                  <span className="text-[10px] font-bold text-rose-500 uppercase tracking-widest block font-extrabold">ໜີ້ຍັງຄ້າງ</span>
                  <p className="text-base sm:text-lg font-extrabold text-rose-600">{formatKip(selectedDebtor.remainingDebt)}</p>
                </div>
              </div>

              {/* Action Buttons Row */}
              {selectedDebtor.remainingDebt > 0 && !showActionForm && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setShowActionForm('borrow')}
                    className="flex items-center justify-center gap-2 py-3 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl transition border border-red-200 cursor-pointer"
                  >
                    <ArrowDownRight className="w-4 h-4" />
                    <span>ຕິດໜີ້ເພີ່ມ (+)</span>
                  </button>
                  <button
                    onClick={() => setShowActionForm('pay')}
                    className="flex items-center justify-center gap-2 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 font-bold text-xs rounded-xl transition border border-emerald-200 cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>ຊຳລະໜີ້ (-)</span>
                  </button>
                </div>
              )}

              {/* Quick Action Form (Borrow more OR Pay back) */}
              {showActionForm && (
                <form onSubmit={handleActionSubmit} className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4 animate-scale-up">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      showActionForm === 'borrow' ? 'text-red-600' : 'text-emerald-600'
                    }`}>
                      {showActionForm === 'borrow' ? 'ເພີ່ມລາຍການຕິດໜີ້' : 'ເຮັດການຊຳລະໜີ້'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionForm(null);
                        setActionAmount('');
                        setActionDesc('');
                        setActionImage(null);
                      }}
                      className="text-slate-400 hover:text-slate-600 text-xs font-medium cursor-pointer"
                    >
                      ຍົກເລີກ
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1">
                        ຈຳນວນເງິນ (ກີບ) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={actionAmount}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            setActionAmount(val ? Number(val).toLocaleString('en-US') : '');
                          }}
                          placeholder="0"
                          className="w-full pl-4 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-500 transition"
                        />
                        <span className="absolute right-4 top-3 font-bold text-slate-400 text-xs">₭</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1">
                        ວັນທີ
                      </label>
                      <input
                        type="date"
                        required
                        value={actionDate}
                        onChange={(e) => setActionDate(e.target.value)}
                        className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      ຄຳອະທິບາຍ/ລາຍລະອຽດ
                    </label>
                    <input
                      type="text"
                      value={actionDesc}
                      onChange={(e) => setActionDesc(e.target.value)}
                      placeholder={showActionForm === 'borrow' ? "ຕົວຢ່າງ: ຊື້ເຄື່ອງອຸປະໂພກເພີ່ມ" : "ຕົວຢ່າງ: ໂອນເງິນຜ່ານ BCEL One"}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none"
                    />
                  </div>

                  {/* Attachment Image for Quick Actions */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center justify-between">
                      <span>ແນບຮູບຫຼັກຖານ ({showActionForm === 'borrow' ? 'ຕິດໜີ້' : 'ຊຳລະເງິນ'})</span>
                      <span className="text-[10px] text-slate-400">ບີບອັດອັດຕະໂນມັດ</span>
                    </label>

                    {actionImage ? (
                      <div className="relative border border-slate-200 rounded-xl overflow-hidden group max-h-32">
                        <img
                          src={actionImage}
                          alt="Action proof"
                          className="w-full h-32 object-cover"
                        />
                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => setActionImage(null)}
                            className="p-1 bg-rose-500 text-white rounded-md hover:bg-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, true)}
                        onClick={() => fileInputRef2.current?.click()}
                        className="border border-dashed border-slate-300 hover:border-amber-500 bg-white rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-1.5"
                      >
                        <input
                          type="file"
                          ref={fileInputRef2}
                          onChange={(e) => handleImageChange(e, true)}
                          accept="image/*"
                          className="hidden"
                        />
                        <UploadCloud className="w-5 h-5 text-slate-400" />
                        <p className="text-[11px] font-semibold text-slate-500">
                          ວາງຮູບຫຼັກຖານ ຫຼື <span className="text-amber-500">ຄລິກອັບໂຫຼດ</span>
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Submit buttons */}
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionForm(null);
                        setActionAmount('');
                        setActionDesc('');
                        setActionImage(null);
                      }}
                      className="flex-1 py-2 px-3 border border-slate-200 rounded-lg text-slate-500 hover:bg-white transition text-xs font-bold cursor-pointer"
                    >
                      ຍົກເລີກ
                    </button>
                    <button
                      type="submit"
                      disabled={actionSubmitting || isCompilingImage}
                      className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {actionSubmitting ? (
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>ບັນທຶກ</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Debt History Timeline */}
              <div className="space-y-4">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  <FileText className="w-4.5 h-4.5 text-slate-400" />
                  <span>ປະຫວັດການຕິດໜີ້ ແລະ ການຊຳລະ</span>
                </h4>

                {selectedDebtor.history.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-100">
                    ບໍ່ມີປະຫວັດການເຮັດທຸລະກຳ
                  </p>
                ) : (
                  <div className="relative border-l-2 border-slate-100 ml-3.5 pl-5 space-y-5">
                    {selectedDebtor.history.map((record) => (
                      <div key={record.id} className="relative group">
                        {/* Bullet point depend on type */}
                        <div className={`absolute -left-[28px] top-1 w-4.5 h-4.5 rounded-full border-2 border-white flex items-center justify-center ${
                          record.type === 'borrow' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'
                        }`}>
                          {record.type === 'borrow' ? (
                            <span className="text-[10px] font-bold leading-none">-</span>
                          ) : (
                            <span className="text-[9px] font-bold leading-none">+</span>
                          )}
                        </div>

                        <div className="bg-slate-50/70 group-hover:bg-slate-50 p-4.5 rounded-xl border border-slate-100/80 transition space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-slate-700 font-medium">
                                {record.description || (record.type === 'borrow' ? 'ຕິດໜີ້ເພີ່ມ' : 'ຊຳລະໜີ້')}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <span className="text-[10px] text-slate-400">
                                  {formatLaoDate(record.date)}
                                </span>
                                <span className="text-[10px] text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-100/85 flex items-center gap-1">
                                  <User className="w-2.5 h-2.5 text-slate-400" />
                                  ພະນັກງານ: {record.createdBy || 'ລະບົບ'}
                                </span>
                              </div>
                            </div>
                            <span className={`text-xs font-extrabold ${
                              record.type === 'borrow' ? 'text-rose-600' : 'text-emerald-600'
                            }`}>
                              {record.type === 'borrow' ? '+' : '-'} {formatKip(record.amount)}
                            </span>
                          </div>

                          {/* Record proof image */}
                          {record.imageUrl && (
                            <div className="flex items-center gap-1.5 pt-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewImage(record.imageUrl || null)}
                                className="text-[10px] text-blue-600 hover:text-blue-800 font-bold bg-blue-50 px-2 py-1 rounded-md flex items-center gap-1 transition cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>ເບິ່ງຮູບພາບຫຼັກຖານ</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
              <button
                onClick={() => handleDeleteDebtor(selectedDebtor.id)}
                className="flex items-center gap-1.5 text-rose-500 hover:text-rose-700 text-xs font-bold py-2 px-3 hover:bg-rose-50 rounded-lg transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ລຶບຄົນຕິດໜີ້ຄົນນີ້</span>
              </button>
              <button
                onClick={() => {
                  setSelectedDebtor(null);
                  setShowActionForm(null);
                }}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2 px-4 rounded-lg transition cursor-pointer"
              >
                ປິດໜ້າຕ່າງ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged Image Zoom Modal */}
      {previewImage && (
        <div 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-[60] animate-fade-in"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-2xl w-full">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-12 right-0 w-9 h-9 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt="Expanded proof"
              className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl border border-white/10"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}

      {/* Custom Debtor Deletion Confirmation Modal */}
      {deleteDebtorId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-extrabold text-slate-800">
                ຕ້ອງການລຶບຂໍ້ມູນຜູ້ຕິດໜີ້ແທ້ບໍ?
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
                  onClick={() => handleSendPinEmail(deleteDebtorId, expectedPin)}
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
                  ກະລຸນาປ້ອນລະຫັດ 4 ຫຼັກເພື່ອຢືນຢັນການລຶບ
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteDebtorId(null)}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                onClick={executeDeleteDebtor}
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
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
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
