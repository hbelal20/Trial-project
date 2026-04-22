import { Home, User, Moon, Sun, LogOut } from 'lucide-react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';

interface NavigationProps {
  currentView: 'home' | 'profile';
  setCurrentView: (view: 'home' | 'profile') => void;
  darkMode: boolean;
  setDarkMode: (mode: boolean) => void;
  onHomeClick?: () => void;
}

export default function Navigation({ currentView, setCurrentView, darkMode, setDarkMode, onHomeClick }: NavigationProps) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-2 px-4 py-3 bg-white/80 dark:bg-slate-800/80 backdrop-blur-lg rounded-full shadow-xl border border-slate-200/50 dark:border-slate-700/50">
        <button
          onClick={() => {
            setCurrentView('home');
            if (onHomeClick) onHomeClick();
          }}
          className={`p-3 rounded-full transition-all ${
            currentView === 'home' 
              ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400' 
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
          title="Home"
        >
          <Home className="w-5 h-5" />
        </button>
        
        <button
          onClick={() => setCurrentView('profile')}
          className={`p-3 rounded-full transition-all ${
            currentView === 'profile' 
              ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400' 
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
          title="Profile"
        >
          <User className="w-5 h-5" />
        </button>

        <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 mx-1"></div>

        <button
          onClick={() => setDarkMode(!darkMode)}
          className="p-3 rounded-full text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
          title="Toggle Theme"
        >
          {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <button
          onClick={() => signOut(auth)}
          className="p-3 rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
          title="Logout"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
