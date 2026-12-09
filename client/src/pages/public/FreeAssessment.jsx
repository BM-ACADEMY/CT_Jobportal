import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Sparkles, ArrowRight, ArrowLeft, Loader2, Target, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

import { useAuth } from '../../context/AuthContext';
import { trackEvent } from '../../utils/analytics';

const API = import.meta.env.VITE_API_BASE_URL;

const FreeAssessment = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  // Ad event: someone opened the free skill test (Meta ViewContent).
  useEffect(() => { trackEvent('free_assessment_view', { content_name: 'Free skill test' }); }, []);

  const [step, setStep] = useState('entry'); // entry, test, lead, results
  const [skills, setSkills] = useState([]);
  const [skillsLoaded, setSkillsLoaded] = useState(false);
  const [skillKey, setSkillKey] = useState('');
  const [skill, setSkill] = useState(''); // label shown to the student
  const [level, setLevel] = useState('medium');
  const difficulty = level; // easy, medium or hard, chosen by the student
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [attemptToken, setAttemptToken] = useState(''); // signed by the server; the answers never reach the browser
  const [resultToken, setResultToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // Test state
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(0);
  
  // Lead Capture state
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [answersForSave, setAnswersForSave] = useState(null);
  const [savingPhone, setSavingPhone] = useState(false);

  // Only skills that have reviewed questions are listed, so there are no typos and no dead ends.
  useEffect(() => {
    axios.get(`${API}/assessments/skills`)
      .then((res) => setSkills(Array.isArray(res.data) ? res.data : []))
      .catch(() => setSkills([]))
      .finally(() => setSkillsLoaded(true));
  }, []);

  const startAssessment = async (e) => {
    e.preventDefault();
    if (!skillKey) return toast.error('Please choose a skill');

    setLoading(true);
    try {
      const res = await axios.get(`${API}/assessments/bank`, { params: { category: skillKey, level } });
      setQuestions(res.data.questions);
      setSkill(res.data.skill);
      if (res.data.level) setLevel(res.data.level);
      setAttemptToken(res.data.attemptToken);
      setStep('test');
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not start this test. Please try another skill.');
    } finally {
      setLoading(false);
    }
  };

  const handleOptionSelect = (opt) => {
    setAnswers(prev => ({ ...prev, [currentQIndex]: opt }));
  };

  const nextQuestion = async () => {
    if (currentQIndex < questions.length - 1) {
      setCurrentQIndex(prev => prev + 1);
    } else {
      // The server scores the test; the browser never sees the correct answers.
      if (submitting) return;
      setSubmitting(true);
      let result;
      try {
        const byId = Object.fromEntries(questions.map((q, idx) => [q.id, answers[idx]]));
        const res = await axios.post(`${API}/assessments/bank/submit`, { category: skillKey, attemptToken, answers: byId });
        result = res.data;
      } catch (err) {
        toast.error(err.response?.data?.msg || 'Could not score your test. Please try again.');
        setSubmitting(false);
        return;
      }
      setSubmitting(false);
      setScore(result.score);
      setResultToken(result.resultToken);
      // The right answers arrive only now, after marking, for the review screen.
      const review = new Map((result.review || []).map((r) => [r.id, r]));
      setQuestions(questions.map((q) => ({ ...q, correct_option: review.get(q.id)?.correct_option, explanation: review.get(q.id)?.explanation })));

      if (user?.role === 'jobseeker') {
        try {
          const saved = await axios.post(`${API}/skill-tests/save`, { resultToken: result.resultToken, answers });
          navigate(saved.data?.passed && saved.data?.certificateCode ? `/skill-certificate/${saved.data.certificateCode}` : '/candidate/skill-tests');
        } catch (err) {
          if (err.response?.data?.code === 'PHONE_REQUIRED') {
            // Keep the answers on screen and ask for the number first.
            setAnswersForSave(answers);
            setStep('phone');
            return;
          }
          toast.error("Failed to save score, but redirecting.");
          navigate('/candidate/skill-tests');
        }
      } else {
        setStep('lead');
      }
    }
  };

  const prevQuestion = () => {
    if (currentQIndex > 0) {
      setCurrentQIndex(prev => prev - 1);
    }
  };

  const showResults = (e) => {
    e.preventDefault();
    if (!leadName || !leadPhone) return toast.error('Please enter your details to view results.');
    setStep('results');
  };

  if (step === 'entry') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8 text-center space-y-6 relative">
          <button 
            onClick={() => navigate(-1)}
            className="absolute top-6 left-6 text-slate-400 hover:text-slate-700 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
            <Sparkles size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Free Skill Assessment</h1>
            <p className="text-sm text-slate-500 mt-2">Pick your skill and level, answer 10 questions and show recruiters what you can do. It is free.</p>
          </div>
          
          <form onSubmit={startAssessment} className="space-y-4 text-left">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Skill to Test</label>
              <select
                value={skillKey}
                onChange={e => {
                  setSkillKey(e.target.value);
                  const offered = skills.find((c) => c.key === e.target.value)?.levels || ['medium'];
                  if (!offered.includes(level)) setLevel(offered.includes('medium') ? 'medium' : offered[0]);
                }}
                disabled={!skillsLoaded || skills.length === 0}
                className="mt-1.5 h-12 w-full rounded-xl border border-input bg-white px-3 text-sm font-medium text-slate-800"
              >
                <option value="">{!skillsLoaded ? 'Loading skills...' : skills.length ? 'Choose a skill' : 'Tests are being prepared'}</option>
                {[...new Set(skills.map((c) => c.industry || 'Other'))].map((ind) => (
                  <optgroup key={ind} label={ind}>
                    {skills.filter((c) => (c.industry || 'Other') === ind).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </optgroup>
                ))}
              </select>
              {skillsLoaded && skills.length === 0 && (
                <p className="text-xs text-amber-600 font-semibold mt-2">Tests are being prepared. Please check back soon.</p>
              )}
            </div>
            {skillKey && (
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Level</label>
                <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Level">
                  {[['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']].map(([key, label]) => {
                    const offered = (skills.find((c) => c.key === skillKey)?.levels || ['medium']).includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={level === key}
                        disabled={!offered}
                        onClick={() => setLevel(key)}
                        className={`h-11 rounded-xl border-2 text-sm font-bold transition-all ${level === key ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600'} ${offered ? '' : 'opacity-40 cursor-not-allowed'}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">Easy: basics. Medium: what a fresher needs on the job. Hard: real situations.</p>
              </div>
            )}
            <Button 
              type="submit" 
              disabled={loading || !skillKey} 
              className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold gap-2 mt-4 transition-all"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : 'Start Assessment'}
              {!loading && <ArrowRight size={18} />}
            </Button>
            
            {loading && (
              <p className="text-center text-xs text-slate-500 font-semibold animate-pulse mt-3">
                Preparing your questions...
              </p>
            )}
          </form>
        </div>
      </div>
    );
  }

  if (step === 'test') {
    const q = questions[currentQIndex];
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 min-h-[80vh]">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-lg font-black text-slate-900 capitalize">{skill} Assessment</h2>
            <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">{difficulty} Level</p>
          </div>
          <div className="text-sm font-bold text-slate-500">
            Question {currentQIndex + 1} of {questions.length}
          </div>
        </div>
        
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <pre className="text-lg md:text-xl font-bold text-slate-800 mb-6 whitespace-pre-wrap font-sans leading-relaxed">
            {q.question}
          </pre>
          <div className="space-y-3">
            {Object.entries(q.options).map(([key, val]) => {
              const isSelected = answers[currentQIndex] === key;
              return (
                <div 
                  key={key}
                  onClick={() => handleOptionSelect(key)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${isSelected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50'}`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full shrink-0 border-2 flex items-center justify-center ${isSelected ? 'border-emerald-500 text-emerald-600' : 'border-slate-300'}`}>
                      {isSelected && <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />}
                    </div>
                    <pre className={`text-sm font-medium pt-0.5 whitespace-pre-wrap font-sans ${isSelected ? 'text-emerald-900' : 'text-slate-700'}`}>{val}</pre>
                  </div>
                </div>
              );
            })}
          </div>
          
          <div className="mt-8 flex justify-between items-center">
            <Button 
              onClick={prevQuestion}
              disabled={currentQIndex === 0}
              variant="outline"
              className="rounded-xl border-slate-200 text-slate-600 font-bold h-11 px-6 disabled:opacity-30"
            >
              Previous
            </Button>
            <Button 
              onClick={nextQuestion}
              disabled={!answers[currentQIndex] || submitting}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 px-8 gap-2"
            >
              {currentQIndex === questions.length - 1 ? 'Finish Assessment' : 'Next Question'}
              <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const savePhone = async (e) => {
    e.preventDefault();
    if (!/^(\+?91|0)?[6-9]\d{9}$/.test(leadPhone.replace(/[\s-]/g, ''))) return toast.error('Please enter a valid 10-digit mobile number.');
    setSavingPhone(true);
    try {
      const saved = await axios.post(`${API}/skill-tests/save`, { resultToken, answers: answersForSave || answers, phone: leadPhone });
      navigate(saved.data?.passed && saved.data?.certificateCode ? `/skill-certificate/${saved.data.certificateCode}` : '/candidate/skill-tests');
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not save. Please try again.');
    } finally { setSavingPhone(false); }
  };

  if (step === 'phone') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <form onSubmit={savePhone} className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8 text-center space-y-5">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">One last step</h1>
          <p className="text-sm text-slate-500">Add your mobile number to save your score. We use it only to reach you about your jobs and sessions.</p>
          <input type="tel" inputMode="numeric" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} placeholder="10-digit mobile number" className="w-full h-12 rounded-xl border border-slate-200 px-4 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500" />
          <Button type="submit" disabled={savingPhone} className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">{savingPhone ? 'Saving...' : 'Save my score'}</Button>
        </form>
      </div>
    );
  }

  if (step === 'lead') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <Target size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Assessment Complete!</h1>
            <p className="text-sm text-slate-500 mt-2">You have successfully answered all {questions.length} questions. Enter your details below to instantly unlock your score and detailed explanations.</p>
          </div>
          
          <div className="space-y-4 text-left">
            <Button 
              onClick={() => {
                localStorage.setItem('pendingAssessment', JSON.stringify({
                  skill, difficulty, score, total: questions.length, 
                  percentage: Math.round((score / questions.length) * 100),
                  passed: (score / questions.length) >= 0.6,
                  resultToken, answers
                }));
                navigate(`/register?fromAssessment=true`);
              }}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 mt-4 transition-transform hover:scale-105"
            >
              Create Free Account to Unlock Results <ArrowRight size={18} />
            </Button>
            <p className="text-xs text-center text-slate-400 font-semibold mt-2">
              Takes less than 30 seconds. No credit card required.
            </p>
            <p className="text-xs text-center text-slate-500 font-semibold mt-4">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('pendingAssessment', JSON.stringify({
                    skill, difficulty, score, total: questions.length,
                    percentage: Math.round((score / questions.length) * 100),
                    passed: (score / questions.length) >= 0.6,
                    resultToken, answers
                  }));
                  navigate('/login');
                }}
                className="text-emerald-700 font-bold hover:underline"
              >
                Sign in to see your marks
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'results') {
    const percentage = Math.round((score / questions.length) * 100);
    const passed = percentage >= 60;
    
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8 text-center space-y-6">
          <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center ${passed ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
            {passed ? <CheckCircle2 size={40} /> : <AlertCircle size={40} />}
          </div>
          
          <div>
            <h1 className="text-3xl font-black text-slate-900">{percentage}% Score</h1>
            <p className="text-sm font-medium text-slate-500 mt-2">
              Hey {leadName}, you scored {score} out of {questions.length} on the {skill} assessment.
            </p>
          </div>
          
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-sm text-slate-700 font-medium">
            Register now to save your verified skill badge to your profile and let recruiters find you!
          </div>
          
          <div className="space-y-3 pt-2">
            <Button 
              onClick={() => navigate('/register')}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              Create Free Account
            </Button>
            <Button 
              variant="outline"
              onClick={() => {
                setStep('entry');
                setSkill('');
                setAnswers({});
                setScore(0);
                setCurrentQIndex(0);
              }}
              className="w-full h-12 rounded-xl border-slate-200 text-slate-600 font-bold"
            >
              Take Another Test
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default FreeAssessment;
