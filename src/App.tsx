import { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, serverTimestamp, setDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import Auth from './components/Auth';
import Navigation from './components/Navigation';
import NoteGenerator from './components/NoteGenerator';
import NoteViewer from './components/NoteViewer';
import AIAssistant from './components/AIAssistant';
import Profile from './components/Profile';
import QuizGeneratorModal from './components/QuizGeneratorModal';
import QuizInterface from './components/QuizInterface';
import QuizResults from './components/QuizResults';
import { generateNote, generateQuiz } from './services/geminiService';
import { fixNumberingFormat } from './utils/formatUtils';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpenCheck } from 'lucide-react';
import { QuizQuestion, QuizResult, QuizQuestionWithAnswer } from './types';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [currentView, setCurrentView] = useState<'home' | 'profile'>('home');
  const [darkMode, setDarkMode] = useState(false);
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentNote, setCurrentNote] = useState<{ subject: string; topic: string; content: string; id?: string; title?: string; toolType?: string; savedQuiz?: any } | null>(null);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);

  // Quiz State
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [isQuizActive, setIsQuizActive] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizTimeLimit, setQuizTimeLimit] = useState(10);
  const [quizNegativeMark, setQuizNegativeMark] = useState(0.50);
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      
      if (currentUser) {
        // Ensure user profile exists in Firestore
        const checkProfile = async (retries = 3) => {
          try {
            const userDocRef = doc(db, 'users', currentUser.uid);
            const userDoc = await getDoc(userDocRef);
            
            if (!userDoc.exists()) {
              const userData: any = {
                uid: currentUser.uid,
                email: currentUser.email || '',
                role: 'user',
                createdAt: serverTimestamp()
              };
              
              if (currentUser.displayName) userData.displayName = currentUser.displayName;
              if (currentUser.photoURL) userData.photoURL = currentUser.photoURL;
              
              await setDoc(userDocRef, userData);
              console.log("User profile created successfully");
            }
          } catch (e: any) {
            console.error("Error checking/creating user profile:", e);
            if (retries > 0 && (e.message?.includes('offline') || e.message?.includes('Cloud Firestore backend'))) {
              console.log(`Retrying profile check in 5s... (${retries} left)`);
              setTimeout(() => checkProfile(retries - 1), 5000);
            }
          }
        };
        
        checkProfile();
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const handleGenerateNote = async (subject: string, topic: string, toolType: string) => {
    if (!user) return;
    setIsGenerating(true);
    try {
      const { title, content } = await generateNote(subject, topic, toolType);
      const formattedContent = fixNumberingFormat(content);
      
      // Save to Firestore
      const noteRef = await addDoc(collection(db, 'notes'), {
        userId: user.uid,
        subject,
        topic,
        toolType,
        title,
        content: formattedContent,
        createdAt: serverTimestamp()
      });

      setCurrentNote({ id: noteRef.id, subject, topic, toolType, title, content: formattedContent });
    } catch (error: any) {
      console.error("Error generating note:", error);
      const isRateLimit = error?.status === 429 || 
                         error?.code === 429 || 
                         error?.message?.includes("429") || 
                         error?.message?.includes("RESOURCE_EXHAUSTED");
      
      if (isRateLimit) {
        alert("এআই সার্ভারে অতিরিক্ত চাপ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। (Rate Limit Exceeded)");
      } else {
        alert("নোট তৈরিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAppendToNote = async (appendedContent: string) => {
    if (!currentNote || !user) return;
    
    const formattedAppended = fixNumberingFormat(appendedContent);
    const newContent = currentNote.content + "\n\n" + formattedAppended;
    setCurrentNote({ ...currentNote, content: newContent });
    
    if (currentNote.id) {
      try {
        await setDoc(doc(db, 'notes', currentNote.id), {
          content: newContent
        }, { merge: true });
      } catch (e) {
        console.error("Error updating note in DB:", e);
      }
    }
  };

  const handleGenerateQuiz = async (numQuestions: number, timeLimit: number, negativeMark: number) => {
    if (!currentNote || !user) return;
    setIsQuizModalOpen(false);
    setIsGeneratingQuiz(true);
    setQuizTimeLimit(timeLimit);
    setQuizNegativeMark(negativeMark);

    try {
      const questions = await generateQuiz(currentNote.content, numQuestions);
      if (!questions || questions.length === 0) {
        throw new Error("No questions generated");
      }
      setQuizQuestions(questions);
      
      if (currentNote.id && currentNote.id !== 'unsaved') {
        const noteRef = doc(db, 'notes', currentNote.id);
        await updateDoc(noteRef, {
          savedQuiz: {
            questions,
            timeLimit,
            negativeMark,
            generatedAt: new Date().toISOString()
          }
        });
        setCurrentNote({
          ...currentNote,
          savedQuiz: { questions, timeLimit, negativeMark }
        });
      }

      setIsQuizActive(true);
    } catch (error: any) {
      console.error("Error generating quiz:", error);
      const isRateLimit = error?.status === 429 || 
                         error?.code === 429 || 
                         error?.message?.includes("429") || 
                         error?.message?.includes("RESOURCE_EXHAUSTED");
      
      if (isRateLimit) {
        alert("এআই সার্ভারে অতিরিক্ত চাপ রয়েছে। কুইজ তৈরি করা সম্ভব হয়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।");
      } else {
        alert("Failed to generate quiz. Please try again.");
      }
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleQuizFinish = async (
    questionsWithAnswers: QuizQuestionWithAnswer[],
    timeSpent: number,
    score: number,
    correctCount: number,
    incorrectCount: number,
    skippedCount: number
  ) => {
    if (!user || !currentNote) return;

    const result: QuizResult = {
      userId: user.uid,
      noteId: currentNote.id || 'unsaved',
      noteTitle: currentNote.title || currentNote.topic,
      toolType: currentNote.toolType || 'subject',
      subject: currentNote.subject || 'Unknown',
      topic: currentNote.topic || 'Unknown',
      questions: questionsWithAnswers,
      totalQuestions: questionsWithAnswers.length,
      timeSpent,
      timeLimit: quizTimeLimit,
      score,
      correctCount,
      incorrectCount,
      skippedCount,
      negativeMark: quizNegativeMark,
      createdAt: new Date().toISOString(),
    };

    setQuizResult(result);
    setIsQuizActive(false);

    try {
      const docRef = await addDoc(collection(db, 'quizResults'), {
        ...result,
        createdAt: serverTimestamp()
      });
      setQuizResult(prev => prev ? { ...prev, id: docRef.id } : null);
    } catch (error) {
      console.error("Error saving quiz result:", error);
    }
  };

  if (!isAuthReady) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900"><div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div></div>;
  }

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 transition-colors duration-300 font-sans`}>
      {!user ? (
        <Auth />
      ) : (
        <>
          <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-6 py-4">
            <div className="max-w-6xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-xl cursor-pointer" onClick={() => { setCurrentView('home'); setCurrentNote(null); }}>
                <BookOpenCheck className="w-6 h-6" />
                <span>বিসিএস প্রস্তুতি</span>
              </div>
              {currentNote && currentView === 'home' && (
                <div className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate max-w-[200px] sm:max-w-md">
                  {currentNote.subject} &gt; {currentNote.topic}
                </div>
              )}
            </div>
          </header>

          <main className="px-4 py-8 max-w-6xl mx-auto">
            <AnimatePresence mode="wait">
              {currentView === 'home' ? (
                <motion.div
                  key="home"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-8"
                >
                  {!currentNote && (
                    <div className="text-center mb-12">
                      <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-4">
                        আপনার স্মার্ট <span className="text-blue-600 dark:text-blue-400">স্টাডি পার্টনার</span>
                      </h1>
                      <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                        যেকোনো বিষয়ের উপর এআই দিয়ে তৈরি করুন পূর্ণাঙ্গ, নির্ভুল এবং আকর্ষণীয় নোট।
                      </p>
                    </div>
                  )}

                  {!currentNote && (
                    <NoteGenerator onGenerate={handleGenerateNote} isGenerating={isGenerating} />
                  )}

                  {currentNote && !isQuizActive && !quizResult && (
                    <div className="relative">
                      <NoteViewer 
                        id={currentNote.id}
                        title={currentNote.title}
                        subject={currentNote.subject}
                        topic={currentNote.topic}
                        content={currentNote.content} 
                        onOpenAssistant={() => setIsAssistantOpen(true)}
                        onGenerateQuiz={() => setIsQuizModalOpen(true)}
                        hasSavedQuiz={!!currentNote.savedQuiz}
                        onStartSavedQuiz={() => {
                          if (currentNote.savedQuiz) {
                            setQuizQuestions(currentNote.savedQuiz.questions);
                            setQuizTimeLimit(currentNote.savedQuiz.timeLimit);
                            setQuizNegativeMark(currentNote.savedQuiz.negativeMark);
                            setIsQuizActive(true);
                          }
                        }}
                        onDelete={() => {
                          setCurrentView('profile');
                          setCurrentNote(null);
                        }}
                        onUpdateContent={(newContent) => {
                          if (currentNote.id) {
                            setCurrentNote({ ...currentNote, content: newContent });
                            updateDoc(doc(db, 'notes', currentNote.id), {
                              content: newContent
                            }).catch(console.error);
                          }
                        }}
                      />
                      {isGeneratingQuiz && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                          <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full mx-4 border border-slate-200 dark:border-slate-700">
                            <div className="relative">
                              <div className="w-16 h-16 border-4 border-blue-100 dark:border-blue-900/50 border-t-blue-600 dark:border-t-blue-500 rounded-full animate-spin"></div>
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-6 h-6 bg-blue-600 dark:bg-blue-500 rounded-full animate-pulse"></div>
                              </div>
                            </div>
                            <div className="text-center space-y-2">
                              <h3 className="text-xl font-bold text-slate-800 dark:text-white">কুইজ তৈরি হচ্ছে</h3>
                              <p className="text-sm text-slate-500 dark:text-slate-400">অনুগ্রহ করে অপেক্ষা করুন, এআই আপনার জন্য প্রশ্ন প্রস্তুত করছে...</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {isQuizActive && (
                    <QuizInterface
                      questions={quizQuestions}
                      timeLimit={quizTimeLimit}
                      negativeMark={quizNegativeMark}
                      subject={currentNote?.subject}
                      topic={currentNote?.topic}
                      onFinish={handleQuizFinish}
                      onCancel={() => setIsQuizActive(false)}
                    />
                  )}

                  {quizResult && (
                    <QuizResults
                      result={quizResult}
                      onRetake={() => {
                        setQuizResult(null);
                        setIsQuizModalOpen(true);
                      }}
                      onBackToNote={() => setQuizResult(null)}
                    />
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="profile"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <Profile 
                    onSelectNote={(note) => {
                      setCurrentNote(note);
                      setCurrentView('home');
                    }}
                    onSelectQuizResult={async (result) => {
                      setQuizResult(result);
                      setCurrentView('home');
                      
                      // Fetch the note content if we have the noteId
                      if (result.noteId && result.noteId !== 'unsaved') {
                        try {
                          const noteDoc = await getDoc(doc(db, 'notes', result.noteId));
                          if (noteDoc.exists()) {
                            const noteData = noteDoc.data();
                            setCurrentNote({
                              id: noteDoc.id,
                              subject: noteData.subject,
                              topic: noteData.topic,
                              content: noteData.content,
                              title: noteData.title,
                              toolType: noteData.toolType,
                              savedQuiz: noteData.savedQuiz
                            });
                          } else {
                            // Fallback if note is deleted
                            setCurrentNote({
                              id: result.noteId,
                              title: result.noteTitle,
                              subject: '',
                              topic: result.noteTitle,
                              content: 'এই নোটটি মুছে ফেলা হয়েছে।'
                            });
                          }
                        } catch (error) {
                          console.error("Error fetching note:", error);
                        }
                      } else {
                        setCurrentNote({
                          id: result.noteId,
                          title: result.noteTitle,
                          subject: '',
                          topic: result.noteTitle,
                          content: 'এই নোটটি সংরক্ষিত নেই।'
                        });
                      }
                    }}
                    onRetakeQuiz={async (result) => {
                      const originalQuestions = result.questions.map(q => {
                        const { userAnswer, ...rest } = q;
                        return rest;
                      });
                      setQuizQuestions(originalQuestions);
                      setQuizTimeLimit(result.timeLimit);
                      setQuizNegativeMark(result.negativeMark);
                      
                      setIsQuizActive(true);
                      setQuizResult(null);
                      setCurrentView('home');

                      if (result.noteId && result.noteId !== 'unsaved') {
                        try {
                          const noteDoc = await getDoc(doc(db, 'notes', result.noteId));
                          if (noteDoc.exists()) {
                            const noteData = noteDoc.data();
                            setCurrentNote({
                              id: noteDoc.id,
                              subject: noteData.subject,
                              topic: noteData.topic,
                              content: noteData.content,
                              title: noteData.title,
                              toolType: noteData.toolType,
                              savedQuiz: noteData.savedQuiz
                            });
                          } else {
                            setCurrentNote({
                              id: result.noteId,
                              title: result.noteTitle,
                              subject: '',
                              topic: result.noteTitle,
                              content: 'এই নোটটি মুছে ফেলা হয়েছে।'
                            });
                          }
                        } catch (error) {
                          console.error("Error fetching note:", error);
                        }
                      } else {
                        setCurrentNote({
                          id: result.noteId,
                          title: result.noteTitle,
                          subject: '',
                          topic: result.noteTitle,
                          content: 'এই নোটটি সংরক্ষিত নেই।'
                        });
                      }
                    }}
                    onGenerateNewQuiz={(note) => {
                      setCurrentNote(note);
                      setIsQuizModalOpen(true);
                      setQuizResult(null);
                      setIsQuizActive(false);
                      setCurrentView('home');
                    }}
                    onStartCustomQuiz={(questions, title) => {
                      setQuizQuestions(questions);
                      setQuizTimeLimit(questions.length); // 1 minute per question
                      setQuizNegativeMark(0.25); // Default negative mark
                      setIsQuizActive(true);
                      setQuizResult(null);
                      setCurrentView('home');
                      setCurrentNote({
                        id: 'custom-mistakes',
                        title: title || 'ভুল ও এড়িয়ে যাওয়া প্রশ্ন',
                        subject: 'Custom',
                        topic: 'Mistakes',
                        content: 'এটি আপনার ভুল ও এড়িয়ে যাওয়া প্রশ্নগুলোর একটি কাস্টম কুইজ।'
                      });
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          {!isQuizActive && (
            <Navigation 
              currentView={currentView} 
              setCurrentView={setCurrentView} 
              darkMode={darkMode} 
              setDarkMode={setDarkMode}
              onHomeClick={() => {
                setCurrentNote(null);
                setIsQuizActive(false);
                setQuizResult(null);
              }}
            />
          )}

          {currentNote && (
            <AIAssistant 
              isOpen={isAssistantOpen} 
              onClose={() => setIsAssistantOpen(false)} 
              noteContent={currentNote.content}
              topic={currentNote.topic}
              subject={currentNote.subject}
              onAppendToNote={handleAppendToNote}
            />
          )}

          <QuizGeneratorModal
            isOpen={isQuizModalOpen}
            onClose={() => setIsQuizModalOpen(false)}
            onStartQuiz={handleGenerateQuiz}
          />
        </>
      )}
    </div>
  );
}
