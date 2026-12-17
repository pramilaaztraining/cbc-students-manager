/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/ExamQuestionManager.jsx
 * @description Admin/Faculty Question Bank Manager to add, edit, verify
 *              correct answers, and remove multiple-choice questions in
 *              PostgreSQL for each subject (with explicit accessible labels,
 *              option-key normalization, answer-key validation, and zero inline
 *              CSS).
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import './LiveExamPortal.css';

const VALID_OPTIONS = ['A', 'B', 'C', 'D'];

const EMPTY_QUESTION_FORM = {
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A',
  marks: '1',
};

const getExplicitOptionKey = (rawOption) => {
  const upper = String(rawOption || '').trim().toUpperCase();
  return VALID_OPTIONS.includes(upper) ? upper : '';
};

const normalizeCorrectOption = (rawOption) => {
  return getExplicitOptionKey(rawOption) || 'A';
};

/**
 * Unwraps either a raw Fetch `Response` or an already-parsed JSON payload
 * returned by `authorizedApiFetch`.
 */
async function unwrapApiResponse(res) {
  if (!res) {
    return { ok: false, data: {}, error: 'No response from server.' };
  }
  if (typeof res.text === 'function') {
    const rawText = await res.text().catch(() => '');
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { message: rawText };
      }
    }
    const explicitFail = data?.ok === false || Boolean(data?.error && !res.ok);
    return {
      ok: Boolean(res.ok) && !explicitFail,
      data,
      error:
        data?.error ||
        data?.message ||
        (!res.ok ? `Request failed (${res.status}).` : ''),
    };
  }
  if (typeof res.json === 'function') {
    const data = await res.json().catch(() => ({}));
    const explicitFail =
      data?.ok === false || Boolean(data?.error && res.ok === false);
    return {
      ok: res.ok !== false && !explicitFail,
      data,
      error: data?.error || data?.message || 'Request failed.',
    };
  }
  const hasExplicitError =
    res.ok === false || Boolean(res.error && res.success === false);
  return {
    ok: !hasExplicitError,
    data: res,
    error: res.error || res.message || '',
  };
}

export default function ExamQuestionManager({
  subjects = ['PENTATEUCH'],
  authorizedApiFetch = fetch,
}) {
  const safeSubjects = useMemo(() => {
    if (!Array.isArray(subjects) || subjects.length === 0) {
      return ['PENTATEUCH'];
    }
    const normalized = subjects
      .map((s) =>
        typeof s === 'string' ? s : s?.subject_name || s?.name || ''
      )
      .map((s) => String(s).trim())
      .filter(Boolean);
    return normalized.length > 0 ? normalized : ['PENTATEUCH'];
  }, [subjects]);

  const [selectedSubject, setSelectedSubject] = useState(safeSubjects[0]);
  const [questions, setQuestions] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [form, setForm] = useState(EMPTY_QUESTION_FORM);

  // Keep selected subject valid if parent updates subject options
  useEffect(() => {
    if (!safeSubjects.includes(selectedSubject)) {
      setSelectedSubject(safeSubjects[0]);
    }
  }, [safeSubjects, selectedSubject]);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setForm(EMPTY_QUESTION_FORM);
  }, []);

  const loadQuestions = useCallback(async () => {
    if (!selectedSubject) return;
    setLoading(true);
    try {
      const rawRes = await authorizedApiFetch(
        `/api/exams/questions?subject=${encodeURIComponent(
          selectedSubject
        )}&includeInactive=true`
      );
      const { ok, data, error } = await unwrapApiResponse(rawRes);
      if (ok) {
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.questions)
            ? data.questions
            : [];
        setQuestions(list);
      } else {
        setMessage({
          type: 'error',
          text: error || 'Failed to load questions from PostgreSQL.',
        });
      }
    } catch (err) {
      console.error('Failed to load questions:', err);
      setMessage({
        type: 'error',
        text: err?.message || 'Network error while loading questions.',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedSubject, authorizedApiFetch]);

  useEffect(() => {
    resetForm();
    setMessage({ type: '', text: '' });
    loadQuestions();
  }, [loadQuestions, resetForm]);

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    const cleanedQuestionText = String(form.question_text || '').trim();
    const cleanedOptions = {
      option_a: String(form.option_a || '').trim(),
      option_b: String(form.option_b || '').trim(),
      option_c: String(form.option_c || '').trim(),
      option_d: String(form.option_d || '').trim(),
    };

    if (!cleanedQuestionText) {
      setMessage({
        type: 'error',
        text: 'Please enter the question text before saving.',
      });
      return;
    }

    // Prevent saving a correct answer key pointing to an empty option slot
    const chosenKey = normalizeCorrectOption(form.correct_option);
    const chosenOptionText = cleanedOptions[`option_${chosenKey.toLowerCase()}`];
    if (!chosenOptionText) {
      setMessage({
        type: 'error',
        text: `Option ${chosenKey} is empty. Enter text for Option ${chosenKey} or select a populated option as the Correct Answer Key.`,
      });
      return;
    }

    setSaving(true);
    try {
      const url = editingId
        ? `/api/exams/questions/${editingId}`
        : '/api/exams/questions';
      const method = editingId ? 'PUT' : 'POST';

      const rawRes = await authorizedApiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: selectedSubject,
          question_text: cleanedQuestionText,
          ...cleanedOptions,
          correct_option: chosenKey,
          marks: Math.max(1, Number(form.marks) || 1),
        }),
      });
      const { ok, error } = await unwrapApiResponse(rawRes);
      if (!ok) {
        throw new Error(error || 'Could not save question.');
      }

      const savedId = editingId;
      resetForm();
      setMessage({
        type: 'success',
        text: savedId
          ? `Question #${savedId} updated in ${selectedSubject}!`
          : `Question added to ${selectedSubject}!`,
      });
      await loadQuestions();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err?.message || 'Could not save question.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (q) => {
    setEditingId(q.id);
    setForm({
      question_text: q.question_text || '',
      option_a: q.option_a || '',
      option_b: q.option_b || '',
      option_c: q.option_c || '',
      option_d: q.option_d || '',
      correct_option: normalizeCorrectOption(q.correct_option),
      marks: String(q.marks || 1),
    });
    setMessage({ type: '', text: '' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this question from PostgreSQL?')) return;
    setDeletingId(id);
    try {
      const rawRes = await authorizedApiFetch(`/api/exams/questions/${id}`, {
        method: 'DELETE',
      });
      const { ok, error } = await unwrapApiResponse(rawRes);
      if (ok) {
        if (editingId === id) resetForm();
        setMessage({
          type: 'success',
          text: `Question #${id} removed from ${selectedSubject}.`,
        });
        await loadQuestions();
      } else {
        setMessage({
          type: 'error',
          text: error || 'Failed to delete question.',
        });
      }
    } catch (err) {
      console.error('Delete failed:', err);
      setMessage({
        type: 'error',
        text: err?.message || 'Network error while deleting question.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="live-exam-portal-card qb-manager-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">
            EXAMINER QUESTION BANK &amp; ANSWER KEY
          </span>
          <h3>
            {editingId
              ? `Edit Question #${editingId} (${selectedSubject})`
              : `Manage Questions & Correct Answers (${selectedSubject})`}
          </h3>
        </div>

        <div className="exam-field">
          <label htmlFor="qb-subject-select">Subject</label>
          <select
            id="qb-subject-select"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
          >
            {safeSubjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>
      </div>

      {message.text && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`${
            message.type === 'error' ? 'exam-alert-error' : 'exam-result-badge'
          } qb-message-box`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSaveQuestion} className="exam-student-meta-grid">
        <div className="exam-field qb-full-span">
          <label htmlFor="qb-question-text">
            Question Text (Telugu &amp; English — press Enter for second line)
          </label>
          <textarea
            id="qb-question-text"
            className="qb-textarea"
            rows={3}
            required
            placeholder="పాత నిబంధనలో ఎన్ని పుస్తకాలు ఉన్నాయి?&#10;How many books are there in the Old Testament?"
            value={form.question_text}
            onChange={(e) =>
              setForm({ ...form, question_text: e.target.value })
            }
          />
        </div>

        <div className="exam-field">
          <label htmlFor="qb-option-a">Option A *</label>
          <input
            id="qb-option-a"
            type="text"
            required
            value={form.option_a}
            onChange={(e) => setForm({ ...form, option_a: e.target.value })}
          />
        </div>

        <div className="exam-field">
          <label htmlFor="qb-option-b">Option B *</label>
          <input
            id="qb-option-b"
            type="text"
            required
            value={form.option_b}
            onChange={(e) => setForm({ ...form, option_b: e.target.value })}
          />
        </div>

        <div className="exam-field">
          <label htmlFor="qb-option-c">Option C</label>
          <input
            id="qb-option-c"
            type="text"
            value={form.option_c}
            onChange={(e) => setForm({ ...form, option_c: e.target.value })}
          />
        </div>

        <div className="exam-field">
          <label htmlFor="qb-option-d">Option D</label>
          <input
            id="qb-option-d"
            type="text"
            value={form.option_d}
            onChange={(e) => setForm({ ...form, option_d: e.target.value })}
          />
        </div>

        <div className="exam-field">
          <label htmlFor="qb-correct-option">Correct Answer Key *</label>
          <select
            id="qb-correct-option"
            value={form.correct_option}
            onChange={(e) =>
              setForm({
                ...form,
                correct_option: normalizeCorrectOption(e.target.value),
              })
            }
          >
            {VALID_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                Option {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="exam-field">
          <label htmlFor="qb-marks-input">Marks</label>
          <input
            id="qb-marks-input"
            type="number"
            min="1"
            value={form.marks}
            onChange={(e) => setForm({ ...form, marks: e.target.value })}
          />
        </div>

        <div className="exam-submit-bar qb-full-span qb-action-bar">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="exam-toggle-btn exam-toggle-btn--disable"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="submit"
            disabled={saving || deletingId !== null}
            className="exam-submit-btn"
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'Update Question & Answer Key'
                : `+ Save Question to ${selectedSubject}`}
          </button>
        </div>
      </form>

      <div className="exam-questions-list">
        {loading ? (
          <div className="exam-empty-box">Loading questions...</div>
        ) : questions.length === 0 ? (
          <div className="exam-empty-box">
            No questions stored in PostgreSQL for{' '}
            <strong>{selectedSubject}</strong> yet.
          </div>
        ) : (
          questions.map((q, idx) => {
            const explicitKey = getExplicitOptionKey(q.correct_option);
            return (
              <div key={q.id} className="exam-question-card">
                <div className="exam-question-top">
                  <span className="exam-q-number">Q{idx + 1}.</span>
                  <p className="exam-q-text">{q.question_text}</p>
                  <span
                    className={`exam-status-chip ${
                      explicitKey
                        ? 'exam-status-chip--open'
                        : 'exam-status-chip--locked'
                    }`}
                  >
                    {explicitKey
                      ? `✓ Correct Key: ${explicitKey}`
                      : '⚠ Correct Key: NOT SET'}
                  </span>
                  <button
                    type="button"
                    disabled={saving || deletingId === q.id}
                    onClick={() => handleEditClick(q)}
                    className="exam-toggle-btn exam-toggle-btn--enable"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={saving || deletingId === q.id}
                    onClick={() => handleDelete(q.id)}
                    className="exam-toggle-btn exam-toggle-btn--disable"
                  >
                    {deletingId === q.id ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
                <div className="exam-options-grid">
                  {VALID_OPTIONS.map((opt) => {
                    const val = q[`option_${opt.toLowerCase()}`];
                    if (!val) return null;
                    const isCorrect = explicitKey === opt;
                    return (
                      <div
                        key={opt}
                        className={`exam-option-item ${
                          isCorrect ? 'exam-option-item--selected' : ''
                        }`}
                      >
                        <span className="exam-option-key">{opt}.</span>
                        <span>{val}</span>
                        {isCorrect && <strong> (✓ Correct Answer)</strong>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}