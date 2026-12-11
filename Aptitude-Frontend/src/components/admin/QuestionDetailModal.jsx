import { CheckCircle2, Edit3, Tag, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import {
  formatCorrectAnswer,
  getQuestionTypeLabel,
  parseCorrectAnswerList,
} from '../../api/questionBankApi';

const DIFFICULTY_TONE = {
  easy: 'teal',
  medium: 'amber',
  hard: 'rose',
};

export default function QuestionDetailModal({ open, onClose, question, onEdit, onDelete }) {
  if (!question) return null;

  const correctList = parseCorrectAnswerList(question);
  const answerSet = new Set(correctList);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Question Details"
      subtitle={`Question ID: ${question._id}`}
      maxWidth="max-w-2xl"
      footer={
        <>
          {onDelete && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                onClose?.();
                onDelete(question);
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </Button>
          )}
          {onEdit && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose?.();
                onEdit(question);
              }}
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit Question
            </Button>
          )}
          <Button size="sm" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{question.category?.name || 'Uncategorized'}</Badge>
          <Badge tone="indigo">{question.topic?.name || 'No Topic'}</Badge>
          <Badge tone={DIFFICULTY_TONE[question.difficulty] || 'slate'} className="capitalize">
            {question.difficulty}
          </Badge>
          <Badge tone="slate">{getQuestionTypeLabel(question.questionType)}</Badge>
          <Badge tone="emerald">
            +{question.marks ?? 1} / -{question.negativeMarks ?? 0} marks
          </Badge>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Question Prompt
          </p>
          <p className="text-sm sm:text-base font-medium text-slate-900 whitespace-pre-wrap leading-relaxed">
            {question.questionText}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Options</p>
            <span className="text-xs font-semibold text-teal-700">
              Correct Answer: {formatCorrectAnswer(question)}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {(question.options || []).map((opt) => {
              const label = String(opt.label || '').toUpperCase();
              const isCorrect = Boolean(opt.isCorrect) || answerSet.has(label);
              return (
                <div
                  key={label}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-sm ${
                    isCorrect
                      ? 'bg-teal-50/70 border-teal-300 text-teal-950 font-medium'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 ${
                        isCorrect ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="break-words">{opt.text}</span>
                  </div>
                  {isCorrect && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> Correct
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200/80">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-800 mb-1">
            Explanation
          </p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {question.explanation ? question.explanation : 'No explanation provided for this question.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span>Tags:</span>
            {question.tags?.length ? (
              question.tags.map((tag) => (
                <Badge key={tag} tone="indigo">
                  {tag}
                </Badge>
              ))
            ) : (
              <span>None</span>
            )}
          </div>
          {question.createdAt && (
            <span>Added {new Date(question.createdAt).toLocaleDateString()}</span>
          )}
        </div>
      </div>
    </Modal>
  );
}
