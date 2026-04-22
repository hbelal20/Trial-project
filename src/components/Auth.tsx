import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { LogIn } from 'lucide-react';

export default function Auth() {
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          বিসিএস ও সরকারি জব প্রস্তুতি
        </h1>
        <p className="text-lg text-slate-600 dark:text-slate-400 max-w-md">
          ৯ম থেকে ১২তম গ্রেডের সরকারি চাকরির জন্য এআই চালিত পূর্ণাঙ্গ নোট জেনারেটর।
        </p>
      </div>
      
      <button
        onClick={handleSignIn}
        className="flex items-center gap-3 px-6 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-full shadow-md hover:shadow-lg transition-all border border-slate-200 dark:border-slate-700 font-medium"
      >
        <LogIn className="w-5 h-5" />
        Google দিয়ে লগইন করুন
      </button>
      
      {error && <p className="text-red-500 text-sm">{error}</p>}
    </div>
  );
}
