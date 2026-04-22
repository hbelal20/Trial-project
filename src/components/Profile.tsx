import { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Calendar, ChevronRight, ChevronDown, Folder, FileText, Hash, Activity, Clock, Award, Target, XCircle, SkipForward, ClipboardList, CheckSquare, Layers, Edit3, CheckCircle2, HelpCircle, Trophy, Search, Download, Upload, GraduationCap, Lock, BookOpen, Bookmark, ArrowLeft, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { QuizResult } from '../types';
import { fixNumberingFormat } from '../utils/formatUtils';
import { updateDoc, doc, writeBatch } from 'firebase/firestore';

interface Note {
  id: string;
  subject: string;
  topic: string;
  content: string;
  title?: string;
  toolType?: string;
  createdAt: any;
  savedQuiz?: any;
}

interface ProfileProps {
  onSelectNote: (note: Note) => void;
  onSelectQuizResult?: (result: QuizResult) => void;
  onRetakeQuiz?: (result: QuizResult) => void;
  onGenerateNewQuiz?: (note: Note) => void;
  onStartCustomQuiz?: (questions: any[], title: string) => void;
}

const TOOL_NAMES: Record<string, string> = {
  subject: 'বিষয়ভিত্তিক',
  politics: 'পলিটিক্স',
  viva: 'ভাইভা প্রস্তুতি',
  english: 'ইংরেজি শেখা'
};

export default function Profile({ onSelectNote, onSelectQuizResult, onRetakeQuiz, onGenerateNewQuiz, onStartCustomQuiz }: ProfileProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'notes' | 'quizzes'>('notes');
  const [expandedMistakeSubjects, setExpandedMistakeSubjects] = useState<Record<string, boolean>>({});
  const [selectedMistakeTopics, setSelectedMistakeTopics] = useState<string[]>([]);
  const [activeQuizSection, setActiveQuizSection] = useState<'overview' | 'history' | 'mistakes' | 'bookmarks' | 'model_test' | 'bank_archive'>('overview');
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [expandedBookmarkSubjects, setExpandedBookmarkSubjects] = useState<Record<string, boolean>>({});
  const [selectedBookmarkTopics, setSelectedBookmarkTopics] = useState<string[]>([]);
  const [isFixing, setIsFixing] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;

    const notesQuery = query(
      collection(db, 'notes'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeNotes = onSnapshot(notesQuery, (snapshot) => {
      const fetchedNotes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Note[];
      setNotes(fetchedNotes);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching notes:", error);
      setLoading(false);
    });

    const quizzesQuery = query(
      collection(db, 'quizResults'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeQuizzes = onSnapshot(quizzesQuery, (snapshot) => {
      const fetchedQuizzes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as QuizResult[];
      setQuizResults(fetchedQuizzes);
    }, (error) => {
      console.error("Error fetching quiz results:", error);
    });

    const bookmarksQuery = query(
      collection(db, 'bookmarks'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeBookmarks = onSnapshot(bookmarksQuery, (snapshot) => {
      const fetchedBookmarks = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setBookmarks(fetchedBookmarks);
    }, (error) => {
      console.error("Error fetching bookmarks:", error);
    });

    return () => {
      unsubscribeNotes();
      unsubscribeQuizzes();
      unsubscribeBookmarks();
    };
  }, []);

  const toggleTool = (tool: string) => {
    setExpandedTools(prev => ({
      ...prev,
      [tool]: !prev[tool]
    }));
  };

  const toggleTopic = (topicKey: string) => {
    setExpandedTopics(prev => ({
      ...prev,
      [topicKey]: !prev[topicKey]
    }));
  };

  const toggleSubject = (subjectKey: string) => {
    setExpandedSubjects(prev => ({
      ...prev,
      [subjectKey]: !prev[subjectKey]
    }));
  };

  const toggleMistakeSubject = (subjectKey: string) => {
    setExpandedMistakeSubjects(prev => ({
      ...prev,
      [subjectKey]: !prev[subjectKey]
    }));
  };

  const toggleMistakeTopic = (topicKey: string) => {
    setSelectedMistakeTopics(prev => 
      prev.includes(topicKey) 
        ? prev.filter(t => t !== topicKey)
        : [...prev, topicKey]
    );
  };

  const toggleBookmarkSubject = (subjectKey: string) => {
    setExpandedBookmarkSubjects(prev => ({
      ...prev,
      [subjectKey]: !prev[subjectKey]
    }));
  };

  const toggleBookmarkTopic = (topicKey: string) => {
    setSelectedBookmarkTopics(prev => 
      prev.includes(topicKey) 
        ? prev.filter(t => t !== topicKey)
        : [...prev, topicKey]
    );
  };

  // Group notes by toolType -> subject -> topic
  const groupedNotes = notes.reduce((acc, note) => {
    const tool = note.toolType || 'subject';
    const subject = note.subject || 'সাধারণ';
    if (!acc[tool]) acc[tool] = {};
    if (!acc[tool][subject]) acc[tool][subject] = {};
    if (!acc[tool][subject][note.topic]) acc[tool][subject][note.topic] = [];
    acc[tool][subject][note.topic].push(note);
    return acc;
  }, {} as Record<string, Record<string, Record<string, Note[]>>>);

  // Group quiz results by toolType -> subject -> topic
  const groupedQuizzes = quizResults.reduce((acc, result) => {
    const tool = result.toolType || 'subject';
    const subject = result.subject || 'সাধারণ';
    const topic = result.topic || 'Unknown';
    
    if (!acc[tool]) acc[tool] = {};
    if (!acc[tool][subject]) acc[tool][subject] = {};
    if (!acc[tool][subject][topic]) acc[tool][subject][topic] = [];
    
    acc[tool][subject][topic].push(result);
    return acc;
  }, {} as Record<string, Record<string, Record<string, QuizResult[]>>>);

  // Group mistakes by subject -> topic
  const mistakes = quizResults.flatMap(result => 
    result.questions
      .filter(q => q.userAnswer !== q.correctAnswer)
      .map(q => ({ ...q, subject: result.subject || 'সাধারণ', topic: result.topic || 'Unknown' }))
  );

  const groupedMistakes = mistakes.reduce((acc, mistake) => {
    const subject = mistake.subject;
    const topic = mistake.topic;
    if (!acc[subject]) acc[subject] = {};
    if (!acc[subject][topic]) acc[subject][topic] = [];
    // Avoid duplicate questions by checking question text
    if (!acc[subject][topic].some(q => q.question === mistake.question)) {
      acc[subject][topic].push(mistake);
    }
    return acc;
  }, {} as Record<string, Record<string, any[]>>);

  // Group bookmarks by subject -> topic
  const groupedBookmarks = bookmarks.reduce((acc, bookmark) => {
    const subject = bookmark.subject || 'সাধারণ';
    const topic = bookmark.topic || 'Unknown';
    if (!acc[subject]) acc[subject] = {};
    if (!acc[subject][topic]) acc[subject][topic] = [];
    acc[subject][topic].push(bookmark);
    return acc;
  }, {} as Record<string, Record<string, any[]>>);

  const totalNotes = notes.length;
  const totalTopics = new Set(notes.map(n => n.topic)).size;
  const activeDays = new Set(notes.map(n => {
    if (!n.createdAt) return '';
    const date = n.createdAt.toDate ? n.createdAt.toDate() : new Date(n.createdAt);
    return isNaN(date.getTime()) ? '' : format(date, 'yyyy-MM-dd');
  }).filter(Boolean)).size;

  const handleExport = () => {
    const data = {
      notes: notes.map(n => ({
        ...n,
        createdAt: n.createdAt?.toDate ? n.createdAt.toDate().toISOString() : new Date(n.createdAt).toISOString()
      })),
      quizResults: quizResults.map(q => ({
        ...q,
        createdAt: q.createdAt?.toDate ? q.createdAt.toDate().toISOString() : new Date(q.createdAt).toISOString()
      }))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-prep-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content);
        
        if (!data.notes || !data.quizResults) {
          alert('Invalid backup file format.');
          return;
        }

        if (!auth.currentUser) {
          alert('You must be logged in to import data.');
          return;
        }

        const { writeBatch, doc, collection } = await import('firebase/firestore');
        const batch = writeBatch(db);

        // Import notes
        data.notes.forEach((note: any) => {
          const { id, ...noteData } = note;
          const noteRef = doc(collection(db, 'notes'));
          batch.set(noteRef, {
            ...noteData,
            userId: auth.currentUser!.uid,
            createdAt: new Date(noteData.createdAt)
          });
        });

        // Import quiz results
        data.quizResults.forEach((quiz: any) => {
          const { id, ...quizData } = quiz;
          const quizRef = doc(collection(db, 'quizResults'));
          batch.set(quizRef, {
            ...quizData,
            userId: auth.currentUser!.uid,
            createdAt: new Date(quizData.createdAt)
          });
        });

        await batch.commit();
        alert('Data imported successfully!');
      } catch (error) {
        console.error('Error importing data:', error);
        alert('Failed to import data. Please check the console for details.');
      }
    };
    reader.readAsText(file);
  };

  const handleFixAllNotes = async () => {
    if (!auth.currentUser || notes.length === 0) return;
    
    const confirmFix = window.confirm("আপনি কি সব নোটের নাম্বারিং ফরম্যাট ঠিক করতে চান? এটি আপনার সব নোট স্ক্যান করবে এবং নাম্বারিং ঠিক করবে।");
    if (!confirmFix) return;

    setIsFixing(true);
    try {
      const batch = writeBatch(db);
      let count = 0;

      for (const note of notes) {
        const fixedContent = fixNumberingFormat(note.content);
        if (fixedContent !== note.content) {
          const noteRef = doc(db, 'notes', note.id);
          batch.update(noteRef, { content: fixedContent });
          count++;
        }
      }

      if (count > 0) {
        await batch.commit();
        alert(`${count}টি নোটের ফরম্যাট ঠিক করা হয়েছে!`);
      } else {
        alert("সব নোটের ফরম্যাট ইতিমধ্যে ঠিক আছে।");
      }
    } catch (error) {
      console.error("Error fixing notes:", error);
      alert("ফরম্যাট ঠিক করতে সমস্যা হয়েছে।");
    } finally {
      setIsFixing(false);
    }
  };

  // Quiz Stats Calculation
  const totalExams = quizResults.length;
  const passedExams = quizResults.filter(r => (r.score / r.totalQuestions) * 100 >= 40).length;
  const passRate = totalExams > 0 ? Math.round((passedExams / totalExams) * 100) : 0;
  
  const totalQuizQuestions = quizResults.reduce((sum, r) => sum + r.totalQuestions, 0);
  const totalCorrect = quizResults.reduce((sum, r) => sum + r.correctCount, 0);
  const totalIncorrect = quizResults.reduce((sum, r) => sum + r.incorrectCount, 0);
  const totalSkipped = quizResults.reduce((sum, r) => sum + r.skippedCount, 0);
  const totalAnswered = totalCorrect + totalIncorrect;
  
  const correctRate = totalQuizQuestions > 0 ? Math.round((totalCorrect / totalQuizQuestions) * 100) : 0;
  const incorrectRate = totalQuizQuestions > 0 ? Math.round((totalIncorrect / totalQuizQuestions) * 100) : 0;
  const skippedRate = totalQuizQuestions > 0 ? Math.round((totalSkipped / totalQuizQuestions) * 100) : 0;
  
  const totalScoreSum = quizResults.reduce((sum, r) => sum + r.score, 0);
  const overallScorePercentage = totalQuizQuestions > 0 ? Math.round((totalScoreSum / totalQuizQuestions) * 100) : 0;

  if (loading) {
    return <div className="flex justify-center p-12"><div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div></div>;
  }

  return (
    <div className="w-full max-w-2xl mx-auto p-4 md:p-6 pb-32 font-sans">
      
      {/* User Profile Header */}
      <div className="flex flex-col items-center justify-center mb-8 mt-4">
        <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white dark:border-slate-800 shadow-lg mb-4 bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center">
          {auth.currentUser?.photoURL ? (
            <img src={auth.currentUser.photoURL} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="text-3xl font-bold text-indigo-500">{auth.currentUser?.email?.charAt(0).toUpperCase() || 'U'}</span>
          )}
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">{auth.currentUser?.displayName || 'ব্যবহারকারী'}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{auth.currentUser?.email}</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-3 gap-3 md:gap-4 mb-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm border border-slate-100 dark:border-slate-700">
          <FileText className="w-6 h-6 text-teal-500 mb-2 opacity-80" />
          <span className="text-2xl font-bold text-slate-800 dark:text-white">{totalNotes}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">রিপোর্ট</span>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm border border-slate-100 dark:border-slate-700">
          <Hash className="w-6 h-6 text-teal-500 mb-2 opacity-80" />
          <span className="text-2xl font-bold text-slate-800 dark:text-white">{totalTopics}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">টপিক</span>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center shadow-sm border border-slate-100 dark:border-slate-700">
          <Activity className="w-6 h-6 text-teal-500 mb-2 opacity-80" />
          <span className="text-2xl font-bold text-slate-800 dark:text-white">{activeDays}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">সক্রিয়</span>
        </div>
      </div>

      {/* Calendar Section */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 mb-6 shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
            <Calendar className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 dark:text-white text-sm md:text-base">গবেষণা ক্যালেন্ডার</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {format(new Date(), 'd MMMM, yyyy', { locale: bn })}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-slate-400" />
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-6">
        <button
          onClick={() => setActiveTab('notes')}
          className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'notes'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          নোটস
        </button>
        <button
          onClick={() => setActiveTab('quizzes')}
          className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'quizzes'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Award className="w-4 h-4" />
          কুইজ প্রোফাইল
        </button>
      </div>

      {activeTab === 'notes' ? (
        <>
          {/* Library Section */}
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between px-2 gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-500" />
              <h2 className="text-lg font-semibold text-slate-800 dark:text-white">লাইব্রেরি</h2>
              <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium rounded-full">
                {totalNotes}
              </span>
            </div>
            <button
              onClick={handleFixAllNotes}
              disabled={isFixing}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFixing ? 'animate-spin' : ''}`} />
              ফরম্যাট ঠিক করুন
            </button>
          </div>

          {Object.keys(groupedNotes).length === 0 ? (
            <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
              <p className="text-slate-500 dark:text-slate-400">আপনার কোনো সংরক্ষিত নোট নেই।</p>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(groupedNotes).map(([tool, subjects]) => {
                const isToolExpanded = expandedTools[tool];
                const totalNotesInTool = Object.values(subjects).flatMap(topics => Object.values(topics).flat()).length;
                const toolName = TOOL_NAMES[tool] || tool;

                return (
                  <div key={tool} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
                    <button
                      onClick={() => toggleTool(tool)}
                      className="w-full flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isToolExpanded ? 'rotate-90' : ''}`} />
                        <Folder className="w-5 h-5 text-teal-500" />
                        <span className="font-medium text-slate-800 dark:text-slate-200 text-sm md:text-base">{toolName}</span>
                      </div>
                      <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-300">
                        {totalNotesInTool}
                      </span>
                    </button>

                    <AnimatePresence>
                      {isToolExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden border-t border-slate-100 dark:border-slate-700"
                        >
                          <div className="p-2 space-y-2 bg-slate-50/50 dark:bg-slate-900/50">
                            {Object.entries(subjects).map(([subject, topics]) => {
                              const subjectKey = `${tool}-${subject}`;
                              const isSubjectExpanded = expandedSubjects[subjectKey];
                              const totalNotesInSubject = Object.values(topics).flat().length;

                              return (
                                <div key={subjectKey} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                                  <button
                                    onClick={() => toggleSubject(subjectKey)}
                                    className="w-full flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                                  >
                                    <div className="flex items-center gap-2 text-left">
                                      <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isSubjectExpanded ? 'rotate-90' : ''}`} />
                                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-1">{subject}</span>
                                    </div>
                                    <span className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                                      {totalNotesInSubject}
                                    </span>
                                  </button>

                                  <AnimatePresence>
                                    {isSubjectExpanded && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden border-t border-slate-100 dark:border-slate-700"
                                      >
                                        <div className="p-2 space-y-2 bg-slate-50/50 dark:bg-slate-900/50">
                                          {Object.entries(topics).map(([topic, topicNotes]) => {
                                            const topicKey = `${subjectKey}-${topic}`;
                                            const isTopicExpanded = expandedTopics[topicKey];

                                            return (
                                              <div key={topicKey} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                                                <button
                                                  onClick={() => toggleTopic(topicKey)}
                                                  className="w-full flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                                                >
                                                  <div className="flex items-center gap-2 text-left">
                                                    <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isTopicExpanded ? 'rotate-90' : ''}`} />
                                                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-1">{topic}</span>
                                                  </div>
                                                  <span className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                                                    {topicNotes.length}
                                                  </span>
                                                </button>

                                                <AnimatePresence>
                                                  {isTopicExpanded && (
                                                    <motion.div
                                                      initial={{ height: 0, opacity: 0 }}
                                                      animate={{ height: 'auto', opacity: 1 }}
                                                      exit={{ height: 0, opacity: 0 }}
                                                      className="overflow-hidden border-t border-slate-100 dark:border-slate-700"
                                                    >
                                                      <div className="p-2 space-y-1 bg-slate-50 dark:bg-slate-900">
                                                        {topicNotes.map((note, index) => (
                                                          <button
                                                            key={note.id}
                                                            onClick={() => onSelectNote(note)}
                                                            className="w-full text-left p-3 rounded-lg hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-colors group flex items-start gap-3"
                                                          >
                                                            <div className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                                                              <span className="text-xs font-bold text-teal-700 dark:text-teal-400">{index + 1}</span>
                                                            </div>
                                                            <div>
                                                              <h4 className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                                                                {note.title || note.topic}
                                                              </h4>
                                                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                                {(() => {
                                                                  if (!note.createdAt) return 'Just now';
                                                                  const date = note.createdAt.toDate ? note.createdAt.toDate() : new Date(note.createdAt);
                                                                  return isNaN(date.getTime()) ? 'Just now' : format(date, 'dd MMM, yyyy • hh:mm a');
                                                                })()}
                                                              </p>
                                                            </div>
                                                          </button>
                                                        ))}
                                                      </div>
                                                    </motion.div>
                                                  )}
                                                </AnimatePresence>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {/* Quiz Profile Navigation */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-6">
            <button
              onClick={() => setActiveQuizSection('overview')}
              className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${
                activeQuizSection === 'overview'
                  ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Trophy className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium text-center">ওভারভিউ</span>
            </button>
            <button
              onClick={() => setActiveQuizSection('history')}
              className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${
                activeQuizSection === 'history'
                  ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-800'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Layers className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium text-center">হিস্ট্রি</span>
            </button>
            <button
              onClick={() => setActiveQuizSection('mistakes')}
              className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${
                activeQuizSection === 'mistakes'
                  ? 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <HelpCircle className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium text-center">ভুলগুলো</span>
            </button>
            <button
              onClick={() => setActiveQuizSection('bookmarks')}
              className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${
                activeQuizSection === 'bookmarks'
                  ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Bookmark className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium text-center">বুকমার্ক</span>
            </button>
            <button
              onClick={() => setActiveQuizSection('model_test')}
              className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${
                activeQuizSection === 'model_test'
                  ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <GraduationCap className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium text-center">মডেল টেস্ট</span>
            </button>
            <button
              onClick={() => setActiveQuizSection('bank_archive')}
              className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${
                activeQuizSection === 'bank_archive'
                  ? 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <BookOpen className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium text-center">আর্কাইভ</span>
            </button>
          </div>

          {/* Render Active Section */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeQuizSection}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeQuizSection === 'overview' && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-100 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-slate-800 dark:text-white flex items-center gap-2">
                      <Trophy className="w-5 h-5 text-amber-500" />
                      ওভারঅল পারফরম্যান্স
                    </h2>
                    <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                      {overallScorePercentage}%
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 mb-1">
                        <ClipboardList className="w-4 h-4" />
                        <span className="text-xs font-medium">মোট পরীক্ষা</span>
                      </div>
                      <div className="text-xl font-bold text-slate-800 dark:text-white">{totalExams}</div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 mb-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span className="text-xs font-medium">পাসের হার</span>
                      </div>
                      <div className="text-xl font-bold text-slate-800 dark:text-white">{passRate}%</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1"><CheckSquare className="w-3 h-3 text-emerald-500"/> সঠিক ({totalCorrect})</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{correctRate}%</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2">
                        <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${correctRate}%` }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1"><XCircle className="w-3 h-3 text-red-500"/> ভুল ({totalIncorrect})</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{incorrectRate}%</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2">
                        <div className="bg-red-500 h-2 rounded-full" style={{ width: `${incorrectRate}%` }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1"><SkipForward className="w-3 h-3 text-amber-500"/> স্কিপ ({totalSkipped})</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{skippedRate}%</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2">
                        <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${skippedRate}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeQuizSection === 'mistakes' && (
                Object.keys(groupedMistakes).length > 0 ? (
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-100 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-semibold text-slate-800 dark:text-white flex items-center gap-2">
                        <HelpCircle className="w-5 h-5 text-red-500" />
                        ভুল ও এড়িয়ে যাওয়া প্রশ্ন
                      </h2>
                      <span className="px-2.5 py-1 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-medium rounded-full">
                        {mistakes.length} টি প্রশ্ন
                      </span>
                    </div>
                    
                    <div className="space-y-3 mb-4">
                      {Object.entries(groupedMistakes).map(([subject, topics]) => {
                        const isSubjectExpanded = expandedMistakeSubjects[subject];
                        const totalMistakesInSubject = Object.values(topics).flat().length;

                        return (
                          <div key={`mistake-${subject}`} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                            <button
                              onClick={() => toggleMistakeSubject(subject)}
                              className="w-full flex items-center justify-between p-3 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSubjectExpanded ? 'rotate-90' : ''}`} />
                                <Folder className="w-4 h-4 text-indigo-500" />
                                <span className="font-medium text-slate-700 dark:text-slate-300 text-sm">{subject}</span>
                              </div>
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                {totalMistakesInSubject} টি
                              </span>
                            </button>

                            <AnimatePresence>
                              {isSubjectExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden border-t border-slate-200 dark:border-slate-700"
                                >
                                  <div className="p-2 space-y-1 bg-white dark:bg-slate-800">
                                    {Object.entries(topics).map(([topic, topicMistakes]) => {
                                      const topicKey = `${subject}-${topic}`;
                                      const isSelected = selectedMistakeTopics.includes(topicKey);
                                      
                                      return (
                                        <label key={topicKey} className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-slate-600 transition-all">
                                          <div className="flex items-center gap-3">
                                            <input 
                                              type="checkbox" 
                                              checked={isSelected}
                                              onChange={() => toggleMistakeTopic(topicKey)}
                                              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
                                            />
                                            <div className="flex flex-col">
                                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{topic}</span>
                                            </div>
                                          </div>
                                          <span className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                                            {topicMistakes.length}
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      disabled={selectedMistakeTopics.length === 0}
                      onClick={() => {
                        if (onStartCustomQuiz) {
                          const selectedQuestions = selectedMistakeTopics.flatMap(topicKey => {
                            const [subject, topic] = topicKey.split('-');
                            return groupedMistakes[subject][topic];
                          });
                          onStartCustomQuiz(selectedQuestions, 'ভুল ও এড়িয়ে যাওয়া প্রশ্ন');
                        }
                      }}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:dark:bg-slate-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Edit3 className="w-4 h-4" />
                      নির্বাচিত টপিক থেকে কুইজ দিন ({selectedMistakeTopics.length > 0 ? selectedMistakeTopics.flatMap(topicKey => {
                        const [subject, topic] = topicKey.split('-');
                        return groupedMistakes[subject][topic];
                      }).length : 0} প্রশ্ন)
                    </button>
                  </div>
                ) : (
                  <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-80" />
                    <h3 className="text-lg font-medium text-slate-800 dark:text-white mb-1">অভিনন্দন!</h3>
                    <p className="text-slate-500 dark:text-slate-400">আপনার কোনো ভুল বা এড়িয়ে যাওয়া প্রশ্ন নেই।</p>
                  </div>
                )
              )}

              {activeQuizSection === 'history' && (
                <div>
                  <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between px-2 gap-3">
                    <div className="flex items-center gap-2">
                      <Layers className="w-5 h-5 text-slate-500" />
                      <h2 className="text-lg font-semibold text-slate-800 dark:text-white">কুইজ হিস্ট্রি</h2>
                      <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium rounded-full">
                        {Object.keys(groupedQuizzes).length}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {Object.keys(groupedQuizzes).length === 0 ? (
                      <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                        <p className="text-slate-500 dark:text-slate-400">আপনার কোনো কুইজ রেজাল্ট নেই।</p>
                      </div>
                    ) : (
                      Object.entries(groupedQuizzes).map(([tool, subjects]) => {
                        const isToolExpanded = expandedTools[`quiz-${tool}`];
                        const totalQuizzesInTool = Object.values(subjects).flatMap(topics => Object.values(topics).flat()).length;
                        const toolName = TOOL_NAMES[tool] || tool;

                        return (
                          <div key={`quiz-${tool}`} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
                            <button
                              onClick={() => toggleTool(`quiz-${tool}`)}
                              className="w-full flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isToolExpanded ? 'rotate-90' : ''}`} />
                                <Folder className="w-5 h-5 text-teal-500" />
                                <span className="font-medium text-slate-800 dark:text-slate-200 text-sm md:text-base">{toolName}</span>
                              </div>
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2.5 py-1 rounded-full">
                                {totalQuizzesInTool} কুইজ
                              </span>
                            </button>

                            <AnimatePresence>
                              {isToolExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden border-t border-slate-100 dark:border-slate-700"
                                >
                                  <div className="p-2 space-y-2 bg-slate-50/50 dark:bg-slate-900/50">
                                    {Object.entries(subjects).map(([subject, topics]) => {
                                      const subjectKey = `quiz-${tool}-${subject}`;
                                      const isSubjectExpanded = expandedSubjects[subjectKey];
                                      const totalQuizzesInSubject = Object.values(topics).flat().length;

                                      return (
                                        <div key={subjectKey} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                                          <button
                                            onClick={() => toggleSubject(subjectKey)}
                                            className="w-full flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                                          >
                                            <div className="flex items-center gap-2 text-left">
                                              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isSubjectExpanded ? 'rotate-90' : ''}`} />
                                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-1">{subject}</span>
                                            </div>
                                            <span className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                                              {totalQuizzesInSubject}
                                            </span>
                                          </button>

                                          <AnimatePresence>
                                            {isSubjectExpanded && (
                                              <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="overflow-hidden border-t border-slate-100 dark:border-slate-700"
                                              >
                                                <div className="p-2 space-y-2 bg-slate-50/50 dark:bg-slate-900/50">
                                                  {Object.entries(topics).map(([topic, results]) => {
                                                    const topicKey = `quiz-${subjectKey}-${topic}`;
                                                    const isTopicExpanded = expandedTopics[topicKey];

                                                    return (
                                                      <div key={topicKey} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                                                        <button
                                                          onClick={() => toggleTopic(topicKey)}
                                                          className="w-full flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                                                        >
                                                          <div className="flex items-center gap-2 text-left">
                                                            <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isTopicExpanded ? 'rotate-90' : ''}`} />
                                                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-1">{topic}</span>
                                                          </div>
                                                          <span className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                                                            {results.length}
                                                          </span>
                                                        </button>

                                                        <AnimatePresence>
                                                          {isTopicExpanded && (
                                                            <motion.div
                                                              initial={{ height: 0, opacity: 0 }}
                                                              animate={{ height: 'auto', opacity: 1 }}
                                                              exit={{ height: 0, opacity: 0 }}
                                                              className="overflow-hidden border-t border-slate-100 dark:border-slate-700"
                                                            >
                                                              <div className="p-3 bg-white dark:bg-slate-800 space-y-3">
                                                                <div className="flex justify-end mb-2">
                                                                  <button
                                                                    onClick={() => {
                                                                      // Find the note associated with this topic
                                                                      const note = notes.find(n => n.topic === topic && n.subject === subject && n.toolType === tool);
                                                                      if (note && onGenerateNewQuiz) {
                                                                        onGenerateNewQuiz(note);
                                                                      } else {
                                                                        alert("নোটটি খুঁজে পাওয়া যায়নি।");
                                                                      }
                                                                    }}
                                                                    className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 border border-indigo-100 dark:border-indigo-800/50"
                                                                  >
                                                                    <Edit3 className="w-4 h-4" />
                                                                    নতুন কুইজ তৈরি করুন
                                                                  </button>
                                                                </div>

                                                                {/* Sort results by createdAt descending, then map */}
                                                                {results.sort((a, b) => {
                                                                  const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
                                                                  const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
                                                                  return dateB.getTime() - dateA.getTime();
                                                                }).map((result, index) => {
                                                                  const percentage = Math.round((result.score / result.totalQuestions) * 100);
                                                                  let gradeColor = "text-red-500";
                                                                  let bgGradeColor = "bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-900/30";
                                                                  if (percentage >= 80) {
                                                                    gradeColor = "text-emerald-500";
                                                                    bgGradeColor = "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30";
                                                                  } else if (percentage >= 60) {
                                                                    gradeColor = "text-amber-500";
                                                                    bgGradeColor = "bg-amber-50 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/30";
                                                                  }

                                                                  return (
                                                                    <div 
                                                                      key={result.id}
                                                                      className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                                                                    >
                                                                      <div className="flex-1 cursor-pointer" onClick={() => onSelectQuizResult && onSelectQuizResult(result)}>
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                                                            পরীক্ষা {results.length - index}
                                                                          </span>
                                                                          <span className="text-xs text-slate-500 dark:text-slate-400">
                                                                            {(() => {
                                                                              if (!result.createdAt) return 'Just now';
                                                                              const date = result.createdAt.toDate ? result.createdAt.toDate() : new Date(result.createdAt);
                                                                              return isNaN(date.getTime()) ? 'Just now' : format(date, 'dd MMM, yy • hh:mm a');
                                                                            })()}
                                                                          </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                                                          <span className="flex items-center gap-1" title="Total">
                                                                            <HelpCircle className="w-3.5 h-3.5" /> {result.totalQuestions}
                                                                          </span>
                                                                          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400" title="Correct">
                                                                            <CheckCircle2 className="w-3.5 h-3.5" /> {result.correctCount}
                                                                          </span>
                                                                          <span className="flex items-center gap-1 text-red-600 dark:text-red-400" title="Incorrect">
                                                                            <XCircle className="w-3.5 h-3.5" /> {result.incorrectCount}
                                                                          </span>
                                                                        </div>
                                                                      </div>
                                                                      
                                                                      <div className="flex items-center gap-3">
                                                                        <div className={`flex flex-col items-center justify-center px-2 py-1 rounded-lg border ${bgGradeColor}`}>
                                                                          <span className={`text-sm font-bold ${gradeColor} leading-none`}>
                                                                            {percentage}%
                                                                          </span>
                                                                        </div>
                                                                        
                                                                        <button
                                                                          onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            if (onRetakeQuiz) onRetakeQuiz(result);
                                                                          }}
                                                                          className="p-2 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                                                                          title="পুনরায় পরীক্ষা দিন"
                                                                        >
                                                                          <Activity className="w-4 h-4" />
                                                                        </button>
                                                                      </div>
                                                                    </div>
                                                                  );
                                                                })}
                                                              </div>
                                                            </motion.div>
                                                          )}
                                                        </AnimatePresence>
                                                      </div>
                                                    );
                                                  })}
                                                </div>
                                              </motion.div>
                                            )}
                                          </AnimatePresence>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {activeQuizSection === 'bookmarks' && (
                Object.keys(groupedBookmarks).length > 0 ? (
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-100 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-semibold text-slate-800 dark:text-white flex items-center gap-2">
                        <Bookmark className="w-5 h-5 text-amber-500" />
                        বুকমার্ক করা প্রশ্ন
                      </h2>
                      <span className="px-2.5 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 text-xs font-medium rounded-full">
                        {bookmarks.length} টি প্রশ্ন
                      </span>
                    </div>
                    
                    <div className="space-y-3 mb-4">
                      {Object.entries(groupedBookmarks).map(([subject, topics]) => {
                        const isSubjectExpanded = expandedBookmarkSubjects[subject];
                        const totalBookmarksInSubject = Object.values(topics).flat().length;

                        return (
                          <div key={`bookmark-${subject}`} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                            <button
                              onClick={() => toggleBookmarkSubject(subject)}
                              className="w-full flex items-center justify-between p-3 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSubjectExpanded ? 'rotate-90' : ''}`} />
                                <Folder className="w-4 h-4 text-indigo-500" />
                                <span className="font-medium text-slate-700 dark:text-slate-300 text-sm">{subject}</span>
                              </div>
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                {totalBookmarksInSubject} টি
                              </span>
                            </button>

                            <AnimatePresence>
                              {isSubjectExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden border-t border-slate-200 dark:border-slate-700"
                                >
                                  <div className="p-2 space-y-1 bg-white dark:bg-slate-800">
                                    {Object.entries(topics).map(([topic, topicBookmarks]) => {
                                      const topicKey = `${subject}-${topic}`;
                                      const isSelected = selectedBookmarkTopics.includes(topicKey);
                                      
                                      return (
                                        <label key={topicKey} className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-slate-600 transition-all">
                                          <div className="flex items-center gap-3">
                                            <input 
                                              type="checkbox" 
                                              checked={isSelected}
                                              onChange={() => toggleBookmarkTopic(topicKey)}
                                              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
                                            />
                                            <div className="flex flex-col">
                                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{topic}</span>
                                            </div>
                                          </div>
                                          <span className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                                            {topicBookmarks.length}
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      disabled={selectedBookmarkTopics.length === 0}
                      onClick={() => {
                        if (onStartCustomQuiz) {
                          const selectedQuestions = selectedBookmarkTopics.flatMap(topicKey => {
                            const [subject, topic] = topicKey.split('-');
                            return groupedBookmarks[subject][topic].map(b => ({
                              id: b.questionId || b.id,
                              question: b.question,
                              options: b.options,
                              correctAnswer: b.correctAnswer,
                              explanation: b.explanation
                            }));
                          });
                          onStartCustomQuiz(selectedQuestions, 'বুকমার্ক করা প্রশ্ন');
                        }
                      }}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:dark:bg-slate-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Edit3 className="w-4 h-4" />
                      নির্বাচিত টপিক থেকে কুইজ দিন ({selectedBookmarkTopics.length > 0 ? selectedBookmarkTopics.flatMap(topicKey => {
                        const [subject, topic] = topicKey.split('-');
                        return groupedBookmarks[subject][topic];
                      }).length : 0} প্রশ্ন)
                    </button>
                  </div>
                ) : (
                  <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <Bookmark className="w-12 h-12 text-amber-500 mx-auto mb-3 opacity-80" />
                    <h3 className="text-lg font-medium text-slate-800 dark:text-white mb-1">কোনো বুকমার্ক নেই</h3>
                    <p className="text-slate-500 dark:text-slate-400">আপনি এখনও কোনো প্রশ্ন বুকমার্ক করেননি।</p>
                  </div>
                )
              )}

              {activeQuizSection === 'model_test' && (
                <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                  <GraduationCap className="w-12 h-12 text-blue-500 mx-auto mb-3 opacity-80" />
                  <h3 className="text-lg font-medium text-slate-800 dark:text-white mb-1">মডেল টেস্ট</h3>
                  <p className="text-slate-500 dark:text-slate-400">এই ফিচারটি শীঘ্রই আসছে।</p>
                </div>
              )}

              {activeQuizSection === 'bank_archive' && (
                <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                  <Lock className="w-12 h-12 text-slate-400 mx-auto mb-3 opacity-80" />
                  <h3 className="text-lg font-medium text-slate-800 dark:text-white mb-1">ব্যাংক আর্কাইভ</h3>
                  <p className="text-slate-500 dark:text-slate-400">প্রিমিয়াম ফিচার। শীঘ্রই আসছে।</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* Data Management Section */}
      <div className="mt-8 pt-8 border-t border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">ডেটা ম্যানেজমেন্ট</h3>
        <div className="flex flex-col sm:flex-row gap-4">
          <button
            onClick={handleExport}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
          >
            <Download className="w-5 h-5 text-indigo-500" />
            ডেটা এক্সপোর্ট করুন (Backup)
          </button>
          
          <label className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm cursor-pointer">
            <Upload className="w-5 h-5 text-emerald-500" />
            ডেটা ইমপোর্ট করুন (Restore)
            <input 
              type="file" 
              accept=".json" 
              className="hidden" 
              onChange={handleImport}
            />
          </label>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 text-center">
          আপনার সমস্ত নোট এবং কুইজ রেজাল্ট একটি JSON ফাইল হিসেবে ডাউনলোড করে ব্যাকআপ রাখতে পারেন। পরবর্তীতে সেই ফাইল আপলোড করে ডেটা রিস্টোর করতে পারবেন।
        </p>
      </div>
    </div>
  );
}
