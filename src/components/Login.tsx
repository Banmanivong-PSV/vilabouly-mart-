import React, { useState } from 'react';
import { auth, googleProvider, signInWithPopup, setAccessToken } from '../firebase';
import { GoogleAuthProvider } from 'firebase/auth';
import { Store, LogIn, Sparkles, AlertCircle } from 'lucide-react';

interface LoginProps {
  onGuestLogin: (name: string, email: string) => void;
}

export default function Login({ onGuestLogin }: LoginProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [showGuestForm, setShowGuestForm] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setAccessToken(credential.accessToken);
      }
    } catch (err: any) {
      console.error("Google Auth Error:", err);
      setError(
        "ບໍ່ສາມາດເຂົ້າສູ່ລະບົບຜ່ານ Google ໄດ້ (ອາດເກີດຈາກ Iframe ບລັອກປ໊ອບອັບ). ກະລຸນານຳໃຊ້ 'ເຂົ້າໃຊ້ງານແບບທົດລອງ' ແທນເພື່ອທົດສອບລະບົບ."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) {
      setError('ກະລຸນາໃສ່ຊື່ຂອງທ່ານ');
      return;
    }
    setLoading(true);
    // Mimic standard sign in with guest info
    setTimeout(() => {
      onGuestLogin(guestName, `guest_${Date.now()}@vilaboulymart.com`);
      setLoading(false);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans">
      {/* Decorative background gradients */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-emerald-100/40 blur-3xl"></div>
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-blue-100/40 blur-3xl"></div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-8 z-10">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 mb-4">
            <Store className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
            ວິລະບູລີ ມາດ
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            ລະບົບຈັດການລາຍຮັບ-ລາຍຈ່າຍ ແລະ ຕິດຕາມຄົນຕິດໜີ້
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-amber-50 border-l-4 border-amber-500 rounded-r-lg text-amber-800 text-xs flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!showGuestForm ? (
          <div className="space-y-4">
            <button
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-700 font-medium py-3 px-4 border border-slate-200 rounded-xl transition duration-200 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.98 1 12 1 7.35 1 3.37 3.67 1.39 7.56l3.85 2.99c.9-2.7 3.4-4.51 6.76-4.51z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.88c2.18-2.01 3.71-4.97 3.71-8.61z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.24 14.55c-.24-.72-.38-1.5-.38-2.3s.14-1.58.38-2.3L1.39 6.96C.5 8.74 0 10.72 0 12s.5 3.26 1.39 5.04l3.85-2.49z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.72-2.88c-1.11.75-2.53 1.19-4.24 1.19-3.36 0-5.86-1.81-6.76-4.51l-3.85 2.99C3.37 20.33 7.35 23 12 23z"
                />
              </svg>
              <span>ເຂົ້າສູ່ລະບົບດ້ວຍ Google (Gmail)</span>
            </button>

            <div className="relative flex py-3 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-slate-400 text-xs uppercase font-medium tracking-wider">
                ຫຼື
              </span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            <button
              onClick={() => setShowGuestForm(true)}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-white font-medium py-3 px-4 rounded-xl transition duration-200 shadow-md shadow-emerald-500/15 cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              <span>ເຂົ້າໃຊ້ງານແບບທົດລອງ (Demo)</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleGuestSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                ຊື່ຜູ້ໃຊ້ງານ ຫຼື ຊື່ຮ້ານຂອງທ່ານ
              </label>
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="ຕົວຢ່າງ: ສົມດີ ສະດວກຊື້"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none text-slate-700 transition"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowGuestForm(false);
                  setError(null);
                }}
                className="flex-1 py-2.5 px-4 border border-slate-200 text-slate-500 hover:bg-slate-50 rounded-xl font-medium transition cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-medium shadow-md shadow-emerald-500/15 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>ເຂົ້າສູ່ລະບົບ</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 text-center text-xs text-slate-400">
          <p>© 2026 ວິລະບູລີ ມາດ - ລະບົບປອດໄພ & ເກັບຂໍ້ມູນໃນ Cloud</p>
        </div>
      </div>
    </div>
  );
}
