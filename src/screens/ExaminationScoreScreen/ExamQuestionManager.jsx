/**
 * @file src/screens/ExaminationScoreScreen/ExamQuestionManager.jsx
 * @description Admin/Faculty Question Bank Manager to add, edit, and verify correct answers
 * in PostgreSQL for each subject.
 */

import React, { useState, useEffect, useCallback } from 'react';
import './LiveExamPortal.css';

export default function ExamQuestionManager({
    subjects = ['PENTATEUCH'],
    authorizedApiFetch = fetch,
}) {
    const [selectedSubject, setSelectedSubject] = useState(subjects[0] || 'PENTATEUCH');
    const [questions, setQuestions] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const [form, setForm] = useState({
        question_text: '',
        option_a: '',
        option_b: '',
        option_c: '',
        option_d: '',
        correct_option: 'A',
        marks: '1',
    });

    const resetForm = () => {
        setEditingId(null);
        setForm({
            question_text: '',
            option_a: '',
            option_b: '',
            option_c: '',
            option_d: '',
            correct_option: 'A',
            marks: '1',
        });
    };

    const loadQuestions = useCallback(async () => {
        if (!selectedSubject) return;
        setLoading(true);
        try {
            const res = await authorizedApiFetch(
                `/api/exams/questions?subject=${encodeURIComponent(selectedSubject)}&includeInactive=true`
            );
            const data = await res.json();
            if (res.ok) {
                setQuestions(data.questions || []);
            }
        } catch (err) {
            console.error('Failed to load questions:', err);
        } finally {
            setLoading(false);
        }
    }, [selectedSubject, authorizedApiFetch]);

    useEffect(() => {
        resetForm();
        loadQuestions();
    }, [loadQuestions]);

    const handleSaveQuestion = async (e) => {
        e.preventDefault();
        setMessage({ type: '', text: '' });
        setSaving(true);

        try {
            const url = editingId
                ? `/api/exams/questions/${editingId}`
                : '/api/exams/questions';
            const method = editingId ? 'PUT' : 'POST';

            const res = await authorizedApiFetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    subject: selectedSubject,
                    ...form,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Could not save question.');
            }

            resetForm();
            setMessage({
                type: 'success',
                text: editingId
                    ? `Question #${editingId} updated in ${selectedSubject}!`
                    : `Question added to ${selectedSubject}!`,
            });
            loadQuestions();
        } catch (err) {
            setMessage({ type: 'error', text: err.message });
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
            correct_option: String(q.correct_option || 'A').toUpperCase(),
            marks: String(q.marks || 1),
        });
        setMessage({ type: '', text: '' });
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this question from PostgreSQL?')) return;
        try {
            const res = await authorizedApiFetch(`/api/exams/questions/${id}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                if (editingId === id) resetForm();
                loadQuestions();
            }
        } catch (err) {
            console.error('Delete failed:', err);
        }
    };

    return (
        <div className="live-exam-portal-card" style={{ marginTop: '24px' }}>
            <div className="live-exam-header">
                <div>
                    <span className="live-exam-eyebrow">EXAMINER QUESTION BANK &amp; ANSWER KEY</span>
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
                        {subjects.map((sub) => (
                            <option key={sub} value={sub}>
                                {sub}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {message.text && (
                <div
                    className={
                        message.type === 'error' ? 'exam-alert-error' : 'exam-result-badge'
                    }
                    style={{ display: 'block', marginBottom: '16px' }}
                >
                    {message.text}
                </div>
            )}

            <form onSubmit={handleSaveQuestion} className="exam-student-meta-grid">
                <div className="exam-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Question Text (Telugu &amp; English — press Enter for second line)</label>
                    <textarea
                        rows={3}
                        required
                        placeholder="పాత నిబంధనలో ఎన్ని పుస్తకాలు ఉన్నాయి?&#10;How many books are there in the Old Testament?"
                        value={form.question_text}
                        onChange={(e) => setForm({ ...form, question_text: e.target.value })}
                        style={{
                            padding: '10px 12px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            fontFamily: 'inherit',
                        }}
                    />
                </div>

                <div className="exam-field">
                    <label>Option A *</label>
                    <input
                        type="text"
                        required
                        value={form.option_a}
                        onChange={(e) => setForm({ ...form, option_a: e.target.value })}
                    />
                </div>

                <div className="exam-field">
                    <label>Option B *</label>
                    <input
                        type="text"
                        required
                        value={form.option_b}
                        onChange={(e) => setForm({ ...form, option_b: e.target.value })}
                    />
                </div>

                <div className="exam-field">
                    <label>Option C</label>
                    <input
                        type="text"
                        value={form.option_c}
                        onChange={(e) => setForm({ ...form, option_c: e.target.value })}
                    />
                </div>

                <div className="exam-field">
                    <label>Option D</label>
                    <input
                        type="text"
                        value={form.option_d}
                        onChange={(e) => setForm({ ...form, option_d: e.target.value })}
                    />
                </div>

                <div className="exam-field">
                    <label>Correct Answer Key *</label>
                    <select
                        value={form.correct_option}
                        onChange={(e) => setForm({ ...form, correct_option: e.target.value })}
                    >
                        <option value="A">Option A</option>
                        <option value="B">Option B</option>
                        <option value="C">Option C</option>
                        <option value="D">Option D</option>
                    </select>
                </div>

                <div className="exam-field">
                    <label>Marks</label>
                    <input
                        type="number"
                        min="1"
                        value={form.marks}
                        onChange={(e) => setForm({ ...form, marks: e.target.value })}
                    />
                </div>

                <div
                    className="exam-submit-bar"
                    style={{ gridColumn: '1 / -1', marginTop: 0 }}
                >
                    {editingId && (
                        <button
                            type="button"
                            onClick={resetForm}
                            className="exam-toggle-btn exam-toggle-btn--disable"
                        >
                            Cancel Edit
                        </button>
                    )}
                    <button type="submit" disabled={saving} className="exam-submit-btn">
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
                        No questions stored in PostgreSQL for <strong>{selectedSubject}</strong> yet.
                    </div>
                ) : (
                    questions.map((q, idx) => (
                        <div key={q.id} className="exam-question-card">
                            <div className="exam-question-top">
                                <span className="exam-q-number">Q{idx + 1}.</span>
                                <p className="exam-q-text">{q.question_text}</p>
                                <span className="exam-status-chip exam-status-chip--open">
                                    ✓ Correct Key: {q.correct_option || 'NOT SET'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleEditClick(q)}
                                    className="exam-toggle-btn exam-toggle-btn--enable"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(q.id)}
                                    className="exam-toggle-btn exam-toggle-btn--disable"
                                >
                                    Delete
                                </button>
                            </div>
                            <div className="exam-options-grid">
                                {['A', 'B', 'C', 'D'].map((opt) => {
                                    const val = q[`option_${opt.toLowerCase()}`];
                                    if (!val) return null;
                                    const isCorrect =
                                        String(q.correct_option || '').toUpperCase() === opt;
                                    return (
                                        <div
                                            key={opt}
                                            className={`exam-option-item ${isCorrect ? 'exam-option-item--selected' : ''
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
                    ))
                )}
            </div>
        </div>
    );
}