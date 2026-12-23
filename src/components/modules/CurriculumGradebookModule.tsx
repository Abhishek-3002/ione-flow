import {useState} from 'react';
import {BookMarked, CheckCircle2, ClipboardList, Plus, Play, Award} from 'lucide-react';
import {CurriculumItem, QuestionBankItem} from '../../types/erp';
import {computeCurriculumCompletion, evaluateObjectiveQuiz} from '../../utils/erpLogic';

interface CurriculumGradebookModuleProps {
  initialTab?: 'curriculum' | 'gradebook';
  curriculum: CurriculumItem[];
  questionBank: QuestionBankItem[];
  institutionId: string;
  onSaveCurriculum: (next: CurriculumItem[]) => void;
  onSaveQuestions: (next: QuestionBankItem[]) => void;
}

export function CurriculumGradebookModule({
  initialTab = 'curriculum',
  curriculum,
  questionBank,
  institutionId,
  onSaveCurriculum,
  onSaveQuestions,
}: CurriculumGradebookModuleProps) {
  const [tab, setTab] = useState<'curriculum' | 'gradebook'>(initialTab);
  const [newChapter, setNewChapter] = useState({className: 'Class 10', subject: 'Mathematics', unit: 'Unit 6', chapterTitle: '', learningObjective: '', targetMonth: 'Feb 2027', teacherName: 'Ananya Verma'});
  const [newQ, setNewQ] = useState({subject: 'Mathematics', className: 'Class 10', question: '', optA: '', optB: '', optC: '', optD: '', correctIdx: 0, marks: 2});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<ReturnType<typeof evaluateObjectiveQuiz> | null>(null);

  const summary = computeCurriculumCompletion(curriculum);
  const mcqs = questionBank.filter((q) => q.type === 'mcq');

  const addChapter = () => {
    if (!newChapter.chapterTitle.trim()) return;
    const item: CurriculumItem = {
      id: `cur-${Date.now()}`,
      institutionId,
      ...newChapter,
      status: 'planned',
      completionPercent: 0,
    };
    onSaveCurriculum([item, ...curriculum]);
    setNewChapter({...newChapter, chapterTitle: '', learningObjective: ''});
  };

  const updateProgress = (id: string, pct: number) => {
    onSaveCurriculum(
      curriculum.map((c) =>
        c.id === id
          ? {
              ...c,
              completionPercent: pct,
              status: pct >= 100 ? 'completed' : pct > 0 ? 'in_progress' : 'planned',
            }
          : c
      )
    );
  };

  const addQuestion = () => {
    if (!newQ.question.trim() || !newQ.optA.trim() || !newQ.optB.trim()) return;
    const q: QuestionBankItem = {
      id: `qb-${Date.now()}`,
      institutionId,
      subject: newQ.subject,
      className: newQ.className,
      type: 'mcq',
      question: newQ.question,
      options: [newQ.optA, newQ.optB, newQ.optC || 'None', newQ.optD || 'All of the above'],
      correctOptionIndex: newQ.correctIdx,
      marks: newQ.marks,
      difficulty: 'medium',
    };
    onSaveQuestions([q, ...questionBank]);
    setNewQ({...newQ, question: '', optA: '', optB: '', optC: '', optD: ''});
  };

  const runAutoCheck = () => {
    setQuizResult(evaluateObjectiveQuiz(mcqs, quizAnswers));
  };

  const inputClass =
    'w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs text-[#0b1f3a] outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#081221] dark:text-white';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            Curriculum, Assessment &amp; Gradebook
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Track syllabus completion, yearly lesson maps, question bank, and automated objective-question checking.
          </p>
        </div>
        <div className="flex gap-1.5 rounded-xl border border-[#dce3ec] bg-white p-1 dark:border-[#223859] dark:bg-[#0f1d32]">
          <button
            type="button"
            onClick={() => setTab('curriculum')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'curriculum' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5" /> Curriculum &amp; Lessons
          </button>
          <button
            type="button"
            onClick={() => setTab('gradebook')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'gradebook' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" /> Question Bank &amp; Auto-Check
          </button>
        </div>
      </div>

      {tab === 'curriculum' && (
        <div className="space-y-4">
          {/* Summary KPI strip */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">Mapped Chapters</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0b1f3a] dark:text-white">{summary.total}</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">Completed Chapters</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600">{summary.completed}</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">Overall Syllabus Progress</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-brand-600">{summary.avgPercent}%</p>
            </div>
          </div>

          {/* Add chapter form */}
          <div className="grid gap-2.5 rounded-2xl border border-[#dce3ec] bg-white p-4 md:grid-cols-6 dark:border-[#223859] dark:bg-[#0f1d32]">
            <input className={inputClass} placeholder="Class (e.g. Class 10)" value={newChapter.className} onChange={(e) => setNewChapter({...newChapter, className: e.target.value})} />
            <input className={inputClass} placeholder="Subject" value={newChapter.subject} onChange={(e) => setNewChapter({...newChapter, subject: e.target.value})} />
            <input className={inputClass} placeholder="Unit" value={newChapter.unit} onChange={(e) => setNewChapter({...newChapter, unit: e.target.value})} />
            <input className={`${inputClass} md:col-span-2`} placeholder="Chapter Title & Learning Objective" value={newChapter.chapterTitle} onChange={(e) => setNewChapter({...newChapter, chapterTitle: e.target.value})} />
            <button
              type="button"
              onClick={addChapter}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#102a43] dark:bg-brand-600"
            >
              <Plus className="h-3.5 w-3.5" /> Add Chapter
            </button>
          </div>

          {/* Chapter tracking table */}
          <div className="space-y-2.5">
            {curriculum.map((item) => (
              <div key={item.id} className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-brand-700 dark:text-brand-300">
                      {item.className} · {item.subject} · {item.unit} · Target {item.targetMonth}
                    </p>
                    <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">{item.chapterTitle}</h3>
                    {item.learningObjective && (
                      <p className="mt-0.5 text-xs text-[#627d98] dark:text-[#94a3b8]">{item.learningObjective}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold tabular-nums text-[#0b1f3a] dark:text-white">{item.completionPercent}%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={item.completionPercent}
                      onChange={(e) => updateProgress(item.id, Number(e.target.value))}
                      className="w-28 accent-brand-600"
                    />
                    <span
                      className={`text-xs font-bold capitalize ${
                        item.status === 'completed'
                          ? 'text-emerald-600'
                          : item.status === 'in_progress'
                          ? 'text-brand-600'
                          : 'text-[#627d98]'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'gradebook' && (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          {/* Auto-Checked Objective Quiz Runner */}
          <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#0b1f3a] dark:text-white">Automated Objective Checking</h2>
                <p className="text-xs text-[#627d98]">Select answers below and auto-score MCQs before teacher approval.</p>
              </div>
              <button
                type="button"
                onClick={runAutoCheck}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-500"
              >
                <Play className="h-3.5 w-3.5" /> Auto-Check Score
              </button>
            </div>

            {quizResult && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                  <Award className="h-5 w-5" />
                  Score: <span className="tabular-nums">{quizResult.score} / {quizResult.maxScore}</span> ({quizResult.percentage}%)
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {quizResult.correctCount} of {quizResult.totalQuestions} MCQs correct
                </span>
              </div>
            )}

            <div className="space-y-3">
              {mcqs.map((q, idx) => {
                const detail = quizResult?.details.find((d) => d.questionId === q.id);
                return (
                  <div key={q.id} className="rounded-xl border border-[#ebf0f5] bg-[#f3f5f8] p-3.5 dark:border-[#162844] dark:bg-[#081221]">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0b1f3a] dark:text-white">
                        Q{idx + 1}. {q.question}
                      </p>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-brand-700 dark:text-brand-300">{q.marks}m</span>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {q.options?.map((opt, oi) => {
                        const selected = quizAnswers[q.id] === oi;
                        const isRight = detail && detail.expectedIndex === oi;
                        return (
                          <button
                            key={oi}
                            type="button"
                            onClick={() => setQuizAnswers((prev) => ({...prev, [q.id]: oi}))}
                            className={`rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition ${
                              isRight
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                                : selected
                                ? 'border-[#0b1f3a] bg-[#0b1f3a] text-white dark:border-brand-500 dark:bg-brand-600'
                                : 'border-[#dce3ec] bg-white text-[#334e68] hover:border-brand-400 dark:border-[#223859] dark:bg-[#0f1d32] dark:text-[#cbd5e1]'
                            }`}
                          >
                            {String.fromCharCode(65 + oi)}. {opt}
                          </button>
                        );
                      })}
                    </div>
                    {detail && (
                      <p className={`mt-2 flex items-center gap-1 text-xs font-semibold ${detail.correct ? 'text-emerald-600' : 'text-red-600'}`}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {detail.correct ? 'Correct answer' : `Expected option ${String.fromCharCode(65 + detail.expectedIndex)}`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Question to Bank */}
          <div className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h3 className="text-base font-bold text-[#0b1f3a] dark:text-white">Add Objective Question</h3>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputClass} placeholder="Subject" value={newQ.subject} onChange={(e) => setNewQ({...newQ, subject: e.target.value})} />
              <input className={inputClass} placeholder="Class" value={newQ.className} onChange={(e) => setNewQ({...newQ, className: e.target.value})} />
            </div>
            <textarea rows={2} className={inputClass} placeholder="Question text..." value={newQ.question} onChange={(e) => setNewQ({...newQ, question: e.target.value})} />
            <div className="grid grid-cols-2 gap-2">
              <input className={inputClass} placeholder="Option A" value={newQ.optA} onChange={(e) => setNewQ({...newQ, optA: e.target.value})} />
              <input className={inputClass} placeholder="Option B" value={newQ.optB} onChange={(e) => setNewQ({...newQ, optB: e.target.value})} />
              <input className={inputClass} placeholder="Option C" value={newQ.optC} onChange={(e) => setNewQ({...newQ, optC: e.target.value})} />
              <input className={inputClass} placeholder="Option D" value={newQ.optD} onChange={(e) => setNewQ({...newQ, optD: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select className={inputClass} value={newQ.correctIdx} onChange={(e) => setNewQ({...newQ, correctIdx: Number(e.target.value)})}>
                <option value={0}>Correct: Option A</option>
                <option value={1}>Correct: Option B</option>
                <option value={2}>Correct: Option C</option>
                <option value={3}>Correct: Option D</option>
              </select>
              <input type="number" className={`${inputClass} tabular-nums`} value={newQ.marks} onChange={(e) => setNewQ({...newQ, marks: Number(e.target.value)})} placeholder="Marks" />
            </div>
            <button
              type="button"
              onClick={addQuestion}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0b1f3a] py-2 text-xs font-semibold text-white hover:bg-[#102a43] dark:bg-brand-600"
            >
              <Plus className="h-3.5 w-3.5" /> Add to Question Bank
            </button>
            <p className="text-[11px] text-[#627d98]">
              Total banked items: <strong className="tabular-nums">{questionBank.length}</strong> ({mcqs.length} MCQ auto-gradable).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
