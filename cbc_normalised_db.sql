--
-- PostgreSQL database dump
--

\restrict DqA0HAYL4n9fcVmO07qEcWMsf90VbeJXEJV0gzBnLecHyNo9E1fDjQvB1bWok28

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.topical_division_items DROP CONSTRAINT IF EXISTS topical_division_items_division_id_fkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_created_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_course_id_fkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_admission_status_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_stays DROP CONSTRAINT IF EXISTS student_stays_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_stays DROP CONSTRAINT IF EXISTS student_stays_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_stays DROP CONSTRAINT IF EXISTS student_stays_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_status_history DROP CONSTRAINT IF EXISTS student_status_history_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_status_history DROP CONSTRAINT IF EXISTS student_status_history_to_status_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_status_history DROP CONSTRAINT IF EXISTS student_status_history_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_status_history DROP CONSTRAINT IF EXISTS student_status_history_from_status_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_status_history DROP CONSTRAINT IF EXISTS student_status_history_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_semester_fees DROP CONSTRAINT IF EXISTS student_semester_fees_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_semester_fees DROP CONSTRAINT IF EXISTS student_semester_fees_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_semester_fees DROP CONSTRAINT IF EXISTS student_semester_fees_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_qualifications DROP CONSTRAINT IF EXISTS student_qualifications_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_qualifications DROP CONSTRAINT IF EXISTS student_qualifications_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_qualifications DROP CONSTRAINT IF EXISTS student_qualifications_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_transactions DROP CONSTRAINT IF EXISTS student_payment_transactions_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_transactions DROP CONSTRAINT IF EXISTS student_payment_transactions_semester_fee_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_refunds DROP CONSTRAINT IF EXISTS student_payment_refunds_transaction_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_refunds DROP CONSTRAINT IF EXISTS student_payment_refunds_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_refunds DROP CONSTRAINT IF EXISTS student_payment_refunds_semester_fee_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_office_reviews DROP CONSTRAINT IF EXISTS student_office_reviews_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_office_reviews DROP CONSTRAINT IF EXISTS student_office_reviews_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_office_reviews DROP CONSTRAINT IF EXISTS student_office_reviews_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_interests DROP CONSTRAINT IF EXISTS student_interests_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_interests DROP CONSTRAINT IF EXISTS student_interests_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_interests DROP CONSTRAINT IF EXISTS student_interests_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_fee_installments DROP CONSTRAINT IF EXISTS student_fee_installments_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_fee_installments DROP CONSTRAINT IF EXISTS student_fee_installments_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_fee_installments DROP CONSTRAINT IF EXISTS student_fee_installments_semester_fee_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_fee_installments DROP CONSTRAINT IF EXISTS student_fee_installments_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_family_members DROP CONSTRAINT IF EXISTS student_family_members_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_family_members DROP CONSTRAINT IF EXISTS student_family_members_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_family_members DROP CONSTRAINT IF EXISTS student_family_members_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluations DROP CONSTRAINT IF EXISTS student_evaluations_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluations DROP CONSTRAINT IF EXISTS student_evaluations_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluations DROP CONSTRAINT IF EXISTS student_evaluations_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluation_proofs DROP CONSTRAINT IF EXISTS student_evaluation_proofs_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluation_proofs DROP CONSTRAINT IF EXISTS student_evaluation_proofs_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluation_proofs DROP CONSTRAINT IF EXISTS student_evaluation_proofs_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_devotions DROP CONSTRAINT IF EXISTS student_devotions_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_devotions DROP CONSTRAINT IF EXISTS student_devotions_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_devotions DROP CONSTRAINT IF EXISTS student_devotions_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_addresses DROP CONSTRAINT IF EXISTS student_addresses_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_addresses DROP CONSTRAINT IF EXISTS student_addresses_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_addresses DROP CONSTRAINT IF EXISTS student_addresses_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.prayer_requests DROP CONSTRAINT IF EXISTS prayer_requests_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.prayer_requests DROP CONSTRAINT IF EXISTS prayer_requests_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ot_books DROP CONSTRAINT IF EXISTS ot_books_division_id_fkey;
ALTER TABLE IF EXISTS ONLY public.nt_books DROP CONSTRAINT IF EXISTS nt_books_division_id_fkey;
ALTER TABLE IF EXISTS ONLY public.course_fee_schedules DROP CONSTRAINT IF EXISTS fk_course_fee_schedules_course;
ALTER TABLE IF EXISTS ONLY public.app_users DROP CONSTRAINT IF EXISTS fk_app_users_role;
ALTER TABLE IF EXISTS ONLY public.faculty_documents DROP CONSTRAINT IF EXISTS faculty_documents_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.faculty_documents DROP CONSTRAINT IF EXISTS faculty_documents_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.examination_scores DROP CONSTRAINT IF EXISTS examination_scores_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.examination_scores DROP CONSTRAINT IF EXISTS examination_scores_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.examination_scores DROP CONSTRAINT IF EXISTS examination_scores_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_submissions DROP CONSTRAINT IF EXISTS exam_submissions_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_submissions DROP CONSTRAINT IF EXISTS exam_submissions_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_submissions DROP CONSTRAINT IF EXISTS exam_submissions_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_schedules DROP CONSTRAINT IF EXISTS exam_schedules_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_schedules DROP CONSTRAINT IF EXISTS exam_schedules_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_questions DROP CONSTRAINT IF EXISTS exam_questions_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.exam_questions DROP CONSTRAINT IF EXISTS exam_questions_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.courses DROP CONSTRAINT IF EXISTS courses_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.courses DROP CONSTRAINT IF EXISTS courses_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.course_subjects DROP CONSTRAINT IF EXISTS course_subjects_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.course_subjects DROP CONSTRAINT IF EXISTS course_subjects_track_key_section_key_fkey;
ALTER TABLE IF EXISTS ONLY public.course_subjects DROP CONSTRAINT IF EXISTS course_subjects_track_key_fkey;
ALTER TABLE IF EXISTS ONLY public.course_subjects DROP CONSTRAINT IF EXISTS course_subjects_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.course_sections DROP CONSTRAINT IF EXISTS course_sections_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.course_sections DROP CONSTRAINT IF EXISTS course_sections_track_key_fkey;
ALTER TABLE IF EXISTS ONLY public.course_sections DROP CONSTRAINT IF EXISTS course_sections_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.batches DROP CONSTRAINT IF EXISTS batches_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.batches DROP CONSTRAINT IF EXISTS batches_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.batches DROP CONSTRAINT IF EXISTS batches_course_id_fkey;
ALTER TABLE IF EXISTS ONLY public.app_users DROP CONSTRAINT IF EXISTS app_users_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.app_users DROP CONSTRAINT IF EXISTS app_users_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.announcements DROP CONSTRAINT IF EXISTS announcements_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.announcements DROP CONSTRAINT IF EXISTS announcements_deleted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.admission_reviews DROP CONSTRAINT IF EXISTS admission_reviews_updated_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.admission_reviews DROP CONSTRAINT IF EXISTS admission_reviews_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.admission_reviews DROP CONSTRAINT IF EXISTS admission_reviews_deleted_by_user_id_fkey;
DROP TRIGGER IF EXISTS trg_user_profiles_touch_updated_at ON public.user_profiles;
DROP TRIGGER IF EXISTS trg_students_touch_updated_at ON public.students;
DROP TRIGGER IF EXISTS trg_students_audit ON public.students;
DROP TRIGGER IF EXISTS trg_student_stays_touch_updated_at ON public.student_stays;
DROP TRIGGER IF EXISTS trg_student_stays_audit ON public.student_stays;
DROP TRIGGER IF EXISTS trg_student_status_history_touch_updated_at ON public.student_status_history;
DROP TRIGGER IF EXISTS trg_student_status_history_audit ON public.student_status_history;
DROP TRIGGER IF EXISTS trg_student_semester_fees_touch_updated_at ON public.student_semester_fees;
DROP TRIGGER IF EXISTS trg_student_semester_fees_audit ON public.student_semester_fees;
DROP TRIGGER IF EXISTS trg_student_qualifications_touch_updated_at ON public.student_qualifications;
DROP TRIGGER IF EXISTS trg_student_qualifications_audit ON public.student_qualifications;
DROP TRIGGER IF EXISTS trg_student_office_reviews_touch_updated_at ON public.student_office_reviews;
DROP TRIGGER IF EXISTS trg_student_office_reviews_audit ON public.student_office_reviews;
DROP TRIGGER IF EXISTS trg_student_interests_touch_updated_at ON public.student_interests;
DROP TRIGGER IF EXISTS trg_student_interests_audit ON public.student_interests;
DROP TRIGGER IF EXISTS trg_student_fee_installments_touch_updated_at ON public.student_fee_installments;
DROP TRIGGER IF EXISTS trg_student_fee_installments_audit ON public.student_fee_installments;
DROP TRIGGER IF EXISTS trg_student_family_members_touch_updated_at ON public.student_family_members;
DROP TRIGGER IF EXISTS trg_student_family_members_audit ON public.student_family_members;
DROP TRIGGER IF EXISTS trg_student_evaluations_touch_updated_at ON public.student_evaluations;
DROP TRIGGER IF EXISTS trg_student_evaluations_audit ON public.student_evaluations;
DROP TRIGGER IF EXISTS trg_student_evaluation_proofs_touch_updated_at ON public.student_evaluation_proofs;
DROP TRIGGER IF EXISTS trg_student_evaluation_proofs_audit ON public.student_evaluation_proofs;
DROP TRIGGER IF EXISTS trg_student_devotions_touch_updated_at ON public.student_devotions;
DROP TRIGGER IF EXISTS trg_student_devotions_audit ON public.student_devotions;
DROP TRIGGER IF EXISTS trg_student_addresses_touch_updated_at ON public.student_addresses;
DROP TRIGGER IF EXISTS trg_student_addresses_audit ON public.student_addresses;
DROP TRIGGER IF EXISTS trg_prayer_requests_touch_updated_at ON public.prayer_requests;
DROP TRIGGER IF EXISTS trg_faculty_documents_touch_updated_at ON public.faculty_documents;
DROP TRIGGER IF EXISTS trg_faculty_documents_audit ON public.faculty_documents;
DROP TRIGGER IF EXISTS trg_examination_scores_touch_updated_at ON public.examination_scores;
DROP TRIGGER IF EXISTS trg_examination_scores_audit ON public.examination_scores;
DROP TRIGGER IF EXISTS trg_exam_submissions_touch_updated_at ON public.exam_submissions;
DROP TRIGGER IF EXISTS trg_exam_schedules_touch_updated_at ON public.exam_schedules;
DROP TRIGGER IF EXISTS trg_exam_schedules_audit ON public.exam_schedules;
DROP TRIGGER IF EXISTS trg_exam_questions_touch_updated_at ON public.exam_questions;
DROP TRIGGER IF EXISTS trg_courses_touch_updated_at ON public.courses;
DROP TRIGGER IF EXISTS trg_courses_audit ON public.courses;
DROP TRIGGER IF EXISTS trg_course_subjects_touch_updated_at ON public.course_subjects;
DROP TRIGGER IF EXISTS trg_course_sections_touch_updated_at ON public.course_sections;
DROP TRIGGER IF EXISTS trg_batches_touch_updated_at ON public.batches;
DROP TRIGGER IF EXISTS trg_batches_audit ON public.batches;
DROP TRIGGER IF EXISTS trg_app_users_touch_updated_at ON public.app_users;
DROP TRIGGER IF EXISTS trg_app_users_audit ON public.app_users;
DROP TRIGGER IF EXISTS trg_announcements_touch_updated_at ON public.announcements;
DROP TRIGGER IF EXISTS trg_admission_reviews_touch_updated_at ON public.admission_reviews;
DROP TRIGGER IF EXISTS trg_admission_reviews_audit ON public.admission_reviews;
DROP INDEX IF EXISTS public.uq_roles_name_lower;
DROP INDEX IF EXISTS public.uq_exam_submission_student_subject;
DROP INDEX IF EXISTS public.uq_exam_schedule_batch_subject_date;
DROP INDEX IF EXISTS public.uq_course_subjects_track_subject_key;
DROP INDEX IF EXISTS public.uq_app_users_email_lower;
DROP INDEX IF EXISTS public.uq_admission_statuses_code;
DROP INDEX IF EXISTS public.idx_user_profiles_deleted_at;
DROP INDEX IF EXISTS public.idx_topical_division_items_division_id;
DROP INDEX IF EXISTS public.idx_students_deleted_at;
DROP INDEX IF EXISTS public.idx_students_created_by_user_id;
DROP INDEX IF EXISTS public.idx_students_course_id;
DROP INDEX IF EXISTS public.idx_students_batch_id;
DROP INDEX IF EXISTS public.idx_students_admission_status_id;
DROP INDEX IF EXISTS public.idx_student_stays_deleted_at;
DROP INDEX IF EXISTS public.idx_student_status_history_to_status_id;
DROP INDEX IF EXISTS public.idx_student_status_history_student_id;
DROP INDEX IF EXISTS public.idx_student_status_history_from_status_id;
DROP INDEX IF EXISTS public.idx_student_status_history_deleted_at;
DROP INDEX IF EXISTS public.idx_student_semester_fees_deleted_at;
DROP INDEX IF EXISTS public.idx_student_qualifications_student_id;
DROP INDEX IF EXISTS public.idx_student_qualifications_deleted_at;
DROP INDEX IF EXISTS public.idx_student_pay_tx_student;
DROP INDEX IF EXISTS public.idx_student_pay_tx_status;
DROP INDEX IF EXISTS public.idx_student_office_reviews_deleted_at;
DROP INDEX IF EXISTS public.idx_student_interests_student_id;
DROP INDEX IF EXISTS public.idx_student_interests_deleted_at;
DROP INDEX IF EXISTS public.idx_student_fee_installments_student_id;
DROP INDEX IF EXISTS public.idx_student_fee_installments_semester_fee_id;
DROP INDEX IF EXISTS public.idx_student_fee_installments_deleted_at;
DROP INDEX IF EXISTS public.idx_student_family_members_student_relationship;
DROP INDEX IF EXISTS public.idx_student_family_members_student_id;
DROP INDEX IF EXISTS public.idx_student_family_members_deleted_at;
DROP INDEX IF EXISTS public.idx_student_evaluations_deleted_at;
DROP INDEX IF EXISTS public.idx_student_evaluation_proofs_deleted_at;
DROP INDEX IF EXISTS public.idx_student_devotions_deleted_at;
DROP INDEX IF EXISTS public.idx_student_addresses_deleted_at;
DROP INDEX IF EXISTS public.idx_prayer_requests_submitted_at;
DROP INDEX IF EXISTS public.idx_prayer_requests_deleted_at;
DROP INDEX IF EXISTS public.idx_ot_books_division_id;
DROP INDEX IF EXISTS public.idx_nt_books_division_id;
DROP INDEX IF EXISTS public.idx_fee_schedules_course_id;
DROP INDEX IF EXISTS public.idx_faculty_documents_deleted_at;
DROP INDEX IF EXISTS public.idx_examination_scores_student_id;
DROP INDEX IF EXISTS public.idx_examination_scores_deleted_at;
DROP INDEX IF EXISTS public.idx_exam_submissions_subject;
DROP INDEX IF EXISTS public.idx_exam_submissions_student_id;
DROP INDEX IF EXISTS public.idx_exam_submissions_deleted_at;
DROP INDEX IF EXISTS public.idx_exam_schedules_deleted_at;
DROP INDEX IF EXISTS public.idx_exam_questions_subject;
DROP INDEX IF EXISTS public.idx_exam_questions_deleted_at;
DROP INDEX IF EXISTS public.idx_eval_proofs_student_subject;
DROP INDEX IF EXISTS public.idx_eval_proofs_student_id;
DROP INDEX IF EXISTS public.idx_courses_track_key_unique;
DROP INDEX IF EXISTS public.idx_courses_deleted_at;
DROP INDEX IF EXISTS public.idx_course_subjects_track_name_unique;
DROP INDEX IF EXISTS public.idx_course_subjects_section_key;
DROP INDEX IF EXISTS public.idx_course_subjects_deleted_at;
DROP INDEX IF EXISTS public.idx_course_sections_deleted_at;
DROP INDEX IF EXISTS public.idx_batches_deleted_at;
DROP INDEX IF EXISTS public.idx_audit_logs_table_record;
DROP INDEX IF EXISTS public.idx_audit_logs_changed_at;
DROP INDEX IF EXISTS public.idx_audit_logs_actor;
DROP INDEX IF EXISTS public.idx_app_users_role_id;
DROP INDEX IF EXISTS public.idx_app_users_deleted_at;
DROP INDEX IF EXISTS public.idx_announcements_deleted_at;
DROP INDEX IF EXISTS public.idx_admission_reviews_deleted_at;
ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_pkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluation_proofs DROP CONSTRAINT IF EXISTS uq_eval_proofs_student_subject_file;
ALTER TABLE IF EXISTS ONLY public.course_fee_schedules DROP CONSTRAINT IF EXISTS uq_course_fee_schedules_course;
ALTER TABLE IF EXISTS ONLY public.student_evaluations DROP CONSTRAINT IF EXISTS unique_student_subject;
ALTER TABLE IF EXISTS ONLY public.topical_divisions DROP CONSTRAINT IF EXISTS topical_divisions_pkey;
ALTER TABLE IF EXISTS ONLY public.topical_divisions DROP CONSTRAINT IF EXISTS topical_divisions_division_code_key;
ALTER TABLE IF EXISTS ONLY public.topical_division_items DROP CONSTRAINT IF EXISTS topical_division_items_pkey;
ALTER TABLE IF EXISTS ONLY public.students DROP CONSTRAINT IF EXISTS students_pkey;
ALTER TABLE IF EXISTS ONLY public.student_stays DROP CONSTRAINT IF EXISTS student_stays_student_id_key;
ALTER TABLE IF EXISTS ONLY public.student_stays DROP CONSTRAINT IF EXISTS student_stays_pkey;
ALTER TABLE IF EXISTS ONLY public.student_status_history DROP CONSTRAINT IF EXISTS student_status_history_pkey;
ALTER TABLE IF EXISTS ONLY public.student_semester_fees DROP CONSTRAINT IF EXISTS student_semester_fees_student_id_semester_number_key;
ALTER TABLE IF EXISTS ONLY public.student_semester_fees DROP CONSTRAINT IF EXISTS student_semester_fees_pkey;
ALTER TABLE IF EXISTS ONLY public.student_qualifications DROP CONSTRAINT IF EXISTS student_qualifications_pkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_transactions DROP CONSTRAINT IF EXISTS student_payment_transactions_pkey;
ALTER TABLE IF EXISTS ONLY public.student_payment_transactions DROP CONSTRAINT IF EXISTS student_payment_transactions_idempotency_key_key;
ALTER TABLE IF EXISTS ONLY public.student_payment_refunds DROP CONSTRAINT IF EXISTS student_payment_refunds_refund_reference_key;
ALTER TABLE IF EXISTS ONLY public.student_payment_refunds DROP CONSTRAINT IF EXISTS student_payment_refunds_pkey;
ALTER TABLE IF EXISTS ONLY public.student_office_reviews DROP CONSTRAINT IF EXISTS student_office_reviews_pkey;
ALTER TABLE IF EXISTS ONLY public.student_interests DROP CONSTRAINT IF EXISTS student_interests_pkey;
ALTER TABLE IF EXISTS ONLY public.student_fee_installments DROP CONSTRAINT IF EXISTS student_fee_installments_pkey;
ALTER TABLE IF EXISTS ONLY public.student_family_members DROP CONSTRAINT IF EXISTS student_family_members_pkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluations DROP CONSTRAINT IF EXISTS student_evaluations_pkey;
ALTER TABLE IF EXISTS ONLY public.student_evaluation_proofs DROP CONSTRAINT IF EXISTS student_evaluation_proofs_pkey;
ALTER TABLE IF EXISTS ONLY public.student_devotions DROP CONSTRAINT IF EXISTS student_devotions_student_id_key;
ALTER TABLE IF EXISTS ONLY public.student_devotions DROP CONSTRAINT IF EXISTS student_devotions_pkey;
ALTER TABLE IF EXISTS ONLY public.student_addresses DROP CONSTRAINT IF EXISTS student_addresses_student_id_address_type_key;
ALTER TABLE IF EXISTS ONLY public.student_addresses DROP CONSTRAINT IF EXISTS student_addresses_pkey;
ALTER TABLE IF EXISTS ONLY public.semesters DROP CONSTRAINT IF EXISTS semesters_semester_number_key;
ALTER TABLE IF EXISTS ONLY public.semesters DROP CONSTRAINT IF EXISTS semesters_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_name_key;
ALTER TABLE IF EXISTS ONLY public.prayer_requests DROP CONSTRAINT IF EXISTS prayer_requests_pkey;
ALTER TABLE IF EXISTS ONLY public.password_reset_otps DROP CONSTRAINT IF EXISTS password_reset_otps_pkey;
ALTER TABLE IF EXISTS ONLY public.ot_divisions DROP CONSTRAINT IF EXISTS ot_divisions_pkey;
ALTER TABLE IF EXISTS ONLY public.ot_books DROP CONSTRAINT IF EXISTS ot_books_pkey;
ALTER TABLE IF EXISTS ONLY public.nt_divisions DROP CONSTRAINT IF EXISTS nt_divisions_pkey;
ALTER TABLE IF EXISTS ONLY public.nt_books DROP CONSTRAINT IF EXISTS nt_books_pkey;
ALTER TABLE IF EXISTS ONLY public.login_otps DROP CONSTRAINT IF EXISTS login_otps_pkey;
ALTER TABLE IF EXISTS ONLY public.faculty_documents DROP CONSTRAINT IF EXISTS faculty_documents_pkey;
ALTER TABLE IF EXISTS ONLY public.examination_scores DROP CONSTRAINT IF EXISTS examination_scores_pkey;
ALTER TABLE IF EXISTS ONLY public.exam_submissions DROP CONSTRAINT IF EXISTS exam_submissions_pkey;
ALTER TABLE IF EXISTS ONLY public.exam_schedules DROP CONSTRAINT IF EXISTS exam_schedules_subject_batch_exam_date_key;
ALTER TABLE IF EXISTS ONLY public.exam_schedules DROP CONSTRAINT IF EXISTS exam_schedules_pkey;
ALTER TABLE IF EXISTS ONLY public.exam_questions DROP CONSTRAINT IF EXISTS exam_questions_pkey;
ALTER TABLE IF EXISTS ONLY public.courses DROP CONSTRAINT IF EXISTS courses_track_key_key;
ALTER TABLE IF EXISTS ONLY public.courses DROP CONSTRAINT IF EXISTS courses_pkey;
ALTER TABLE IF EXISTS ONLY public.courses DROP CONSTRAINT IF EXISTS courses_course_name_key;
ALTER TABLE IF EXISTS ONLY public.course_subjects DROP CONSTRAINT IF EXISTS course_subjects_track_key_subject_key_key;
ALTER TABLE IF EXISTS ONLY public.course_subjects DROP CONSTRAINT IF EXISTS course_subjects_pkey;
ALTER TABLE IF EXISTS ONLY public.course_sections DROP CONSTRAINT IF EXISTS course_sections_track_key_section_key_key;
ALTER TABLE IF EXISTS ONLY public.course_sections DROP CONSTRAINT IF EXISTS course_sections_pkey;
ALTER TABLE IF EXISTS ONLY public.course_fee_schedules DROP CONSTRAINT IF EXISTS course_fee_schedules_pkey;
ALTER TABLE IF EXISTS ONLY public.batches DROP CONSTRAINT IF EXISTS batches_pkey;
ALTER TABLE IF EXISTS ONLY public.batches DROP CONSTRAINT IF EXISTS batches_batch_code_key;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.app_users DROP CONSTRAINT IF EXISTS app_users_pkey;
ALTER TABLE IF EXISTS ONLY public.app_users DROP CONSTRAINT IF EXISTS app_users_anonymous_id_key;
ALTER TABLE IF EXISTS ONLY public.announcements DROP CONSTRAINT IF EXISTS announcements_pkey;
ALTER TABLE IF EXISTS ONLY public.admission_statuses DROP CONSTRAINT IF EXISTS admission_statuses_pkey;
ALTER TABLE IF EXISTS ONLY public.admission_statuses DROP CONSTRAINT IF EXISTS admission_statuses_code_key;
ALTER TABLE IF EXISTS ONLY public.admission_reviews DROP CONSTRAINT IF EXISTS admission_reviews_pkey;
ALTER TABLE IF EXISTS ONLY public.academic_years DROP CONSTRAINT IF EXISTS academic_years_pkey;
ALTER TABLE IF EXISTS ONLY public.academic_years DROP CONSTRAINT IF EXISTS academic_years_label_key;
ALTER TABLE IF EXISTS public.topical_divisions ALTER COLUMN division_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.topical_division_items ALTER COLUMN item_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.students ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_stays ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_status_history ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_semester_fees ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_qualifications ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_payment_transactions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_payment_refunds ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_interests ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_fee_installments ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_family_members ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_evaluations ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_evaluation_proofs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_devotions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_addresses ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.semesters ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.roles ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.prayer_requests ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.ot_divisions ALTER COLUMN division_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.ot_books ALTER COLUMN book_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.nt_divisions ALTER COLUMN division_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.nt_books ALTER COLUMN book_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.faculty_documents ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.examination_scores ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.exam_submissions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.exam_schedules ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.exam_questions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.courses ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.course_subjects ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.course_sections ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.course_fee_schedules ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.batches ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.audit_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.app_users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.announcements ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.admission_statuses ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.admission_reviews ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.academic_years ALTER COLUMN id DROP DEFAULT;
DROP VIEW IF EXISTS public.v_course_fee_schedules;
DROP TABLE IF EXISTS public.user_profiles;
DROP SEQUENCE IF EXISTS public.topical_divisions_division_id_seq;
DROP TABLE IF EXISTS public.topical_divisions;
DROP SEQUENCE IF EXISTS public.topical_division_items_item_id_seq;
DROP TABLE IF EXISTS public.topical_division_items;
DROP SEQUENCE IF EXISTS public.students_id_seq;
DROP TABLE IF EXISTS public.students;
DROP SEQUENCE IF EXISTS public.student_stays_id_seq;
DROP TABLE IF EXISTS public.student_stays;
DROP SEQUENCE IF EXISTS public.student_status_history_id_seq;
DROP TABLE IF EXISTS public.student_status_history;
DROP SEQUENCE IF EXISTS public.student_semester_fees_id_seq;
DROP TABLE IF EXISTS public.student_semester_fees;
DROP SEQUENCE IF EXISTS public.student_qualifications_id_seq;
DROP TABLE IF EXISTS public.student_qualifications;
DROP SEQUENCE IF EXISTS public.student_payment_transactions_id_seq;
DROP TABLE IF EXISTS public.student_payment_transactions;
DROP SEQUENCE IF EXISTS public.student_payment_refunds_id_seq;
DROP TABLE IF EXISTS public.student_payment_refunds;
DROP TABLE IF EXISTS public.student_office_reviews;
DROP SEQUENCE IF EXISTS public.student_interests_id_seq;
DROP TABLE IF EXISTS public.student_interests;
DROP SEQUENCE IF EXISTS public.student_fee_installments_id_seq;
DROP TABLE IF EXISTS public.student_fee_installments;
DROP SEQUENCE IF EXISTS public.student_family_members_id_seq;
DROP TABLE IF EXISTS public.student_family_members;
DROP SEQUENCE IF EXISTS public.student_evaluations_id_seq;
DROP TABLE IF EXISTS public.student_evaluations;
DROP SEQUENCE IF EXISTS public.student_evaluation_proofs_id_seq;
DROP TABLE IF EXISTS public.student_evaluation_proofs;
DROP SEQUENCE IF EXISTS public.student_devotions_id_seq;
DROP TABLE IF EXISTS public.student_devotions;
DROP SEQUENCE IF EXISTS public.student_addresses_id_seq;
DROP TABLE IF EXISTS public.student_addresses;
DROP SEQUENCE IF EXISTS public.semesters_id_seq;
DROP TABLE IF EXISTS public.semesters;
DROP SEQUENCE IF EXISTS public.roles_id_seq;
DROP TABLE IF EXISTS public.roles;
DROP SEQUENCE IF EXISTS public.prayer_requests_id_seq;
DROP TABLE IF EXISTS public.prayer_requests;
DROP TABLE IF EXISTS public.password_reset_otps;
DROP SEQUENCE IF EXISTS public.ot_divisions_division_id_seq;
DROP TABLE IF EXISTS public.ot_divisions;
DROP SEQUENCE IF EXISTS public.ot_books_book_id_seq;
DROP TABLE IF EXISTS public.ot_books;
DROP SEQUENCE IF EXISTS public.nt_divisions_division_id_seq;
DROP TABLE IF EXISTS public.nt_divisions;
DROP SEQUENCE IF EXISTS public.nt_books_book_id_seq;
DROP TABLE IF EXISTS public.nt_books;
DROP TABLE IF EXISTS public.login_otps;
DROP SEQUENCE IF EXISTS public.faculty_documents_id_seq;
DROP TABLE IF EXISTS public.faculty_documents;
DROP SEQUENCE IF EXISTS public.examination_scores_id_seq;
DROP TABLE IF EXISTS public.examination_scores;
DROP SEQUENCE IF EXISTS public.exam_submissions_id_seq;
DROP TABLE IF EXISTS public.exam_submissions;
DROP SEQUENCE IF EXISTS public.exam_schedules_id_seq;
DROP TABLE IF EXISTS public.exam_schedules;
DROP SEQUENCE IF EXISTS public.exam_questions_id_seq;
DROP TABLE IF EXISTS public.exam_questions;
DROP SEQUENCE IF EXISTS public.courses_id_seq;
DROP TABLE IF EXISTS public.courses;
DROP SEQUENCE IF EXISTS public.course_subjects_id_seq;
DROP TABLE IF EXISTS public.course_subjects;
DROP SEQUENCE IF EXISTS public.course_sections_id_seq;
DROP TABLE IF EXISTS public.course_sections;
DROP SEQUENCE IF EXISTS public.course_fee_schedules_id_seq;
DROP TABLE IF EXISTS public.course_fee_schedules;
DROP SEQUENCE IF EXISTS public.batches_id_seq;
DROP TABLE IF EXISTS public.batches;
DROP SEQUENCE IF EXISTS public.audit_logs_id_seq;
DROP TABLE IF EXISTS public.audit_logs;
DROP SEQUENCE IF EXISTS public.app_users_id_seq;
DROP TABLE IF EXISTS public.app_users;
DROP SEQUENCE IF EXISTS public.announcements_id_seq;
DROP TABLE IF EXISTS public.announcements;
DROP SEQUENCE IF EXISTS public.admission_statuses_id_seq;
DROP TABLE IF EXISTS public.admission_statuses;
DROP SEQUENCE IF EXISTS public.admission_reviews_id_seq;
DROP TABLE IF EXISTS public.admission_reviews;
DROP SEQUENCE IF EXISTS public.academic_years_id_seq;
DROP TABLE IF EXISTS public.academic_years;
DROP FUNCTION IF EXISTS public.fn_touch_updated_at();
DROP FUNCTION IF EXISTS public.fn_log_row_audit();
DROP EXTENSION IF EXISTS pgcrypto;
--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: fn_log_row_audit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_log_row_audit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_record_id TEXT;
  v_old JSONB;
  v_new JSONB;
  v_changed_fields TEXT[];
  v_actor_id INTEGER;
BEGIN
  BEGIN
    v_actor_id := NULLIF(current_setting('app.current_user_id', true), '')::INTEGER;
  EXCEPTION WHEN OTHERS THEN
    v_actor_id := NULL;
  END;

  IF TG_OP = 'INSERT' THEN
    v_new := to_jsonb(NEW);
    v_record_id := COALESCE(v_new->>'id', v_new->>'student_id', '');
    INSERT INTO public.audit_logs (
      table_name, record_id, action, changed_by_user_id, old_data, new_data
    ) VALUES (
      TG_TABLE_NAME, v_record_id, 'INSERT', v_actor_id, NULL, v_new
    );
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
    v_record_id := COALESCE(v_new->>'id', v_new->>'student_id', v_old->>'id', '');

    SELECT COALESCE(array_agg(key ORDER BY key), ARRAY[]::TEXT[])
    INTO v_changed_fields
    FROM jsonb_each(v_old) o
    FULL OUTER JOIN jsonb_each(v_new) n USING (key)
    WHERE o.value IS DISTINCT FROM n.value
      AND key <> 'updated_at';

    IF array_length(v_changed_fields, 1) IS NULL THEN
      RETURN NEW;
    END IF;

    INSERT INTO public.audit_logs (
      table_name, record_id, action, changed_by_user_id, old_data, new_data, changed_fields
    ) VALUES (
      TG_TABLE_NAME, v_record_id, 'UPDATE', v_actor_id, v_old, v_new, v_changed_fields
    );
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    v_old := to_jsonb(OLD);
    v_record_id := COALESCE(v_old->>'id', v_old->>'student_id', '');
    INSERT INTO public.audit_logs (
      table_name, record_id, action, changed_by_user_id, old_data, new_data
    ) VALUES (
      TG_TABLE_NAME, v_record_id, 'DELETE', v_actor_id, v_old, NULL
    );
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;


--
-- Name: fn_touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: academic_years; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_years (
    id integer NOT NULL,
    label character varying(20) NOT NULL,
    start_date date,
    end_date date,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: academic_years_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.academic_years_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: academic_years_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.academic_years_id_seq OWNED BY public.academic_years.id;


--
-- Name: admission_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admission_reviews (
    id integer NOT NULL,
    student_id integer NOT NULL,
    application_received character varying(150),
    application_fee_received character varying(150),
    photograph_received character varying(150),
    reviewed_by character varying(150),
    decision character varying(30),
    decision_date date,
    remarks text,
    updated_at timestamp with time zone DEFAULT now(),
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: admission_reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admission_reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admission_reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admission_reviews_id_seq OWNED BY public.admission_reviews.id;


--
-- Name: admission_statuses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admission_statuses (
    id integer NOT NULL,
    code character varying(40) NOT NULL,
    label_en character varying(100) NOT NULL,
    label_te character varying(120) NOT NULL,
    description text DEFAULT ''::text,
    badge_variant character varying(30) DEFAULT 'neutral'::character varying NOT NULL,
    step_order integer DEFAULT 1 NOT NULL,
    can_access_portal boolean DEFAULT true NOT NULL,
    can_take_exam boolean DEFAULT false NOT NULL,
    is_read_only boolean DEFAULT false NOT NULL,
    is_terminal boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admission_statuses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admission_statuses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admission_statuses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admission_statuses_id_seq OWNED BY public.admission_statuses.id;


--
-- Name: announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcements (
    id integer NOT NULL,
    message text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: announcements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.announcements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.announcements_id_seq OWNED BY public.announcements.id;


--
-- Name: app_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_users (
    id integer NOT NULL,
    email character varying(255),
    password_hash character varying(255),
    full_name character varying(150),
    is_anonymous boolean DEFAULT false,
    anonymous_id character varying(100),
    role_id integer DEFAULT 3,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    role character varying(30) DEFAULT 'student'::character varying,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer,
    CONSTRAINT chk_app_users_anon_identity CHECK ((((is_anonymous = true) AND (anonymous_id IS NOT NULL)) OR ((is_anonymous = false) AND (email IS NOT NULL))))
);


--
-- Name: app_users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.app_users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: app_users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.app_users_id_seq OWNED BY public.app_users.id;


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    table_name text NOT NULL,
    record_id text NOT NULL,
    action character varying(10) NOT NULL,
    changed_by_user_id integer,
    db_user text DEFAULT CURRENT_USER NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    old_data jsonb,
    new_data jsonb,
    changed_fields text[],
    CONSTRAINT audit_logs_action_check CHECK (((action)::text = ANY ((ARRAY['INSERT'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[])))
);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: batches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.batches (
    id integer NOT NULL,
    batch_code character varying(50) NOT NULL,
    batch_name character varying(120) NOT NULL,
    course_code character varying(50) DEFAULT 'BTC'::character varying,
    status character varying(30) DEFAULT 'active'::character varying NOT NULL,
    start_date date,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    is_closed boolean DEFAULT false NOT NULL,
    course_id integer,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: batches_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.batches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: batches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.batches_id_seq OWNED BY public.batches.id;


--
-- Name: course_fee_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_fee_schedules (
    id integer NOT NULL,
    course_code character varying(32) NOT NULL,
    track_key character varying(32),
    is_free boolean DEFAULT false NOT NULL,
    currency character varying(8) DEFAULT 'INR'::character varying NOT NULL,
    application_fee numeric(12,2) DEFAULT 0 NOT NULL,
    monthly_tuition_fee numeric(12,2) DEFAULT 0 NOT NULL,
    duration_months integer DEFAULT 0 NOT NULL,
    graduation_fee numeric(12,2) DEFAULT 0 NOT NULL,
    total_course_fee numeric(12,2) DEFAULT 0 NOT NULL,
    semester_count integer DEFAULT 4 NOT NULL,
    installments_per_sem integer DEFAULT 4 NOT NULL,
    effective_from date DEFAULT CURRENT_DATE NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    course_id integer NOT NULL
);


--
-- Name: course_fee_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.course_fee_schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: course_fee_schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.course_fee_schedules_id_seq OWNED BY public.course_fee_schedules.id;


--
-- Name: course_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_sections (
    id integer NOT NULL,
    track_key character varying(30) NOT NULL,
    section_key character varying(60) NOT NULL,
    badge_code character varying(30) NOT NULL,
    label character varying(120) NOT NULL,
    telugu_label character varying(120),
    display_order integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: course_sections_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.course_sections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: course_sections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.course_sections_id_seq OWNED BY public.course_sections.id;


--
-- Name: course_subjects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_subjects (
    id integer NOT NULL,
    track_key character varying(30) NOT NULL,
    section_key character varying(60) NOT NULL,
    subject_key character varying(120) NOT NULL,
    subject_name character varying(150) NOT NULL,
    semester character varying(60) NOT NULL,
    credit_hours integer,
    aliases text[] DEFAULT '{}'::text[] NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: course_subjects_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.course_subjects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: course_subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.course_subjects_id_seq OWNED BY public.course_subjects.id;


--
-- Name: courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courses (
    id integer NOT NULL,
    track_key character varying(30) NOT NULL,
    course_name character varying(120) NOT NULL,
    title character varying(150) NOT NULL,
    subtitle character varying(200),
    course_aliases text[] DEFAULT '{}'::text[] NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: courses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.courses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: courses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.courses_id_seq OWNED BY public.courses.id;


--
-- Name: exam_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_questions (
    id integer NOT NULL,
    subject character varying(100) NOT NULL,
    question_text text NOT NULL,
    option_a text NOT NULL,
    option_b text NOT NULL,
    option_c text,
    option_d text,
    correct_option character(1) NOT NULL,
    marks integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer,
    CONSTRAINT exam_questions_correct_option_check CHECK ((correct_option = ANY (ARRAY['A'::bpchar, 'B'::bpchar, 'C'::bpchar, 'D'::bpchar])))
);


--
-- Name: exam_questions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.exam_questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exam_questions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.exam_questions_id_seq OWNED BY public.exam_questions.id;


--
-- Name: exam_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_schedules (
    id integer NOT NULL,
    batch character varying(100) DEFAULT 'ALL'::character varying NOT NULL,
    subject character varying(100) NOT NULL,
    exam_date date NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    enabled_by character varying(150),
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    subject_key character varying(150),
    course character varying(100),
    updated_by character varying(150),
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: exam_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.exam_schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exam_schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.exam_schedules_id_seq OWNED BY public.exam_schedules.id;


--
-- Name: exam_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_submissions (
    id integer NOT NULL,
    student_name character varying(150) NOT NULL,
    student_id integer,
    subject character varying(100) NOT NULL,
    exam_date date DEFAULT CURRENT_DATE NOT NULL,
    score integer NOT NULL,
    total_marks integer NOT NULL,
    answers_json text,
    submitted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    email character varying(255),
    answers_breakdown jsonb,
    course character varying(100),
    batch character varying(50),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: exam_submissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.exam_submissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exam_submissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.exam_submissions_id_seq OWNED BY public.exam_submissions.id;


--
-- Name: examination_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.examination_scores (
    id integer NOT NULL,
    student_id integer,
    student_email character varying(255),
    student_name character varying(200),
    batch character varying(50),
    course character varying(100),
    scores jsonb DEFAULT '{}'::jsonb,
    total_marks numeric(6,2) DEFAULT 0,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: examination_scores_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.examination_scores_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: examination_scores_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.examination_scores_id_seq OWNED BY public.examination_scores.id;


--
-- Name: faculty_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faculty_documents (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    course character varying(100) DEFAULT 'ALL'::character varying NOT NULL,
    batch character varying(100) DEFAULT 'ALL'::character varying NOT NULL,
    subject character varying(150),
    whatsapp_group_link text,
    original_filename character varying(255) NOT NULL,
    stored_filename character varying(255) NOT NULL,
    mime_type character varying(150) DEFAULT 'application/octet-stream'::character varying NOT NULL,
    file_size bigint DEFAULT 0 NOT NULL,
    uploaded_by_id integer,
    uploaded_by_name character varying(200),
    emailed_count integer DEFAULT 0 NOT NULL,
    last_emailed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    year_semester character varying(150) DEFAULT 'General / All Semesters'::character varying NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: faculty_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faculty_documents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faculty_documents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faculty_documents_id_seq OWNED BY public.faculty_documents.id;


--
-- Name: login_otps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_otps (
    email text NOT NULL,
    otp text NOT NULL,
    user_payload jsonb NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    expires_at bigint NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: nt_books; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nt_books (
    book_id integer NOT NULL,
    division_id integer,
    book_name character varying(100) NOT NULL,
    chapter_count integer,
    traditional_order integer NOT NULL
);


--
-- Name: nt_books_book_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.nt_books_book_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: nt_books_book_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.nt_books_book_id_seq OWNED BY public.nt_books.book_id;


--
-- Name: nt_divisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nt_divisions (
    division_id integer NOT NULL,
    testament character varying(50) NOT NULL,
    division_name character varying(100) NOT NULL,
    division_code character varying(50) NOT NULL,
    sort_order integer NOT NULL
);


--
-- Name: nt_divisions_division_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.nt_divisions_division_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: nt_divisions_division_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.nt_divisions_division_id_seq OWNED BY public.nt_divisions.division_id;


--
-- Name: ot_books; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ot_books (
    book_id integer NOT NULL,
    division_id integer,
    book_name character varying(100) NOT NULL,
    chapter_count integer,
    traditional_order integer NOT NULL
);


--
-- Name: ot_books_book_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ot_books_book_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ot_books_book_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ot_books_book_id_seq OWNED BY public.ot_books.book_id;


--
-- Name: ot_divisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ot_divisions (
    division_id integer NOT NULL,
    testament character varying(50) NOT NULL,
    division_name character varying(100) NOT NULL,
    division_code character varying(50),
    sort_order integer NOT NULL
);


--
-- Name: ot_divisions_division_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ot_divisions_division_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ot_divisions_division_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ot_divisions_division_id_seq OWNED BY public.ot_divisions.division_id;


--
-- Name: password_reset_otps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_reset_otps (
    email text NOT NULL,
    otp text NOT NULL,
    user_id integer,
    role text,
    expires_at bigint NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: prayer_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prayer_requests (
    id integer NOT NULL,
    requester_name character varying(160) DEFAULT 'Believer'::character varying NOT NULL,
    contact_info character varying(200) DEFAULT ''::character varying,
    category character varying(80) DEFAULT 'general'::character varying NOT NULL,
    prayer_request text NOT NULL,
    is_anonymous boolean DEFAULT false NOT NULL,
    status character varying(40) DEFAULT 'received'::character varying NOT NULL,
    recipient_email character varying(200) DEFAULT ''::character varying,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: prayer_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.prayer_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: prayer_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.prayer_requests_id_seq OWNED BY public.prayer_requests.id;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    name character varying(50) NOT NULL,
    can_browse_all boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


--
-- Name: semesters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.semesters (
    id integer NOT NULL,
    semester_number smallint NOT NULL,
    label character varying(40) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT semesters_semester_number_check CHECK (((semester_number >= 1) AND (semester_number <= 8)))
);


--
-- Name: semesters_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.semesters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: semesters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.semesters_id_seq OWNED BY public.semesters.id;


--
-- Name: student_addresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_addresses (
    id integer NOT NULL,
    student_id integer NOT NULL,
    address_type character varying(30) DEFAULT 'permanent'::character varying NOT NULL,
    address_line text,
    town character varying(120),
    city character varying(120),
    district character varying(255),
    state character varying(120),
    country character varying(100),
    pin_code character varying(20),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_addresses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_addresses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_addresses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_addresses_id_seq OWNED BY public.student_addresses.id;


--
-- Name: student_devotions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_devotions (
    id integer NOT NULL,
    student_id integer,
    preaching boolean DEFAULT false,
    hosting boolean DEFAULT false,
    singing boolean DEFAULT false,
    attendance_score integer DEFAULT 0,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_devotions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_devotions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_devotions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_devotions_id_seq OWNED BY public.student_devotions.id;


--
-- Name: student_evaluation_proofs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_evaluation_proofs (
    id bigint NOT NULL,
    student_id integer NOT NULL,
    subject_id integer,
    subject_key text NOT NULL,
    proof_file_url text,
    proof_files jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    storage_key text,
    file_url text,
    file_name text,
    mime_type text,
    size_bytes bigint,
    uploaded_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_evaluation_proofs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_evaluation_proofs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_evaluation_proofs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_evaluation_proofs_id_seq OWNED BY public.student_evaluation_proofs.id;


--
-- Name: student_evaluations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_evaluations (
    id integer NOT NULL,
    student_id integer,
    subject_id integer,
    exam boolean DEFAULT false,
    notes boolean DEFAULT false,
    classes boolean DEFAULT false,
    permissions text DEFAULT '0'::text,
    video_file_name character varying(255),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer,
    subject_key character varying(160)
);


--
-- Name: student_evaluations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_evaluations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_evaluations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_evaluations_id_seq OWNED BY public.student_evaluations.id;


--
-- Name: student_family_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_family_members (
    id integer NOT NULL,
    student_id integer NOT NULL,
    relationship character varying(30) NOT NULL,
    full_name character varying(150) NOT NULL,
    occupation character varying(150),
    marital_status character varying(30),
    children_count integer,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_family_members_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_family_members_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_family_members_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_family_members_id_seq OWNED BY public.student_family_members.id;


--
-- Name: student_fee_installments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_fee_installments (
    id integer NOT NULL,
    semester_fee_id integer NOT NULL,
    student_id integer NOT NULL,
    semester_number integer NOT NULL,
    installment_no integer NOT NULL,
    amount numeric(10,2) NOT NULL,
    payment_mode character varying(30) DEFAULT 'UPI / PhonePe'::character varying NOT NULL,
    transaction_ref character varying(100),
    payment_date date DEFAULT CURRENT_DATE NOT NULL,
    remarks text,
    recorded_by character varying(120),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fee_category character varying(40) DEFAULT 'Course Fee'::character varying NOT NULL,
    status character varying(20) DEFAULT 'Paid'::character varying NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer,
    CONSTRAINT student_fee_installments_amount_check CHECK ((amount > (0)::numeric))
);


--
-- Name: student_fee_installments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_fee_installments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_fee_installments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_fee_installments_id_seq OWNED BY public.student_fee_installments.id;


--
-- Name: student_interests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_interests (
    id integer NOT NULL,
    student_id integer NOT NULL,
    interest_data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_interests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_interests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_interests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_interests_id_seq OWNED BY public.student_interests.id;


--
-- Name: student_office_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_office_reviews (
    student_id integer NOT NULL,
    application_received character varying(150),
    application_fee_received character varying(150),
    photograph_received character varying(150),
    reviewed_by character varying(150),
    decision character varying(30) DEFAULT 'Pending'::character varying NOT NULL,
    decision_date date,
    remarks text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_payment_refunds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_payment_refunds (
    id bigint NOT NULL,
    transaction_id bigint NOT NULL,
    student_id integer NOT NULL,
    semester_fee_id integer,
    refund_reference character varying(128),
    refund_amount numeric(12,2) NOT NULL,
    reason_code character varying(64) NOT NULL,
    reason_detail text NOT NULL,
    status character varying(24) DEFAULT 'initiated'::character varying NOT NULL,
    initiated_by character varying(128),
    refunded_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT student_payment_refunds_refund_amount_check CHECK ((refund_amount > (0)::numeric))
);


--
-- Name: student_payment_refunds_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_payment_refunds_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_payment_refunds_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_payment_refunds_id_seq OWNED BY public.student_payment_refunds.id;


--
-- Name: student_payment_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_payment_transactions (
    id bigint NOT NULL,
    idempotency_key character varying(128) NOT NULL,
    semester_fee_id integer,
    student_id integer NOT NULL,
    semester_number integer DEFAULT 1 NOT NULL,
    fee_category character varying(64) DEFAULT 'Course Fee'::character varying NOT NULL,
    amount numeric(12,2) NOT NULL,
    currency character varying(8) DEFAULT 'INR'::character varying NOT NULL,
    payment_mode character varying(64) DEFAULT 'PhonePe / UPI'::character varying NOT NULL,
    gateway_name character varying(64),
    gateway_order_id character varying(128),
    gateway_payment_id character varying(128),
    transaction_ref character varying(128),
    status character varying(24) DEFAULT 'initiated'::character varying NOT NULL,
    failure_stage character varying(32),
    failure_code character varying(64),
    failure_reason text,
    raw_gateway_payload jsonb,
    recorded_by character varying(128),
    paid_at timestamp with time zone,
    failed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT student_payment_transactions_amount_check CHECK ((amount >= (0)::numeric))
);


--
-- Name: student_payment_transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_payment_transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_payment_transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_payment_transactions_id_seq OWNED BY public.student_payment_transactions.id;


--
-- Name: student_qualifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_qualifications (
    id integer NOT NULL,
    student_id integer NOT NULL,
    qualification_data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_qualifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_qualifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_qualifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_qualifications_id_seq OWNED BY public.student_qualifications.id;


--
-- Name: student_semester_fees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_semester_fees (
    id integer NOT NULL,
    student_id integer NOT NULL,
    semester_number integer NOT NULL,
    academic_year character varying(20),
    total_fee numeric(10,2) DEFAULT 0 NOT NULL,
    total_installments integer DEFAULT 1 NOT NULL,
    amount_paid numeric(10,2) DEFAULT 0 NOT NULL,
    pending_fee numeric(10,2) DEFAULT 0 NOT NULL,
    installments_paid integer DEFAULT 0 NOT NULL,
    installments_pending integer DEFAULT 1 NOT NULL,
    status character varying(20) DEFAULT 'Pending'::character varying NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer,
    CONSTRAINT student_semester_fees_semester_number_check CHECK (((semester_number >= 1) AND (semester_number <= 12))),
    CONSTRAINT student_semester_fees_total_installments_check CHECK ((total_installments >= 1))
);


--
-- Name: student_semester_fees_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_semester_fees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_semester_fees_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_semester_fees_id_seq OWNED BY public.student_semester_fees.id;


--
-- Name: student_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_status_history (
    id integer NOT NULL,
    student_id integer NOT NULL,
    from_status_id integer,
    to_status_id integer NOT NULL,
    changed_by character varying(160) DEFAULT 'System'::character varying,
    remarks text DEFAULT ''::text,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_status_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_status_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_status_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_status_history_id_seq OWNED BY public.student_status_history.id;


--
-- Name: student_stays; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_stays (
    id integer NOT NULL,
    student_id integer NOT NULL,
    stay_start_date_time timestamp without time zone,
    stay_end_date_time timestamp without time zone,
    family_parents character varying(100),
    brothers_count integer DEFAULT 0,
    sisters_count integer DEFAULT 0,
    stay_notes text,
    sons_count integer DEFAULT 0,
    daughters_count integer DEFAULT 0,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: student_stays_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_stays_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_stays_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_stays_id_seq OWNED BY public.student_stays.id;


--
-- Name: students; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.students (
    id integer NOT NULL,
    first_name character varying(255) NOT NULL,
    last_name character varying(255),
    phone character varying(50),
    email character varying(100),
    photo_url text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    title_prefix character varying(50),
    aadhar_card_url text,
    education_doc_url text,
    created_by_user_id integer,
    is_batch_admitted boolean DEFAULT false,
    admitted_at timestamp without time zone,
    date_of_birth date,
    mother_tongue character varying(100),
    other_languages text,
    gender character varying(20),
    nationality character varying(100) DEFAULT 'Indian'::character varying,
    occupation character varying(150),
    how_did_you_know_cbc text,
    roll_no character varying(50),
    admission_status_id integer,
    status_remarks text DEFAULT ''::text,
    graduated_at timestamp with time zone,
    course_id integer,
    batch_id integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: students_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: students_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.students_id_seq OWNED BY public.students.id;


--
-- Name: topical_division_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.topical_division_items (
    item_id integer NOT NULL,
    division_id integer,
    title character varying(150) NOT NULL,
    reference_details character varying(100),
    display_order integer NOT NULL
);


--
-- Name: topical_division_items_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.topical_division_items_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: topical_division_items_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.topical_division_items_item_id_seq OWNED BY public.topical_division_items.item_id;


--
-- Name: topical_divisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.topical_divisions (
    division_id integer NOT NULL,
    subject_name character varying(100) NOT NULL,
    division_code character varying(50) NOT NULL,
    sort_order integer NOT NULL
);


--
-- Name: topical_divisions_division_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.topical_divisions_division_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: topical_divisions_division_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.topical_divisions_division_id_seq OWNED BY public.topical_divisions.division_id;


--
-- Name: user_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_profiles (
    user_id integer NOT NULL,
    avatar_url text,
    bio text,
    phone character varying(30),
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by_user_id integer,
    deleted_at timestamp with time zone,
    deleted_by_user_id integer
);


--
-- Name: v_course_fee_schedules; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_course_fee_schedules AS
 SELECT cfs.id,
    cfs.course_id,
    c.course_name,
    COALESCE(c.track_key, cfs.track_key) AS track_key,
    cfs.is_free,
    cfs.currency,
    cfs.application_fee,
    cfs.monthly_tuition_fee,
    cfs.duration_months,
    cfs.graduation_fee,
    cfs.total_course_fee,
    cfs.semester_count,
    cfs.installments_per_sem,
    cfs.effective_from,
    cfs.is_active,
    cfs.updated_at
   FROM (public.course_fee_schedules cfs
     JOIN public.courses c ON ((c.id = cfs.course_id)));


--
-- Name: academic_years id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_years ALTER COLUMN id SET DEFAULT nextval('public.academic_years_id_seq'::regclass);


--
-- Name: admission_reviews id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_reviews ALTER COLUMN id SET DEFAULT nextval('public.admission_reviews_id_seq'::regclass);


--
-- Name: admission_statuses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_statuses ALTER COLUMN id SET DEFAULT nextval('public.admission_statuses_id_seq'::regclass);


--
-- Name: announcements id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements ALTER COLUMN id SET DEFAULT nextval('public.announcements_id_seq'::regclass);


--
-- Name: app_users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users ALTER COLUMN id SET DEFAULT nextval('public.app_users_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: batches id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.batches ALTER COLUMN id SET DEFAULT nextval('public.batches_id_seq'::regclass);


--
-- Name: course_fee_schedules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_fee_schedules ALTER COLUMN id SET DEFAULT nextval('public.course_fee_schedules_id_seq'::regclass);


--
-- Name: course_sections id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_sections ALTER COLUMN id SET DEFAULT nextval('public.course_sections_id_seq'::regclass);


--
-- Name: course_subjects id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects ALTER COLUMN id SET DEFAULT nextval('public.course_subjects_id_seq'::regclass);


--
-- Name: courses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses ALTER COLUMN id SET DEFAULT nextval('public.courses_id_seq'::regclass);


--
-- Name: exam_questions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions ALTER COLUMN id SET DEFAULT nextval('public.exam_questions_id_seq'::regclass);


--
-- Name: exam_schedules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_schedules ALTER COLUMN id SET DEFAULT nextval('public.exam_schedules_id_seq'::regclass);


--
-- Name: exam_submissions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_submissions ALTER COLUMN id SET DEFAULT nextval('public.exam_submissions_id_seq'::regclass);


--
-- Name: examination_scores id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examination_scores ALTER COLUMN id SET DEFAULT nextval('public.examination_scores_id_seq'::regclass);


--
-- Name: faculty_documents id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_documents ALTER COLUMN id SET DEFAULT nextval('public.faculty_documents_id_seq'::regclass);


--
-- Name: nt_books book_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nt_books ALTER COLUMN book_id SET DEFAULT nextval('public.nt_books_book_id_seq'::regclass);


--
-- Name: nt_divisions division_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nt_divisions ALTER COLUMN division_id SET DEFAULT nextval('public.nt_divisions_division_id_seq'::regclass);


--
-- Name: ot_books book_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ot_books ALTER COLUMN book_id SET DEFAULT nextval('public.ot_books_book_id_seq'::regclass);


--
-- Name: ot_divisions division_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ot_divisions ALTER COLUMN division_id SET DEFAULT nextval('public.ot_divisions_division_id_seq'::regclass);


--
-- Name: prayer_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prayer_requests ALTER COLUMN id SET DEFAULT nextval('public.prayer_requests_id_seq'::regclass);


--
-- Name: roles id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


--
-- Name: semesters id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters ALTER COLUMN id SET DEFAULT nextval('public.semesters_id_seq'::regclass);


--
-- Name: student_addresses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_addresses ALTER COLUMN id SET DEFAULT nextval('public.student_addresses_id_seq'::regclass);


--
-- Name: student_devotions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_devotions ALTER COLUMN id SET DEFAULT nextval('public.student_devotions_id_seq'::regclass);


--
-- Name: student_evaluation_proofs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluation_proofs ALTER COLUMN id SET DEFAULT nextval('public.student_evaluation_proofs_id_seq'::regclass);


--
-- Name: student_evaluations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluations ALTER COLUMN id SET DEFAULT nextval('public.student_evaluations_id_seq'::regclass);


--
-- Name: student_family_members id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_family_members ALTER COLUMN id SET DEFAULT nextval('public.student_family_members_id_seq'::regclass);


--
-- Name: student_fee_installments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_fee_installments ALTER COLUMN id SET DEFAULT nextval('public.student_fee_installments_id_seq'::regclass);


--
-- Name: student_interests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_interests ALTER COLUMN id SET DEFAULT nextval('public.student_interests_id_seq'::regclass);


--
-- Name: student_payment_refunds id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_refunds ALTER COLUMN id SET DEFAULT nextval('public.student_payment_refunds_id_seq'::regclass);


--
-- Name: student_payment_transactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_transactions ALTER COLUMN id SET DEFAULT nextval('public.student_payment_transactions_id_seq'::regclass);


--
-- Name: student_qualifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_qualifications ALTER COLUMN id SET DEFAULT nextval('public.student_qualifications_id_seq'::regclass);


--
-- Name: student_semester_fees id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_fees ALTER COLUMN id SET DEFAULT nextval('public.student_semester_fees_id_seq'::regclass);


--
-- Name: student_status_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history ALTER COLUMN id SET DEFAULT nextval('public.student_status_history_id_seq'::regclass);


--
-- Name: student_stays id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_stays ALTER COLUMN id SET DEFAULT nextval('public.student_stays_id_seq'::regclass);


--
-- Name: students id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students ALTER COLUMN id SET DEFAULT nextval('public.students_id_seq'::regclass);


--
-- Name: topical_division_items item_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topical_division_items ALTER COLUMN item_id SET DEFAULT nextval('public.topical_division_items_item_id_seq'::regclass);


--
-- Name: topical_divisions division_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topical_divisions ALTER COLUMN division_id SET DEFAULT nextval('public.topical_divisions_division_id_seq'::regclass);


--
-- Data for Name: academic_years; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.academic_years (id, label, start_date, end_date, is_active, created_at) FROM stdin;
1	2025-26	2025-06-01	2026-05-31	f	2026-12-22 18:28:40.307815+05:30
2	2026-27	2026-06-01	2027-05-31	t	2026-12-22 18:28:40.307815+05:30
\.


--
-- Data for Name: admission_reviews; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admission_reviews (id, student_id, application_received, application_fee_received, photograph_received, reviewed_by, decision, decision_date, remarks, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
\.


--
-- Data for Name: admission_statuses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admission_statuses (id, code, label_en, label_te, description, badge_variant, step_order, can_access_portal, can_take_exam, is_read_only, is_terminal, is_active, created_at) FROM stdin;
1	DRAFT	Saved Draft	డ్రాఫ్ట్	Application saved partially by applicant	neutral	1	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
2	PENDING_ADMISSION	Pending Admission	అడ్మిషన్ పెండింగ్	Submitted and awaiting admin document verification	warning	2	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
3	DOCS_REQUIRED	Corrections Needed	సవరణ అవసరం	Admin requested re-upload or correction of documents	danger	3	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
4	ADMITTED_FEE_PENDING	Admitted (Fee Pending)	ఫీజు పెండింగ్	Approved for paid course; awaiting 1st fee installment or waiver	info	4	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
5	ACTIVE_ENROLLED	Active / Enrolled	చురుకైన విద్యార్థి	Roll number active; attending classes, devotions, and evaluations	primary	5	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
6	EXAM_ELIGIBLE	Exam Eligible	పరీక్షకు అర్హులు	Attendance, notes, and fee dues cleared for semester exams	success	6	t	t	f	f	t	2026-12-09 02:05:37.37819+05:30
7	EXAM_COMPLETED	Exams Completed	పరీక్షలు పూర్తయ్యాయి	Semester exams submitted and scores locked	info	7	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
8	GRADUATION_CLEARED	Ready for Graduation	పట్టాకు సిద్ధం	All semesters passed and cleared for convocation	purple	8	t	f	f	f	t	2026-12-09 02:05:37.37819+05:30
9	PASSED_OUT	Passed Out / Alumni	ఉత్తీర్ణులయ్యారు	Graduated from college; portal switched to read-only alumni mode	teal	9	t	f	t	t	t	2026-12-09 02:05:37.37819+05:30
10	ON_HOLD	On Hold / Discontinued	నిలిపివేయబడింది	Enrollment paused or discontinued by administration	muted	10	f	f	t	t	t	2026-12-09 02:05:37.37819+05:30
\.


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.announcements (id, message, is_active, created_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
\.


--
-- Data for Name: app_users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.app_users (id, email, password_hash, full_name, is_anonymous, anonymous_id, role_id, is_active, created_at, role, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
25	cbc4abc@gmail.com	e96ee28c1935e92a8b36f33297b5119b:21c20e6bd9c2a6414dbd639c0eee17479e9912f09938b61b6aa0a40570be05027a7151dacb5ea20d8c4725bf3f88f5ad4f0050abc430f7de908dc70a48753643	CBC College	f	\N	1	t	2026-12-07 01:13:39.935217+05:30	admin	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
60	\N	\N	Guest User	t	anon_c1b4e35b-dc9f-4a4a-82d5-49ccfd38b424	4	t	2026-12-12 11:55:14.166599+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
61	\N	\N	Guest User	t	anon_2485fe53-dfa3-4baf-a5c9-40cf55d06e62	4	t	2026-12-12 11:55:27.041801+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
45	kirandavid@gmail.com	6bf25784f5967fb66b36fbdcc1280914:3af0b8874e257de64c976592071ded5c93ec85095d3260a83cd4412b6c1837d9ec3f11d3a1140bdd9ef0b1387d881bb11e39232d512bb5e4f239f49f20da8a3e	Kiran David	f	anon_d11f3d37-7526-4883-bd5f-a8dccc50b8d0	7	t	2026-12-08 00:43:38.160325+05:30	student	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
62	\N	\N	Guest User	t	anon_03dee7f8-efaf-4576-9004-1e19102e2b64	4	t	2026-12-12 11:56:01.590706+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
63	\N	\N	Guest User	t	anon_9ddb448c-53ae-4174-b358-a6e7b2512866	4	t	2026-12-12 12:14:00.626873+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
64	pramilas@gmail.com	6d9dda49aa50951aa10bfc4358722420:b761f7b9c73423115a51f63212b0326ec7df81c4d9be9e0f60d7fe55096781b35613502acc9ba32410275f766b69066eccb79d48d9e1cdd54b93fe394517be47	pramila s	f	anon_4be6d299-3f0a-4c07-991f-d2ab0a46c4e3	7	t	2026-12-12 12:14:54.385618+05:30	student	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
56	ds.pramila@gmail.com	daa024e4786b9891663d878d083fec6c:d12ee759785f35d537787472e450cd621ba418cb8292be3f112d3db03e211f29318f42c6ea84ebf89a4c98ef71b040d9381e006e1db4be9ba75b91a61534cf1d	ds.pramila	f	\N	7	t	2026-12-10 20:44:39.592224+05:30	student	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
65	\N	\N	Guest User	t	anon_6883bb0b-cf6a-4d26-876c-9d5510a7b22a	4	t	2026-12-12 12:36:14.982533+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
66	\N	\N	Guest User	t	anon_774262e2-7509-4d6b-99a2-0e2bc582d3dd	4	t	2026-12-12 12:54:06.848349+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
67	\N	\N	Guest User	t	anon_c617f690-005a-457d-b08b-a424f6d34c01	4	t	2026-12-14 23:05:27.278326+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
68	\N	\N	Guest User	t	anon_a35b5f14-503b-4a27-a4fe-eafab07dfb64	4	t	2026-12-17 16:35:54.617304+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
69	\N	\N	Guest User	t	anon_3834b60a-774e-44a8-9834-0725c4f98a9e	4	t	2026-12-17 23:42:37.678211+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
70	\N	\N	Guest User	t	anon_84f80a06-bea1-4010-b225-26bb67ea179e	4	t	2026-12-18 18:34:42.40676+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
71	\N	\N	Guest User	t	anon_e75e0f25-6fb3-46ad-bfed-80706b3292b7	4	t	2026-12-18 18:36:25.425148+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
72	\N	\N	Guest User	t	anon_258e84ab-5273-4db9-8ad8-0b65da4836ba	4	t	2026-12-18 18:46:54.34096+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
73	\N	\N	Guest User	t	anon_d733a816-3ae4-4676-87f1-b1763e908206	4	t	2026-12-18 18:51:36.53978+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
74	\N	\N	Guest User	t	anon_b30bb78c-9daa-47a0-afbe-e9e0abb2a89f	4	t	2026-12-18 18:55:10.563639+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
75	\N	\N	Guest User	t	anon_375bd533-aaee-4891-9b55-79a2f059960d	4	t	2026-12-18 19:20:47.57708+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
76	\N	\N	Guest User	t	anon_003b325c-678b-4684-b911-3f0f6d15a44d	4	t	2026-12-19 06:25:49.54108+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
77	\N	\N	Guest User	t	anon_7f5cf820-c676-4f3c-b0d7-3fea59b513a1	4	t	2026-12-20 03:45:55.884092+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
78	\N	\N	Guest User	t	anon_b8352f0b-7072-4774-88ef-070f034acd51	4	t	2026-12-20 03:52:32.534818+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
79	\N	\N	Guest User	t	anon_b512cbff-8314-471d-923a-ebe6f15fbc4d	4	t	2026-12-20 04:13:42.877059+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
46	\N	\N	Guest User	t	anon_f4b93fe5-1bb3-4fea-82ad-98e37f514541	4	t	2026-12-09 02:53:07.258914+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
47	\N	\N	Guest User	t	anon_71e2800d-6b53-41cb-be71-8710055ce41d	4	t	2026-12-09 02:53:11.378157+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
48	\N	\N	Guest User	t	anon_0189de5f-84a9-4bb6-ab31-b457f9bccfaa	4	t	2026-12-09 04:30:53.235478+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
49	\N	\N	Guest User	t	anon_62577d92-c1b5-4663-9023-b0abaeae3954	4	t	2026-12-09 04:31:11.85635+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
50	\N	\N	Guest User	t	anon_36968a1a-a573-48c1-90cf-8edf85907074	4	t	2026-12-09 04:36:43.476815+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
80	\N	\N	Guest User	t	anon_8374ad4d-d0e7-4b69-95f2-720aaf4072d8	4	t	2026-12-20 04:28:46.455549+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
24	pramila@cbc.com	396616d54990e726d283d065a8de1e20:2d87a100f85da2fd89e4a30b7ba76ab4886066304981c97c506e7064048113957d24b7f36b747888daa0a03a42275f987bc50ca67d788e7fd0416ca60cf61772	Pramila Testing	f	\N	4	t	2026-12-06 22:38:18.812096+05:30	admin	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
51	\N	\N	Guest User	t	anon_2521dbaf-1082-4fe3-bf83-bba706f7f4bb	4	t	2026-12-09 05:35:33.206217+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
52	\N	\N	Guest User	t	anon_78374fff-ee10-4d1b-8535-8be17e478f7c	4	t	2026-12-09 06:23:22.348727+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
53	\N	\N	Guest User	t	anon_ba0772ac-94e0-45bb-9d4d-68b3f170115c	4	t	2026-12-09 07:49:15.701643+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
54	\N	\N	Guest User	t	anon_946ca152-bf54-4198-9b83-ba944a8f3c07	4	t	2026-12-10 02:18:21.595009+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
55	stephensureshbabu01@gmail.com	aab376f36dec6dea92415f46c8f1594a:1112a12c69132ef543f1949aca5aebfb93692b9e3d95830e617406f159e2a22927a12ac977796fdd7f72978ec96f0ed984c6d7943fc8328ac6a7705b3251b75c	SUresh Babu	f	\N	7	t	2026-12-10 16:02:50.65299+05:30	student	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
22	pramilaaztraining@gmail.com	c62a70b4a8904aae296f89a112405c9e:30bf6fc6e8a2e4d470eada05e35df8dae7ad4b54a5ee2570ab03f64026fde7e77e957986fc89ea9079032b395a023d4baecac713c09807ff8c7d29ecb8344fe0	Pramila Devacharana	f	\N	6	t	2026-12-06 21:05:07.051793+05:30	admin	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
57	\N	\N	Guest User	t	anon_d65ccb2e-fbfc-46fc-9698-b11c59a47f9f	4	t	2026-12-10 23:09:52.850794+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
58	\N	\N	Guest User	t	anon_8d88692b-884f-48e9-a5b7-a210beec035c	4	t	2026-12-11 03:16:20.324907+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
59	\N	\N	Guest User	t	anon_a03b1478-1e31-408a-a73e-6735b3af98d3	4	t	2026-12-11 03:50:41.857536+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
84	\N	\N	Guest User	t	anon_8b25bb65-b220-4b8c-bfbd-7213783368fd	4	t	2026-12-20 05:19:34.855659+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
81	\N	\N	Guest User	t	anon_6578293b-e5ea-4de1-9863-f94e39f2eec0	4	t	2026-12-20 04:49:23.66866+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
82	\N	\N	Guest User	t	anon_fa4804c1-f588-4888-959d-bccb7d5cdb0d	4	t	2026-12-20 05:09:49.15402+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
83	\N	\N	Guest User	t	anon_7522317f-88c4-45a0-b833-2b88bbab3024	4	t	2026-12-20 05:11:18.086019+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
85	\N	\N	Guest User	t	anon_1832e3ba-da13-487d-aacb-47e8d712db51	4	t	2026-12-20 05:22:15.823921+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
86	\N	\N	Guest User	t	anon_c8ee13a6-d54a-48c3-a5ef-f59fa569387d	4	t	2026-12-20 05:56:06.953511+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
87	\N	\N	Guest User	t	anon_60494031-1e74-479b-8d18-d550a8fff310	4	t	2026-12-20 06:31:31.24146+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
88	\N	\N	Guest User	t	anon_1fb1281c-7320-48e3-a583-700212986b4f	4	t	2026-12-20 06:37:40.914615+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
89	\N	\N	Guest User	t	anon_2ac62af3-4c6f-4469-955c-f6e8da8b4a73	4	t	2026-12-20 06:48:56.247331+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
90	\N	\N	Guest User	t	anon_92ed632e-cfba-4a3d-a1e1-ce7a9abd0407	4	t	2026-12-20 06:51:02.920479+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
91	\N	\N	Guest User	t	anon_aed71cbd-81db-45d0-84dc-569c7f1cf5aa	4	t	2026-12-20 06:56:31.023915+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
92	\N	\N	Guest User	t	anon_0079c3dd-4f34-4ae3-a9f3-1caee05de901	4	t	2026-12-20 06:58:59.311997+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
93	\N	\N	Guest User	t	anon_830cb891-dffe-4666-8efa-875148d92e9c	4	t	2026-12-20 07:29:26.920411+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
94	\N	\N	Guest User	t	anon_8a1f3655-b88e-4af8-93e6-57ab9de96053	4	t	2026-12-20 07:40:20.971694+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
95	\N	\N	Guest User	t	anon_d865989f-bebb-4a66-ba66-ce30c9ab9c1c	4	t	2026-12-21 00:20:48.456275+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
96	\N	\N	Guest User	t	anon_a8313033-89c2-49ac-8633-dc6d02b9d175	4	t	2026-12-21 00:34:35.721061+05:30	anonymous	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
97	\N	\N	Guest User	t	anon_3959a0bb-24fa-4264-8d71-58c0181cb6e1	4	t	2026-12-22 12:31:49.097089+05:30	anonymous	2026-12-22 12:31:49.097089+05:30	\N	\N	\N
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.audit_logs (id, table_name, record_id, action, changed_by_user_id, db_user, changed_at, old_data, new_data, changed_fields) FROM stdin;
1	students	4	INSERT	1	postgres	2026-12-22 01:24:07.465178+05:30	\N	{"id": 4, "email": "audit.test.temp@example.com", "phone": "9999999999", "gender": null, "roll_no": null, "batch_id": null, "course_id": null, "last_name": "Student", "photo_url": null, "created_at": "2026-12-22T01:24:07.465178", "deleted_at": null, "first_name": "AuditTest", "occupation": null, "updated_at": "2026-12-22T01:24:07.465178+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": null, "date_of_birth": null, "mother_tongue": null, "status_remarks": "initial audit test", "aadhar_card_url": null, "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": null, "deleted_by_user_id": null, "updated_by_user_id": null, "admission_status_id": null, "how_did_you_know_cbc": null}	\N
2	students	4	UPDATE	1	postgres	2026-12-22 01:24:07.465178+05:30	{"id": 4, "email": "audit.test.temp@example.com", "phone": "9999999999", "gender": null, "roll_no": null, "batch_id": null, "course_id": null, "last_name": "Student", "photo_url": null, "created_at": "2026-12-22T01:24:07.465178", "deleted_at": null, "first_name": "AuditTest", "occupation": null, "updated_at": "2026-12-22T01:24:07.465178+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": null, "date_of_birth": null, "mother_tongue": null, "status_remarks": "initial audit test", "aadhar_card_url": null, "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": null, "deleted_by_user_id": null, "updated_by_user_id": null, "admission_status_id": null, "how_did_you_know_cbc": null}	{"id": 4, "email": "audit.test.temp@example.com", "phone": "9999999999", "gender": null, "roll_no": null, "batch_id": null, "course_id": null, "last_name": "Student", "photo_url": null, "created_at": "2026-12-22T01:24:07.465178", "deleted_at": null, "first_name": "AuditTest", "occupation": null, "updated_at": "2026-12-22T01:24:07.465178+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": null, "date_of_birth": null, "mother_tongue": null, "status_remarks": "updated audit test", "aadhar_card_url": null, "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": null, "deleted_by_user_id": null, "updated_by_user_id": null, "admission_status_id": null, "how_did_you_know_cbc": null}	{status_remarks}
3	students	4	DELETE	1	postgres	2026-12-22 01:24:41.458401+05:30	{"id": 4, "email": "audit.test.temp@example.com", "phone": "9999999999", "gender": null, "roll_no": null, "batch_id": null, "course_id": null, "last_name": "Student", "photo_url": null, "created_at": "2026-12-22T01:24:07.465178", "deleted_at": null, "first_name": "AuditTest", "occupation": null, "updated_at": "2026-12-22T01:24:07.465178+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": null, "date_of_birth": null, "mother_tongue": null, "status_remarks": "updated audit test", "aadhar_card_url": null, "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": null, "deleted_by_user_id": null, "updated_by_user_id": null, "admission_status_id": null, "how_did_you_know_cbc": null}	\N	\N
4	students	5	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"id": 5, "email": "", "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": null, "course_id": 6, "last_name": "", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T02:00:04.785411+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 25, "admission_status_id": 2, "how_did_you_know_cbc": null}	\N
5	student_addresses	7	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"id": 7, "city": "ddd", "town": "eee", "state": "Andhra Pradesh", "country": "India", "district": "ssss", "pin_code": "222222", "created_at": "2026-12-22T02:00:04.785411+05:30", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "address_line": "ggggggg", "address_type": "permanent", "deleted_by_user_id": null, "updated_by_user_id": null}	\N
6	student_interests	2	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"id": 2, "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "interest_data": [], "deleted_by_user_id": null, "updated_by_user_id": null}	\N
7	student_qualifications	4	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"id": 4, "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "deleted_by_user_id": null, "qualification_data": [{"year": "2020", "degree": "12th (Intermediate / +2)", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}], "updated_by_user_id": null}	\N
8	student_family_profile	5	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 25}	\N
9	student_office_reviews	5	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"remarks": null, "decision": "Pending", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "reviewed_by": null, "decision_date": "2026-12-22", "deleted_by_user_id": null, "updated_by_user_id": 25, "photograph_received": "Yes (Uploaded on 22-12-2026)", "application_received": "2026-12-22", "application_fee_received": null}	\N
10	student_status_history	3	INSERT	25	postgres	2026-12-22 02:00:04.785411+05:30	\N	{"id": 3, "remarks": "Initial registration submitted", "changed_at": "2026-12-22T02:00:04.785411+05:30", "changed_by": "cbc4abc@gmail.com", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "to_status_id": 2, "from_status_id": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
11	students	6	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"id": 6, "email": "", "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": "", "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T02:02:16.028728+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "1998-01-02", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 25, "admission_status_id": 2, "how_did_you_know_cbc": null}	\N
12	student_addresses	8	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"id": 8, "city": "qqqqqq", "town": "sssssssss", "state": "Andhra Pradesh", "country": "India", "district": "wwwww", "pin_code": "333333", "created_at": "2026-12-22T02:02:16.028728+05:30", "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "address_line": "xxxxxxxxx", "address_type": "permanent", "deleted_by_user_id": null, "updated_by_user_id": null}	\N
13	student_interests	3	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"id": 3, "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "interest_data": [], "deleted_by_user_id": null, "updated_by_user_id": null}	\N
14	student_qualifications	5	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"id": 5, "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "deleted_by_user_id": null, "qualification_data": [{"year": "2020", "degree": "10th (SSC)", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}], "updated_by_user_id": null}	\N
15	student_family_profile	6	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "children_count": 0, "marital_status": "Married", "deleted_by_user_id": null, "updated_by_user_id": 25}	\N
16	student_office_reviews	6	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"remarks": null, "decision": "Pending", "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "reviewed_by": null, "decision_date": "2026-12-22", "deleted_by_user_id": null, "updated_by_user_id": 25, "photograph_received": "Yes (Uploaded on 22-12-2026)", "application_received": "2026-12-22", "application_fee_received": null}	\N
17	student_status_history	4	INSERT	25	postgres	2026-12-22 02:02:16.028728+05:30	\N	{"id": 4, "remarks": "Initial registration submitted", "changed_at": "2026-12-22T02:02:16.028728+05:30", "changed_by": "cbc4abc@gmail.com", "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "to_status_id": 2, "from_status_id": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
18	app_users	97	INSERT	\N	postgres	2026-12-22 12:31:49.097089+05:30	\N	{"id": 97, "role": "anonymous", "email": null, "role_id": 4, "full_name": "Guest User", "is_active": true, "created_at": "2026-12-22T12:31:49.097089+05:30", "deleted_at": null, "updated_at": "2026-12-22T12:31:49.097089+05:30", "anonymous_id": "anon_3959a0bb-24fa-4264-8d71-58c0181cb6e1", "is_anonymous": true, "password_hash": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
19	student_family_members	1	INSERT	\N	postgres	2026-12-22 13:50:59.197247+05:30	\N	{"id": 1, "full_name": "", "created_at": "2026-12-22T13:50:59.197247+05:30", "deleted_at": null, "occupation": "", "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "relationship": "profile", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 25}	\N
20	student_family_members	2	INSERT	\N	postgres	2026-12-22 13:50:59.197247+05:30	\N	{"id": 2, "full_name": "", "created_at": "2026-12-22T13:50:59.197247+05:30", "deleted_at": null, "occupation": "", "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "relationship": "profile", "children_count": 0, "marital_status": "Married", "deleted_by_user_id": null, "updated_by_user_id": 25}	\N
21	students	6	UPDATE	22	postgres	2026-12-22 13:57:56.202778+05:30	{"id": 6, "email": "", "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": "", "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T02:02:16.028728+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "1998-01-02", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 25, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 6, "email": null, "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": null, "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T13:57:56.202778+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "1998-01-02", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{email,last_name,updated_by_user_id}
22	student_family_members	3	INSERT	22	postgres	2026-12-22 13:57:56.202778+05:30	\N	{"id": 3, "full_name": "", "created_at": "2026-12-22T13:57:56.202778+05:30", "deleted_at": null, "occupation": "", "student_id": 6, "updated_at": "2026-12-22T13:57:56.202778+05:30", "relationship": "marital_summary", "children_count": 1, "marital_status": "Married", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
23	student_family_members	4	INSERT	22	postgres	2026-12-22 13:57:56.202778+05:30	\N	{"id": 4, "full_name": "kkkkkkk", "created_at": "2026-12-22T13:57:56.202778+05:30", "deleted_at": null, "occupation": "", "student_id": 6, "updated_at": "2026-12-22T13:57:56.202778+05:30", "relationship": "father", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
24	student_family_members	5	INSERT	22	postgres	2026-12-22 13:57:56.202778+05:30	\N	{"id": 5, "full_name": "pppppppp", "created_at": "2026-12-22T13:57:56.202778+05:30", "deleted_at": null, "occupation": "", "student_id": 6, "updated_at": "2026-12-22T13:57:56.202778+05:30", "relationship": "mother", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
25	student_family_members	6	INSERT	22	postgres	2026-12-22 13:57:56.202778+05:30	\N	{"id": 6, "full_name": "ppppppppppppppppppppppp", "created_at": "2026-12-22T13:57:56.202778+05:30", "deleted_at": null, "occupation": "kkkkkkkkkkkkkkkkkkkkkkkkkk", "student_id": 6, "updated_at": "2026-12-22T13:57:56.202778+05:30", "relationship": "spouse", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
26	student_office_reviews	6	UPDATE	22	postgres	2026-12-22 13:57:56.202778+05:30	{"remarks": null, "decision": "Pending", "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T02:02:16.028728+05:30", "reviewed_by": null, "decision_date": "2026-12-22", "deleted_by_user_id": null, "updated_by_user_id": 25, "photograph_received": "Yes (Uploaded on 22-12-2026)", "application_received": "2026-12-22", "application_fee_received": null}	{"remarks": null, "decision": "Pending", "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T13:57:56.202778+05:30", "reviewed_by": null, "decision_date": null, "deleted_by_user_id": null, "updated_by_user_id": 22, "photograph_received": null, "application_received": null, "application_fee_received": null}	{application_received,decision_date,photograph_received,updated_by_user_id}
27	student_family_members	6	UPDATE	22	postgres	2026-12-22 13:59:10.815224+05:30	{"id": 6, "full_name": "ppppppppppppppppppppppp", "created_at": "2026-12-22T13:57:56.202778+05:30", "deleted_at": null, "occupation": "kkkkkkkkkkkkkkkkkkkkkkkkkk", "student_id": 6, "updated_at": "2026-12-22T13:57:56.202778+05:30", "relationship": "spouse", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 22}	{"id": 6, "full_name": "ppppppppppppppppppppppp---oooooooooooooo", "created_at": "2026-12-22T13:57:56.202778+05:30", "deleted_at": null, "occupation": "kkkkkkkkkkkkkkkkkkkkkkkkkk--------mmmmmmmmmmm", "student_id": 6, "updated_at": "2026-12-22T13:59:10.815224+05:30", "relationship": "spouse", "children_count": 0, "marital_status": null, "deleted_by_user_id": null, "updated_by_user_id": 22}	{full_name,occupation}
28	students	5	UPDATE	22	postgres	2026-12-22 13:59:24.631051+05:30	{"id": 5, "email": "", "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": null, "course_id": 6, "last_name": "", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T02:00:04.785411+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 25, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 416, "course_id": 6, "last_name": null, "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T13:59:24.631051+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{batch_id,email,last_name,updated_by_user_id}
29	student_office_reviews	5	UPDATE	22	postgres	2026-12-22 13:59:24.631051+05:30	{"remarks": null, "decision": "Pending", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T02:00:04.785411+05:30", "reviewed_by": null, "decision_date": "2026-12-22", "deleted_by_user_id": null, "updated_by_user_id": 25, "photograph_received": "Yes (Uploaded on 22-12-2026)", "application_received": "2026-12-22", "application_fee_received": null}	{"remarks": null, "decision": "Pending", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T13:59:24.631051+05:30", "reviewed_by": null, "decision_date": null, "deleted_by_user_id": null, "updated_by_user_id": 22, "photograph_received": null, "application_received": null, "application_fee_received": null}	{application_received,decision_date,photograph_received,updated_by_user_id}
30	students	6	UPDATE	22	postgres	2026-12-22 13:59:54.319591+05:30	{"id": 6, "email": null, "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": null, "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T13:59:10.815224+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "1998-01-02", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 6, "email": null, "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": null, "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T13:59:54.319591+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "2002-01-11", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{date_of_birth}
46	student_evaluations	7	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 7, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 57, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s1_5", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
47	student_evaluations	8	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 8, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14500, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_7", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
48	student_evaluations	9	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 9, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 59, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_2", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
31	students	5	UPDATE	22	postgres	2026-12-22 14:00:11.453709+05:30	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 416, "course_id": 6, "last_name": null, "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T13:59:24.631051+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": null, "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T14:00:11.453709+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{batch_id}
32	students	5	UPDATE	22	postgres	2026-12-22 14:00:51.292555+05:30	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": null, "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T14:00:11.453709+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": "ppppppppppppppp", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T14:00:51.292555+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{last_name}
33	students	5	UPDATE	22	postgres	2026-12-22 14:02:08.276203+05:30	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": "ppppppppppppppp", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T14:00:51.292555+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 5, "email": null, "phone": "9676657555", "gender": "Female", "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": "ppppppppppppppp", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": "ddddddddddddddd", "updated_at": "2026-12-22T14:02:08.276203+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": "1998-01-02", "mother_tongue": "tel-oria", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{date_of_birth,gender,mother_tongue,nationality,occupation}
34	students	6	UPDATE	22	postgres	2026-12-22 14:03:04.968353+05:30	{"id": 6, "email": null, "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": null, "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T14:02:19.535923+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "2002-01-11", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 6, "email": "ds.pramila@gmail.com", "phone": "9723323222", "gender": "Female", "roll_no": "CBC_DTH_2026_02", "batch_id": null, "course_id": 2, "last_name": null, "photo_url": "/uploads/students/1797885135993-Ch__Swathi.jpeg", "created_at": "2026-12-22T02:02:16.028728", "deleted_at": null, "first_name": "qqqqqqqqqq", "occupation": "eeeeeeeee", "updated_at": "2026-12-22T14:03:04.968353+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Sis.", "date_of_birth": "2002-01-11", "mother_tongue": "qqqq", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885135995-D_Lalithamma.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{email}
49	student_evaluations	10	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 10, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 60, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_3", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
35	students	5	UPDATE	22	postgres	2026-12-22 14:03:36.138118+05:30	{"id": 5, "email": null, "phone": "9676657555", "gender": "Female", "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": "ppppppppppppppp", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": "ddddddddddddddd", "updated_at": "2026-12-22T14:02:08.276203+05:30", "admitted_at": null, "nationality": "Indian", "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": "1998-01-02", "mother_tongue": "tel-oria", "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{"id": 5, "email": null, "phone": "9676657555", "gender": null, "roll_no": "BTC_16_01", "batch_id": 413, "course_id": 6, "last_name": "ppppppppppppppp", "photo_url": "/uploads/students/1797885004758-B_Swarna_Latha.jpeg", "created_at": "2026-12-22T02:00:04.785411", "deleted_at": null, "first_name": "ssssss", "occupation": null, "updated_at": "2026-12-22T14:03:36.138118+05:30", "admitted_at": null, "nationality": null, "graduated_at": null, "title_prefix": "Bro.", "date_of_birth": null, "mother_tongue": null, "status_remarks": "", "aadhar_card_url": "/uploads/students/1797885004768-SundayService-GAC.jpeg", "other_languages": null, "education_doc_url": null, "is_batch_admitted": false, "created_by_user_id": 25, "deleted_by_user_id": null, "updated_by_user_id": 22, "admission_status_id": 2, "how_did_you_know_cbc": null}	{date_of_birth,gender,mother_tongue,nationality,occupation}
36	student_addresses	7	UPDATE	22	postgres	2026-12-22 14:03:36.138118+05:30	{"id": 7, "city": "ddd", "town": "eee", "state": "Andhra Pradesh", "country": "India", "district": "ssss", "pin_code": "222222", "created_at": "2026-12-22T02:00:04.785411+05:30", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T14:02:08.276203+05:30", "address_line": "ggggggg", "address_type": "permanent", "deleted_by_user_id": null, "updated_by_user_id": null}	{"id": 7, "city": "ddd--ppp", "town": "eee--0000", "state": "Chandigarh", "country": "India", "district": "ssss", "pin_code": "888888", "created_at": "2026-12-22T02:00:04.785411+05:30", "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T14:03:36.138118+05:30", "address_line": "ggggggg", "address_type": "permanent", "deleted_by_user_id": null, "updated_by_user_id": null}	{city,pin_code,state,town}
37	student_evaluation_proofs	6	INSERT	\N	postgres	2026-12-22 14:26:59.792574+05:30	\N	{"id": 6, "file_url": "/uploads/evaluation-proofs/6/dth_y1_s1_1/2f01a193-994f-40f5-b6af-b46a78cf8dc2-GAC_Prayer_list.pdf", "file_name": "GAC Prayer list.pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T14:26:59.792574+05:30", "deleted_at": null, "size_bytes": 185385, "student_id": 6, "subject_id": 53, "updated_at": "2026-12-22T14:26:59.792574+05:30", "proof_files": null, "storage_key": "evaluation-proofs/6/dth_y1_s1_1/2f01a193-994f-40f5-b6af-b46a78cf8dc2-GAC_Prayer_list.pdf", "subject_key": "dth_y1_s1_1", "uploaded_at": "2026-12-22T14:26:59.792574+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
38	student_evaluation_proofs	7	INSERT	\N	postgres	2026-12-22 14:27:09.842389+05:30	\N	{"id": 7, "file_url": "/uploads/evaluation-proofs/6/dth_y1_s2_1/f482cd7a-de67-447c-b893-97f9a5323ae6-Student_Stays_Summary_-Final_Tentative.pdf", "file_name": "Student_Stays_Summary -Final Tentative.pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T14:27:09.842389+05:30", "deleted_at": null, "size_bytes": 95862, "student_id": 6, "subject_id": 58, "updated_at": "2026-12-22T14:27:09.842389+05:30", "proof_files": null, "storage_key": "evaluation-proofs/6/dth_y1_s2_1/f482cd7a-de67-447c-b893-97f9a5323ae6-Student_Stays_Summary_-Final_Tentative.pdf", "subject_key": "dth_y1_s2_1", "uploaded_at": "2026-12-22T14:27:09.842389+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
39	student_evaluation_proofs	8	INSERT	\N	postgres	2026-12-22 14:27:36.875148+05:30	\N	{"id": 8, "file_url": "/uploads/evaluation-proofs/6/dth_y2_s2_20/664488ed-a9a1-4232-b575-68807919c214-GAC_Prayer_list.pdf", "file_name": "GAC Prayer list.pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T14:27:36.875148+05:30", "deleted_at": null, "size_bytes": 185385, "student_id": 6, "subject_id": 14513, "updated_at": "2026-12-22T14:27:36.875148+05:30", "proof_files": null, "storage_key": "evaluation-proofs/6/dth_y2_s2_20/664488ed-a9a1-4232-b575-68807919c214-GAC_Prayer_list.pdf", "subject_key": "dth_y2_s2_20", "uploaded_at": "2026-12-22T14:27:36.875148+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
40	student_evaluations	1	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 1, "exam": true, "notes": true, "classes": true, "deleted_at": null, "student_id": 6, "subject_id": 53, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s1_1", "video_file_name": "GAC Prayer list.pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
41	student_evaluations	2	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 2, "exam": false, "notes": true, "classes": true, "deleted_at": null, "student_id": 6, "subject_id": 58, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_1", "video_file_name": "Student_Stays_Summary -Final Tentative.pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
42	student_evaluations	3	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 3, "exam": true, "notes": true, "classes": true, "deleted_at": null, "student_id": 6, "subject_id": 14513, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_20", "video_file_name": "GAC Prayer list.pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
43	student_evaluations	4	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 4, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 54, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s1_2", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
44	student_evaluations	5	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 5, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 55, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s1_3", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
45	student_evaluations	6	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 6, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 56, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s1_4", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
50	student_evaluations	11	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 11, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14501, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_8", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
51	student_evaluations	12	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 12, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14502, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_9", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
52	student_evaluations	13	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 13, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 61, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_4", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
53	student_evaluations	14	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 14, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 62, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_5", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
54	student_evaluations	15	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 15, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14503, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y1_s2_10", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
55	student_evaluations	16	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 16, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14504, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_11", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
56	student_evaluations	17	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 17, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 63, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_1", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
57	student_evaluations	18	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 18, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 64, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_2", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
58	student_evaluations	19	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 19, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14505, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_12", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
59	student_evaluations	20	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 20, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14506, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_13", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
60	student_evaluations	21	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 21, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 65, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_3", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
61	student_evaluations	22	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 22, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 66, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_4", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
62	student_evaluations	23	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 23, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14508, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_15", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
63	student_evaluations	24	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 24, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 67, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s1_5", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
64	student_evaluations	25	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 25, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14509, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_16", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
65	student_evaluations	26	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 26, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 68, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_1", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
66	student_evaluations	27	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 27, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14510, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_17", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
67	student_evaluations	28	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 28, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 69, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_2", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
68	student_evaluations	29	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 29, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14511, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_18", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
69	student_evaluations	30	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 30, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 70, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_3", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
70	student_evaluations	31	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 31, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 71, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_4", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
71	student_evaluations	32	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 32, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 14512, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_19", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
72	student_evaluations	33	INSERT	\N	postgres	2026-12-22 14:27:53.282588+05:30	\N	{"id": 33, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 6, "subject_id": 72, "updated_at": "2026-12-22T14:27:53.282588+05:30", "permissions": "0", "subject_key": "dth_y2_s2_5", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
73	student_devotions	5	INSERT	\N	postgres	2026-12-22 14:27:53.338535+05:30	\N	{"id": 5, "hosting": false, "singing": false, "preaching": false, "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T14:27:53.338535", "attendance_score": 0, "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
74	student_devotions	5	UPDATE	\N	postgres	2026-12-22 14:28:36.278503+05:30	{"id": 5, "hosting": false, "singing": false, "preaching": false, "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T14:27:53.338535", "attendance_score": 0, "deleted_by_user_id": null, "updated_by_user_id": 22}	{"id": 5, "hosting": true, "singing": true, "preaching": true, "deleted_at": null, "student_id": 6, "updated_at": "2026-12-22T14:28:36.278503", "attendance_score": 0, "deleted_by_user_id": null, "updated_by_user_id": 22}	{hosting,preaching,singing}
75	student_evaluation_proofs	9	INSERT	\N	postgres	2026-12-22 14:28:56.352924+05:30	\N	{"id": 9, "file_url": "/uploads/evaluation-proofs/5/PENTATEUCH/82c87967-26a9-4b32-8cc7-fd4ad627d996-GAC_Prayer_list.pdf", "file_name": "GAC Prayer list.pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T14:28:56.352924+05:30", "deleted_at": null, "size_bytes": 185385, "student_id": 5, "subject_id": 9248, "updated_at": "2026-12-22T14:28:56.352924+05:30", "proof_files": null, "storage_key": "evaluation-proofs/5/PENTATEUCH/82c87967-26a9-4b32-8cc7-fd4ad627d996-GAC_Prayer_list.pdf", "subject_key": "PENTATEUCH", "uploaded_at": "2026-12-22T14:28:56.352924+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
76	student_evaluation_proofs	10	INSERT	\N	postgres	2026-12-22 14:29:01.935417+05:30	\N	{"id": 10, "file_url": "/uploads/evaluation-proofs/5/HISTORICAL_BOOKS/1fd77cf9-e906-4a8b-8da1-c94fed64cfb8-Student_Stays_Summary_-_Final_.pdf", "file_name": "Student_Stays_Summary - Final .pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T14:29:01.935417+05:30", "deleted_at": null, "size_bytes": 95862, "student_id": 5, "subject_id": 9249, "updated_at": "2026-12-22T14:29:01.935417+05:30", "proof_files": null, "storage_key": "evaluation-proofs/5/HISTORICAL_BOOKS/1fd77cf9-e906-4a8b-8da1-c94fed64cfb8-Student_Stays_Summary_-_Final_.pdf", "subject_key": "HISTORICAL BOOKS", "uploaded_at": "2026-12-22T14:29:01.935417+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
77	student_evaluation_proofs	11	INSERT	\N	postgres	2026-12-22 14:29:13.459672+05:30	\N	{"id": 11, "file_url": "/uploads/evaluation-proofs/5/HOMILETICS/8fca3448-c001-437c-a64f-b1914e762907-Student_Stays_Summary_-Final_Tentative.pdf", "file_name": "Student_Stays_Summary -Final Tentative.pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T14:29:13.459672+05:30", "deleted_at": null, "size_bytes": 95862, "student_id": 5, "subject_id": 9257, "updated_at": "2026-12-22T14:29:13.459672+05:30", "proof_files": null, "storage_key": "evaluation-proofs/5/HOMILETICS/8fca3448-c001-437c-a64f-b1914e762907-Student_Stays_Summary_-Final_Tentative.pdf", "subject_key": "HOMILETICS", "uploaded_at": "2026-12-22T14:29:13.459672+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
78	student_evaluations	34	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 34, "exam": false, "notes": true, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9248, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "PENTATEUCH", "video_file_name": "GAC Prayer list.pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
79	student_evaluations	35	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 35, "exam": false, "notes": true, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9249, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "HISTORICAL BOOKS", "video_file_name": "Student_Stays_Summary - Final .pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
80	student_evaluations	36	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 36, "exam": true, "notes": true, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9257, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "HOMILETICS", "video_file_name": "Student_Stays_Summary -Final Tentative.pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
81	student_evaluations	37	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 37, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9250, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "MAJOR PROPHETS", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
82	student_evaluations	38	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 38, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9251, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "MINOR PROPHETS", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
83	student_evaluations	39	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 39, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9252, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "POETIC BOOKS", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
84	student_evaluations	40	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 40, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9253, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "Synoptic Gospels & John", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
85	student_evaluations	41	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 41, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9254, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "ACTS & 13 LETTERS OF PAUL", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
86	student_evaluations	42	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 42, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9255, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "8 GENERAL LETTERS & REVELATION", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
87	student_evaluations	43	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 43, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9256, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "APOLOGETICS", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
88	student_evaluations	44	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 44, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9258, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "LIFE OF CHRIST FROM HISTORY", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
89	student_evaluations	45	INSERT	\N	postgres	2026-12-22 14:29:18.41082+05:30	\N	{"id": 45, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9259, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "MISSIONS & DIGITAL EVANGELISM", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
90	student_devotions	7	INSERT	\N	postgres	2026-12-22 14:29:18.490522+05:30	\N	{"id": 7, "hosting": false, "singing": true, "preaching": false, "deleted_at": null, "student_id": 5, "updated_at": "2026-12-22T14:29:18.490522", "attendance_score": 0, "deleted_by_user_id": null, "updated_by_user_id": 22}	\N
91	exam_schedules	60	INSERT	\N	postgres	2026-12-22 14:31:10.338748+05:30	\N	{"id": 60, "batch": "ALL", "course": "B.Th", "subject": "CHURCH PLANTING & MISSIONS", "exam_date": "2026-12-22", "deleted_at": null, "enabled_by": null, "is_enabled": true, "updated_at": "2026-12-22T14:31:10.338748", "updated_by": "pramilaaztraining@gmail.com", "subject_key": "BTH_Y1_S1_5", "deleted_by_user_id": null, "updated_by_user_id": null}	\N
92	student_stays	1	INSERT	\N	postgres	2026-12-22 14:32:37.028041+05:30	\N	{"id": 1, "deleted_at": null, "sons_count": 0, "stay_notes": "dddddddddddd", "student_id": 5, "updated_at": "2026-12-22T14:32:37.028041", "sisters_count": 0, "brothers_count": 3, "family_parents": "Mother / తల్లి, Wife / భార్య", "daughters_count": 0, "deleted_by_user_id": null, "stay_end_date_time": "2026-12-06T04:31:00", "updated_by_user_id": null, "stay_start_date_time": "2026-12-05T02:31:00"}	\N
93	student_stays	2	INSERT	\N	postgres	2026-12-22 16:59:11.712984+05:30	\N	{"id": 2, "deleted_at": null, "sons_count": 0, "stay_notes": "", "student_id": 6, "updated_at": "2026-12-22T16:59:11.712984", "sisters_count": 0, "brothers_count": 1, "family_parents": "Wife / భార్య", "daughters_count": 0, "deleted_by_user_id": null, "stay_end_date_time": "2026-12-23T16:02:00", "updated_by_user_id": null, "stay_start_date_time": "2026-12-22T16:00:00"}	\N
94	student_evaluation_proofs	12	INSERT	\N	postgres	2026-12-22 23:32:02.710388+05:30	\N	{"id": 12, "file_url": "/uploads/evaluation-proofs/5/POETIC_BOOKS/32ecccb4-bb4e-41bb-b8c3-af85b4073235-GAC_Prayer_list.pdf", "file_name": "GAC Prayer list.pdf", "mime_type": "application/pdf", "created_at": "2026-12-22T23:32:02.710388+05:30", "deleted_at": null, "size_bytes": 185385, "student_id": 5, "subject_id": 9252, "updated_at": "2026-12-22T23:32:02.710388+05:30", "proof_files": null, "storage_key": "evaluation-proofs/5/POETIC_BOOKS/32ecccb4-bb4e-41bb-b8c3-af85b4073235-GAC_Prayer_list.pdf", "subject_key": "POETIC BOOKS", "uploaded_at": "2026-12-22T23:32:02.710388+05:30", "proof_file_url": null, "deleted_by_user_id": null, "updated_by_user_id": null}	\N
95	student_evaluations	39	UPDATE	\N	postgres	2026-12-22 23:32:05.007205+05:30	{"id": 39, "exam": false, "notes": false, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9252, "updated_at": "2026-12-22T14:29:18.41082+05:30", "permissions": "0", "subject_key": "POETIC BOOKS", "video_file_name": "", "deleted_by_user_id": null, "updated_by_user_id": 22}	{"id": 39, "exam": false, "notes": true, "classes": false, "deleted_at": null, "student_id": 5, "subject_id": 9252, "updated_at": "2026-12-22T23:32:05.007205+05:30", "permissions": "0", "subject_key": "POETIC BOOKS", "video_file_name": "GAC Prayer list.pdf", "deleted_by_user_id": null, "updated_by_user_id": 22}	{notes,video_file_name}
\.


--
-- Data for Name: batches; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.batches (id, batch_code, batch_name, course_code, status, start_date, notes, created_at, updated_at, is_active, is_closed, course_id, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
399	BATCH-1	Batch 1	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
400	BATCH-2	Batch 2	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
401	BATCH-3	Batch 3	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
402	BATCH-4	Batch 4	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
403	BATCH-5	Batch 5	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
404	BATCH-6	Batch 6	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
405	BATCH-7	Batch 7	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	t	6	\N	\N	\N
411	BATCH-13	Batch 13	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
412	BATCH-14	Batch 14	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
413	BATCH-15	Batch 15	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
414	BATCH-16	Batch 16	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
415	BATCH-17	Batch 17	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
416	BATCH-18	Batch 18	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
417	BATCH-19	Batch 19	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
418	BATCH-20	Batch 20	BTC	open	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:01:52.122552+05:30	t	f	6	\N	\N	\N
406	BATCH-8	Batch 8	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:03:41.644623+05:30	t	t	6	\N	\N	\N
407	BATCH-9	Batch 9	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:03:43.866865+05:30	t	t	6	\N	\N	\N
408	BATCH-10	Batch 10	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:03:46.879917+05:30	t	t	6	\N	\N	\N
409	BATCH-11	Batch 11	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:03:49.398218+05:30	t	t	6	\N	\N	\N
410	BATCH-12	Batch 12	BTC	closed	\N	\N	2026-12-18 03:01:52.122552+05:30	2026-12-18 03:03:54.639758+05:30	t	t	6	\N	\N	\N
\.


--
-- Data for Name: course_fee_schedules; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.course_fee_schedules (id, course_code, track_key, is_free, currency, application_fee, monthly_tuition_fee, duration_months, graduation_fee, total_course_fee, semester_count, installments_per_sem, effective_from, is_active, updated_at, course_id) FROM stdin;
1	BTC	btc	t	INR	0.00	0.00	0	0.00	0.00	4	1	2026-12-22	t	2026-12-22 15:31:01.595409+05:30	6
2	D.Th	dth	f	INR	1000.00	500.00	20	5000.00	16000.00	4	4	2026-12-22	t	2026-12-22 15:31:01.595409+05:30	2
3	B.Th	bth	f	INR	1000.00	500.00	20	8000.00	19000.00	4	4	2026-12-22	t	2026-12-22 15:31:01.595409+05:30	922
4	M.Div / M.Min	mdiv_mmin	f	INR	1000.00	500.00	20	10000.00	21000.00	4	4	2026-12-22	t	2026-12-22 15:31:01.595409+05:30	3
5	M.Th	mth	f	INR	1000.00	500.00	20	12000.00	23000.00	4	4	2026-12-22	t	2026-12-22 15:31:01.595409+05:30	921
\.


--
-- Data for Name: course_sections; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.course_sections (id, track_key, section_key, badge_code, label, telugu_label, display_order, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
5650	bth	y1_s1	Y1-S1	First Year — First Semester	మొదటి సంవత్సరం • మొదటి సెమిస్టర్	1	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
5651	bth	y1_s2	Y1-S2	First Year — Second Semester	మొదటి సంవత్సరం • రెండవ సెమిస్టర్	2	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
5652	bth	y2_s1	Y2-S1	Second Year — First Semester	రెండవ సంవత్సరం • మొదటి సెమిస్టర్	3	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
5653	bth	y2_s2	Y2-S2	Second Year — Second Semester	రెండవ సంవత్సరం • రెండవ సెమిస్టర్	4	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14	mdiv_mmin	y1_s1	Y1-S1	First Year — First Semester	మొదటి సంవత్సరం • మొదటి సెమిస్టర్	1	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
15	mdiv_mmin	y1_s2	Y1-S2	First Year — Second Semester	మొదటి సంవత్సరం • రెండవ సెమిస్టర్	2	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
16	mdiv_mmin	y2_s1	Y2-S1	Second Year — First Semester	రెండవ సంవత్సరం • మొదటి సెమిస్టర్	3	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
17	mdiv_mmin	y2_s2	Y2-S2	Second Year — Second Semester	రెండవ సంవత్సరం • రెండవ సెమిస్టర్	4	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
2846	mth	y1_s1	Y1-S1	First Year — First Semester	మొదటి సంవత్సరం • మొదటి సెమిస్టర్	1	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
2847	mth	y1_s2	Y1-S2	First Year — Second Semester	మొదటి సంవత్సరం • రెండవ సెమిస్టర్	2	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
2848	mth	y2_s1	Y2-S1	Second Year — First Semester	రెండవ సంవత్సరం • మొదటి సెమిస్టర్	3	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
2849	mth	y2_s2	Y2-S2	Second Year — Second Semester	రెండవ సంవత్సరం • రెండవ సెమిస్టర్	4	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
1614	btc	OLD_TESTAMENT	OT	Old Testament	పాత నిబంధన	1	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
1615	btc	NEW_TESTAMENT	NT	New Testament	కొత్త నిబంధన	2	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
1616	btc	LIFE_OF_CHRIST	LOC	Life of Christ	క్రీస్తు జీవిత చరిత్ర	3	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
10	dth	y1_s1	Y1-S1	First Year — First Semester	మొదటి సంవత్సరం • మొదటి సెమిస్టర్	1	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
11	dth	y1_s2	Y1-S2	First Year — Second Semester	మొదటి సంవత్సరం • రెండవ సెమిస్టర్	2	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12	dth	y2_s1	Y2-S1	Second Year — First Semester	రెండవ సంవత్సరం • మొదటి సెమిస్టర్	3	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
13	dth	y2_s2	Y2-S2	Second Year — Second Semester	రెండవ సంవత్సరం • రెండవ సెమిస్టర్	4	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
\.


--
-- Data for Name: course_subjects; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.course_subjects (id, track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active, created_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
81	mdiv_mmin	y1_s2	mdiv_y1_s2_4	Systematic Theology	First Year • Second Semester	\N	{"systematic theology"}	9	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
63	dth	y2_s1	dth_y2_s1_1	Life of Christ	Second Year • First Semester	2	{"life of christ"}	11	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
64	dth	y2_s1	dth_y2_s1_2	Pastoral Care & Counseling	Second Year • First Semester	3	{"pastoral care & counseling"}	12	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9248	btc	OLD_TESTAMENT	PENTATEUCH	Pentateuch	Core	\N	{pentateuch}	1	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9249	btc	OLD_TESTAMENT	HISTORICAL BOOKS	Historical Books	Core	\N	{historical_books,"historical books"}	2	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9250	btc	OLD_TESTAMENT	MAJOR PROPHETS	Major Prophets	Core	\N	{major_prophets,"major prophets"}	3	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
65	dth	y2_s1	dth_y2_s1_3	Research Methodology	Second Year • First Semester	3	{"research methodology"}	13	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
66	dth	y2_s1	dth_y2_s1_4	Christian Ethics	Second Year • First Semester	3	{"christian ethics"}	14	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
67	dth	y2_s1	dth_y2_s1_5	Personal Evangelism	Second Year • First Semester	2	{"personal evangelism"}	15	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
68	dth	y2_s2	dth_y2_s2_1	Praise & Worship	Second Year • Second Semester	2	{"praise & worship"}	16	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
69	dth	y2_s2	dth_y2_s2_2	Christian Education	Second Year • Second Semester	3	{"christian education"}	17	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9251	btc	OLD_TESTAMENT	MINOR PROPHETS	Minor Prophets	Core	\N	{minor_prophets,"minor prophets"}	4	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9252	btc	OLD_TESTAMENT	POETIC BOOKS	Poetic Books	Core	\N	{poetic,"poetic books"}	5	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9253	btc	NEW_TESTAMENT	Synoptic Gospels & John	Synoptic Gospels & John	Core	\N	{synoptic,"synoptic gospels","synoptic gospels & john"}	6	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9254	btc	NEW_TESTAMENT	ACTS & 13 LETTERS OF PAUL	Acts & 13 Letters of Paul	Core	\N	{acts_letters,"acts & letters","acts & 13 letters of paul"}	7	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9255	btc	NEW_TESTAMENT	8 GENERAL LETTERS & REVELATION	8 General Letters & Revelation	Core	\N	{general_epistles,"general epistles",revelation,"8 general letters & revelation"}	8	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9256	btc	NEW_TESTAMENT	APOLOGETICS	Apologetics	Core	\N	{apologetics}	9	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9257	btc	NEW_TESTAMENT	HOMILETICS	Homiletics	Core	\N	{homiletics}	10	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9258	btc	LIFE_OF_CHRIST	LIFE OF CHRIST FROM HISTORY	Life of Christ from History	Core	\N	{loc,"life of christ","life of christ from history"}	11	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9259	btc	LIFE_OF_CHRIST	MISSIONS & DIGITAL EVANGELISM	Missions & Digital Evangelism	Core	\N	{evangelism,missions,"missions & digital evangelism"}	12	t	2026-12-11 09:59:14.427611+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12551	mth	y1_s1	mth_y1_s1_1	Advan. O.T Survey	First Year • First Semester	\N	{"advan. o.t survey","advanced ot survey"}	1	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12552	mth	y1_s1	mth_y1_s1_2	Christian Leadership	First Year • First Semester	\N	{"christian leadership"}	2	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12553	mth	y1_s1	mth_y1_s1_3	Indian Christian Theology	First Year • First Semester	\N	{"indian christian theology"}	3	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12554	mth	y1_s1	mth_y1_s1_4	Personal Discipleship	First Year • First Semester	\N	{"personal discipleship"}	4	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14525	bth	y2_s1	bth_y2_s1_12	World Religions	Second Year — First Semester	\N	{"world religions"}	12	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14526	bth	y2_s1	bth_y2_s1_13	Christian Apologetics	Second Year — First Semester	\N	{"christian apologetics"}	13	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14527	bth	y2_s1	bth_y2_s1_14	Research Methodology	Second Year — First Semester	\N	{"research methodology"}	14	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14528	bth	y2_s1	bth_y2_s1_15	Christian Counseling	Second Year — First Semester	\N	{"christian counseling"}	15	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14529	bth	y2_s2	bth_y2_s2_16	Modern Church History	Second Year — Second Semester	\N	{"modern church history"}	16	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14530	bth	y2_s2	bth_y2_s2_17	Children & Youth Ministry	Second Year — Second Semester	\N	{"children & youth ministry"}	17	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14531	bth	y2_s2	bth_y2_s2_18	Biblical Theology	Second Year — Second Semester	\N	{"biblical theology"}	18	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12555	mth	y1_s1	mth_y1_s1_5	Church Planting & Missions	First Year • First Semester	\N	{"church planting & missions"}	5	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12556	mth	y1_s2	mth_y1_s2_1	Hermeneutics & Homiletics	First Year • Second Semester	\N	{"hermeneutics & homiletics"}	6	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12557	mth	y1_s2	mth_y1_s2_2	Advanced N.T	First Year • Second Semester	\N	{"advanced n.t","advanced nt"}	7	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12558	mth	y1_s2	mth_y1_s2_3	History of Israel & India	First Year • Second Semester	\N	{"history of israel & india"}	8	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12559	mth	y1_s2	mth_y1_s2_4	Systematic Theology	First Year • Second Semester	\N	{"systematic theology"}	9	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12560	mth	y1_s2	mth_y1_s2_5	Pastoral Theology	First Year • Second Semester	\N	{"pastoral theology"}	10	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12561	mth	y2_s1	mth_y2_s1_1	Adv. Christian Education	Second Year • First Semester	\N	{"adv. christian education","advanced christian education"}	11	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12562	mth	y2_s1	mth_y2_s1_2	World Religions	Second Year • First Semester	\N	{"world religions"}	12	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12563	mth	y2_s1	mth_y2_s1_3	Christian Apologetics	Second Year • First Semester	\N	{"christian apologetics"}	13	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12564	mth	y2_s1	mth_y2_s1_4	Research Methodology	Second Year • First Semester	\N	{"research methodology"}	14	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12565	mth	y2_s1	mth_y2_s1_5	Christian Counseling	Second Year • First Semester	\N	{"christian counseling"}	15	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12566	mth	y2_s2	mth_y2_s2_1	Modern Church History	Second Year • Second Semester	\N	{"modern church history"}	16	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12567	mth	y2_s2	mth_y2_s2_2	Children & Youth Ministry	Second Year • Second Semester	\N	{"children & youth ministry"}	17	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12568	mth	y2_s2	mth_y2_s2_3	Biblical Theology	Second Year • Second Semester	\N	{"biblical theology"}	18	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12569	mth	y2_s2	mth_y2_s2_4	Practical Preaching	Second Year • Second Semester	\N	{"practical preaching"}	19	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12570	mth	y2_s2	mth_y2_s2_5	Thesis Writing	Second Year • Second Semester	\N	{"thesis writing"}	20	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
53	dth	y1_s1	dth_y1_s1_1	O.T Survey	First Year • First Semester	3	{"o.t survey","ot survey"}	1	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
54	dth	y1_s1	dth_y1_s1_2	Basic Spirituality	First Year • First Semester	2	{"basic spirituality"}	2	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
55	dth	y1_s1	dth_y1_s1_3	Church History – I	First Year • First Semester	3	{"church history - i","church history i"}	3	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
56	dth	y1_s1	dth_y1_s1_4	Systematic Theology – I	First Year • First Semester	3	{"systematic theology - i","systematic theology i"}	4	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
71	dth	y2_s2	dth_y2_s2_4	Church Administration & Leadership	Second Year • Second Semester	3	{"church administration & leadership"}	19	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
72	dth	y2_s2	dth_y2_s2_5	Apologetics	Second Year • Second Semester	2	{apologetics}	20	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
73	mdiv_mmin	y1_s1	mdiv_y1_s1_1	Advan. O.T Survey	First Year • First Semester	\N	{"advan. o.t survey","advanced ot survey"}	1	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
74	mdiv_mmin	y1_s1	mdiv_y1_s1_2	Christian Leadership	First Year • First Semester	\N	{"christian leadership"}	2	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
75	mdiv_mmin	y1_s1	mdiv_y1_s1_3	Indian Christian Theology	First Year • First Semester	\N	{"indian christian theology"}	3	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
76	mdiv_mmin	y1_s1	mdiv_y1_s1_4	Personal Discipleship	First Year • First Semester	\N	{"personal discipleship"}	4	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
77	mdiv_mmin	y1_s1	mdiv_y1_s1_5	Church Planting & Missions	First Year • First Semester	\N	{"church planting & missions"}	5	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
78	mdiv_mmin	y1_s2	mdiv_y1_s2_1	Hermeneutics & Homiletics	First Year • Second Semester	\N	{"hermeneutics & homiletics"}	6	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
79	mdiv_mmin	y1_s2	mdiv_y1_s2_2	Advanced N.T	First Year • Second Semester	\N	{"advanced n.t","advanced nt"}	7	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
80	mdiv_mmin	y1_s2	mdiv_y1_s2_3	History of Israel & India	First Year • Second Semester	\N	{"history of israel & india"}	8	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
82	mdiv_mmin	y1_s2	mdiv_y1_s2_5	Pastoral Theology	First Year • Second Semester	\N	{"pastoral theology"}	10	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
83	mdiv_mmin	y2_s1	mdiv_y2_s1_1	Adv. Christian Education	Second Year • First Semester	\N	{"adv. christian education","advanced christian education"}	11	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
84	mdiv_mmin	y2_s1	mdiv_y2_s1_2	World Religions	Second Year • First Semester	\N	{"world religions"}	12	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
85	mdiv_mmin	y2_s1	mdiv_y2_s1_3	Christian Apologetics	Second Year • First Semester	\N	{"christian apologetics"}	13	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14500	dth	y1_s2	dth_y1_s2_7	Advanced N.T	First Year — Second Semester	\N	{"advanced n.t","advanced nt"}	7	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14501	dth	y1_s2	dth_y1_s2_8	History of Israel & India	First Year — Second Semester	\N	{"history of israel & india"}	8	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14502	dth	y1_s2	dth_y1_s2_9	Systematic Theology	First Year — Second Semester	\N	{"systematic theology"}	9	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14503	dth	y1_s2	dth_y1_s2_10	Pastoral Theology	First Year — Second Semester	\N	{"pastoral theology"}	10	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14504	dth	y2_s1	dth_y2_s1_11	Adv. Christian Education	Second Year — First Semester	\N	{"adv. christian education","advanced christian education"}	11	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14505	dth	y2_s1	dth_y2_s1_12	World Religions	Second Year — First Semester	\N	{"world religions"}	12	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14506	dth	y2_s1	dth_y2_s1_13	Christian Apologetics	Second Year — First Semester	\N	{"christian apologetics"}	13	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
86	mdiv_mmin	y2_s1	mdiv_y2_s1_4	Research Methodology	Second Year • First Semester	\N	{"research methodology"}	14	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
87	mdiv_mmin	y2_s1	mdiv_y2_s1_5	Christian Counseling	Second Year • First Semester	\N	{"christian counseling"}	15	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
88	mdiv_mmin	y2_s2	mdiv_y2_s2_1	Modern Church History	Second Year • Second Semester	\N	{"modern church history"}	16	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
89	mdiv_mmin	y2_s2	mdiv_y2_s2_2	Children & Youth Ministry	Second Year • Second Semester	\N	{"children & youth ministry"}	17	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
90	mdiv_mmin	y2_s2	mdiv_y2_s2_3	Biblical Theology	Second Year • Second Semester	\N	{"biblical theology"}	18	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
91	mdiv_mmin	y2_s2	mdiv_y2_s2_4	Practical Preaching	Second Year • Second Semester	\N	{"practical preaching"}	19	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14508	dth	y2_s1	dth_y2_s1_15	Christian Counseling	Second Year — First Semester	\N	{"christian counseling"}	15	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14509	dth	y2_s2	dth_y2_s2_16	Modern Church History	Second Year — Second Semester	\N	{"modern church history"}	16	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14510	dth	y2_s2	dth_y2_s2_17	Children & Youth Ministry	Second Year — Second Semester	\N	{"children & youth ministry"}	17	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14511	dth	y2_s2	dth_y2_s2_18	Biblical Theology	Second Year — Second Semester	\N	{"biblical theology"}	18	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14512	dth	y2_s2	dth_y2_s2_19	Practical Preaching	Second Year — Second Semester	\N	{"practical preaching"}	19	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
92	mdiv_mmin	y2_s2	mdiv_y2_s2_5	Thesis Writing	Second Year • Second Semester	\N	{"thesis writing"}	20	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
57	dth	y1_s1	dth_y1_s1_5	Outreach Program	First Year • First Semester	2	{"outreach program"}	5	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
58	dth	y1_s2	dth_y1_s2_1	N.T Survey	First Year • Second Semester	3	{"n.t survey","nt survey"}	6	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
59	dth	y1_s2	dth_y1_s2_2	Major Religions in India	First Year • Second Semester	3	{"major religions in india"}	7	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14513	dth	y2_s2	dth_y2_s2_20	Thesis Writing	Second Year — Second Semester	\N	{"thesis writing"}	20	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
60	dth	y1_s2	dth_y1_s2_3	Church History – II (Indian)	First Year • Second Semester	3	{"church history - ii (indian)","church history ii"}	8	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
61	dth	y1_s2	dth_y1_s2_4	Systematic Theology – II	First Year • Second Semester	3	{"systematic theology - ii","systematic theology ii"}	9	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
62	dth	y1_s2	dth_y1_s2_5	Introduction to Mission	First Year • Second Semester	2	{"introduction to mission"}	10	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
70	dth	y2_s2	dth_y2_s2_3	Hermeneutics & Homiletics	Second Year • Second Semester	3	{"hermeneutics & homiletics"}	18	t	2026-12-03 15:52:51.839013+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14514	bth	y1_s1	bth_y1_s1_1	Advan. O.T Survey	First Year — First Semester	\N	{"advan. o.t survey","advanced ot survey"}	1	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14515	bth	y1_s1	bth_y1_s1_2	Christian Leadership	First Year — First Semester	\N	{"christian leadership"}	2	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14516	bth	y1_s1	bth_y1_s1_3	Indian Christian Theology	First Year — First Semester	\N	{"indian christian theology"}	3	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14517	bth	y1_s1	bth_y1_s1_4	Personal Discipleship	First Year — First Semester	\N	{"personal discipleship"}	4	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14518	bth	y1_s1	bth_y1_s1_5	Church Planting & Missions	First Year — First Semester	\N	{"church planting & missions"}	5	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14519	bth	y1_s2	bth_y1_s2_6	Hermeneutics & Homiletics	First Year — Second Semester	\N	{"hermeneutics & homiletics"}	6	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14520	bth	y1_s2	bth_y1_s2_7	Advanced N.T	First Year — Second Semester	\N	{"advanced n.t","advanced nt"}	7	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14521	bth	y1_s2	bth_y1_s2_8	History of Israel & India	First Year — Second Semester	\N	{"history of israel & india"}	8	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14522	bth	y1_s2	bth_y1_s2_9	Systematic Theology	First Year — Second Semester	\N	{"systematic theology"}	9	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14523	bth	y1_s2	bth_y1_s2_10	Pastoral Theology	First Year — Second Semester	\N	{"pastoral theology"}	10	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14524	bth	y2_s1	bth_y2_s1_11	Adv. Christian Education	Second Year — First Semester	\N	{"adv. christian education","advanced christian education"}	11	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14532	bth	y2_s2	bth_y2_s2_19	Practical Preaching	Second Year — Second Semester	\N	{"practical preaching"}	19	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14533	bth	y2_s2	bth_y2_s2_20	Thesis Writing	Second Year — Second Semester	\N	{"thesis writing"}	20	t	2026-12-18 01:41:33.980755+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
\.


--
-- Data for Name: courses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.courses (id, track_key, course_name, title, subtitle, course_aliases, display_order, is_active, created_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
6	btc	BTC	BTC (Bible Training Course)	12 Core Foundation Subjects	{btc,"bible training course"}	1	t	2026-12-03 16:22:40.166058+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
2	dth	D.Th	D.Th Subjects	First Year & Second Year (First & Second Semester) — 20 Subjects	{d.th,dth,"diploma in theology"}	2	t	2026-12-03 11:43:09.584452+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
922	bth	B.Th	B.Th Subjects	First Year & Second Year (First & Second Semester) — 20 Subjects	{b.th,bth,"bachelor of theology"}	3	t	2026-12-17 23:17:09.304164+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
3	mdiv_mmin	M.Min / M.Div	M.Min / M.Div Subjects	First Year & Second Year (First & Second Semester) — 20 Subjects	{m.div,mdiv,m.min,"m.min / m.div","m.div / m.min",mdiv_mmin,mmin_mdiv}	4	t	2026-12-03 11:43:09.584452+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
921	mth	M.Th	M.Th Subjects	First Year & Second Year (First & Second Semester) — 20 Subjects	{m.th,mth,"master of theology"}	5	t	2026-12-17 22:17:26.871642+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
\.


--
-- Data for Name: exam_questions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.exam_questions (id, subject, question_text, option_a, option_b, option_c, option_d, correct_option, marks, is_active, created_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
131	MINOR PROPHETS	1. ఎంతమంది చిన్న ప్రవక్తలు ఉన్నారు ?\nHow many minor prophets are there?	16	14	12	10	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
132	MINOR PROPHETS	2. హోషెయ అనగా?\nWhat does Hosea mean?	ప్రేమ Love	రక్షణ Salvation	విశ్వాసం Faith	సహవాసం Fellowship	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
133	MINOR PROPHETS	3. హోషెయ గ్రంథంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Hosea?	14	13	12	11	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
134	MINOR PROPHETS	4. వ్యభిచారి స్త్రీని వివాహము చేసుకున్న ప్రవక్త ఎవరు ?\nWhich prophet married an adulterous woman?	యోవేలు Joel	హోషెయ Hosea	మీకా Micah	లోతు lotu	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
135	MINOR PROPHETS	5. హోషెయ భార్య పేరు ?\nWhat is the name of Hosea's wife?	రూతు Ruth	నయోమి Naomi	గోమెరు Gomer	రాహేలు Rachel	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
136	MINOR PROPHETS	6. హోషెయకు మొత్తం ఎంతమంది పిల్లలు ?\nHow many children did Hosea have in total?	1	2	3	4	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
137	MINOR PROPHETS	7. యోవేలు అనగా అర్థము ?\nWhat does Joel mean?	యెహోవాయే కాపరి Jehovah is the Shepherd.	యెహోవాయే రక్షకుడు Jehovah is the Savior.	యెహోవాయే దేవుడు Jehovah is God.	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
138	MINOR PROPHETS	8. యోవేలు గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Joel?	4	3	2	1	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
139	MINOR PROPHETS	9. బైబిల్లో మొత్తము ఎంతమంది యోవేలు ఉన్నారు ?\nHow many Joels are there in the Bible?	10	12	14	16	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
140	MINOR PROPHETS	10. యోవేలు గ్రంథం రాసిన ప్రవక్త అయిన యోవేలు ఎవరి కుమారుడు ?\nWhose son was Joel, the prophet who wrote the book of Joel?	పెతుయెలు కుమారుడు Son of Pethuel	మోషే కుమారుడు Son of Moses	పేతురు కుమారుడు Peter's son	పైవన్నీ All of the above	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
141	MINOR PROPHETS	11. పంటను తిన్న పురుగులు ఎన్ని రకాలు ? లేదా జీవులు ఎన్ని రకాలు?\nHow many types of insects or creatures ate the crop?	2	3	4	5	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
142	MINOR PROPHETS	12. గొంగళి పురుగులు తిన్న తరువాత పంటను ఏ పురుగులు తిన్నాయి\nWhich insects ate the crop after the caterpillars ate it?	పట్టుపురుగులు Silkworms	మిడతలు Locusts	చీడపురుగులు Pests	పైవన్నీ All of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
143	MINOR PROPHETS	13. పసరు పురుగులు తిన్న తర్వాత పంటను ఏ పురుగులు తిన్నాయి\nWhich insects ate the crop after the mealworms?	పట్టుపురుగులు Silkworms	మిడతలు Locusts	చీడపురుగులు Pests	పైవేవీ కావు None of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
144	MINOR PROPHETS	14. ఆమోసు అనగా అర్థం ?\nWhat does Amos mean?	బాధ్యత గలవాడు Responsible	భయభక్తులు గలవాడు Fearful	భారము మోయువాడు Burden bearer	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
145	MINOR PROPHETS	15. ఆమోసు గ్రంథంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Amos?	15	9	5	3	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
146	MINOR PROPHETS	16. ఆమోసు ఏ గ్రామానికి చెందినవాడు ?\nWhich village does Amos belong to?	తెనాలి Tenali	తెకోవా Tekoa	తూరు Tyre	తుర తైరా Tura Taira	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
147	MINOR PROPHETS	17. ఆమోసు వృత్తి పని ఏమిటి ?\nWhat was Amos' profession?	వేటగాడు Hunter	చెట్ల కాపరి Treekeeper	పశువుల కాపరి Shepherd	పైవేవీ కావు None of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
148	MINOR PROPHETS	18. ఎన్ని దేశాల మీద తీర్పు ఉంది అని ఆమోసు ప్రవచించెను ?\nHow many nations did Amos prophesy judgment upon?	16	12	8	4	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
149	MINOR PROPHETS	19. తీర్పు గురించి ఎన్ని ప్రసంగాలు ఆమోసు ప్రసంగించెను ?\nHow many semons did Amos preach about judgment?	3	4	6	7	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
150	MINOR PROPHETS	20. తీర్పు గురించి ఎన్ని దర్శనాలు ఆమోసు పొందును ?\nHow many visions of judgment does Amos receive?	5	6	7	8	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
151	MINOR PROPHETS	21. ఓబద్య అనగా అర్థం ఏమిటి ?\nWhat does Obadiah mean?	యెహోవా కాపరి Jehovah's Shepherd	యెహోవా సేవకుడు Jehovah's servant	యెహోవా రక్షకుడు Jehovah is the Savior	పైవేవీ కావు None of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
152	MINOR PROPHETS	22. ఓబద్య గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Obadiah?	1	2	3	4	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
153	MINOR PROPHETS	23. ఏ జాతికి తీర్పు ఉంది అని ఓబద్యా ప్రవచించెను ?\nWhat nation did Obadiah prophesy that there was judgment?	యూదా వారికి To the Jews	ఇశ్రాయేలు వారికి To the Israelites	ఏదోమీయులకు To the Edomites	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
154	MINOR PROPHETS	24. ఎదోము అనగా ఎవరు ?\nWho is Edom?	ఇస్రాయిల్Israel	యాకోబు Jacob	ఏశావు Esau	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
155	MINOR PROPHETS	25. యోనా అనగా అర్థం ఏమిటి ?\nWhat does Jonah mean?	పావురం Pigeon	చేప Fish	కాకి Crow	పైవన్నీ All of the above	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
156	MINOR PROPHETS	26. యోనా గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Jonah?	3	4	5	6	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
157	MINOR PROPHETS	27. చేప ఏ ప్రవక్తను మింగెను ?.\nWhich prophet was swallowed by the fish?	మీకా Micah	ఆమోస్Amos	యోనా Jonah	ఆమోసు Amos	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
158	MINOR PROPHETS	28. సముద్రంలో నుంచి ప్రార్ధించిన ప్రవక్త ఎవరు ?\nWho was the prophet who prayed from the sea?	పేతురు Peter	యేసుప్రభువు Jesus Christ	బాప్తిస్మము ఇచ్చు యోహాను John the Baptist	యోనా Jonah	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
159	MINOR PROPHETS	29. నినువే పట్టణము గురించి యోనా ప్రవచించినప్పుడు ప్రజలు వెంటనే మారినారా ?\nDid the people immediately change when Jonah prophesied about the city of Nineveh?	మారలేదు Unchanged	మార్పు చెందారు Changed	మార్పు చెందగుడిదానుకున్నారు They wanted to change.	పైవన్నీ All of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
160	MINOR PROPHETS	30. మీకా అనగా అర్థం ఏమిటి ?\nWhat does Micah mean?	యెహోవ రక్షకుడు Jehovah is the Savior.	యెహోవా వంటి వాడు ఎవడు Who is like Jehovah?	యెహోవా సేవకుడు Jehovah's servant	పైవన్నీ All of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
161	MINOR PROPHETS	31. మీకు ఆ గ్రంధంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి?\nHow many chapters do you have in total in that book?	7	8	9	10	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
162	MINOR PROPHETS	32. ముఖ్య స్నేహితునినమ్ముకున్న వద్దు అని చెప్పిన ప్రవక్త ఎవరు?\nWhich prophet said no to his close friend?	యోనా Jonah	మీకా Micah	జెఫన్యా Zephaniah	పైవేవీ కావు None of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
163	MINOR PROPHETS	33. నహుము అనగా అర్థం ఏమిటి ?\nWhat does Nahum mean?	దయగలవాడు Kind	కనికరము Mercy	ఆదరణ Popularity	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
164	MINOR PROPHETS	34. నహుము గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Nahum?	3	8	5	10	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
165	MINOR PROPHETS	35. యోనా తరువాత నినెవే గురించి ప్రవచించిన మరొక ప్రవక్త పేరేమి ?\nWhat was the name of another prophet who prophesied about Nineveh after Jonah?	యోనా Jonah	మీకా Micah	నహుము Nahum	పైవేవీ కావు None of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
166	MINOR PROPHETS	36. నినెవె పట్టణము పూర్తి నాశనము ఏ ప్రవక్త కాలంలో జరిగింది ?\nThe complete destruction of the city of Nineveh took place during the time of which prophet?	యోనా Jonah	మీకా Micah	నహుము Nahum	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
167	MINOR PROPHETS	37. హబక్కూకు అనగా అర్థం ఏమిటి ?\nWhat does Habakkuk mean?	దీవించువాడు The one who blesses	కౌగిలించుకున్నవాడు The one who hugged	ప్రేమించువాడు Lover	పైవేవీ కావు None of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
168	MINOR PROPHETS	38. హబక్కకు గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Habakkuk?	5	8	3	9	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
169	MINOR PROPHETS	39. జెఫన్య అనగా అర్థం ఏమిటి ?\nWhat does Zephaniah mean?	యెహోవాయందు దాచబడినవాడు He who is hidden in the LORD	యెహోవా రెక్కల కింద ఉన్నవాడు He who is under the wings of Jehovah	యెహోవా రక్షణ Jehovah's protection	పైవన్నీ All of the above	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
170	MINOR PROPHETS	40. జెఫన్యా గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Zephaniah?	5	8	3	9	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
171	MINOR PROPHETS	41. చెర తరువాత ఎంతమంది ప్రవక్తలు ప్రవచించిరి ?\nHow many prophets prophesied after the captivity?	3	9	4	8	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
172	MINOR PROPHETS	42. హగ్గయి అనగా అర్థం ఏమిటి ?\nWhat does Haggai mean?	ఊరేగింపు Procession	ఉత్సవము Festival	ఉజ్జీవం Revival	పైవన్నీ All of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
173	MINOR PROPHETS	43. హగ్గయి గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Haggai?	5	6	2	3	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
174	MINOR PROPHETS	44. మందిరము కట్టుకుందము రండి అని పిలిచిన ప్రవక్త ఎవరు ?\nWho was the prophet who called, "Come, let us build the temple"?	మీకా Micah	హగ్గయి Haggai	మలాకి Malachi	పై వారందరూ All of the above	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
175	MINOR PROPHETS	45. జెకర్య అనగా అర్థం ఏమిటి ?\nWhat does Zachariah mean?	యెహోవా జ్ఞాపకం చేసుకొనును The LORD will remember	యెహోవా కృప చూపును May the Lord show his grace.	యెహోవ రక్షణ Jehovah's salvation	పైవేవీ కావు None of the above	A	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
176	MINOR PROPHETS	46. జెకర్య గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Zacchaeus?	10	12	14	8	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
177	MINOR PROPHETS	47. జెకర్య మొత్తము ఎన్ని దర్శనాలు పొందెను ?\nHow many visions did Zechariah receive in total?	5	6	7	8	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
178	MINOR PROPHETS	48. మలాకి అనగా అర్థం ఏమిటి ?\nWhat does Malachi mean?	నా సహవాసి My roommate	నా సహాయకుడు My assistant	నా సేవకుడు My servant	పైవన్నీ All of the above	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
179	MINOR PROPHETS	49. మలాకి గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Malachi?	3	4	5	6	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
180	MINOR PROPHETS	50. మలకి గ్రంథంలో ఇస్రాయిల్ ప్రజలు దేవుణ్ణి ఎన్ని ప్రశ్నలు అడిగారు ?\nHow many questions did the people of Israel ask God in the book of Malachi?	9	10	11	7	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
181	MINOR PROPHETS	51. దేవుడు తన ప్రజలు అడిగిన ప్రశ్నలకు ఏ విధంగా జవాబు చెప్పాడు ?\nHow did God answer the questions his people asked?	సమాధాన రూపంలో In the form of an answer	ప్రశ్న రూపంలో In the form of a question	ఆలోచన రూపంలో In the form of thought	ప్రేమ రూపంలో In the form of love	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
182	MINOR PROPHETS	52. దేవుని ప్రజలు దేవునికి ప్రశ్నల ద్వారా కోపము తెప్పించడం వలన అ కాలంలో ఎన్ని సంవత్సరాలు దేవుడు వారితో మాట్లాడక ఉండెను?\nHow many years did God not speak to His people during that time because they angered Him?	70	120	200	400	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
183	MINOR PROPHETS	53. జెకర్య గ్రంథంలో ఎన్ని రకాల గుర్రాలు ఉన్నాయి ?\nHow many types of horses are there in the book of Hosea?	2	3	4	5	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
184	MINOR PROPHETS	54. నమ్మకమైన భర్త ఎవరికి సాదృశ్యం ?\nWho is a faithful husband like?	ఇశ్రాయేలు వారికి To the Israelites	యూదా వారికి To the Jews	ఏదోము వారికి Something for them	దేవునికి To God	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
185	MINOR PROPHETS	55. విటకాన్లను ఆశించిన స్త్రీ ఎవరు ?\nWho was the woman who expected the Vitacones?	తామారు Tamarind	బస్తేబా Bathsheba	రూతు Ruth	గొమెరు Gomer	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
186	MINOR PROPHETS	56. బబులోను చెరకాలంలో మందిరము కట్టుటకు ఏ రాజు అనుమతి ఇచ్చాడు ?\nWhich king gave permission to build the temple during the Babylonian captivity?	దావీదు David	సొలోమోను Solomon	కోరేషు Cyrus	దర్యావేషు Darius	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
187	MINOR PROPHETS	57. ఎన్ని సంవత్సరాలు దేవుడు వారి ప్రార్థన వినలేదు ?\nHow many years did God not hear their prayers?	60	70	80	120	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
188	MINOR PROPHETS	58. హగ్గయి ప్రవక్త కాలంలో ఉన్న రాజు ఎవరు ?\nWho was the king during the time of the prophet Haggai?	కోరేషు Cyrus	దర్యావేషు Darius	దానియేలు Daniel	నెబుకద్నెజరు Nebuchadnezzar	B	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
189	MINOR PROPHETS	59. ఈ మందిరము పాడైయుండగా మీరు సరంబీ వేసిన యిండ్లలో నిసించుటకు ఇది సమయమా? అని ఏ ప్రవక్త అడిగాడు ?\nWhich prophet asked, "Is it time for you to dwell in your paneled houses while this temple lies in ruins?"	జెఫన్యా Zephaniah	జెకార్య Zechariah	హగ్గయి Haggai	మలాకీ Malachi	C	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
190	MINOR PROPHETS	60. దేవుడు ఇంతమంది ప్రవక్తల చేత ఏమి ముఖ్యంగా హెచ్చరించాడు\nWhat did God specifically warn us about through so many prophets?	ప్రేమ గురించి About love	విశ్వాసం గురించి About faith	ఆజ్ఞల గురించి About the commandments	పాపం గురించి About sin	D	1	t	2026-12-04 18:23:12.594569	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
191	MAJOR PROPHETS	1. రెండవ చెరకాలంలో ఉన్న పుస్తకాలు ఏవి ?\nWhat are the books in the second period of exile?	Germayya ఈర్మియ	Ezekiel and Daniel. యెహిజ్కేలు, దానియేలు	Daniel. డానియల్	Ezekiel ఎజ్కేల్	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
192	MAJOR PROPHETS	2. ఎందుకు వీరిని పెద్ద ప్రవక్త లు అని పిలిచారు ?\nWhy were they called major prophets?	According to age వయసు ప్రకారం	According to year సంవత్సరాల ప్రకారం	According to the size they wrote వారు వ్రాసిన పరిమాణమును బట్టి	According to cast కుల ప్రకారం	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
193	MAJOR PROPHETS	3. పెద్ద ప్రవక్తలు ముఖ్యంగా కాలాక్రమానుసారంగా ఉండి యూదా చరిత్రలో సుమారు ఎన్ని సంవత్సరాలు వ్రాశారు ?\nApproximately how many years in Jewish history did the major prophets write, especially chronologically?	200	259	236	245	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
194	MAJOR PROPHETS	4. బైబిల్ వ్రాయబడినప్పుడు దానిలో ఎంత శాతం ప్రవచనాలు నిండి ఉన్నది ?\nWhat percentage of the Bible was filled with prophecy when it was written?	19-25	20-25	21-25	22-25	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
195	MAJOR PROPHETS	5. ప్రవచనాలు ఏమి బయలు పరుస్తాయి ?\nWhat do prophecies reveal?	God's eternal plan దేవుని నిత్యమైన ప్రణాళిక	God's will is not for the living.దేవుని ఇత్తిమే ప్రాణికి కాదు	People plan మనుషులు ప్రణాళిక	The prophet's plan ప్రవక్త ప్రణాళిక	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
196	MAJOR PROPHETS	6. పెద్ద ప్రవక్తలు ఏమి ప్రాముఖ్యత కలిగి అసుర్యుల కు మరియు బబులోను లో చెర ఉందని చెప్పారు?\nWhat significance did the major prophets give to the Assyrians and the captivity in Babylon?	Bibiology బైబిల్ తత్వ ప్రకారం	బైబిల్ తత్వ ప్రకారం According to biblical philosophy	Eklasiology చరిత్ర ప్రకారం	Theological వేదాంతపరమైన	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
197	MAJOR PROPHETS	7. యెషయా అనగా అర్థం ?\nWhat does Isaiah mean?	Jehovah is good.యెహోవా మేలు	Jehovah's grace యెహోవా కృప	Jehovah is salvation యెహోవాయే రక్షణ	Jehovah's mercy యెహోవా దయ	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
71	PENTATEUCH	ప్రధముగా హెబ్రీ భాషలో బైబిల్లో వ్రాయబడింది కానీ కొన్ని భాగాలు ఏ భాషలో వ్రాయబడి ఉన్నవి ?\nThe Bible was primarily written in Hebrew, but some parts were written in what language?	గ్రీకు Greek	అరమిక్ Aramaic	లాటిన్ Latin	పైవేవీ కావు None of the above	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
72	PENTATEUCH	పాత నిబంధనలో ఎన్ని పుస్తకాలు ఉన్నాయి?\nHow many books are there in the Old Testament?	5	12	66	39	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
73	PENTATEUCH	హెబ్రీ బైబిల్ పాత నిబంధన యూదుల ప్రకారం ఎన్ని పుస్తకాలు ?\nHow many books are there in the Hebrew Bible Old Testament according to the Jews?	39	12	24	66	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
74	PENTATEUCH	హెబ్రీ పాత నిబంధన యొక్క మొట్టమొదటి తర్జుమా క్రీస్తుపూర్వం 250లో ఎవరి చేత పూర్తి చేయబడింది ?\nThe first translation of the Hebrew Old Testament was completed by whom in 250 BC?	గ్రీకు సెఫ్టువజెంట్ Greek Septuagint	లాటిన్ Latin	హెబ్రీ తత్వవేత్తలు Hebrew philosophers	పైవేవీ కావు None of the above	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
75	PENTATEUCH	బైబిల్ రెండవ తర్జుమా ఎవరి చేత పూర్తి చేయబడింది ?\nWho completed the second translation of the Bible?	గ్రీకు సెఫ్టువజెంట్ Greek Septuagint	హెబ్రీ తత్వవేత్తలు Hebrew philosophers	లాటిన్ వల్గేట్ Latin Vulgate	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
76	PENTATEUCH	కింగ్ జేమ్స్ ఆథరైజ్డ్ తర్జుమా ఏ సంవత్సరంలో జరిగింది ?\nIn which year was the King James Authorized Translation published?	1610	1611	1612	1613	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
77	PENTATEUCH	నేడు మనం కలిగి ఉన్న పాత నిబంధన యొక్క ఖచ్చితత్వ ఆధారాలు 1947 లో ఏ గుహలో లభించాయి ?\nIn which cave in 1947 were the most accurate evidence of the Old Testament that we have today found?	ఇజ్రాయిల్ గుహలో In the cave of Israel	కుమ్రాన్ గుహలు Caves of Qumran	యెరుషలేము గుహాలలో In the caves of Jerusalem	పైవేవీ కావు None of the above	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
78	PENTATEUCH	బాబేలు గోపురం ఏ సంవత్సరంలో కట్టుటకు ప్రారంభించబడినారు ?\nIn which year did the construction of the Tower of Babel begin?	2520BC	2250BC	2020BC	2340BC	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
79	PENTATEUCH	వాగ్దాన పుత్రుడు ఎవరు ?\nWho is the promised son?	అబ్రహం Abraham	యాకోబు Jacob	మోషే Moses	ఇస్సాకు Isaac	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
80	PENTATEUCH	మోషే ఏ పర్వతము మీద ఆజ్ఞలను పొందినాడు ?\nOn which mountain did Moses receive the commandments?	కాదేసు పర్వతము Mount Kadesh	సీనాయి పర్వతం Mount Sinai	సీయోను పర్వతము Mount Zion	పైవేవీ కావు None of the above	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
81	PENTATEUCH	ఆదికాండంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి?\nHow many chapters are there in Genesis in total?	50	40	30	45	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
82	PENTATEUCH	ఆదాము మూడవ కుమారుని పేరు ?\nWhat is the name of Adam's third son?	కాయీను Cain	హేబేలు Abel	షేతు Sethu	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
83	PENTATEUCH	మొదటిసారిగా వర్షం ఎవరి కాలంలో పడినది ?\nDuring whose time did rain fall for the first time?	నోవహు Noah	ఆదాము Adam	అబ్రహం Abraham	మోషే Moses	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
84	PENTATEUCH	భాషలు తారుమారు అయిన ప్రదేశం ?\nA place where languages are confused?	ఐగుప్తు Egypt	హాయి Haee	సీనాయి Sinai	బాబేలు Babel	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
85	PENTATEUCH	ఏ పర్వతం దగ్గర దేవుడు ఇశ్రాయేలీయులతో నిబంధన చేసినడు ?\nOn which mountain did God make a covenant with the Israelites?	ఐగుప్తు Egypt	సీనాయి పర్వతం Mount Sinai	హాయి Haee	బాబేలు Babel	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
86	PENTATEUCH	సొదొమ గొమొర్ర పట్టణంలో నుంచి బయటపడిన కుటుంబం ఎవరిది\nWhose family was saved from the cities of Sodom and Gomorrah?	అబ్రహాము Abraham	కయీను Cain	నోవాహు Noah	లోతు lot	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
87	PENTATEUCH	ఏ పుస్తకములో ఐదు బలుల గురించి దేవుడు వివరించెను ?\nIn which book did God describe the five sacrifices?	ఆదికాండం Genesis	లెవియాకాండం Leviticus	ద్వితీయోపదేశ కాండం Deuteronomy	నిర్గమకాండం Exodus	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
88	PENTATEUCH	పాత నిబంధన ధర్మశాస్త్రమునకు సాదృశ్యమైనప్పుడు కొత్త నిబంధన దేనికి సాదృశ్యం ?\nWhile the Old Testament was a metaphor for the Law, what does the New Testament resemble?	రక్షణ Protection	విశ్వాసం Faith	కృప grace	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
89	PENTATEUCH	కొత్త నిబంధన ఓడంబడికా అంతర్గత ధర్మశాస్త్రము అయితే పాత నిబంధన ఒడంబడిక ఏమిటి ?\nIf the New Testament covenant is an internal law, what is the Old Testament covenant?	అంతర్గత ధర్మశాస్త్రము Internal law	ఇశ్రాయేలీయుల ధర్మ శాస్త్రం Israelite Law	ఐగుప్తు ధర్మశాస్త్రం Egyptian law	బాహ్య ధర్మశాస్త్రం External law	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
90	PENTATEUCH	పాపం ద్వారా దేవునితో తెగిపోయిన దైవ మానవ సంబంధాన్ని ఎవరి ద్వారా యధార్థ స్థితికి తీసుకొని వచ్చాడు ?\nThrough whom was the divine-human relationship, which was severed from God through sin, restored to its original state?	ఆదాము Adam	మెస్సీయ the messiah	మోషే Moses	అబ్రహం Abraham	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
91	PENTATEUCH	యూద జనాంగం యొక్క ప్రజల శాసన చట్టం అని దేనిని అంటారు ?\nWhat is the legal code of the people of the Jewish nation called?	పంచ గ్రంథాలు Pancha Granths	బైబిల్ Bible	ప్రవక్తల గ్రంధాలు The Prophetic Books	పైవేవీ కావు None of the above	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
92	PENTATEUCH	యూదా తండ్రి ఎవరు ?\nWho was Judah's father?	అబ్రహాము Abraham	ఇస్సాకు Isaac	యాకోబు Jacob	ఆదాము Adam	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
93	PENTATEUCH	ఆదాము ఎవరి కుమారుడు ?\nWhose son is Adam?	అబ్రహాము Abraham	ఇస్సాకు Isaac	దేవుని కుమారుడు son of god	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
94	PENTATEUCH	ఐదవ రోజున దేవుడు తన మాట చేత వీటిని చేసెను ?\nOn the fifth day, God did these things by His word?	సూర్య చంద్ర నక్షత్రాలను The sun, moon, stars	పక్షులు, జలచరములు Birds and aquatic animals	భూమిని The earth	మనిషిని Man	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
95	PENTATEUCH	దేవుని విమోచన మరియు ప్రత్యక్షత అని ఏ పుస్తకమునకు పేరు ?\nWhich book is called The Redemption and Revelation of God?	ఆదికాండం Genesis	నిర్గమకాండముExodus	లేవియాకాండం Leviticus	సంఖ్యాకాండం Numbers	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
96	PENTATEUCH	పది తెగుళ్లు దేవుడు ఎవరి ద్వారా తెప్పించాడు ?\nThrough whom did God bring the ten plagues?	కర్ర ద్వారా By stick	అహరోను ద్వారా Through Aaron	మోషే ద్వారా Moses	దూత ద్వారా By messenger	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
97	PENTATEUCH	మరణ శాసనం ఎవరి చేత ప్రారంభించబడినది ?\nBy whom was the death warrant issued?	మోషే ద్వారా Moses	ఫరో Pharaoh	దేవుని ద్వారా By God	దూత ద్వారా By messenger	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
98	PENTATEUCH	27 అధ్యాయాలు కలిగిన పుస్తకం ఏది ?\nWhich book has 27 chapters	ఆదికాండం Genesis	నిర్గమకాండముExodus	లీవీయకాండము Leviticus	సంఖ్యాకాండం Numbers	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
99	PENTATEUCH	లీవీయకాండములో దేవుడు ఎన్ని పండగల గురించి వివరించెను ?\nHow many feasts did God describe in Leviticus?	5	6	7	8	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
100	PENTATEUCH	ఇత్తడి సర్పము గురించి ఏ పుస్తకంలో వివరించబడింది ?\nIn which book is the brazen serpent described?	ఆదికాండం Genesis	నిర్గమకాండముExodus	లీవీయకాండము Leviticus	సంఖ్యాకాండం numbers	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
101	PENTATEUCH	రంగురంగుల వస్త్రం ఎవరు ధరించుకున్నారు ?\nWho wore the colorful clothes?	యోసేపు Joseph	ఆదాము Adam	అబ్రహాము Abraham	ఫరో Pharaoh	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
102	PENTATEUCH	ఇశ్రాయేలు జనాంగం ఎప్పుడు ఆరంభమైనది ?	1987BC	1897BC	2000 BC	2500 BC	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
103	PENTATEUCH	యెహోవా ఎన్ని రోజులలో ఆకాశమును, భూమిని, సముద్రమును, వాటిలోనున్న సమస్తమును సృజించెను?\nIn how many days did the LORD create the heavens and the earth, the sea, and all that is in them?	2	3	4	6	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
104	PENTATEUCH	అహరోను ఎవరి సహోదరుడు ?\nWhose brother is Aaron?	కోరహు Korah	మిర్యాము Miriam	లాబాను Laban	యెహోషువా Joshua	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
105	PENTATEUCH	వారు ఎన్ని రోజులు వేగు చూశారు?\nHow many days did they watch?	10	29	30	40	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
106	PENTATEUCH	కాదేషు బర్నేయ వద్ద ఏ విధంగా వారు ఉండిరి ?	నమ్మకంగా Confidently	అపనమ్మకంగా Distrustfully	సనుగుతూ Snuggling	ఆహారం కోసం ఎదురుచూస్తూ Waiting for food	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
107	PENTATEUCH	గాడిద ఎవరితో మాట్లాడింది ?\nWho did the donkey talk to?	మోషే Moses	కోరాహు Korah	ఆకాను Achan	బిలాము Balaam	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
108	PENTATEUCH	ఇశ్రాయేలీయులకు కొత్త నాయకుడు ఎవరు ?\nWho is the new leader of the Israelites?	మోషే Moses	కాలేబు Caleb	యెహోషువా Joshua	అబ్రహాము Abraham	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
109	PENTATEUCH	ప్రత్యక్ష గుడారానికి తూర్పు దిక్కున ఏ గోత్రం వారు ఉండిరి?\nWhich tribe was on the east side of the tabernacle?	యూదా Judah	ఎఫ్రాయిము Ephraim	రూబేను Reuben	దాను Danu	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
110	PENTATEUCH	ఐగుప్తు నుంచి బయలుదేరిన ఇశ్రాయేల జనాభా ఎంత ?\nWhat was the population of Israel that left Egypt?	603555	605350	603550	630550	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
111	PENTATEUCH	ఇశ్రాయేలీయులకు ముందుగా ఎది నడిచెను ?\nWho went before the Israelites?	మేఘ సంభము Cloud cover	మోషే Moses	అగ్నిస్తంభము Pillar of fire	మందసము Ark	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
112	PENTATEUCH	వాగ్దానపు భూమి ప్రయాణంలో ఎంతమంది పెద్దలను నియమించెను ?\nHow many elders were appointed Promised Land ?	50	60	70	80	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
113	PENTATEUCH	ఎవరికీ కృష్టి వ్యాధి వచ్చింది సనగడం వలన ?\nWho has ever gotten sick from whining?	నయమాను Naaman	గేహాజీ Gehazi	మిర్యాము Miriam	ఎవరు కాదు none of this	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
114	PENTATEUCH	ఎన్ని సంవత్సరాలలోపు వారందరూ కనానులోకి ప్రవేశించిరి ?\nWithin how many years did they all enter Canaan?	20	30	40	50	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
115	PENTATEUCH	నా సేవకుడు అని పేరు ఎవరు పొందెను ?\nWho is called my servant?	మోషే Moses	యెహోషువా Joshua	కాలేబు Caleb	నోవాహు Noah	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
116	PENTATEUCH	కోరాహు ఎవరికి వ్యతిరేకముగా లేచెను ?\nAgainst whom did Korah rise up?	దేవునికి To God	దేవుని దూతకు To the angel of God	మోషేకు To Moses	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
117	PENTATEUCH	ఇశ్రాయేలీయులు ఎక్కడ విగ్రహారాధన చేసిరి ?\nWhere did the Israelites worship idols?	కాదేసు Kadesh	ఐగుప్తు Egypt	బయల్పెయోరు Baal of Peor	ఏది కాదు none of this	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
118	PENTATEUCH	ఇశ్రాయేలీయులను లెక్కించినప్పుడు నూతన జనాభా ఎంత ?\nWhat was the new population when the Israelites were counted?	603550	601730	630350	610730	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
119	PENTATEUCH	దేవుడు ఎవరితో తన ఆత్మ ఉంచి ఉన్నాడు ?\nWith whom does God place his spirit?	మోషే Moses	యెహోషువా Joshua	కాలేబు Caleb	పై ఏది కాదు None of the above	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
120	PENTATEUCH	వారు కాదేశ్ బర్నియా అరణ్యంలో ఎన్ని సంవత్సరాలు ప్రయాణం చేశారు?\nHow many years did they journey in the wilderness of Kadesh Barnea?	40	39	38	37	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
121	PENTATEUCH	మోషే ఎన్ని సంవత్సరాలు ధర్మశాస్త్రమును వివరించాడు ?\nHow many years did Moses explain the law?	40	39	38	35	A	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
122	PENTATEUCH	ఎన్ని సంవత్సరాలు ఎడారి సంచారంలో దేవుని క్రమశిక్షణ మరియు పోషణ యోర్ధాను అవతలి ప్రాంతంలో దేవుడు ఇచ్చిన విజయాలు ?\nHow many years of God's discipline and nourishment during the desert wanderings did God give the Israelites the victories they had in the other region?	40	39	38	35	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
123	PENTATEUCH	బల్ల మీద ఎన్ని రొట్టెలు ఉంచబడ్డాయి?\nHow many loaves were placed on the table?	10	5	6	12	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
124	PENTATEUCH	నిబంధన మందసములో మన్నగల పాత్ర, అహరోను కర్ర తోపాటు ఏమి ఉండును ?\nWhat was in the Ark of the Covenant, along with the pot of manna and Aaron's rod?	ద్రాక్షారసం Wine	రొట్టెలు Breads	నూనె Oil	పది ఆజ్ఞలు Ten Commandments	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
125	PENTATEUCH	నీ దేవుడైన యెహోవా నామమును వ్యర్థముగా ఉంచరింపకూడదు అన్నది ఎన్నో ఆజ్ఞ ?\nHow many commandments say that you should not take the name of the Lord your God in vain?	1	2	3	4	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
126	PENTATEUCH	ఎంతమంది వేగుచుచుటకు కానానులకి ప్రవేశించిరి ?\nHow many entered Canaan to see ?	2	5	10	12	D	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
127	PENTATEUCH	ఏ నీళ్లను మధురంగా మార్చాడు ?\nWhich water did he turn sweet?	ద్రాక్ష రసం Grape juice	మారా నీళ్లు Mara water	బండలోని నీళ్లు Water in the rock	పైవేవీ కావు None of the above	B	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
128	PENTATEUCH	ఐదో తెగులు వలన ఏమి సంభవించాయి ?\nWhat happened as a result of the fifth plague?	కప్పలు రావడం Frogs coming	మిడతలు రావడం Locusts are coming.	పశువుల మరణం Cattle death	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
129	PENTATEUCH	బలిపీఠము ఏ స్థలంలో ఉన్నది ?\nWhere is the altar located?	అతి పరిశుద్ధ స్థలం Holy of Holies	పరిశుద్ధ స్థలం Holy place	ఆవరణం Enclosure	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
130	PENTATEUCH	గంగాళము దేనితో చేయబడింది ?\nWhat is the Ganges made of?	బంగారంతో With gold	కర్రతో With a stick	ఇత్తడితో With brass	పైవేవీ కావు None of the above	C	1	t	2026-12-04 12:52:52.932889	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
198	MAJOR PROPHETS	8. యేషయా గ్రంథం ఎప్పుడు వ్రాయబడింది ?\nWhen was the book of Isaiah written?	క్రీస్తుపూర్వం 740-682	క్రీస్తుపూర్వం 740-680	క్రీస్తుపూర్వం 740-681	క్రీస్తుపూర్వం 740-683	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
199	MAJOR PROPHETS	9. మినీ బైబిల్ అని దేనిని అంటారు ?\nWhat is called a mini Bible?	Isaiah యెషయా	Daniel దానియేలు	Jeremiah యిర్మియ	Lamentations విలాప వాక్యములు	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
200	MAJOR PROPHETS	10. పాపమును బట్టి దేవుడు గద్దించుట ఎన్నో అధ్యాయం వరకు ఉన్నది ?\nHow many chapters does God's rebuke for sin last?	1-39	2-39	3-39	4-39	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
201	MAJOR PROPHETS	11. రక్షణ కొరకై దేవుని ఆదరణ అధ్యాయాలలో ఉంది ?\nGod's comfort for salvation is in the chapters?	40-66	41-66	42-66	43-66	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
202	MAJOR PROPHETS	12. యెషయా ఏ రాజుల కాలంలో ఉన్న ప్రవక్త ?\nIsaiah was a prophet during the reign of which kings?	Amozu , Jotham, Ahaz, Hezekiah ,యోతాము ఆహాజు ,హిజ్కియా ఆమోజు	Uzziah, Jotham, Ahaz, Hezekiah ఉజ్జియా ,యోతాము ఆహాజు ,హిజ్కియా	Uzziah, Jotham, Amozuz, ఉజ్జియా ,యోతాము ఆమోజు ,	Amozu , Jotham, Asa, Hezekiah ,యోతాము ఆహాజు ,హిజ్కియా ఆస	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
203	MAJOR PROPHETS	13. యేసుక్రీస్తు శ్రమల గురించి చెప్పబడిన ప్రాముఖ్యమైన అధ్యాయం ?\nWhat is the most important chapter that tells about the sufferings of Jesus Christ?	50	51	52	53	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
204	MAJOR PROPHETS	14. యెషయా ఎవరి కుమారుడు ?\nWhose son was Isaiah?	Ahaz, ఆహాజు ,	Amozu ఆమోజు	Hezekiah ,హిజ్కియా	Uzziah, ఉజ్జియా	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
205	MAJOR PROPHETS	15. యెషయా ఎవరిని వివాహం చేసుకున్నాడు ?\nWho did Isaiah marry?	Prophet ప్రవక్తిని	Priest యాజకురాలు	Author రచయిత	Prayer mat ప్రార్థనా పరురాలు	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
206	MAJOR PROPHETS	16. వేయిండ్ల రాజ్యం గురించి ఏ పుస్తకం చెప్పింది ?\nWhich book talks about the millennium?	Amozu ఆమోజు	Isaiah యెషయా	Daniel దానియేలు	Lamentations విలాప వాక్యములు	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
207	MAJOR PROPHETS	17. హిజ్కియా మరణకరమైన రోగం ఏ అధ్యాయంలో ఉంది ?\nIn which chapter is Hezekiah's fatal illness recorded?	38	39	40	41	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
208	MAJOR PROPHETS	18. ఆరేసి రెక్కలు దేనికి ఉండెను అని యెషయా చూశాడు?\nWhat did Isaiah see that had six wings?	Kerupu కెరుపు	Pagan goddess అన్యదేవత	Seraphim. సెరాపులు	None of the above పైవేవీ కావు	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
209	MAJOR PROPHETS	19. దిగంబరిగా ఉండి సేవ చేసిన ప్రవక్త ఎవరు ?\nWho was the prophet who served while naked	Daniel దానియేలు	Hosea హోషయ్య	Jeremiahయిర్మియా	Isaiahయెషయా	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
210	MAJOR PROPHETS	20. దిగంబరిగా ఎన్ని సంవత్సరాలు సేవ చేసెను ?\nHow many years did he serve as a monk?	6	5	4	3	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
211	MAJOR PROPHETS	21. యిర్మియ అనగా అర్థం ?\nWhat does Jeremiah mean?	Jehovah will fall యెహోవా పడద్రోయును	The LORD will do good. యెహోవా మేలు చేయను	May the Lord show kind యెహోవా దయ చూపును	The LORD will show mercy. యెహోవా కనికరం చూపును	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
212	MAJOR PROPHETS	22. యిర్మియ పుస్తకం ఎప్పుడు రాయబడింది ?\nWhen was the book of Jeremiah written?	627-587 BC	627-588BC	627-586 BC	627-548BC	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
213	MAJOR PROPHETS	23. గ్రంథమును కాల్చిగా చేతో మరల ఎవరు రాసిరి ?.\nWho wrote the book again after it was burned?	బారాకు Baraku	యిర్మియ Jeremiah	దానియేలు Daniel	యెషయా Isaiah	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
214	MAJOR PROPHETS	24. ఐగుప్తుకు పరిచర్యకు వెళ్లిన ప్రవక్త ఎవరు ?\nWho was the prophet who went to Egypt to minister?	Jeremiahయిర్మియా	దానియేలు Daniel	యెషయా Isaiah	ఏజ్కిల్ Ezekiel	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
215	MAJOR PROPHETS	25. యిర్మియ పుస్తకంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Jeremiah?	51	52	53	54	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
216	MAJOR PROPHETS	26. యిర్మియా యూదాకు వ్యతిరేకంగా ఎన్ని ప్రసంగాలు చేశాడు ?\nHow many speeches did Jeremiah deliver against Judah?	12	13	14	15	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
217	MAJOR PROPHETS	27. ఇర్మియా ఎన్ని అన్య జనాంగములకు తీర్పు ఉందని బోధించాడు?\nHow many nations did Jeremiah preach judgment upon?	8	9	10	11	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
218	MAJOR PROPHETS	28. బావిలో బంధించబడిన ప్రవక్త ఎవరు ?\nWho was the prophet who was imprisoned in the well?	దానియేలు Daniel	యిర్మియా Jeremiah	యెషయా Isaiah	ఎవరు కాదు No one	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
219	MAJOR PROPHETS	29. ఎవరు లేఖనాల చుట్ట దహనము చేసిరి ?\nWho burned the scrolls of scripture?	Jehoiakin యెహో యాకీను	Jehoiarim. యెహో యారాము	no oneఎవరు కాదు	Jehoiakim. యెహో యాకీము	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
220	MAJOR PROPHETS	30. ఎన్ని సంవత్సరాలు యిర్మియా ప్రవచించెను ?\nHow many years did Jeremiah prophesy?	40	30	20	10	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
221	MAJOR PROPHETS	31. విలాప వాక్యములు అనగా అర్థం ?\nWhat do lamentations mean?	The Siege of Jerusalem	ఎరుక గురించి అంగలాడుచుట Talking about knowledge	యెరుషలేమును గుర్చి అంగలాడుచుట The Siege of Jerusalem	మోయాబు గురించి అంగలాడుచుట Whispering about Moab	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
222	MAJOR PROPHETS	32. యెరుషలేము నిర్జనమవుటకు సరి కానిది\nJerusalem is fit to be desolate, but not	A city like a raven ఏ కాకి అయినా పట్టణం	, a city like widows విధవరాలు వంటిదైన పట్టణం	a city without a leader.నోదార్ప ఒక్కడు లేని పట్టణం	a city ruined, పడద్రోయబడిన పట్టణం	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
223	MAJOR PROPHETS	33. యెరుషలేము నిర్జనమవుటానికి గల కారణాం కానిది ?\nWhich of the following is not a reason why Jerusalem was desolated?	The way to not come , నియామక కూటములకు రారు	the priests sigh,యాజకులు నిట్టూర్పు తీర్చడం	Zion is lamented సియోను మార్గం ప్రలాపించడం	the prophet sighs.ప్రవక్త నిట్టూర్పు చేయడం	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
224	MAJOR PROPHETS	34. విలాప వాక్యములో ఎన్ని వచనాలు ఉన్నాయి?\nHow many verses are there in the book of Lamentations	153	254	154	150	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
225	MAJOR PROPHETS	35. విల్లాప వాక్యములు మొదటి అధ్యాయంలో విలపించింది ఎవరు ?\nWho lamented in the first chapter of the Lamentations?	యిర్మియ Jeremiah	దానియేలు Daniel	యెషయా Isaiah	ఎవరు కాదు No one	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
226	MAJOR PROPHETS	36. యిర్మియా శ్రమలు ఏ అధ్యాయంలో ఉన్నాయి ?\nIn which chapter are the labors of Jeremiah?	1	2	3	4	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
227	MAJOR PROPHETS	37. దేవుని విశ్వాస్యత గొప్పదని యిర్మియా ఎక్కడ చెప్పాడు ?\nWhere did Jeremiah say that God's faithfulness is great?	1	2	3	4	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
228	MAJOR PROPHETS	38. విలాప వాక్యముల గ్రంథములో దేవుని తీర్పు గురించి ఏ అధ్యాయంలో ఉంది ?\nIn which chapter is it about God's judgment in the book of Lamentations?	1	2	3	4	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
229	MAJOR PROPHETS	39. సీయోను కుమారి నీ దోష శిక్ష సమాప్తం అయెను అని చెప్పబడిన అధ్యాయం ?\nIn which chapter is it said, "Your punishment is accomplished, O daughter of Zion?"	1	2	3	4	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
230	MAJOR PROPHETS	40. మా పూర్వపు స్థితి మాకు దయచేయుము అని అడిగిన అధ్యాయం ?\nIn which chapter did the verse ask, "Give us our former state?"	5	4	3	2	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
231	MAJOR PROPHETS	41. ఎల్ అనగా అర్థం ?\nWhat does L mean?	God. దేవుడు	సాతాను Satan	ప్రవక్త Prophet	ఏది కాదు No one	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
232	MAJOR PROPHETS	42. యెహేజ్కేలు గ్రంథంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Ezekiel?	47	48	46	44	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
233	MAJOR PROPHETS	43. యెహేజ్కేలు దర్శనములో ఈ జీవిని చూడలేదు ?\nDidn't Ezekiel see this creature in his vision?	చిరుత పులి Cheetah is a tiger.	మానవుని స్వరూపం Human form	సింహము Lion	పక్షిరాజు Eagle	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
234	MAJOR PROPHETS	44. యెహేజ్కేలు ఇస్రాయిలీల పక్షాన ఎన్ని రోజులు పండుకొనెను ?\nHow many days did Ezekiel fast on behalf of the Israelites?	380	390	370	360	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
235	MAJOR PROPHETS	45. యెహేజ్కేలు యూదా వారి పక్షాన ఏ దిక్కు పనుకో నేను ?\nEzekiel: Which way should I go for Judah?	Left direction ఎడమ దిక్కు	North direction ఉత్తర దిక్కు	Eastward తూర్పుదిక్కు	right direction. కుడి దిక్కు	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
236	MAJOR PROPHETS	46. యెహేజ్కేలు ఎన్ని సూచనలు చూపిస్తూ బోధించును ?\nHow many signs does Ezekiel teach by showing?	1	2	3	4	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
237	MAJOR PROPHETS	47. యెహేజ్కేలు చూచిన దర్శనములో పక్షిరాజు ఎ సువార్తకు సాదృశ్యం ?\nWhat good news does the eagle in Ezekiel's vision represent?	యోహాను సువార్త Gospel of John	మార్క్ సువార్త Gospel of Mark	మత్తయి సువార్త Gospel of Matthew	లూకా సువార్త Gospel of Luke	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
238	MAJOR PROPHETS	48. యెహేజ్కేలు ఎన్ని అన్య దేశాలకు తీర్పుందని ప్రవచించును ?\nHow many nations does Ezekiel prophesy judgment on?	6	7	8	9	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
239	MAJOR PROPHETS	49. యెహేజ్కేలు సాతాను గురించి ఏ అధ్యాయంలో రాసేను ?\nIn which chapter does Ezekiel write about Satan?	26	27	28	29	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
240	MAJOR PROPHETS	50. ఎండిన ఎముకల గురించి ఏ అధ్యాయంలో చెప్పెను ?\nIn which chapter is the dry bones mentioned?	37	36	35	34	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
241	MAJOR PROPHETS	51. దానియేలు అనగా అర్థం ?\nWhat does Daniel mean?	దేవుడే నా సహాయకుడు God is my helper	దేవుడు నమ్మదగినవాడు God is trustworthy	దేవుడు మేలు చేయువాడు God is the one who does good	దేవుడే నా న్యాయాధిపతి God is my judge	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
242	MAJOR PROPHETS	52. దానియేలు గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Daniel?	10	11	12	13	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
243	MAJOR PROPHETS	53. దానియేలును ప్రధానమంత్రిగా నియమించిన రాజు ఎవరు ?\nWhich king appointed Daniel as the prime minister?	నెబుకద్నెజరు Nebuchadnezzar	యెషయా Isaiah	దానియేలు Daniel	ఎవరు కాదు No one	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
244	MAJOR PROPHETS	54. దానియేలు ఏ రాజు వరకు ప్రధానమంత్రిగా ఉండేను ?\nUntil which king did Daniel serve as prime minister?	నెబుకద్నెజరు Nebuchadnezzar	దర్యావేషు DARYAVESU	కోరేష్ Koresh	ఎవరు కాదు No one	C	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
245	MAJOR PROPHETS	55. దానియేలును సింహాల గుహలో వేసినప్పుడు ఏ రాజు ఉండెను ?\nWhich king was present when Daniel was thrown into the lions' den?	నెబుకద్నెజరు Nebuchadnezzar	దర్యావేషు DARYAVESU	దానియేలు Daniel	ఎవరు కాదు No one	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
246	MAJOR PROPHETS	56. సింహము ఏ సామ్రాజ్యానికి సాదృశ్యము ?\nWhich empire is the lion symbolic of?	ఐగుప్తు సామ్రాజ్యం Egyptian Empire	ఇశ్రాయేలు సామ్రాజ్యం Kingdom of Israel	యుదా సామ్రాజ్యం Kingdom of JEWS	బబులోను సామ్రాజ్యం కు Babylonian Empire	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
247	MAJOR PROPHETS	57. దానియేలుకు కనిపించని మృగం ఏది ఇందులో ?\nWhich of the following is the beast that Daniel did not see?	సింహం LION	ఎద్దు BULL	చిరుత పులి leopard	ఎలుగుబంటి Bear	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
248	MAJOR PROPHETS	58. చిరుత పులి ఏ సామ్రాజ్యమునకు సాదృశ్యము ?\nWhich empire is the leopard a symbol of?	గ్రీకు GREE	రోమ్ ROME	ఇజ్రాయిల్ ISRAEL	ఏది కాదు NO ONE	A	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
249	MAJOR PROPHETS	59. దానియేలు ఏ రాజు కాలంలో బబ్లుని చేరకు వెళ్లాడు ?\nDuring the reign of which king did Daniel go to Babylon?	యెహోవాయకీను JEHOIACHIN	యెహోవాయకీము JEHOIAKIM	యెషయా Isaiah	ఎవరు కాదు NO ONE	B	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
250	MAJOR PROPHETS	60. రెండు మృగాల దర్శనంలో ఏ జంతువులు కనబడను ?\nWhat animals are not seen in the vision of the two beasts?	మనసు రూపము ఎద్దు The form of the mind is the bull	సింహము చిత్తపులి The lion is the leopard	చిరుత పులి ఎలుగుబంటి Leopard, tiger, bear	పోటీలు , మేకపోతు Competitions, goat poke	D	1	t	2026-12-04 18:23:39.371189	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
251	HISTORICAL BOOKS	1. చరిత్ర ప్రకారం చరిత్ర పుస్తకాల కాలము ఎన్ని సంవత్సరాలు ఇమిడి ఉంది ?\nAccording to history, how many years does the period of history books cover?	1000	2000	3000	4000	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
252	HISTORICAL BOOKS	2. చెర కు పూర్వము ఎన్ని పుస్తకాలు ఉన్నాయి ?\nHow many books were there before Prison?	3	6	9	12	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
253	HISTORICAL BOOKS	3. సౌలు దావీదు సొలొమోను ఏ రాజ్యములో రాజులు ?\nSaul, David and Solomon were kings in which kingdom?	ఉత్తర రాజ్యము Northern Kingdom	దక్షిణ రాజ్యము Southern Kingdom	ఉమ్మడి రాజ్యం United Kingdom	యూదా రాజ్యం Kingdom of Judah	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
254	HISTORICAL BOOKS	4. దేవుని నిబంధనను ఎక్కడ ఉంచుకోవాలి ?\nWhere should God's covenant be kept?	మందసములో In the ark	యెరుషలేం మందిరంలో In the temple of Jerusalem	ప్రత్యక్ష గుడారములో In the tabernacle of the living	మనసులో In mind	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
255	HISTORICAL BOOKS	5. ఇశ్రాయేలీయుల జీవితాలలోని పాపమునకు పర్యవసనాలను ఏ పుస్తకాలు చూపిస్తాయి ?\nWhat books show the consequences of sin in the lives of the Israelites?	ప్రవక్తల గ్రంధాలు The Prophetic Books	చరిత్ర గ్రంథాలు History books	పంచ గ్రంధాలు Five Books	పద్య భాగ గ్రంథాలు Poems	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
256	HISTORICAL BOOKS	6. ఇశ్రాయేలీయులు నమ్మదగని వారైనప్పటికీ దేవుడు ఏ విధంగా వారి యెడల ఉన్నాడు ?\nHow was God present with the Israelites even though they were unfaithful?	ప్రేమ గలవాడుగా Lovingly	కనికరం గలవానిగా Compassionate	నమ్మదగిన వానిగా As a trustworthy person	దయ గలిగిన వానిగా As a kind person	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
257	HISTORICAL BOOKS	7. 12 గోత్రముల మధ్య విభజింపబడిన కనాను ప్రాంతంలో ఆశ్రయ పురాణాలు ఏవి?\nWhat are the myths of refuge in the region of Canaan, which was divided among the 12 tribes?	గిలాదు , కాదేషు Gilead, Kadesh	హెబ్రోను , షెకెము Hebron, Shechem	బేసెరు , గోలాను Bezer, Golan	పైవన్నీ All of the above	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
258	HISTORICAL BOOKS	8. వాగ్దాన దేశమును స్వాధీన పరుచుకొనుట ఏ పుస్తకములో వ్రాయబడింది ?\nIn which book is the conquest of the Promised Land recorded?	న్యాయాధిపతులు Judges	యెహోషువ Joshua	రూతు Ruth	మొదటి సమూయేలు గ్రంధం First Book of Samuel	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
259	HISTORICAL BOOKS	9. ఎక్కడ కేంద్రంగా చేసుకొని ఆరాధనను జరిగించారు యెహోషువా కాలంలో ?\nWhere was worship centered during the time of Joshua?	యెరికో Jericho	యెరుషలేము Jerusalem	యెర్ధాను Jordan	షిలోహు Shiloh	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
260	HISTORICAL BOOKS	10. ఎప్పుడు ఇశ్రాయేలు చరిత్రలో చీకటి యుగముగా ఉండును ?\nWhen will there be a dark age in Israel's history?	రాజుల కాలంలో During the time of kings	మోషే కాలంలో In the time of Moses	పితరుల కాలంలో In the time of our ancestors	న్యాయాధిపతుల కాలంలో During the time of the judges	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
261	HISTORICAL BOOKS	11. న్యాయాధిపతుల గ్రంథములో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Judges?	19	20	21	22	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
262	HISTORICAL BOOKS	12. ఇశ్రాయేలీయులు అన్యులను ఎవరి కాలంలో పెళ్లి చేసుకున్నారు ?\nDuring whose time did the Israelites marry foreigners?	యెహోషువ కాలంలో In the time of Joshua	న్యాయధిపతుల కాలంలో During the time of the judges	అబ్రహాము కాలంలో In the time of Abraham	మోషే కాలంలో In the time of Moses	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
263	HISTORICAL BOOKS	13. ప్రతివాడు తనకు తానే దేవుడని ఎవరి కాలంలో అనుకున్నాడు ?\nIn whose time did everyone think that he was God?	న్యాయాధిపతుల కాలంలో During the time of the judges	రాజుల కాలంలో During the time of kings	ప్రవక్తల కాలంలో In the time of the prophets	మోషే కాలంలో In the time of Moses	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
264	HISTORICAL BOOKS	14. దైవభక్తి లేని కాలంలో దైవభక్తి గల జీవితం ఎవరిది ?\nWho has a godly life in an ungodly age?	ఎస్తేరు Esther	రూతు Ruth	దేబోరా Deborah	రాహాబు Rahab	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
265	HISTORICAL BOOKS	15. రూతు గ్రంథము ఎవరి కాలంలో గురించిన సంగతులు వివరిస్తూ ఉన్నది ?\nThe Book of Ruth describes events during whose time?	రాజుల కాలం The Age of Kings	బబులోను కాలం Babylonian period	న్యాయాధిపతుల కాలం The period of the judges	యెహోషువ కాలం Joshua's time	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
266	HISTORICAL BOOKS	16. ఇశ్రాయేలీయులకు కరువు వచ్చినప్పుడు నయోమి కుటుంబము ఏ దేశమునకు వెళ్ళినది ?\nTo which country did Naomi's family go when the Israelites were in famine?	ఐగుప్తు దేశముకు To the land of Egypt	ఫిలిప్తీయుల దేశం కు To the country of the Philippians	బబులోను దేశం కు To the land of Babylon	మోయాబు దేశముకు To the land of Moab	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
267	HISTORICAL BOOKS	17. ఒబేదు ఎవరికి తాత ?\nWhose grandfather was Obed?	రూతు Ruth	బోయాజు Boaz	దావీదు David	నయోమి Naomi	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
268	HISTORICAL BOOKS	18. ఎవరి కాలంలో చీకటి యుగములో నుంచి వెలుగును చూశారు ?\nDuring whose time did they see the light from the dark ages?	రాజుల కాలం The Age of Kings	న్యాయధిపతుల కాలం The period of the judges	ప్రవక్తల కాలం The time of the prophets	ఐగుప్తు కాలం Egyptian period	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
269	HISTORICAL BOOKS	19. మొదటి సమూయేలు గ్రంథములో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of First Samuel?	28	29	30	31	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
270	HISTORICAL BOOKS	20. ఎవరి కుమారులు దుర్నీతి చేశారు దేవుని సన్నిధానంలో ?\nWhose sons committed iniquity in the sight of God?	దావీదు కుమారులు David's sons	ఏలి కుమారులు The sons of Eli	మోషే కుమారులు The sons of Moses	పై ఎవరు కాదు None of the above	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
271	HISTORICAL BOOKS	21. ఏ రాజు ఆత్మహత్య చేసుకున్నాడు ?\nWhich king committed suicide?	సౌలు Saul	దావీదు David	సొలోమోను Solomon	రెహబాము Rehoboam	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
272	HISTORICAL BOOKS	22. దేవుని ద్వారా నియమింపబడిన మొదటి ఇశ్రాయేలు రాజు ఎవరు ?\nWho was the first Israelite king ordained by God?	సౌలు Saul	దావీదు David	సొలోమోను Solomon	యరోబాబు Jarobabu	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
273	HISTORICAL BOOKS	23. దావీదుకు సౌలు ప్రాణాలు దొరికినప్పుడు ఎన్నిసర్లు వదిలేశాడు ?\nHow many times did David leave behind when Saul was killed?	1	2	3	4	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
274	HISTORICAL BOOKS	24. దేవుని హృదయానుసారుడైన వారు ఎవరు ?\nWho are those after God's own heart?	సమూయేలు Samuel	మోషే Moses	సొలోమోను Solomon	దావీదు David	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
275	HISTORICAL BOOKS	25. ఏ రాజ్యంలో అంతర యుద్ధాలు జరిగాయి ?\nIn which kingdom did internecine wars take place?	యూదా రాజ్యం Kingdom of Judah	ఇశ్రాయేలు రాజ్యం Kingdom of Israel	ఉమ్మడి రాజ్యం United Kingdom	బబ్బులోని రాజ్యం The kingdom of Babbu	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
276	HISTORICAL BOOKS	26. రాజు అయిన దావీదు ఎవరి చేత తర్మబడ్డాడు ?\nBy whom was King David rebel ?	సౌలు Saul	సొలోమోను Solomon	అబ్షాలోము Absalom	ఫిలిప్తీయుల చేత By the Philippians	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
277	HISTORICAL BOOKS	27. యెరుషలేము దేవాలయము కొరకు స్థలము ఎవరు కొనిది ?\nWho bought the site for the temple in Jerusalem?	దావీదు David	సొలోమోను Solomon	సమూయేలు Samuel	మోషే Moses	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
278	HISTORICAL BOOKS	28. తామారు ఎవరి చేత బలత్కారమునకు గురి అయినది ?\nBy whom was Tamar raped?	సౌలు Saul	అబ్షాలోము Absalom	అమ్నోను Amnon	కన్నా నీయులు Than you.	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
279	HISTORICAL BOOKS	29. ఏ రాజుకు కుటుంబ సమస్యలు వచ్చాయి ?\nWhich king had family problems?	సౌలు Saul	దావీదు David	గిద్యోను Gideon	యోఫ్త Jophtah	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
280	HISTORICAL BOOKS	30. విదేశీ భార్యలను చేసుకున్న రాజు ఎవరు ?\nWhich king took foreign wives?	సౌలు Saul	దావీదు David	సొలోమోను Solomon	ఉజ్జియా Uzziah	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
281	HISTORICAL BOOKS	31. ఏ రాజు పరిపాలన తరువాత ఇశ్రాయేలు ఉమ్మడి రాజ్యం విభజింపబడినది ?\nAfter the reign of which king was the united kingdom of Israel divided?	రెహబాము Rehoboam	యరోబాబు Yarobabu	దావీదు David	సొలోమోను Solomon	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
282	HISTORICAL BOOKS	32. యూదా రాజ్యము ఏ దిక్కున ఉన్నది ?\nIn which direction is the kingdom of Judah located?	ఉత్తర దిక్కు North direction	పడమర దిక్కు West direction	దక్షిణ దిక్కు South direction	తూర్పు దిక్కు East direction	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
283	HISTORICAL BOOKS	33. దైవభక్తి కలిగిన రాజు ఎవరు ?\nWho is the godly king?	సౌలు Saul	రెహబాము Rehoboam	ఆసా Asa	సొలోమోను Solomon	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
284	HISTORICAL BOOKS	34. యూదా రాజ్యములో మంచి రాజు ఎవరు ?\nWho was the good king of the kingdom of Judah?	రెహబాము Rehoboam	అభియాము Abhiyam	యెహోషాపాతు Jehoshaphat	యెహోవా యాకీము Jehovah's Witnesses	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
285	HISTORICAL BOOKS	35. యరొబాము-1 తర్వాత రాజు ఎవరు ?\nWho was the king after Jeroboam -1?	నాదాబు Nadab	బయెషా Baesha	ఏలా Elah	జిమ్రీ Zimri	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
286	HISTORICAL BOOKS	36. ఏలియా ప్రవక్త ఏ రాజు కాలంలో ఉన్నాడు ?\nThe prophet Elijah lived during the reign of which king?	ఆసా Asa	రెహబాము Rehoboam	ఆహాబు Ahab	అభియా Abhiya	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
287	HISTORICAL BOOKS	37. రెండవ రాజుల గ్రంథంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Second Kings?	25	26	27	28	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
288	HISTORICAL BOOKS	38. అష్షూరీయుల చెర ఏ సంవత్సరంలో జరిగింది ?\nIn what year did the Assyrian captivity take place?	721	722	723	724	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
289	HISTORICAL BOOKS	39. బబులోను చెర ఏ సంవత్సరంలో ప్రారంభమై ?\nIn what year did the Babylonian captivity begin?	584	585	586	587	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
290	HISTORICAL BOOKS	40. రెండు రాజ్యములు నాశనం కావడానికి కారణం ?\nWhat was the reason for the destruction of the two kingdoms?	దేవుని ఆజ్ఞలు చదవకపోవడం Not reading God's commandments	బల్లులు అర్పించకపోవడం Not offering lizards	రాజులను ఎదిరించడం Resisting kings	పాపం చేయడం To sin	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
291	HISTORICAL BOOKS	41. రెహబాముకు పట్టాభిషేకం చేయుటకు ఇశ్రాయేలీయులందరూ ఎక్కడికి వచ్చారు ?\nWhere did all the Israelites come to anoint Rehoboam?	యెరుషలేము Jerusalem	బేతేలు Bethel	షేకెము Shechem	కర్మేలు Carmel	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
292	HISTORICAL BOOKS	42. మొదటి దినవృత్తాంతముల గ్రంథములో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of First Chronicles?	27	28	29	30	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
293	HISTORICAL BOOKS	43. ఆదాము నుంచి దావీదు వరకు వంశావల్లుల పేర్లు ఏ గ్రంథంలో ఉన్నాయి ?\nWhich book contains the names of the genealogies from Adam to David?	మత్తయి సువార్త Gospel of Matthew	రూతు గ్రంథం The Book of Ruth	ఆదికాండం Genesis	మొదటి దినవృత్తాంతములు First Chronicles	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
294	HISTORICAL BOOKS	44. మెస్సీయా క్రమము మీద నొక్కి చెప్పడం ఏ గ్రంథంలో ఉంది ?\nWhich scripture emphasizes the messianic order?	మొదటి దినవృత్తాంతం ల గ్రంథం The Book of First Chronicles	రెండవ దినృత్తాంతముల గ్రంథం The Second Book of Chronicles	మొదటి రాజుల గ్రంథం First Book of Kings	మొదటి సమూయేలు గ్రంధం First Book of Samuel	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
295	HISTORICAL BOOKS	45. మందసమును యెరుషలేమునకు ఎవరి కాలములో తీసుకొని వచ్చారు ?\nDuring whose time was the ark brought to Jerusalem?	మోషే Moses	యెహోషువా Joshua	దావీదు David	న్యాయధిపతుల కాలం The period of the judges	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
296	HISTORICAL BOOKS	46. రెండవ దినవృత్తాంతములు గ్రంథములో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Second Chronicles?	33	34	35	36	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
297	HISTORICAL BOOKS	47. చెర అనంతరము ఎన్ని పుస్తకాలు ఉన్నాయి ?\nHow many books are there after the exile?	1	2	3	4	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
298	HISTORICAL BOOKS	48. సామాజిక రాజకీయ మరియు భౌతిక పరిస్థితుల గురించి వివరిస్తున్న పుస్తకాలు ఏవి?\nWhat are the books that describe socio-political and physical conditions?	చెరకు ముందున్న పుస్తకాలు Books before sugarcane	చెరకాలంలోని పుస్తకాలు Books from the time of imprisonment	చెర అనంతరం పుస్తకాలు Books after imprisonment	పైవేవీ కావు None of the above	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
299	HISTORICAL BOOKS	49. ఎజ్రా, నెహెమ్యా, ఎస్తేరు ఎన్ని సంవత్సరాల చరిత్ర తెలియజేస్తాయి ?\nHow many years of history do Ezra, Nehemiah, and Esther cover?	107	108	109	110	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
300	HISTORICAL BOOKS	50. హగ్గయి ,జెకర్యా ప్రవక్తలు ఎవరి కాలంలో పరిచర్య చేశారు ?\nDuring whose time did the prophets Haggai and Zechariah minister?	ఏజ్రా Ezra	ఆసా Asa	అహాబు Ahab	నయమాను Naaman	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
301	HISTORICAL BOOKS	51. నెహెమ్య కాలంలో ఏ ప్రవక్త ఉన్నారు ?\nWhich prophet was there in the time of Nehemiah?	యోసేపు Joseph	మలాకి Malachi	ముద్దికై Mordekai	నథాను Nathanu	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
302	HISTORICAL BOOKS	52. మెస్సీయ్య రాకడ గురించి చివరిగా ప్రకటించిన ప్రవక్త ఎవరు ?\nWho was the last prophet to announce the coming of the Messiah?	బాత్మీస్మిచ్చి యోహాను John the Baptist	మలాకి Malachi	హగ్గయి Haggai	జెకర్య Zechariah	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
303	HISTORICAL BOOKS	53. ఎజ్రా కాలంలో 57 సంవత్సరాల చరిత్ర ఏ గ్రంథం తెలియజేస్తుంది ?\nWhich book tells the history of 57 years during the time of Ezra?	నెహెమ్యా Nehemiah	ఎస్తేరు Esther	దినవృత్తాంతములు మొదటి గ్రంథం Chronicles, Book One	దినవృత్తాంతములు రెండవ గ్రంథం The Second Book of Chronicles	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
304	HISTORICAL BOOKS	54. యూదులు ఎవరి పరిపాలన కాలంలో బబులోని చెర నుంచి దేవాలయము కట్టుటకు వచ్చారు ?\nDuring whose reign did the Jews return from Babylonian captivity to build the temple?	కోరేషు Cyrus	నేబుక్తనేజర్ Nebuchadnezzar	అహేశ్వరోసు Ahasuerus	పైవేవీ కావు None of the above	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
305	HISTORICAL BOOKS	55. అవిధేయతతో పారసిక దేశములో నిలిచిపోయిన యూదుల గురించి ఏ గ్రంథం సెలవిస్తోంది ?\nWhich book talks about the Jews who were left behind in Persia due to disobedience?	ఎజ్రా Ezra	నెహెమ్యా Nehemiah	ఎస్తేరు Esther	యెహోషువా Joshua	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
306	HISTORICAL BOOKS	56. నిశ్శబ్ద కాలము ఎన్ని సంవత్సరాలు ఉన్నది ?\nHow many years is the quiet period?	2000	1600	800	400	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
307	HISTORICAL BOOKS	57. ఎజ్రా గ్రంథం కాలము నుంచి నెహెమ్య గ్రంథ కాలానికి ఎన్ని సంవత్సరాల విరామము ఉంది ?\nHow many years is there between the time of the book of Ezra and the time of the book of Nehemiah?	11	12	13	14	B	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
308	HISTORICAL BOOKS	58. బబులోను చెర తరువాత దేవాలయపు పనిని ఏ సంవత్సరములు ప్రారంభించారు\nIn what year did the work on the temple begin after the Babylonian captivity?	538	537	520	444	C	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
309	HISTORICAL BOOKS	59. పడిపోయిన గోడల ప్రాకారాలు కట్టుటకు ఏ రాజు అనుమతి ఇచ్చెను ?\nWhich king gave permission to build the ramparts of the fallen walls?	కోరేషు Cyrus	దర్యావేషు Darius	అహేష్యేరోషు Ahasuerus	అర్తహషస్త Artaxerxes	D	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
310	HISTORICAL BOOKS	60. ఎస్తేరు గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Esther?	10	11	12	13	A	1	t	2026-12-04 18:23:59.223647	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
311	POETIC BOOKS	1. ఏ పుస్తకాలు ఇశ్రాయేలీయుల చరిత్రను ఇవ్వవు ?\nWhich books do not give the history of the Israelites?	చరిత్ర పుస్తకాలు History books	ప్రవక్తల పుస్తకాలు The books of the prophets	పంచ కాండము Panchakanda	పద్య పుస్తకాలు Poetry books	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
312	POETIC BOOKS	2. పద్య పుస్తకాలు మనకు వ్యక్తిగతంగా ఏమి అందిస్తాయి ?\nWhat do poetry books offer us personally?	యదార్ధత Authenticity	గొప్ప పరిజ్ఞానం Great knowledge	నీతి Ethics	పైవేవీ కావు None of the above	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
313	POETIC BOOKS	3. ఉమ్మడి రాజ్యంలో ఏ పద్య పుస్తకము మినహాయించబడినది ?\nWhich poetry book was excluded in the commonwealth?	ప్రసంగి Ecclesiastes	కీర్తనలు Psalms	యోబు Job	పరమగీతములు. Song of Solomon	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
314	POETIC BOOKS	4. జ్ఞాన సాహిత్యం అని వేటిని పిలుస్తారు ?\nWhat is called knowledge literature?	యోబు Job	సామెతలు Proverbs	ప్రసంగి Ecclesiastes	పైవన్నీ All of the above	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
315	POETIC BOOKS	5. యోబు గ్రంథంలో మొత్తం ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Job?	40	41	42	43	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
316	POETIC BOOKS	6. ఈ క్రింది వారిలో ఏ వ్యక్తి స్నేహితుడు కాని వారు ?\nWhich of the following is not a friend of the person?	ఎలీఫజు Eliphaz	ఏలీహు Elihu	బిల్దదు Bildad	జోఫరు Joffre	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
317	POETIC BOOKS	7. దేవుడు సరియ యున్నాడు మరియు నేను తప్పుగా ఉన్నాను అన్నది ఎవరు ?\nWho is to say that God is right and I am wrong?	యోబు Job	ఎలీఫజు Eliphaz	జాఫరు Jafar	ఎలీహు Elihu	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
318	POETIC BOOKS	8. యోబును అతని స్నేహితులు ఎన్నిసార్లు ప్రశ్నలతో సంభాషించారు ?\nHow many times did Job and his friends confront him with questions?	1	2	3	4	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
319	POETIC BOOKS	9. వివాదపు పుత్రుడు అని ఎవరిని అంటారు ?\nWho is called the son of contention?	ఎలీఫజు Eliphaz	బిల్దదు Bildad	ఎలీహు Elihu	జోఫరు Jofar	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
320	POETIC BOOKS	10. యోబును అహేతుకమైన నైతిక దృక్పదములో విమర్శించిన వారు ఎవరు ?\nWho criticized Job from an irrational moral standpoint?	ఎలీఫజు Eliphaz	ఎలీహు Elihu	జోఫరు Jofar	బిల్దదు Bildad	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
321	POETIC BOOKS	11. దేవుడు మంచివాడు ఆయన ఎప్పుడు మంచే చేస్తాడు అన్నది ఎవరు ?\nWho says that God is good and when does He do good?	ఎలీహు Elihu	యోబు Job	ఎలిఫజ్ Eliphaz	జోఫరు Jofar	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
322	POETIC BOOKS	12. జీవితంలో జరిగేవన్నీ ఎందుకు జరుగుతున్నాయి అనే దానికి సమాధానం చెప్పాల్సిన బాధ్యత దేవునికి లేదు అన్నది ఎవరు ?\nWho says God doesn't have the responsibility to answer why everything in life happens?	ఎలీహు Elihu	యోబు Job	ఎలీఫజు Eliphaz	దేవుడు God	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
323	POETIC BOOKS	13. యోబు గ్రంథంలో ఎన్ని అధ్యాయాలలో దేవుని కృప స్పష్టంగా కనబడుతోంది ?\nIn how many chapters in the book of Job is God's grace clearly seen?	40	41	42	43	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
324	POETIC BOOKS	14. సర్వశక్తిమంతుడు అనగా ?\nWhat does Almighty mean?	ఎల్ ఎలోహీం El Elohim	ఎల్ షడ్డాయి El Shaddai	ఎల్ రోహి El Rohi	ఏలి ఏలి Eli Eli	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
325	POETIC BOOKS	15. తాత్విక మరియు దైవశాస్త్ర దృక్పదములో మాట్లాడింది ఎవరు ?\nWho spoke from a philosophical and theological perspective?	ఎలిఫజ్ Eliphaz	ఎలీహు Elihu	జోఫరు Jofar	యోబు Job	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
326	POETIC BOOKS	16. కీర్తనల పుస్తకమును ఎన్ని విభాగాలుగా చూడవచ్చు ?\nHow many sections can the book of Psalms be divided into?	150	120	10	5	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
327	POETIC BOOKS	17. కీర్తనలు రెండవ విభాగంలో ఎన్ని కీర్తనలు ఉన్నాయి\nHow many psalms are there in the second section of the Psalms?	30	31	32	33	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
328	POETIC BOOKS	18. ఆయన పరిశుద్ధ మందిరంలో దేవుని ఆరాధించుట ఎన్ని కీర్తనలు తెలియజేస్తూ ఉన్నాయి ?\nHow many psalms describe worshiping God in His holy temple?	41	31	17	44	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
329	POETIC BOOKS	19. సాంప్రదాయం ప్రకారం కీర్తనల పుస్తకాలు పంచ గ్రంథాలలో ఐదు పుస్తకాలకు అనుగుణంగా ఉండునట్లు రూపొందించబడినవి. ఏ వ్యాఖ్యానము ద్వారా ?\nTraditionally, the books of hymns were arranged to correspond to five books of the Pancha Granth. By what commentary?	గ్రీక్ వ్యాఖ్యానము Greek Commentary	హెబ్రీ వ్యాఖ్యానము Hebrew Commentary	లాటిన్ వ్యాఖ్యానము Latin Commentary	కేథలిక్ వ్యాఖ్యానం Catholic Commentary	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
330	POETIC BOOKS	20. ఎన్ని కీర్తనలు దైవ ప్రేరణతో వ్రాసినవి కావు ?\nHow many hymns were not written by divine inspiration?	13	14	15	16	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
331	POETIC BOOKS	21. దావీదు జీవితానికి చెందిన చరిత్రత్మక ఘట్టాలకు సంబంధించినవి కీర్తనలు ఎన్ని విభాగంలోనికి వస్తాయి ?\nHow many categories of psalms do the psalms fall into, relating to historical events in David's life?	2	3	4	5	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
332	POETIC BOOKS	22. దావీదు సొలోమోను పరిపాలన కాలంలో రాయబడిన కీర్తనలు సుమారు ఎన్ని వేల సంవత్సరాల వరకు కొనసాగించబడినవి?\nThe Psalms written during the reigns of David and Solomon were continued for approximately how many thousand years?	1000	2000	3000	4000	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
333	POETIC BOOKS	23. కోరాహు కుమారులు ఎన్ని కీర్తనలు రాశారు ?\nHow many psalms did the sons of Korah write?	17	15	12	10	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
334	POETIC BOOKS	24. ఆసాపు రాసిన కీర్తనలు కాకుండా మిగిలిన కీర్తనలు ఎన్ని ?\nHow many other psalms are there besides the ones written by Asaph?	12	73	138	150	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
335	POETIC BOOKS	25. కొత్త నిబంధనలో ప్రస్తావించబడిన వాక్యాలు పాత నిబంధనలో ఎన్ని కనబడతాయి ?\nHow many of the phrases mentioned in the New Testament appear in the Old Testament?	120	150	300	360	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
336	POETIC BOOKS	26. మెస్సీయ్య కీర్తనలకు ఏ కీర్తన ఉదాహరణ ?\nWhich psalm is an example of Messianic psalms?	22	34	100	121	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
337	POETIC BOOKS	27. స్తుతించుట అనగా ?\nWhat does it mean to praise?	ఘనపరచుట Solidification	మాట్లాడుట Speaking	చెప్పుట Saying	పైవన్నీ All of the above	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
338	POETIC BOOKS	28. కీర్తనలు మొదటి భాగము సృష్టికర్తగా దేవుని ఆరాధించుట ఏ పుస్తకమునకు సాదృశ్యము ?\nThe first part of Psalms, worshipping God as the Creator, is analogous to which book?	ఆదికాండము Genesis	నిర్గమకాండము Exodus	లీవియాకాండము Leviticus	సంఖ్యాకాండము Numbers	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
339	POETIC BOOKS	29. కీర్తనలు రెండవ విభాగము విమోచకునిగా దేవుని ఆరాధించుట ఉదాహరణకు ఏ కీర్తన ?\nPsalms, Part Two, Worshiping God as a Redeemer. Which psalm is an example?	33	66	88	99	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
340	POETIC BOOKS	30. విభజించబడిన కీర్తనల చివరి చరణంలో ఏ ప్రాముఖ్యమైన పదముతో ముగింపు జరుగుతా ఉంది ?\nWhat important word does the last stanza of the divided hymns conclude with?	ప్రార్థించమని To pray	ప్రకటించమని To announce	స్తుతించమని To praise	పైవన్నీ All of the above	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
341	POETIC BOOKS	31. సామెతల గ్రంథంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Proverbs?	30	31	32	33	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
342	POETIC BOOKS	32. జ్ఞానముగా జీవించుటకు దైవిక సలహాగా ఏ పుస్తకము ఉపయోగపడతా ఉంది ?\nWhat book is useful as divine advice for living wisely?	యోబు గ్రంథం The Book of Job	కీర్తనల గ్రంథం Book of Psalms	సామెతలు Proverbs	పరమగీతములు Song of Solomon	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
343	POETIC BOOKS	33. సామెతలు ఉద్దేశమును మరియు విషయంలో గ్రహించుటకు ఎందుకు ఉపయోగపడతాయి ?\nWhy are proverbs useful for understanding meaning and context?	పరిజ్ఞానం కొరకు For knowledge	క్రమశిక్షణ కొరకు For discipline	జ్ఞానం కొరకు For knowledge	పైవన్నీ All of the above	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
344	POETIC BOOKS	34. జ్ఞానవంతులు అనగా ఎవరు ?\nWho are the wise?	నీతిమంతులు The righteous	యదార్ధవంతులు Real people	పరిశుద్ధులు Saints	విశ్వాసులు Believers	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
345	POETIC BOOKS	35. మూర్ఖులు అనగా ఎవరు ?\nWho are the fools?	అవినీతిపరులు Corrupt people	అవిశ్వాసులు Unbelievers	దుష్టులు Evil people	పనిచేయని వారు Those who are unemployed	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
346	POETIC BOOKS	36. ఔనత్యపు లక్షణాలు గలవారు ఎవరు ?\nWho are the people with noble qualities?	స్త్రీలు Women	పురుషులు Men	దేవదూతలు Angels	పైవన్నీ All of the above	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
347	POETIC BOOKS	37. యెహోవాయందు భయభక్తులు కలిగియుండుట ఎందుకు మూలము ?\nWhy is it important to have the fear of Jehovah?	జ్ఞానమునకు To knowledge	తెలివికి To wisdom	యదార్ధవంతన Authenticity	పరిశుద్ధతకు For purity	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
348	POETIC BOOKS	38. దేవుడు జీవిత పరమార్ధం యొక్క మూలము అని ఏ గ్రంథం సెలవిస్తుంది ?\nWhich scripture says that God is the source of the ultimate meaning of life?	సామెతలు Proverbs	ప్రసంగి Ecclesiastes	పరమగీతములు Song of Solomon	కీర్తనలు Psalms	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
349	POETIC BOOKS	39. పరమగీతముల గ్రంథంలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Param Geetam?	8	10	12	30	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
350	POETIC BOOKS	40. సమస్తము వ్యర్థము అని ఏ గ్రంథం సెలవిస్తోది ?\nWhich book says that all is vanity?	కీర్తనలు Psalms	సామెతలు Proverbs	ప్రసంగి Ecclesiastes	పైవన్నీ All of the above	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
351	POETIC BOOKS	41. ప్రసంగి గ్రంధలో ఎన్ని అధ్యాయాలు ఉన్నాయి ?\nHow many chapters are there in the book of Ecclesiastes?	10	11	12	13	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
352	POETIC BOOKS	42. ప్రసంగి గ్రంథమును ఎన్ని విభాగాలుగా విభజించారు ?\nHow many sections is the book of Ecclesiastes divided into?	2	3	4	5	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
353	POETIC BOOKS	43. జీవితము మరలా మరలా జరిగే వాటి యొక్క అంతులేనిది ఏమిటి ?\nWhat is the endless repetition of life?	సమస్యలు Problems	కష్టాలు Difficulties	సంతోషాలు Joys	చక్రము లాంటిది Like a wheel	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
354	POETIC BOOKS	44. జీవితములో దేని విషయములో నేను అర్థం చూడలేదు ?\nWhat in life do I not understand?	సంతోషములో In happiness	పనిలో At work	సంపదలో In wealth	పైవన్నీ All of the above	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
355	POETIC BOOKS	45. నేను తెలుసుకున్న అర్థము దేవునికి భయపడడం మరియు వీటిని గైకొనడము ?\nWhat do I understand by fearing God and keeping these?	మేలులను Good things	భక్తి కలిగి ఉండడం To be devoted	ఆజ్ఞలను Commandments	దర్శనాలను Visions	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
399	SYNOPTIC GOSPELS AND JOHN	29. యేసుక్రీస్తు చెప్పిన ఉపమానములన్నీ కూడా ఎన్ని?\nHow many parables did Jesus Christ tell?	32	33	34	35	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
356	POETIC BOOKS	46. జీవిత ఉద్దేశం మరియు అర్థం కొరకు ఎవరు వెతుకుతారు ?\nWho searches for the purpose and meaning of life?	జ్ఞానవంతులు Wise people	తెలివైన వారు The wise ones	నీతిమంతులు The righteous	పైవేవీ కావు None of the above	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
357	POETIC BOOKS	47. వివాహంలో బైబిల్ పరమైన ప్రేమ యొక్క సౌందర్యము ఏ పుస్తకమునకు సాదృశ్యము ?\nThe beauty of biblical love in marriage is analogous to which book?	సామెతలు Proverbs	ప్రసంగి Ecclesiastes	కీర్తనలు Psalms	పరమగీతములు Song of Solomon	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
358	POETIC BOOKS	48. పరమగీతములు ఎన్ని విభాగాలుగా విభజించబడ్డాయి ?\nHow many sections are the Param Geetas divided into?	2	4	6	8	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
359	POETIC BOOKS	49. స్త్రీ పురుషులకు దేవుడు ఇచ్న బహుమానం ఏమిటి ?\nWhat is God's gift to men and women?	సంపద Wealth	సంతానము Child	వివాహము Marriage	ప్రేమ Love	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
360	POETIC BOOKS	50. ఒకరిలో ఒకరు ఆనందించడానికి వ్యక్త పరిచే ప్రేమ ఏమిటి ?\nWhat is the love that is expressed to enjoy each other?	శరీర ప్రేమ Body love	ఆధ్యాత్మిక ప్రేమ Spiritual love	లైంగిక ప్రేమ Sexual love	అర్థం చేసుకునే ప్రేమ Love that understands	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
361	POETIC BOOKS	51. వివాహం ద్వారా దేవుడిచ్చిన లైంగిక అనుభవమును ఏ విధంగా అనుభవించవచ్చు ?\nHow can we experience the sexual experience God gave us through marriage?	ఆనందంగా Happy	జ్ఞానయుక్తంగా Wisely	ఆధ్యాత్మికంగా Spiritually	పైవన్నీ All of the above	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
362	POETIC BOOKS	52. ఒకరి ఎడల మరియొకరు ఏమి కలిగి ఉండాలి వివాహ విషయంలో ?\nWhat should one have for the other in marriage?	ప్రేమ Love	నమ్మకము Trust	జ్ఞానము Knowledge	సంతానము Child	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
363	POETIC BOOKS	53. వివాహంలోని బంధమునకు గందరగోళం రావడానికి కారణం ?\nWhat is the reason for confusion in the marriage relationship?	సంపద Wealth	అజ్ఞానము Ignorance	అనుమానము Doubt	అవిధేయత Disobedience	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
364	POETIC BOOKS	54. ఒకరి ఎడల మరియొక్కరు ఏమి స్థిర పరచుకోవాలి?\nWhat should we establish for each other?	ఆస్తిని Property	జ్ఞానమును Knowledge	నీతిని Ethics	నిబద్ధతను Commitment	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
365	POETIC BOOKS	55. ఎన్నో కీర్తన మోషే వ్రాశాడు ?\nHow many psalms did Moses write?	90	91	92	93	A	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
366	POETIC BOOKS	56. హేమాను ఏ కీర్తన వ్రాశాడు ?\nWhich hymn was written by Heman?	80	82	84	88	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
367	POETIC BOOKS	57. ఏతాను ఏ కీర్తన రాశాడు ?\nWhich psalm did Ethan write?	87	88	89	85	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
368	POETIC BOOKS	58. దేవా ప్రజలకు న్యాయం చేయాలి అనుకుంటున్నాను అన్నది ఎవరు ?\nWho said that God wants justice for the people?	దావీదు David	సొలోమోను Solomon	ఆసాపు Asaph	మోషే Moses	B	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
369	POETIC BOOKS	59. ఏ తెగులు రానీయకుండా చేయువాడు అని ఏ కీర్తనకారుడు అన్నాడు ?\nWhich psalmist said that he prevents any plague from coming?	దావీదు David	కోరహు కుమారులు The sons of Korah	ఆసాపు Asaph	తెలియని కీర్తనకారుడు Unknown psalmist	D	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
370	POETIC BOOKS	60. దేవుడు ఎవరు ఆయన ఏం చేశాడు అనే వాటికి సరియైన ప్రతిస్పందన ఏమిటి ?\nWhat is the right response to questions about who God is and what He has done?	సర్వశక్తిమంతుడు Almighty	దేవుడు మంచివాడు God is good.	స్తుతి Praise	ప్రార్థన Prayer	C	1	t	2026-12-04 18:24:18.198084	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
371	SYNOPTIC GOSPELS AND JOHN	1. క్రొత్త నిబంధన 27 పుస్తకాలు ఎంతమంది చేత రచించబడ్డాయి.\nHow many people wrote the 27 books of the New Testament?	6	7	8	9	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
372	SYNOPTIC GOSPELS AND JOHN	2. కొత్త నిబంధన 27 పుస్తకాలను దైవవేశం చేత రచించబడ్డాయని ఎప్పుడు గుర్తించారు.\nWhen recognized that the 27 books of the New Testament were written by inspiration?	394	395	396	397	D	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
373	SYNOPTIC GOSPELS AND JOHN	3. క్రొత్త నిబంధన అంతటిలోను ఎన్ని అధ్యాయాలు ఉన్నాయి?\nHow many chapters are there in the entire New Testament?	260	270	280	290	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
374	SYNOPTIC GOSPELS AND JOHN	4. క్రీస్తుపూర్వం 331-143 Bc ఎవరి పరిపాలన జరిగింది?\nWho ruled from 331-143 BC?	బబులోను Babylon	గ్రీకులు Greeks	రోమ్ Rome	పైవేవీ కావు None of the above	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
375	SYNOPTIC GOSPELS AND JOHN	5. క్రీస్తు పుట్టుక ఏ కాలంలో జరిగింది?\nIn what period did the birth of Christ take place?	4BC	3BC	2BC	1BC	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
376	SYNOPTIC GOSPELS AND JOHN	6. వైద్యుడైన లూకా ఏ పట్టణానికి చెందినవాడు ?\nWhich city did the physician Luke belong to?	ఎఫిషియన్స్ Ephesians	యెరూషలేము Jerusalem	సమరయ Samaria	క్రైతు Cretu	D	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
377	SYNOPTIC GOSPELS AND JOHN	7. ఎన్ని క్రొత్త నిబంధన రాతప్రతులు భద్రపరచబడియున్నవి ?\nHow many New Testament manuscripts have been preserved?	5000	6000	7000	8000	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
400	SYNOPTIC GOSPELS AND JOHN	30. మరియమ్మ భర్త యోసెఫ్ తండ్రి ఎవరు?\nWho was the father of Joseph, the husband of Mary?	Jacob జేకబ్	Heli హెలి	David డేవిడ్	Abraham అబ్రహం	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
378	SYNOPTIC GOSPELS AND JOHN	8. 3వ శతాబ్దంలో లాటిన్ భాషలోకి తర్జుమా ఎవరు చేశారు?\nWho translated it into Latin in the 3rd century?	సెప్టువజెంట్ Septuagint	జేమ్స్ James	జెరోము Jerome	రోమన్స్ Romans	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
379	SYNOPTIC GOSPELS AND JOHN	9. పరిసయ్యలు, సద్దుకయ్యలు ఏ పరిపాలన కాలంలో వచ్చారు?\nDuring what reign did the Pharisees and Sadducees come?	రోమ్ Rome	బబులోను Babylon	హస్మోనియన్ Hasmonean	గ్రీకు Greek	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
380	SYNOPTIC GOSPELS AND JOHN	10. సువార్త పుస్తకాల చరిత్ర యొక్క కాలమానములు ఎన్ని సంవత్సరాలు?\nHow many years does the history of the Gospels span?	36	37	8	39	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
381	SYNOPTIC GOSPELS AND JOHN	11. రాయబడిన కాలక్రమాన్ని బట్టి క్రొత్తనిబంధనలో ఏ పుస్తకం మొదటిది?\nWhich book is the first in the New Testament in chronological order?	మార్కు సువార్త Gospel of Mark	యోహాను సువార్త Gospel of John	గలతీయులపత్రిక Galatians	యాకోబు పత్రిక The Book of James	D	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
382	SYNOPTIC GOSPELS AND JOHN	12. పాత నిబంధన ప్రవచనాలు మత్తయి సువార్తలో ఎన్ని చెప్పబడ్డాయి?\nHow many Old Testament prophecies are mentioned in the Gospel of Matthew?	46	47	48	49	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
383	SYNOPTIC GOSPELS AND JOHN	13. మార్క్ సువార్త ఎవరికి రాయబడింది?\nTo whom was the Gospel of Mark written?	రోమీయులకు To the Romans	గ్రీకులకు To the Greeks	యూదులకు To the Jews	సమరైయులకు To the Samaritans	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
384	SYNOPTIC GOSPELS AND JOHN	14. యోహాను సువార్తలో యేసుక్రీస్తు యొక్క చిత్రం ఏమిటి ?\nWhat is the image of Jesus Christ in the Gospel of John?	పరిచారకుడు Servant	రాజుగా As a king	మనుష్యకుమారునిగా As the Son of Man	దైవత్వం Divinity	D	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
385	SYNOPTIC GOSPELS AND JOHN	15. లూకా సువార్త యొక్క ముఖ్య పదం ఏమిటి ?\nWhat is the key word of the Gospel of Luke?	పరిచారకుడు Servant	రాజుగా As a king	మనుష్యకుమారుడు Son of Man	దైవత్వం Divinity	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
386	SYNOPTIC GOSPELS AND JOHN	16. మత్తయి సువార్తలో యేసుక్రీస్తు చేసిన ప్రధానమైన ప్రసంగాలు ఎన్ని?\nHow many major sermons did Jesus Christ deliver in the Gospel of Matthew?	5	6	7	8	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
387	SYNOPTIC GOSPELS AND JOHN	17. ఏసుక్రీస్తు యొక్క కార్యక్రమము ను తెలిపే అధ్యాయం ఏమిటి?\nWhat is the chapter that describes the ministry of Jesus Christ?	మత్తయి 4-11	మత్తయి 5-12	మత్తయి 6-13	మత్తయి 7-14	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
388	SYNOPTIC GOSPELS AND JOHN	18. క్రీస్తు విజయం గురించి తెలిపే అధ్యాయం ఏమిటి ?\nWhat is the chapter that tells about the victory of Christ?	మార్క్ 14	మార్క్ 15	మార్క్ 16	మార్క్ 13	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
389	SYNOPTIC GOSPELS AND JOHN	19. మెస్సయ్యగా పరిచర్య గురించి తెలిపే అధ్యాయం ఏమిటి?\nWhat chapter describes the ministry of the Messiah?	లూకా 4-9	లూకా 4-10	లూకా 4-11	లూకా 4-12	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
390	SYNOPTIC GOSPELS AND JOHN	20. యేసుప్రభు వ్యక్తిగత పరిచర్య గురించి తెలిపే అధ్యాయాలు ఏమిటి?\nWhat are the chapters that tell about the personal ministry of Jesus?	యోహాను 3-5 John 3-5	యోహాను 3-6 John 3-6	యోహాను 13-17 John 13-17	యోహాను 13-18 John 13-18	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
391	SYNOPTIC GOSPELS AND JOHN	21. పునరుత్థానము మరియు జీవం నేనే అనే రిఫరెన్స్ను గుర్తించండి ?\nIdentify the reference to I am the resurrection and the life?	యోహాను 11:22 John 11:22	యోహాను 11:23 John 11:23	యోహాను 11:24 John 11:24	యోహాను 11:25 John 11:25	D	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
392	SYNOPTIC GOSPELS AND JOHN	22. ఒక్కడు తప్ప శిష్యులందరూ ఏ ప్రాంతానికి సంబంధించిన వారు?\nAll but one of the disciples belonged to which region?	యూదయ Judea	గలిలయ ప్రాంతం Galilee region	సమరయ Samaria	యెరికో Jericho	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
393	SYNOPTIC GOSPELS AND JOHN	23. యూదుల సాంప్రదాయంలో “రబ్బి” అంటే అర్థం ఏమిటి?\nWhat does “Rabbi” mean in Jewish tradition?	ప్రవక్త Prophet	యాజకుడు Priest	గురువు లేదా బోధకుడు Teacher or instructor	దేవుడు God	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
394	SYNOPTIC GOSPELS AND JOHN	24. యేసుక్రీస్తు శిష్యులలో ఎక్కువ చదువుకున్న వారు ఎవరు?\nWho was the most educated of the disciples of Jesus Christ?	యోహాను John	ఇస్కారియోతు యూదా Judas Iscariot	యాకోబు Jacob	ఆంధ్రయ్య Andhraiah	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
395	SYNOPTIC GOSPELS AND JOHN	25. ఆదిమా సంఘ చరిత్ర యొక్క కాలమానములు ఎన్ని సంవత్సరాలు?\nHow many years does the history of the early church span?	34	35	36	37	D	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
396	SYNOPTIC GOSPELS AND JOHN	26. యేసుక్రీస్తుకు చేయబడిన విచారణలు ఎన్ని?\nHow many trials were carried out on Jesus Christ?	5	6	7	8	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
397	SYNOPTIC GOSPELS AND JOHN	27. యేసుక్రీస్తు పరిచర్యకు ముఖ్య పట్టణం ఏమిటి?\nWhat was the main city of Jesus Christ's ministry?	నజరేతు Nazareth	కపెర్నాహూము Capernaum	బేతేలు Bethel	సమరయ Samaria	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
398	SYNOPTIC GOSPELS AND JOHN	28. యేసుక్రీస్తు చేసిన అద్భుతములు అధికారంగా ఎన్ని లెక్కించబడ్డాయి?\nHow many miracles of Jesus Christ are counted as authoritative?	30	31	32	33	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
401	SYNOPTIC GOSPELS AND JOHN	31. యేసు ఎక్కడ జన్మించాడు?\nWhere was Jesus born?	Jerusalem జెరూసలేం	Nazareth నజరేత్	Bethlehem బెత్లెహెం	Galilee గలిలీ	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
402	SYNOPTIC GOSPELS AND JOHN	32. యేసు పుట్టిన తర్వాత తూర్పు నుండి ఆయనను ఎవరు సందర్శించారు?\nWho visited Jesus after His birth from the East?	Shepherds గొర్రెల కాపరులు	Wise Men జ్ఞానులు	Priests పూజారులు	Soldiers సైనికులు	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
403	SYNOPTIC GOSPELS AND JOHN	33. యేసుకు బాప్తిస్మం ఇచ్చింది ఎవరు?\nWho baptized Jesus?	Peter పేతురు	John the Baptist బాప్తిస్మమిచ్చు యోహాను	Andrew ఆంధ్రయా	James యాకోబు	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
404	SYNOPTIC GOSPELS AND JOHN	34. యేసు ఎంతమంది శిష్యులను ఎంచుకున్నాడు?\nHow many disciples did Jesus choose?	7	10	12	70	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
405	SYNOPTIC GOSPELS AND JOHN	35. యేసుకు ద్రోహం చేసింది ఎవరు?\nWho betrayed Jesus?	Peter పేతురు	Judas Iscariot యూదా ఇస్కారియోతు	John యోహాను	Matthew మత్తయి	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
406	SYNOPTIC GOSPELS AND JOHN	36. యేసును మూడుసార్లు ఎవరు తిరస్కరించారు?\nWho denied Jesus three times?	Peter పేతురు	Thomas తోమా	James యాకోబు	Andrew ఆంధ్రయా	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
407	SYNOPTIC GOSPELS AND JOHN	37. యేసును చూడటానికి మేడిచెట్టు ఎవరు ఎక్కారు?\nWho climbed a sycamore tree to see Jesus?	Matthew మత్తయి	Zacchaeus జక్కయ్య	Bartimaeus బర్తులోమయ్య	Nicodemus నికోడెమస్	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
408	SYNOPTIC GOSPELS AND JOHN	38. యేసు అన్నిటికన్నా గొప్ప ఆజ్ఞ ఏది అని చెప్పారు?\nWhat did Jesus say was the greatest commandment?	Love your neighbour మీ పొరుగువారిని ప్రేమించండి	Love God with all your heart మీ పూర్ణ హృదయంతో దేవుణ్ణి ప్రేమించండి	Keep the Sabbath విశ్రాంతి దినమును ఆచరించుము	Give offerings కానుకలు ఇవ్వండి	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
409	SYNOPTIC GOSPELS AND JOHN	39. యేసు సిలువను మోయడానికి ఎవరు సహాయం చేశారు?\nWho helped Jesus carry the cross?	Simon of Cyrene సైరీన్‌కు చెందిన సైమన్	Peter పేతురు	John యోహాను	Andrew ఆంధ్రయా	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
410	SYNOPTIC GOSPELS AND JOHN	40. యేసు దేవుని కుమారుడని ఒప్పుకున్న ఆ రోమా శతాధిపతి ఎవరు?\nWho was the Roman centurion who confessed Jesus as the Son of God?	The centurion at the cross శిలువ వద్ద శతాధిపతి	Cornelius కార్నెలియస్	Pilate పైలేట్	Herod హేరోదు	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
411	SYNOPTIC GOSPELS AND JOHN	41. రూపాంతర పర్వతం మీద మోషేతో పాటు యేసును ఎవరు సందర్శించారు?\nWho visited Jesus along with Moses on the Mount of Transfiguration?	Abraham అబ్రహం	Elijah ఏలీయా	David డేవిడ్	Isaiah యెషయా	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
412	SYNOPTIC GOSPELS AND JOHN	42. మార్తా సోదరి ఎవరు?\nWho was the sister of Martha?	Mary మరియమ్మ	Elizabeth ఎలిజబెత్	Salome సలోమీ	Joanna యోనా	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
413	SYNOPTIC GOSPELS AND JOHN	43. యేసు ఒకే సంఘటనలో ఎంత మంది కుష్ఠరోగులను స్వస్థపరిచాడు?\nHow many lepers did Jesus heal in one incident?	5	7	10	12	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
414	SYNOPTIC GOSPELS AND JOHN	44. ఎంతమంది కుష్ఠరోగులు యేసుకు కృతజ్ఞతలు చెప్పడానికి తిరిగి వచ్చారు?\nHow many lepers returned to thank Jesus?	1	2	5	10	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
415	SYNOPTIC GOSPELS AND JOHN	45. యేసును అతని ముందుకు తీసుకువచ్చినప్పుడు గవర్నర్ ఎవరు?\nWho was the governor when Jesus was brought before him?	Herod హేరోదు	Pontius Pilate పోంటియస్ పిలాతు	Felix ఫెలిక్స్	Festus ఫెస్టస్	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
416	SYNOPTIC GOSPELS AND JOHN	46. యోహాను సువార్త ప్రకారం ఆరంభంలో ఏముండేది?\nWhat was in the beginning according to John's Gospel?	Light కాంతి	The Word పదం	The Church చర్చి	The Law చట్టం	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
417	SYNOPTIC GOSPELS AND JOHN	47. "ఇదిగో దేవుని గొర్రెపిల్ల" అని ఎవరు అన్నారు?\nWho said, "Behold the Lamb of God"?	Peter పేతురు	John the Baptist బాప్తిస్మమిచ్చు యోహాను	Andrew ఆంధ్రయా	Philip ఫిలిప్	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
418	SYNOPTIC GOSPELS AND JOHN	48. యోహాను సువార్తలో నమోదు చేయబడిన యేసు యొక్క మొదటి అద్భుతం ఏమిటి?\nWhat was the first miracle of Jesus recorded in John's Gospel?	Healing a blind man అంధుడిని స్వస్థపరచడం	Turning water into wine నీటిని వైన్‌గా మార్చడం	Raising Lazarus లాజరస్‌ను లేపడం	Feeding five thousand ఐదు వేల మందికి ఆహారం అందించడం	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
419	SYNOPTIC GOSPELS AND JOHN	49. యేసు తన మొట్టమొదటి సూచక క్రియను ఎక్కడ ప్రదర్శించారు?\nWhere did Jesus perform His first recorded sign?	Jerusalem జెరూసలేం	Cana of Galilee గలిలయలోని కానా	Bethlehem బెత్లెహెం	Nazareth నజరేత్	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
420	SYNOPTIC GOSPELS AND JOHN	50. రాత్రివేళ యేసు వద్దకు ఎవరు వచ్చారు?\nWho came to Jesus by night?	Nicodemus నికోడెమస్	Zacchaeus జక్కయ్య	Lazarus లాజరస్	Thomas థామస్	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
421	SYNOPTIC GOSPELS AND JOHN	51. దేవుని రాజ్యాన్ని చూడాలంటే ఒక వ్యక్తి ఎలా ఉండాలని యేసు చెప్పారు?\nWhat did Jesus say a person must be to see the Kingdom of God?	Rich రిచ్	Born again పునర్జన్మ	A priest ఒక పూజారి	A ruler ఒక పాలకుడు	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
422	SYNOPTIC GOSPELS AND JOHN	52. యాకోబు బావి దగ్గర యేసును కలిసిన స్త్రీ ఎవరు?\nWhich woman met Jesus at Jacob's well?	Mary మరియమ్మ	Martha మార్తా	Samaritan woman సమరయ స్త్రీ	Elizabeth ఎలిజబెత్	C	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
423	SYNOPTIC GOSPELS AND JOHN	53. యోహాను 6:35లో యేసు తనను తాను ఏమని పిలుచుకున్నాడు?\nWhat did Jesus call Himself in John 6:35?	The Good Shepherd మంచి కాపరి	The Bread of Life జీవపు రొట్టె	The True Vine నిజమైన తీగ	The Door తలుపు	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
424	SYNOPTIC GOSPELS AND JOHN	54. నాలుగు రోజుల తర్వాత మృతులలో నుండి ఎవరు తిరిగి బ్రతికారు?\nWho was raised from the dead after four days?	Jairus జైరస్	Lazarus లాజరస్	Bartimaeus బార్టిమేయస్	Stephen స్టీఫెన్	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
425	SYNOPTIC GOSPELS AND JOHN	55. "నా ప్రభువు, నా దేవుడు" అని ఎవరు అన్నారు?\nWho said, "My Lord and my God"?	Peter పేతురు	Thomas తోమా	John యోహాను	Matthew మత్తయి	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
426	SYNOPTIC GOSPELS AND JOHN	56. యేసును మూడుసార్లు ఎవరు తిరస్కరించారు?\nWho denied Jesus three times?	Judas యూదా	Peter పేతురు	Thomas తోమా	Philip ఫిలిప్	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
427	SYNOPTIC GOSPELS AND JOHN	57. యేసు తల్లితో పాటు ఆయన సిలువ దగ్గర ఎవరు నిలబడ్డారు?\nWho stood near the cross of Jesus with His mother?	Peter పేతురు	The disciple whom Jesus loved యేసు ప్రేమించిన శిష్యుడు	Thomas తోమా	Matthew మత్తయి	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
428	SYNOPTIC GOSPELS AND JOHN	58. యేసు పునరుత్థానం తర్వాత తోటలో ఆయనను మొదట గుర్తించింది ఎవరు?\nWho first recognized Jesus after His resurrection in the garden?	Mary Magdalene మేరీ మాగ్డలీన్	Martha మార్తా	Peter పేతురు	Thomas తోమా	A	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
429	SYNOPTIC GOSPELS AND JOHN	59. యేసు పునరుత్థానం తర్వాత వలలో ఎన్ని చేపలు పడ్డాయి?\nHow many fish were caught in the net after Jesus' resurrection?	120	153	100	fish 50	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
430	SYNOPTIC GOSPELS AND JOHN	60. యేసు పేతురును మూడుసార్లు ఏమి అడిగాడు?\nWhat did Jesus ask Peter three times?	Do you know me? మీకు నేను తెలుసా?	Do you love me? నువ్వు నన్ను ప్రేమిస్తున్నావా?	Will you follow me? మీరు నన్ను అనుసరిస్తారా?	Where are you going? మీరు ఎక్కడికి వెళ్తున్నారు?	B	1	t	2026-12-05 21:00:46.735504	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
\.


--
-- Data for Name: exam_schedules; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.exam_schedules (id, batch, subject, exam_date, is_enabled, enabled_by, updated_at, subject_key, course, updated_by, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
51	ALL	INDIAN CHRISTIAN THEOLOGY	2026-12-10	t	\N	2026-12-11 02:02:27.073407	MDIV_Y1_S1_3	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
52	ALL	ADV. CHRISTIAN EDUCATION	2026-12-11	t	\N	2026-12-11 02:37:49.985157	MDIV_Y2_S1_1	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
53	ALL	CHRISTIAN COUNSELING	2026-12-11	t	\N	2026-12-11 02:37:53.362014	MDIV_Y2_S1_5	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
54	ALL	POETIC BOOKS	2026-12-11	t	\N	2026-12-11 03:05:37.437397	BTC_POETIC_BOOKS	BTC	pramilaaztraining@gmail.com	\N	\N	\N
55	ALL	O.T SURVEY	2026-12-12	t	\N	2026-12-12 00:21:50.114296	DTH_Y1_S1_1	D.Th	cbc4abc@gmail.com	\N	\N	\N
56	ALL	HISTORICAL BOOKS	2026-12-12	t	\N	2026-12-12 00:22:19.412582	HISTORICAL BOOKS	BTC	cbc4abc@gmail.com	\N	\N	\N
57	ALL	POETIC BOOKS	2026-12-12	t	\N	2026-12-12 20:31:43.179083	POETIC BOOKS	BTC	cbc4abc@gmail.com	\N	\N	\N
58	ALL	PENTATEUCH	2026-12-14	t	\N	2026-12-14 10:39:50.46258	PENTATEUCH	BTC	pramilaaztraining@gmail.com	\N	\N	\N
59	ALL	ADVAN. O.T SURVEY	2026-12-23	t	\N	2026-12-18 01:56:59.405961	MDIV_Y1_S1_1	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
37	ALL	SYNOPTIC GOSPELS	2026-12-10	t	\N	2026-12-11 01:11:55.754732	BTC_SYNOPTIC_GOSPELS	BTC	Pramila Devacharana	\N	\N	\N
38	ALL	HISTORICAL BOOKS	2026-12-10	t	\N	2026-12-11 01:11:57.135942	BTC_HISTORICAL_BOOKS	BTC	Pramila Devacharana	\N	\N	\N
40	ALL	ACTS & LETTERS	2026-12-10	t	\N	2026-12-11 01:12:03.121058	BTC_ACTS_LETTERS	BTC	Pramila Devacharana	\N	\N	\N
42	BATCH 17	GENERAL EPISTLES	2026-12-10	t	\N	2026-12-11 01:28:45.463049	BTC_GENERAL_EPISTLES	BTC	pramilaaztraining@gmail.com	\N	\N	\N
43	BATCH 17	HOMILETICS	2026-12-10	t	\N	2026-12-11 01:28:46.728998	BTC_HOMILETICS	BTC	pramilaaztraining@gmail.com	\N	\N	\N
44	BATCH 17	REVELATION	2026-12-10	t	\N	2026-12-11 01:28:47.854316	BTC_REVELATION	BTC	pramilaaztraining@gmail.com	\N	\N	\N
45	ALL	MODERN CHURCH HISTORY	2026-12-10	t	\N	2026-12-11 02:01:27.115603	MDIV_Y2_S2_1	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
46	ALL	CHRISTIAN COUNSELING	2026-12-10	t	\N	2026-12-11 02:01:35.848145	MDIV_Y2_S1_5	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
47	ALL	CHILDREN & YOUTH MINISTRY	2026-12-10	t	\N	2026-12-11 02:01:38.136317	MDIV_Y2_S2_2	M.Th	pramilaaztraining@gmail.com	\N	\N	\N
36	ALL	PENTATEUCH	2026-12-10	t	\N	2026-12-11 02:01:50.867752	BTC_PENTATEUCH	BTC	pramilaaztraining@gmail.com	\N	\N	\N
48	ALL	BASIC SPIRITUALITY	2026-12-10	t	\N	2026-12-11 02:01:56.805162	DTH_Y1_S1_2	D.Th	pramilaaztraining@gmail.com	\N	\N	\N
41	ALL	O.T SURVEY	2026-12-10	f	\N	2026-12-11 02:01:58.444054	DTH_Y1_S1_1	D.Th	pramilaaztraining@gmail.com	\N	\N	\N
49	ALL	PASTORAL CARE & COUNSELING	2026-12-10	t	\N	2026-12-11 02:02:07.36089	DTH_Y2_S1_2	B.Th	pramilaaztraining@gmail.com	\N	\N	\N
39	ALL	LIFE OF CHRIST	2026-12-10	f	\N	2026-12-11 02:02:09.282776	DTH_Y2_S1_1	B.Th	pramilaaztraining@gmail.com	\N	\N	\N
50	ALL	ADVAN. O.T SURVEY	2026-12-10	t	\N	2026-12-11 02:02:20.360299	MDIV_Y1_S1_1	M.Min / M.Div	pramilaaztraining@gmail.com	\N	\N	\N
60	ALL	CHURCH PLANTING & MISSIONS	2026-12-22	t	\N	2026-12-22 14:31:10.338748	BTH_Y1_S1_5	B.Th	pramilaaztraining@gmail.com	\N	\N	\N
\.


--
-- Data for Name: exam_submissions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.exam_submissions (id, student_name, student_id, subject, exam_date, score, total_marks, answers_json, submitted_at, email, answers_breakdown, course, batch, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
\.


--
-- Data for Name: examination_scores; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.examination_scores (id, student_id, student_email, student_name, batch, course, scores, total_marks, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
\.


--
-- Data for Name: faculty_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.faculty_documents (id, title, description, course, batch, subject, whatsapp_group_link, original_filename, stored_filename, mime_type, file_size, uploaded_by_id, uploaded_by_name, emailed_count, last_emailed_at, created_at, year_semester, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
92	WhatsApp Image 2026-09-28 at 8.42.26 PM		D.Th	ALL	O.T Survey		WhatsApp Image 2026-09-28 at 8.42.26 PM.jpeg	1797619840312-470c138a57ff.jpeg	image/jpeg	362134	22	pramilaaztraining@gmail.com	0	\N	2026-12-19 00:20:40.332013	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
93	WhatsApp Image 2026-09-28 at 8.42.27 PM		D.Th	ALL	O.T Survey		WhatsApp Image 2026-09-28 at 8.42.27 PM.jpeg	1797619841708-2f2ca9f3e1e8.jpeg	image/jpeg	208479	22	pramilaaztraining@gmail.com	0	\N	2026-12-19 00:20:41.713196	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9	Test1		BTC	ALL	Test1-sub		WhatsApp Image 2026-10-13 at 9.59.53 AM.jpeg	1796436025832-e30c18abf66f.jpeg	image/jpeg	108820	4	cbc4abc@gmail.com	0	\N	2026-12-05 07:30:25.88175	First Year — First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
10	Test2		BTC	ALL	Test2-sub		Student_Stays_Summary.pdf	1796436040945-cfbbfbb24417.pdf	application/pdf	148066	4	cbc4abc@gmail.com	0	\N	2026-12-05 07:30:40.986275	First Year — First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
11	test3		B.Th	ALL	test3		Registered Students Directory.pdf	1796436193250-446b06e10e90.pdf	application/pdf	182020	4	cbc4abc@gmail.com	0	\N	2026-12-05 07:33:13.415325	First Year — First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
12	test4		M.Min / M.Div	ALL	test4		WhatsApp Image 2026-10-25 at 6.47.47 PM.jpeg	1796436294295-fa634ba76788.jpeg	image/jpeg	333749	4	cbc4abc@gmail.com	0	\N	2026-12-05 07:34:54.334493	First Year — First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
13	5555555555		BTC	ALL	555555555		M.DIV & M.Th - Master Score Sheet.pdf	1796453582093-d85b56206ac5.pdf	application/pdf	106759	4	cbc4abc@gmail.com	0	\N	2026-12-05 12:23:02.138606	General / All Semesters	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
14	M.DIV & M.Th - Master Score Sheet		D.Th & B.Th	ALL	O.T Survey		M.DIV & M.Th - Master Score Sheet.pdf	1796468051042-dab2570aeec3.pdf	application/pdf	106759	4	cbc4abc@gmail.com	0	\N	2026-12-05 16:24:11.114873	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
15	MEDIDI KRUPA SATYA JYOTHI		D.Th & B.Th	ALL	Basic Spirituality		MEDIDI KRUPA SATYA JYOTHI.jpeg	1796468076883-0e66b628bf32.jpeg	image/jpeg	137386	4	cbc4abc@gmail.com	0	\N	2026-12-05 16:24:36.900927	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
27	Student_Profile_51_Bro.-Suresh-Babu_Batch-8_BTC_2026-12-02		BTC	ALL	General Epistles		Student_Profile_51_Bro.-Suresh-Babu_Batch-8_BTC_2026-12-02.pdf	1796487669638-5d65f60150c6.pdf	application/pdf	1811922	4	cbc4abc@gmail.com	0	\N	2026-12-05 21:51:09.831101	Semester 3	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
40	Dialnet-ElEvangelioDeLaInfanciaSegunTomasUnTextoEscolarPar-10712006		M.DIV & M.Th	ALL	Advan. O.T Survey		Dialnet-ElEvangelioDeLaInfanciaSegunTomasUnTextoEscolarPar-10712006.pdf	1796928170048-f3a9efc8a5bb.pdf	application/pdf	910360	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:50.13965	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
41	The-Parables-of-Our-Lord-Jesus-Vol.-1-Rushmore-Telegu		M.DIV & M.Th	ALL	Advan. O.T Survey		The-Parables-of-Our-Lord-Jesus-Vol.-1-Rushmore-Telegu.pdf	1796928170384-aba892c16120.pdf	application/pdf	20799360	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:50.403243	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
42	WhatsApp Image 2026-09-28 at 7.21.15 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 7.21.15 PM.jpeg	1796928170419-40b4cd0859fe.jpeg	image/jpeg	400584	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:50.422292	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
43	WhatsApp Image 2026-09-28 at 8.14.27 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 8.14.27 PM.jpeg	1796928170966-b950f47bd79b.jpeg	image/jpeg	196236	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:50.969966	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
44	WhatsApp Image 2026-09-28 at 8.14.45 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 8.14.45 PM.jpeg	1796928171673-1373e565bef6.jpeg	image/jpeg	324583	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:51.677473	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
45	WhatsApp Image 2026-09-28 at 8.15.02 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 8.15.02 PM.jpeg	1796928171930-cc384de7aa74.jpeg	image/jpeg	325185	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:51.93366	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
46	WhatsApp Image 2026-09-28 at 8.41.41 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 8.41.41 PM.jpeg	1796928172039-d4c2252f5ada.jpeg	image/jpeg	319330	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:52.041965	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
47	WhatsApp Image 2026-09-28 at 8.42.26 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 8.42.26 PM.jpeg	1796928172188-c2d46422e600.jpeg	image/jpeg	362134	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:52.190173	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
48	WhatsApp Image 2026-09-28 at 8.42.27 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-28 at 8.42.27 PM.jpeg	1796928173282-10669e4be93a.jpeg	image/jpeg	208479	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:53.285615	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
49	WhatsApp Image 2026-09-29 at 8.29.53 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.53 PM.jpeg	1796928173428-20f759098917.jpeg	image/jpeg	301962	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:53.43146	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
50	WhatsApp Image 2026-09-29 at 8.29.54 PM (1)		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.54 PM (1).jpeg	1796928173660-062f1f422d87.jpeg	image/jpeg	300658	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:53.663749	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
51	WhatsApp Image 2026-09-29 at 8.29.54 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.54 PM.jpeg	1796928174793-37104594fd50.jpeg	image/jpeg	211314	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:54.795835	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
52	WhatsApp Image 2026-09-29 at 8.29.55 PM (1)		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.55 PM (1).jpeg	1796928174999-efe75613dbb7.jpeg	image/jpeg	348270	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.001392	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
53	WhatsApp Image 2026-09-29 at 8.29.55 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.55 PM.jpeg	1796928175174-dc4796b60a33.jpeg	image/jpeg	362134	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.17667	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
54	WhatsApp Image 2026-09-29 at 8.29.56 PM (1)		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.56 PM (1).jpeg	1796928175405-f6684053e12f.jpeg	image/jpeg	259598	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.408559	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
55	WhatsApp Image 2026-09-29 at 8.29.56 PM (2)		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.56 PM (2).jpeg	1796928175550-3e731546e66b.jpeg	image/jpeg	351955	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.553339	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
56	WhatsApp Image 2026-09-29 at 8.29.56 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.56 PM.jpeg	1796928175803-acb4712cc6d0.jpeg	image/jpeg	234965	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.805925	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
57	WhatsApp Image 2026-09-29 at 8.29.57 PM (1)		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.57 PM (1).jpeg	1796928175900-67f79c6a9dc2.jpeg	image/jpeg	257313	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.90423	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
58	WhatsApp Image 2026-09-29 at 8.29.57 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.57 PM.jpeg	1796928175995-76401cb89004.jpeg	image/jpeg	246372	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:55.997318	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
59	WhatsApp Image 2026-09-29 at 8.29.58 PM		M.DIV & M.Th	ALL	Advan. O.T Survey		WhatsApp Image 2026-09-29 at 8.29.58 PM.jpeg	1796928176759-05d323ee06a5.jpeg	image/jpeg	174494	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:56.763081	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
60	యేసు_క్రీస్తు_చేసిన_అద్భుతములు		M.DIV & M.Th	ALL	Advan. O.T Survey		à°¯à±à°¸à±_à°à±à°°à±à°¸à±à°¤à±_à°à±à°¸à°¿à°¨_à°à°¦à±à°­à±à°¤à°®à±à°²à±.pdf	1796928176893-f53c4395206b.pdf	application/pdf	1329897	22	pramilaaztraining@gmail.com	0	\N	2026-12-11 00:12:56.897247	First Year • First Semester	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
88	TheShofarIntheBible		BTC	ALL	Pentateuch		TheShofarIntheBible.jpeg	1797087969693-14503c7d32cc.jpeg	image/jpeg	214588	25	cbc4abc@gmail.com	0	\N	2026-12-12 20:36:09.696131	Core	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
89	WhatsApp Image 2026-09-21 at 7.03.20 PM		BTC	ALL	Pentateuch		WhatsApp Image 2026-09-21 at 7.03.20 PM.jpeg	1797087969913-66f591a15134.jpeg	image/jpeg	331838	25	cbc4abc@gmail.com	0	\N	2026-12-12 20:36:09.916671	Core	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
90	WhatsApp Image 2026-09-23 at 9.28.07 PM		BTC	ALL	Pentateuch		WhatsApp Image 2026-09-23 at 9.28.07 PM.jpeg	1797087970342-451d72d3950d.jpeg	image/jpeg	396540	25	cbc4abc@gmail.com	0	\N	2026-12-12 20:36:10.346551	Core	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
\.


--
-- Data for Name: login_otps; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.login_otps (email, otp, user_payload, attempts, expires_at, updated_at) FROM stdin;
\.


--
-- Data for Name: nt_books; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.nt_books (book_id, division_id, book_name, chapter_count, traditional_order) FROM stdin;
1	1	Matthew	28	1
2	1	Mark	16	2
3	1	Luke	24	3
4	1	John	21	4
5	2	Acts	28	5
6	3	Romans	16	6
7	3	1 Corinthians	16	7
8	3	2 Corinthians	13	8
9	3	Galatians	6	9
10	3	Ephesians	6	10
11	3	Philippians	4	11
12	3	Colossians	4	12
13	3	1 Thessalonians	5	13
14	3	2 Thessalonians	3	14
15	3	1 Timothy	6	15
16	3	2 Timothy	4	16
17	3	Titus	3	17
18	3	Philemon	1	18
19	4	Hebrews	13	19
20	4	James	5	20
21	4	1 Peter	5	21
22	4	2 Peter	3	22
23	4	1 John	5	23
24	4	2 John	1	24
25	4	3 John	1	25
26	4	Jude	1	26
27	5	Revelation	22	27
\.


--
-- Data for Name: nt_divisions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.nt_divisions (division_id, testament, division_name, division_code, sort_order) FROM stdin;
1	New Testament	Gospels	gospels	1
2	New Testament	Church History	acts	2
3	New Testament	Pauline Epistles	pauline	3
4	New Testament	General Epistles	general	4
5	New Testament	Prophetic	prophetic	5
\.


--
-- Data for Name: ot_books; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ot_books (book_id, division_id, book_name, chapter_count, traditional_order) FROM stdin;
1	1	Genesis	50	1
2	1	Exodus	40	2
3	1	Leviticus	27	3
4	1	Numbers	36	4
5	1	Deuteronomy	34	5
6	2	Joshua	24	6
7	2	Judges	21	7
8	2	Ruth	4	8
9	2	1 Samuel	31	9
10	2	2 Samuel	24	10
11	2	1 Kings	22	11
12	2	2 Kings	25	12
13	2	1 Chronicles	29	13
14	2	2 Chronicles	36	14
15	2	Ezra	10	15
16	2	Nehemiah	13	16
17	2	Esther	10	17
18	3	Job	42	18
19	3	Psalms	150	19
20	3	Proverbs	31	20
21	3	Ecclesiastes	12	21
22	3	Song of Solomon	8	22
23	4	Isaiah	66	23
24	4	Jeremiah	52	24
25	4	Lamentations	5	25
26	4	Ezekiel	48	26
27	4	Daniel	12	27
28	5	Hosea	14	28
29	5	Joel	3	29
30	5	Amos	9	30
31	5	Obadiah	1	31
32	5	Jonah	4	32
33	5	Micah	7	33
34	5	Nahum	3	34
35	5	Habakkuk	3	35
36	5	Zephaniah	3	36
37	5	Haggai	2	37
38	5	Zechariah	14	38
39	5	Malachi	4	39
\.


--
-- Data for Name: ot_divisions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ot_divisions (division_id, testament, division_name, division_code, sort_order) FROM stdin;
1	Old Testament	The Pentateuch (The Law)	pentateuch	1
2	Old Testament	Historical Books	history	2
3	Old Testament	Poetry and Wisdom Literature	wisdom	3
4	Old Testament	Major Prophets	major_prophets	4
5	Old Testament	Minor Prophets	minor_prophets	5
\.


--
-- Data for Name: password_reset_otps; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.password_reset_otps (email, otp, user_id, role, expires_at, updated_at) FROM stdin;
stephensureshbabu01@gmail.com	643125	55	student	1796919640407	2026-12-10 21:40:40.411759+05:30
\.


--
-- Data for Name: prayer_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prayer_requests (id, requester_name, contact_info, category, prayer_request, is_anonymous, status, recipient_email, submitted_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
1	te		healing	bbb	f	received	cbc4abc@gmail.com	2026-12-07 13:30:20.413064+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
2	mmmmmmm		healing	nnnnnnnnnn	f	received	cbc4abc@gmail.com	2026-12-07 13:30:54.603691+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
3	Believer		guidance	nnnnnnnn	f	received	cbc4abc@gmail.com	2026-12-08 21:22:47.043758+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
4	Anonymous		healing	www	t	received	cbc4abc@gmail.com	2026-12-09 01:48:17.986168+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
5	Anonymous		healing	sss	t	received	cbc4abc@gmail.com	2026-12-09 01:50:14.756522+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
6	Anonymous		ministry_studies	nnnnnnnnnn	t	received	cbc4abc@gmail.com	2026-12-09 01:54:50.62181+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
7	Anonymous		healing	eeeeeeeeeeee	t	received	cbc4abc@gmail.com	2026-12-09 23:45:17.447193+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
8	Anonymous		ministry_studies	eee	t	received	cbc4abc@gmail.com	2026-12-10 21:37:47.467435+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
9	Anonymous		healing	testing	t	received	cbc4abc@gmail.com	2026-12-16 20:49:34.030412+05:30	2026-12-22 01:18:46.718971+05:30	\N	\N	\N
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (id, name, can_browse_all, created_at) FROM stdin;
2	user	f	2026-12-20 22:06:39.226035+05:30
1	admin	t	2026-12-20 22:06:39.226035+05:30
3	moderator	t	2026-12-20 22:06:39.226035+05:30
6	faculty	t	2026-12-20 22:06:39.226035+05:30
7	student	f	2026-12-20 22:06:39.226035+05:30
4	anonymous	f	2026-12-20 22:06:39.226035+05:30
\.


--
-- Data for Name: semesters; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.semesters (id, semester_number, label, is_active, created_at) FROM stdin;
1	1	Semester 1	t	2026-12-22 18:28:40.307815+05:30
2	2	Semester 2	t	2026-12-22 18:28:40.307815+05:30
3	3	Semester 3	t	2026-12-22 18:28:40.307815+05:30
4	4	Semester 4	t	2026-12-22 18:28:40.307815+05:30
\.


--
-- Data for Name: student_addresses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_addresses (id, student_id, address_type, address_line, town, city, district, state, country, pin_code, created_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
7	5	permanent	ggggggg	eee--0000	ddd--ppp	ssss	Chandigarh	India	888888	2026-12-22 02:00:04.785411+05:30	2026-12-22 23:30:50.757401+05:30	\N	\N	\N
8	6	permanent	xxxxxxxxx	sssssssss	qqqqqq	wwwww	Andhra Pradesh	India	333333	2026-12-22 02:02:16.028728+05:30	2026-12-22 23:31:13.150677+05:30	\N	\N	\N
\.


--
-- Data for Name: student_devotions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_devotions (id, student_id, preaching, hosting, singing, attendance_score, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
5	6	t	t	t	0	2026-12-22 14:28:36.278503	22	\N	\N
7	5	f	f	t	0	2026-12-22 23:32:05.007567	22	\N	\N
\.


--
-- Data for Name: student_evaluation_proofs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_evaluation_proofs (id, student_id, subject_id, subject_key, proof_file_url, proof_files, created_at, storage_key, file_url, file_name, mime_type, size_bytes, uploaded_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
6	6	53	dth_y1_s1_1	\N	\N	2026-12-22 14:26:59.792574+05:30	evaluation-proofs/6/dth_y1_s1_1/2f01a193-994f-40f5-b6af-b46a78cf8dc2-GAC_Prayer_list.pdf	/uploads/evaluation-proofs/6/dth_y1_s1_1/2f01a193-994f-40f5-b6af-b46a78cf8dc2-GAC_Prayer_list.pdf	GAC Prayer list.pdf	application/pdf	185385	2026-12-22 14:26:59.792574+05:30	2026-12-22 14:26:59.792574+05:30	\N	\N	\N
7	6	58	dth_y1_s2_1	\N	\N	2026-12-22 14:27:09.842389+05:30	evaluation-proofs/6/dth_y1_s2_1/f482cd7a-de67-447c-b893-97f9a5323ae6-Student_Stays_Summary_-Final_Tentative.pdf	/uploads/evaluation-proofs/6/dth_y1_s2_1/f482cd7a-de67-447c-b893-97f9a5323ae6-Student_Stays_Summary_-Final_Tentative.pdf	Student_Stays_Summary -Final Tentative.pdf	application/pdf	95862	2026-12-22 14:27:09.842389+05:30	2026-12-22 14:27:09.842389+05:30	\N	\N	\N
8	6	14513	dth_y2_s2_20	\N	\N	2026-12-22 14:27:36.875148+05:30	evaluation-proofs/6/dth_y2_s2_20/664488ed-a9a1-4232-b575-68807919c214-GAC_Prayer_list.pdf	/uploads/evaluation-proofs/6/dth_y2_s2_20/664488ed-a9a1-4232-b575-68807919c214-GAC_Prayer_list.pdf	GAC Prayer list.pdf	application/pdf	185385	2026-12-22 14:27:36.875148+05:30	2026-12-22 14:27:36.875148+05:30	\N	\N	\N
9	5	9248	PENTATEUCH	\N	\N	2026-12-22 14:28:56.352924+05:30	evaluation-proofs/5/PENTATEUCH/82c87967-26a9-4b32-8cc7-fd4ad627d996-GAC_Prayer_list.pdf	/uploads/evaluation-proofs/5/PENTATEUCH/82c87967-26a9-4b32-8cc7-fd4ad627d996-GAC_Prayer_list.pdf	GAC Prayer list.pdf	application/pdf	185385	2026-12-22 14:28:56.352924+05:30	2026-12-22 14:28:56.352924+05:30	\N	\N	\N
10	5	9249	HISTORICAL BOOKS	\N	\N	2026-12-22 14:29:01.935417+05:30	evaluation-proofs/5/HISTORICAL_BOOKS/1fd77cf9-e906-4a8b-8da1-c94fed64cfb8-Student_Stays_Summary_-_Final_.pdf	/uploads/evaluation-proofs/5/HISTORICAL_BOOKS/1fd77cf9-e906-4a8b-8da1-c94fed64cfb8-Student_Stays_Summary_-_Final_.pdf	Student_Stays_Summary - Final .pdf	application/pdf	95862	2026-12-22 14:29:01.935417+05:30	2026-12-22 14:29:01.935417+05:30	\N	\N	\N
11	5	9257	HOMILETICS	\N	\N	2026-12-22 14:29:13.459672+05:30	evaluation-proofs/5/HOMILETICS/8fca3448-c001-437c-a64f-b1914e762907-Student_Stays_Summary_-Final_Tentative.pdf	/uploads/evaluation-proofs/5/HOMILETICS/8fca3448-c001-437c-a64f-b1914e762907-Student_Stays_Summary_-Final_Tentative.pdf	Student_Stays_Summary -Final Tentative.pdf	application/pdf	95862	2026-12-22 14:29:13.459672+05:30	2026-12-22 14:29:13.459672+05:30	\N	\N	\N
12	5	9252	POETIC BOOKS	\N	\N	2026-12-22 23:32:02.710388+05:30	evaluation-proofs/5/POETIC_BOOKS/32ecccb4-bb4e-41bb-b8c3-af85b4073235-GAC_Prayer_list.pdf	/uploads/evaluation-proofs/5/POETIC_BOOKS/32ecccb4-bb4e-41bb-b8c3-af85b4073235-GAC_Prayer_list.pdf	GAC Prayer list.pdf	application/pdf	185385	2026-12-22 23:32:02.710388+05:30	2026-12-22 23:32:02.710388+05:30	\N	\N	\N
\.


--
-- Data for Name: student_evaluations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_evaluations (id, student_id, subject_id, exam, notes, classes, permissions, video_file_name, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id, subject_key) FROM stdin;
1	6	53	t	t	t	0	GAC Prayer list.pdf	2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s1_1
2	6	58	f	t	t	0	Student_Stays_Summary -Final Tentative.pdf	2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_1
3	6	14513	t	t	t	0	GAC Prayer list.pdf	2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_20
4	6	54	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s1_2
5	6	55	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s1_3
6	6	56	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s1_4
7	6	57	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s1_5
8	6	14500	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_7
9	6	59	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_2
10	6	60	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_3
11	6	14501	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_8
12	6	14502	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_9
13	6	61	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_4
14	6	62	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_5
15	6	14503	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y1_s2_10
16	6	14504	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_11
17	6	63	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_1
18	6	64	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_2
19	6	14505	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_12
20	6	14506	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_13
21	6	65	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_3
22	6	66	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_4
23	6	14508	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_15
24	6	67	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s1_5
25	6	14509	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_16
26	6	68	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_1
27	6	14510	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_17
28	6	69	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_2
29	6	14511	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_18
30	6	70	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_3
31	6	71	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_4
32	6	14512	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_19
33	6	72	f	f	f	0		2026-12-22 14:28:36.278183+05:30	22	\N	\N	dth_y2_s2_5
34	5	9248	f	t	f	0	GAC Prayer list.pdf	2026-12-22 23:32:05.007205+05:30	22	\N	\N	PENTATEUCH
35	5	9249	f	t	f	0	Student_Stays_Summary - Final .pdf	2026-12-22 23:32:05.007205+05:30	22	\N	\N	HISTORICAL BOOKS
36	5	9257	t	t	f	0	Student_Stays_Summary -Final Tentative.pdf	2026-12-22 23:32:05.007205+05:30	22	\N	\N	HOMILETICS
37	5	9250	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	MAJOR PROPHETS
38	5	9251	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	MINOR PROPHETS
39	5	9252	f	t	f	0	GAC Prayer list.pdf	2026-12-22 23:32:05.007205+05:30	22	\N	\N	POETIC BOOKS
40	5	9253	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	Synoptic Gospels & John
41	5	9254	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	ACTS & 13 LETTERS OF PAUL
42	5	9255	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	8 GENERAL LETTERS & REVELATION
43	5	9256	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	APOLOGETICS
44	5	9258	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	LIFE OF CHRIST FROM HISTORY
45	5	9259	f	f	f	0		2026-12-22 23:32:05.007205+05:30	22	\N	\N	MISSIONS & DIGITAL EVANGELISM
\.


--
-- Data for Name: student_family_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_family_members (id, student_id, relationship, full_name, occupation, marital_status, children_count, created_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
1	5	profile			\N	0	2026-12-22 13:50:59.197247+05:30	2026-12-22 02:00:04.785411+05:30	25	\N	\N
2	6	profile			Married	0	2026-12-22 13:50:59.197247+05:30	2026-12-22 02:02:16.028728+05:30	25	\N	\N
3	6	marital_summary			Married	1	2026-12-22 13:57:56.202778+05:30	2026-12-22 23:31:13.150677+05:30	22	\N	\N
4	6	father	kkkkkkk		\N	0	2026-12-22 13:57:56.202778+05:30	2026-12-22 23:31:13.150677+05:30	22	\N	\N
5	6	mother	pppppppp		\N	0	2026-12-22 13:57:56.202778+05:30	2026-12-22 23:31:13.150677+05:30	22	\N	\N
6	6	spouse	ppppppppppppppppppppppp---oooooooooooooo	kkkkkkkkkkkkkkkkkkkkkkkkkk--------mmmmmmmmmmm	\N	0	2026-12-22 13:57:56.202778+05:30	2026-12-22 23:31:13.150677+05:30	22	\N	\N
\.


--
-- Data for Name: student_fee_installments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_fee_installments (id, semester_fee_id, student_id, semester_number, installment_no, amount, payment_mode, transaction_ref, payment_date, remarks, recorded_by, created_at, fee_category, status, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
\.


--
-- Data for Name: student_interests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_interests (id, student_id, interest_data, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
2	5	[]	2026-12-22 23:30:50.757401+05:30	\N	\N	\N
3	6	[]	2026-12-22 23:31:13.150677+05:30	\N	\N	\N
\.


--
-- Data for Name: student_office_reviews; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_office_reviews (student_id, application_received, application_fee_received, photograph_received, reviewed_by, decision, decision_date, remarks, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
5	\N	\N	\N	\N	Pending	\N	\N	2026-12-22 23:30:50.757401+05:30	22	\N	\N
6	\N	\N	\N	\N	Pending	\N	\N	2026-12-22 23:31:13.150677+05:30	22	\N	\N
\.


--
-- Data for Name: student_payment_refunds; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_payment_refunds (id, transaction_id, student_id, semester_fee_id, refund_reference, refund_amount, reason_code, reason_detail, status, initiated_by, refunded_at, created_at) FROM stdin;
\.


--
-- Data for Name: student_payment_transactions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_payment_transactions (id, idempotency_key, semester_fee_id, student_id, semester_number, fee_category, amount, currency, payment_mode, gateway_name, gateway_order_id, gateway_payment_id, transaction_ref, status, failure_stage, failure_code, failure_reason, raw_gateway_payload, recorded_by, paid_at, failed_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: student_qualifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_qualifications (id, student_id, qualification_data, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
4	5	[{"year": "2020", "degree": "12th (Intermediate / +2)", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}]	2026-12-22 23:30:50.757401+05:30	\N	\N	\N
5	6	[{"year": "2020", "degree": "10th (SSC)", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}, {"year": "", "degree": "", "institution": ""}]	2026-12-22 23:31:13.150677+05:30	\N	\N	\N
\.


--
-- Data for Name: student_semester_fees; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_semester_fees (id, student_id, semester_number, academic_year, total_fee, total_installments, amount_paid, pending_fee, installments_paid, installments_pending, status, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
\.


--
-- Data for Name: student_status_history; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_status_history (id, student_id, from_status_id, to_status_id, changed_by, remarks, changed_at, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
3	5	\N	2	cbc4abc@gmail.com	Initial registration submitted	2026-12-22 02:00:04.785411+05:30	2026-12-22 02:00:04.785411+05:30	\N	\N	\N
4	6	\N	2	cbc4abc@gmail.com	Initial registration submitted	2026-12-22 02:02:16.028728+05:30	2026-12-22 02:02:16.028728+05:30	\N	\N	\N
\.


--
-- Data for Name: student_stays; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_stays (id, student_id, stay_start_date_time, stay_end_date_time, family_parents, brothers_count, sisters_count, stay_notes, sons_count, daughters_count, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
1	5	2026-12-05 02:31:00	2026-12-06 04:31:00	Mother / తల్లి, Wife / భార్య	3	0	dddddddddddd	0	0	2026-12-22 14:32:37.028041	\N	\N	\N
2	6	2026-12-22 16:00:00	2026-12-23 16:02:00	Wife / భార్య	1	0		0	0	2026-12-22 16:59:11.712984	\N	\N	\N
\.


--
-- Data for Name: students; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.students (id, first_name, last_name, phone, email, photo_url, created_at, title_prefix, aadhar_card_url, education_doc_url, created_by_user_id, is_batch_admitted, admitted_at, date_of_birth, mother_tongue, other_languages, gender, nationality, occupation, how_did_you_know_cbc, roll_no, admission_status_id, status_remarks, graduated_at, course_id, batch_id, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
5	ssssss	ppppppppppppppp	9676657555	\N	/uploads/students/1797885004758-B_Swarna_Latha.jpeg	2026-12-22 02:00:04.785411	Bro.	/uploads/students/1797885004768-SundayService-GAC.jpeg	\N	25	f	\N	\N	\N	\N	\N	\N	\N	\N	BTC_16_01	2		\N	6	413	2026-12-22 23:30:50.757401+05:30	22	\N	\N
6	qqqqqqqqqq	\N	9723323222	ds.pramila@gmail.com	/uploads/students/1797885135993-Ch__Swathi.jpeg	2026-12-22 02:02:16.028728	Sis.	/uploads/students/1797885135995-D_Lalithamma.jpeg	\N	25	f	\N	2002-01-11	qqqq	\N	Female	Indian	eeeeeeeee	\N	CBC_DTH_2026_02	2		\N	2	\N	2026-12-22 23:31:13.150677+05:30	22	\N	\N
\.


--
-- Data for Name: topical_division_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.topical_division_items (item_id, division_id, title, reference_details, display_order) FROM stdin;
1	1	The Eternal Word & Incarnation	John 1; Matthew 1; Luke 1	1
2	1	Ministry in Galilee	Matthew 4-18; Mark 1-9	2
3	1	Passion Week, Crucifixion & Resurrection	Matthew 21-28; John 12-21	3
4	2	Phase 1: Pre-existence, Birth & Childhood	Luke 1-2; Matthew 1-2	1
5	2	Phase 2: Baptism, Temptation & Early Judean Ministry	John 1-4; Matthew 3-4	2
6	2	Phase 3: The Great Galilean Ministry	Matthew 5-13; Mark 2-6	3
7	2	Phase 4: Later Judean & Perean Ministry	Luke 10-19; John 7-11	4
8	2	Phase 5: Passion Week, Resurrection & Ascension	Matthew 21-28; Acts 1	5
9	3	The Great Commission Mandate	Matthew 28:18-20; Acts 1:8	1
10	3	Early Jerusalem Church & Witness	Acts 1-7	2
11	3	Pauline Missionary Journeys	Acts 13-28	3
12	3	Theological Foundations for Witness	Romans 10; 2 Corinthians 5	4
\.


--
-- Data for Name: topical_divisions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.topical_divisions (division_id, subject_name, division_code, sort_order) FROM stdin;
1	Life of Christ	loc	1
2	Life of Christ - Chronological	locChronological	2
3	Evangelism & Missions	evangelism	3
\.


--
-- Data for Name: user_profiles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_profiles (user_id, avatar_url, bio, phone, updated_at, updated_by_user_id, deleted_at, deleted_by_user_id) FROM stdin;
22	\N	\N	\N	2026-12-06 15:35:07.067332	\N	\N	\N
24	\N	\N	\N	2026-12-06 17:08:18.819734	\N	\N	\N
25	\N	\N	\N	2026-12-06 19:43:39.948103	\N	\N	\N
45	\N	\N	\N	2026-12-07 19:31:28.833529	\N	\N	\N
55	\N	\N	\N	2026-12-10 10:32:50.686266	\N	\N	\N
56	\N	\N	\N	2026-12-10 15:14:39.604171	\N	\N	\N
64	\N	\N	\N	2026-12-12 06:46:58.159138	\N	\N	\N
\.


--
-- Name: academic_years_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.academic_years_id_seq', 2, true);


--
-- Name: admission_reviews_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.admission_reviews_id_seq', 1, true);


--
-- Name: admission_statuses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.admission_statuses_id_seq', 5830, true);


--
-- Name: announcements_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.announcements_id_seq', 1, false);


--
-- Name: app_users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.app_users_id_seq', 97, true);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 95, true);


--
-- Name: batches_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.batches_id_seq', 2278, true);


--
-- Name: course_fee_schedules_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.course_fee_schedules_id_seq', 10, true);


--
-- Name: course_sections_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.course_sections_id_seq', 6554, true);


--
-- Name: course_subjects_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.course_subjects_id_seq', 18897, true);


--
-- Name: courses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.courses_id_seq', 2236, true);


--
-- Name: exam_questions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.exam_questions_id_seq', 430, true);


--
-- Name: exam_schedules_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.exam_schedules_id_seq', 60, true);


--
-- Name: exam_submissions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.exam_submissions_id_seq', 1, false);


--
-- Name: examination_scores_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.examination_scores_id_seq', 1, false);


--
-- Name: faculty_documents_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.faculty_documents_id_seq', 93, true);


--
-- Name: nt_books_book_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.nt_books_book_id_seq', 27, true);


--
-- Name: nt_divisions_division_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.nt_divisions_division_id_seq', 1, false);


--
-- Name: ot_books_book_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ot_books_book_id_seq', 39, true);


--
-- Name: ot_divisions_division_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ot_divisions_division_id_seq', 1, false);


--
-- Name: prayer_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prayer_requests_id_seq', 9, true);


--
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.roles_id_seq', 3231, true);


--
-- Name: semesters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.semesters_id_seq', 4, true);


--
-- Name: student_addresses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_addresses_id_seq', 23, true);


--
-- Name: student_devotions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_devotions_id_seq', 8, true);


--
-- Name: student_evaluation_proofs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_evaluation_proofs_id_seq', 12, true);


--
-- Name: student_evaluations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_evaluations_id_seq', 45, true);


--
-- Name: student_family_members_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_family_members_id_seq', 6, true);


--
-- Name: student_fee_installments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_fee_installments_id_seq', 1, false);


--
-- Name: student_interests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_interests_id_seq', 3, true);


--
-- Name: student_payment_refunds_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_payment_refunds_id_seq', 1, false);


--
-- Name: student_payment_transactions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_payment_transactions_id_seq', 1, false);


--
-- Name: student_qualifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_qualifications_id_seq', 5, true);


--
-- Name: student_semester_fees_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_semester_fees_id_seq', 1, false);


--
-- Name: student_status_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_status_history_id_seq', 4, true);


--
-- Name: student_stays_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.student_stays_id_seq', 2, true);


--
-- Name: students_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.students_id_seq', 6, true);


--
-- Name: topical_division_items_item_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.topical_division_items_item_id_seq', 12, true);


--
-- Name: topical_divisions_division_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.topical_divisions_division_id_seq', 1, false);


--
-- Name: academic_years academic_years_label_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT academic_years_label_key UNIQUE (label);


--
-- Name: academic_years academic_years_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT academic_years_pkey PRIMARY KEY (id);


--
-- Name: admission_reviews admission_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_reviews
    ADD CONSTRAINT admission_reviews_pkey PRIMARY KEY (id);


--
-- Name: admission_statuses admission_statuses_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_statuses
    ADD CONSTRAINT admission_statuses_code_key UNIQUE (code);


--
-- Name: admission_statuses admission_statuses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_statuses
    ADD CONSTRAINT admission_statuses_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: app_users app_users_anonymous_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_anonymous_id_key UNIQUE (anonymous_id);


--
-- Name: app_users app_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: batches batches_batch_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.batches
    ADD CONSTRAINT batches_batch_code_key UNIQUE (batch_code);


--
-- Name: batches batches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.batches
    ADD CONSTRAINT batches_pkey PRIMARY KEY (id);


--
-- Name: course_fee_schedules course_fee_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_fee_schedules
    ADD CONSTRAINT course_fee_schedules_pkey PRIMARY KEY (id);


--
-- Name: course_sections course_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_sections
    ADD CONSTRAINT course_sections_pkey PRIMARY KEY (id);


--
-- Name: course_sections course_sections_track_key_section_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_sections
    ADD CONSTRAINT course_sections_track_key_section_key_key UNIQUE (track_key, section_key);


--
-- Name: course_subjects course_subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects
    ADD CONSTRAINT course_subjects_pkey PRIMARY KEY (id);


--
-- Name: course_subjects course_subjects_track_key_subject_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects
    ADD CONSTRAINT course_subjects_track_key_subject_key_key UNIQUE (track_key, subject_key);


--
-- Name: courses courses_course_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_course_name_key UNIQUE (course_name);


--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);


--
-- Name: courses courses_track_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_track_key_key UNIQUE (track_key);


--
-- Name: exam_questions exam_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_pkey PRIMARY KEY (id);


--
-- Name: exam_schedules exam_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_schedules
    ADD CONSTRAINT exam_schedules_pkey PRIMARY KEY (id);


--
-- Name: exam_schedules exam_schedules_subject_batch_exam_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_schedules
    ADD CONSTRAINT exam_schedules_subject_batch_exam_date_key UNIQUE (subject, batch, exam_date);


--
-- Name: exam_submissions exam_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_submissions
    ADD CONSTRAINT exam_submissions_pkey PRIMARY KEY (id);


--
-- Name: examination_scores examination_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examination_scores
    ADD CONSTRAINT examination_scores_pkey PRIMARY KEY (id);


--
-- Name: faculty_documents faculty_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_documents
    ADD CONSTRAINT faculty_documents_pkey PRIMARY KEY (id);


--
-- Name: login_otps login_otps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_otps
    ADD CONSTRAINT login_otps_pkey PRIMARY KEY (email);


--
-- Name: nt_books nt_books_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nt_books
    ADD CONSTRAINT nt_books_pkey PRIMARY KEY (book_id);


--
-- Name: nt_divisions nt_divisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nt_divisions
    ADD CONSTRAINT nt_divisions_pkey PRIMARY KEY (division_id);


--
-- Name: ot_books ot_books_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ot_books
    ADD CONSTRAINT ot_books_pkey PRIMARY KEY (book_id);


--
-- Name: ot_divisions ot_divisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ot_divisions
    ADD CONSTRAINT ot_divisions_pkey PRIMARY KEY (division_id);


--
-- Name: password_reset_otps password_reset_otps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_otps
    ADD CONSTRAINT password_reset_otps_pkey PRIMARY KEY (email);


--
-- Name: prayer_requests prayer_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prayer_requests
    ADD CONSTRAINT prayer_requests_pkey PRIMARY KEY (id);


--
-- Name: roles roles_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_name_key UNIQUE (name);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: semesters semesters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_pkey PRIMARY KEY (id);


--
-- Name: semesters semesters_semester_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_semester_number_key UNIQUE (semester_number);


--
-- Name: student_addresses student_addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_addresses
    ADD CONSTRAINT student_addresses_pkey PRIMARY KEY (id);


--
-- Name: student_addresses student_addresses_student_id_address_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_addresses
    ADD CONSTRAINT student_addresses_student_id_address_type_key UNIQUE (student_id, address_type);


--
-- Name: student_devotions student_devotions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_devotions
    ADD CONSTRAINT student_devotions_pkey PRIMARY KEY (id);


--
-- Name: student_devotions student_devotions_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_devotions
    ADD CONSTRAINT student_devotions_student_id_key UNIQUE (student_id);


--
-- Name: student_evaluation_proofs student_evaluation_proofs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluation_proofs
    ADD CONSTRAINT student_evaluation_proofs_pkey PRIMARY KEY (id);


--
-- Name: student_evaluations student_evaluations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluations
    ADD CONSTRAINT student_evaluations_pkey PRIMARY KEY (id);


--
-- Name: student_family_members student_family_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_family_members
    ADD CONSTRAINT student_family_members_pkey PRIMARY KEY (id);


--
-- Name: student_fee_installments student_fee_installments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_fee_installments
    ADD CONSTRAINT student_fee_installments_pkey PRIMARY KEY (id);


--
-- Name: student_interests student_interests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_interests
    ADD CONSTRAINT student_interests_pkey PRIMARY KEY (id);


--
-- Name: student_office_reviews student_office_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_office_reviews
    ADD CONSTRAINT student_office_reviews_pkey PRIMARY KEY (student_id);


--
-- Name: student_payment_refunds student_payment_refunds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_refunds
    ADD CONSTRAINT student_payment_refunds_pkey PRIMARY KEY (id);


--
-- Name: student_payment_refunds student_payment_refunds_refund_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_refunds
    ADD CONSTRAINT student_payment_refunds_refund_reference_key UNIQUE (refund_reference);


--
-- Name: student_payment_transactions student_payment_transactions_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_transactions
    ADD CONSTRAINT student_payment_transactions_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: student_payment_transactions student_payment_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_transactions
    ADD CONSTRAINT student_payment_transactions_pkey PRIMARY KEY (id);


--
-- Name: student_qualifications student_qualifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_qualifications
    ADD CONSTRAINT student_qualifications_pkey PRIMARY KEY (id);


--
-- Name: student_semester_fees student_semester_fees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_fees
    ADD CONSTRAINT student_semester_fees_pkey PRIMARY KEY (id);


--
-- Name: student_semester_fees student_semester_fees_student_id_semester_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_fees
    ADD CONSTRAINT student_semester_fees_student_id_semester_number_key UNIQUE (student_id, semester_number);


--
-- Name: student_status_history student_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history
    ADD CONSTRAINT student_status_history_pkey PRIMARY KEY (id);


--
-- Name: student_stays student_stays_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_stays
    ADD CONSTRAINT student_stays_pkey PRIMARY KEY (id);


--
-- Name: student_stays student_stays_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_stays
    ADD CONSTRAINT student_stays_student_id_key UNIQUE (student_id);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: topical_division_items topical_division_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topical_division_items
    ADD CONSTRAINT topical_division_items_pkey PRIMARY KEY (item_id);


--
-- Name: topical_divisions topical_divisions_division_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topical_divisions
    ADD CONSTRAINT topical_divisions_division_code_key UNIQUE (division_code);


--
-- Name: topical_divisions topical_divisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topical_divisions
    ADD CONSTRAINT topical_divisions_pkey PRIMARY KEY (division_id);


--
-- Name: student_evaluations unique_student_subject; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluations
    ADD CONSTRAINT unique_student_subject UNIQUE (student_id, subject_id);


--
-- Name: course_fee_schedules uq_course_fee_schedules_course; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_fee_schedules
    ADD CONSTRAINT uq_course_fee_schedules_course UNIQUE (course_id);


--
-- Name: student_evaluation_proofs uq_eval_proofs_student_subject_file; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluation_proofs
    ADD CONSTRAINT uq_eval_proofs_student_subject_file UNIQUE (student_id, subject_key, file_name);


--
-- Name: user_profiles user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (user_id);


--
-- Name: idx_admission_reviews_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admission_reviews_deleted_at ON public.admission_reviews USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_announcements_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_deleted_at ON public.announcements USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_app_users_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_users_deleted_at ON public.app_users USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_app_users_role_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_users_role_id ON public.app_users USING btree (role_id);


--
-- Name: idx_audit_logs_actor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_actor ON public.audit_logs USING btree (changed_by_user_id, changed_at DESC);


--
-- Name: idx_audit_logs_changed_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_changed_at ON public.audit_logs USING btree (changed_at DESC);


--
-- Name: idx_audit_logs_table_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_table_record ON public.audit_logs USING btree (table_name, record_id, changed_at DESC);


--
-- Name: idx_batches_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_batches_deleted_at ON public.batches USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_course_sections_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_sections_deleted_at ON public.course_sections USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_course_subjects_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_subjects_deleted_at ON public.course_subjects USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_course_subjects_section_key; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_subjects_section_key ON public.course_subjects USING btree (section_key);


--
-- Name: idx_course_subjects_track_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_course_subjects_track_name_unique ON public.course_subjects USING btree (lower(TRIM(BOTH FROM track_key)), lower(TRIM(BOTH FROM subject_name)));


--
-- Name: idx_courses_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_courses_deleted_at ON public.courses USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_courses_track_key_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_courses_track_key_unique ON public.courses USING btree (track_key);


--
-- Name: idx_eval_proofs_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_eval_proofs_student_id ON public.student_evaluation_proofs USING btree (student_id);


--
-- Name: idx_eval_proofs_student_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_eval_proofs_student_subject ON public.student_evaluation_proofs USING btree (student_id, subject_key);


--
-- Name: idx_exam_questions_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_questions_deleted_at ON public.exam_questions USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_exam_questions_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_questions_subject ON public.exam_questions USING btree (subject);


--
-- Name: idx_exam_schedules_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_schedules_deleted_at ON public.exam_schedules USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_exam_submissions_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_submissions_deleted_at ON public.exam_submissions USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_exam_submissions_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_submissions_student_id ON public.exam_submissions USING btree (student_id);


--
-- Name: idx_exam_submissions_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_submissions_subject ON public.exam_submissions USING btree (subject);


--
-- Name: idx_examination_scores_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_examination_scores_deleted_at ON public.examination_scores USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_examination_scores_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_examination_scores_student_id ON public.examination_scores USING btree (student_id);


--
-- Name: idx_faculty_documents_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_documents_deleted_at ON public.faculty_documents USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_fee_schedules_course_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fee_schedules_course_id ON public.course_fee_schedules USING btree (course_id);


--
-- Name: idx_nt_books_division_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nt_books_division_id ON public.nt_books USING btree (division_id);


--
-- Name: idx_ot_books_division_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ot_books_division_id ON public.ot_books USING btree (division_id);


--
-- Name: idx_prayer_requests_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prayer_requests_deleted_at ON public.prayer_requests USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_prayer_requests_submitted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prayer_requests_submitted_at ON public.prayer_requests USING btree (submitted_at DESC, id DESC);


--
-- Name: idx_student_addresses_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_addresses_deleted_at ON public.student_addresses USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_devotions_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_devotions_deleted_at ON public.student_devotions USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_evaluation_proofs_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_evaluation_proofs_deleted_at ON public.student_evaluation_proofs USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_evaluations_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_evaluations_deleted_at ON public.student_evaluations USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_family_members_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_family_members_deleted_at ON public.student_family_members USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_family_members_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_family_members_student_id ON public.student_family_members USING btree (student_id);


--
-- Name: idx_student_family_members_student_relationship; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_family_members_student_relationship ON public.student_family_members USING btree (student_id, relationship) WHERE (deleted_at IS NULL);


--
-- Name: idx_student_fee_installments_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_fee_installments_deleted_at ON public.student_fee_installments USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_fee_installments_semester_fee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_fee_installments_semester_fee_id ON public.student_fee_installments USING btree (semester_fee_id);


--
-- Name: idx_student_fee_installments_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_fee_installments_student_id ON public.student_fee_installments USING btree (student_id);


--
-- Name: idx_student_interests_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_interests_deleted_at ON public.student_interests USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_interests_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_interests_student_id ON public.student_interests USING btree (student_id);


--
-- Name: idx_student_office_reviews_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_office_reviews_deleted_at ON public.student_office_reviews USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_pay_tx_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_pay_tx_status ON public.student_payment_transactions USING btree (status, failure_code);


--
-- Name: idx_student_pay_tx_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_pay_tx_student ON public.student_payment_transactions USING btree (student_id, created_at DESC);


--
-- Name: idx_student_qualifications_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_qualifications_deleted_at ON public.student_qualifications USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_qualifications_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_qualifications_student_id ON public.student_qualifications USING btree (student_id);


--
-- Name: idx_student_semester_fees_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_semester_fees_deleted_at ON public.student_semester_fees USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_status_history_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_status_history_deleted_at ON public.student_status_history USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_student_status_history_from_status_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_status_history_from_status_id ON public.student_status_history USING btree (from_status_id);


--
-- Name: idx_student_status_history_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_status_history_student_id ON public.student_status_history USING btree (student_id);


--
-- Name: idx_student_status_history_to_status_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_status_history_to_status_id ON public.student_status_history USING btree (to_status_id);


--
-- Name: idx_student_stays_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_stays_deleted_at ON public.student_stays USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_students_admission_status_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_admission_status_id ON public.students USING btree (admission_status_id);


--
-- Name: idx_students_batch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_batch_id ON public.students USING btree (batch_id) WHERE (batch_id IS NOT NULL);


--
-- Name: idx_students_course_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_course_id ON public.students USING btree (course_id) WHERE (course_id IS NOT NULL);


--
-- Name: idx_students_created_by_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_created_by_user_id ON public.students USING btree (created_by_user_id);


--
-- Name: idx_students_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_deleted_at ON public.students USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: idx_topical_division_items_division_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_topical_division_items_division_id ON public.topical_division_items USING btree (division_id);


--
-- Name: idx_user_profiles_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_profiles_deleted_at ON public.user_profiles USING btree (deleted_at) WHERE (deleted_at IS NOT NULL);


--
-- Name: uq_admission_statuses_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_admission_statuses_code ON public.admission_statuses USING btree (lower((code)::text));


--
-- Name: uq_app_users_email_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_app_users_email_lower ON public.app_users USING btree (lower((email)::text)) WHERE (email IS NOT NULL);


--
-- Name: uq_course_subjects_track_subject_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_course_subjects_track_subject_key ON public.course_subjects USING btree (lower(TRIM(BOTH FROM track_key)), lower(TRIM(BOTH FROM subject_key)));


--
-- Name: uq_exam_schedule_batch_subject_date; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_exam_schedule_batch_subject_date ON public.exam_schedules USING btree (lower(TRIM(BOTH FROM batch)), lower(TRIM(BOTH FROM subject)), exam_date);


--
-- Name: uq_exam_submission_student_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_exam_submission_student_subject ON public.exam_submissions USING btree (student_id, lower(btrim((subject)::text)));


--
-- Name: uq_roles_name_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_roles_name_lower ON public.roles USING btree (lower((name)::text));


--
-- Name: admission_reviews trg_admission_reviews_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_admission_reviews_audit AFTER INSERT OR DELETE OR UPDATE ON public.admission_reviews FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: admission_reviews trg_admission_reviews_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_admission_reviews_touch_updated_at BEFORE UPDATE ON public.admission_reviews FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: announcements trg_announcements_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_announcements_touch_updated_at BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: app_users trg_app_users_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_app_users_audit AFTER INSERT OR DELETE OR UPDATE ON public.app_users FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: app_users trg_app_users_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_app_users_touch_updated_at BEFORE UPDATE ON public.app_users FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: batches trg_batches_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_batches_audit AFTER INSERT OR DELETE OR UPDATE ON public.batches FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: batches trg_batches_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_batches_touch_updated_at BEFORE UPDATE ON public.batches FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: course_sections trg_course_sections_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_course_sections_touch_updated_at BEFORE UPDATE ON public.course_sections FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: course_subjects trg_course_subjects_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_course_subjects_touch_updated_at BEFORE UPDATE ON public.course_subjects FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: courses trg_courses_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_courses_audit AFTER INSERT OR DELETE OR UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: courses trg_courses_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_courses_touch_updated_at BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: exam_questions trg_exam_questions_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_questions_touch_updated_at BEFORE UPDATE ON public.exam_questions FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: exam_schedules trg_exam_schedules_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_schedules_audit AFTER INSERT OR DELETE OR UPDATE ON public.exam_schedules FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: exam_schedules trg_exam_schedules_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_schedules_touch_updated_at BEFORE UPDATE ON public.exam_schedules FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: exam_submissions trg_exam_submissions_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_submissions_touch_updated_at BEFORE UPDATE ON public.exam_submissions FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: examination_scores trg_examination_scores_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_examination_scores_audit AFTER INSERT OR DELETE OR UPDATE ON public.examination_scores FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: examination_scores trg_examination_scores_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_examination_scores_touch_updated_at BEFORE UPDATE ON public.examination_scores FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: faculty_documents trg_faculty_documents_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_faculty_documents_audit AFTER INSERT OR DELETE OR UPDATE ON public.faculty_documents FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: faculty_documents trg_faculty_documents_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_faculty_documents_touch_updated_at BEFORE UPDATE ON public.faculty_documents FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: prayer_requests trg_prayer_requests_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_prayer_requests_touch_updated_at BEFORE UPDATE ON public.prayer_requests FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_addresses trg_student_addresses_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_addresses_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_addresses FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_addresses trg_student_addresses_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_addresses_touch_updated_at BEFORE UPDATE ON public.student_addresses FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_devotions trg_student_devotions_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_devotions_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_devotions FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_devotions trg_student_devotions_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_devotions_touch_updated_at BEFORE UPDATE ON public.student_devotions FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_evaluation_proofs trg_student_evaluation_proofs_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_evaluation_proofs_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_evaluation_proofs FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_evaluation_proofs trg_student_evaluation_proofs_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_evaluation_proofs_touch_updated_at BEFORE UPDATE ON public.student_evaluation_proofs FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_evaluations trg_student_evaluations_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_evaluations_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_evaluations FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_evaluations trg_student_evaluations_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_evaluations_touch_updated_at BEFORE UPDATE ON public.student_evaluations FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_family_members trg_student_family_members_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_family_members_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_family_members FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_family_members trg_student_family_members_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_family_members_touch_updated_at BEFORE UPDATE ON public.student_family_members FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_fee_installments trg_student_fee_installments_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_fee_installments_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_fee_installments FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_fee_installments trg_student_fee_installments_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_fee_installments_touch_updated_at BEFORE UPDATE ON public.student_fee_installments FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_interests trg_student_interests_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_interests_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_interests FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_interests trg_student_interests_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_interests_touch_updated_at BEFORE UPDATE ON public.student_interests FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_office_reviews trg_student_office_reviews_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_office_reviews_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_office_reviews FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_office_reviews trg_student_office_reviews_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_office_reviews_touch_updated_at BEFORE UPDATE ON public.student_office_reviews FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_qualifications trg_student_qualifications_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_qualifications_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_qualifications FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_qualifications trg_student_qualifications_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_qualifications_touch_updated_at BEFORE UPDATE ON public.student_qualifications FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_semester_fees trg_student_semester_fees_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_semester_fees_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_semester_fees FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_semester_fees trg_student_semester_fees_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_semester_fees_touch_updated_at BEFORE UPDATE ON public.student_semester_fees FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_status_history trg_student_status_history_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_status_history_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_status_history FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_status_history trg_student_status_history_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_status_history_touch_updated_at BEFORE UPDATE ON public.student_status_history FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: student_stays trg_student_stays_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_stays_audit AFTER INSERT OR DELETE OR UPDATE ON public.student_stays FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: student_stays trg_student_stays_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_student_stays_touch_updated_at BEFORE UPDATE ON public.student_stays FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: students trg_students_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_students_audit AFTER INSERT OR DELETE OR UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.fn_log_row_audit();


--
-- Name: students trg_students_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_students_touch_updated_at BEFORE UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: user_profiles trg_user_profiles_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_user_profiles_touch_updated_at BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.fn_touch_updated_at();


--
-- Name: admission_reviews admission_reviews_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_reviews
    ADD CONSTRAINT admission_reviews_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: admission_reviews admission_reviews_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_reviews
    ADD CONSTRAINT admission_reviews_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: admission_reviews admission_reviews_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admission_reviews
    ADD CONSTRAINT admission_reviews_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: announcements announcements_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: announcements announcements_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: app_users app_users_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: app_users app_users_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: batches batches_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.batches
    ADD CONSTRAINT batches_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;


--
-- Name: batches batches_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.batches
    ADD CONSTRAINT batches_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: batches batches_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.batches
    ADD CONSTRAINT batches_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: course_sections course_sections_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_sections
    ADD CONSTRAINT course_sections_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: course_sections course_sections_track_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_sections
    ADD CONSTRAINT course_sections_track_key_fkey FOREIGN KEY (track_key) REFERENCES public.courses(track_key) ON UPDATE CASCADE;


--
-- Name: course_sections course_sections_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_sections
    ADD CONSTRAINT course_sections_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: course_subjects course_subjects_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects
    ADD CONSTRAINT course_subjects_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: course_subjects course_subjects_track_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects
    ADD CONSTRAINT course_subjects_track_key_fkey FOREIGN KEY (track_key) REFERENCES public.courses(track_key) ON UPDATE CASCADE;


--
-- Name: course_subjects course_subjects_track_key_section_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects
    ADD CONSTRAINT course_subjects_track_key_section_key_fkey FOREIGN KEY (track_key, section_key) REFERENCES public.course_sections(track_key, section_key) ON DELETE CASCADE;


--
-- Name: course_subjects course_subjects_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_subjects
    ADD CONSTRAINT course_subjects_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: courses courses_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: courses courses_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_questions exam_questions_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_questions exam_questions_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_schedules exam_schedules_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_schedules
    ADD CONSTRAINT exam_schedules_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_schedules exam_schedules_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_schedules
    ADD CONSTRAINT exam_schedules_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_submissions exam_submissions_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_submissions
    ADD CONSTRAINT exam_submissions_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_submissions exam_submissions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_submissions
    ADD CONSTRAINT exam_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: exam_submissions exam_submissions_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_submissions
    ADD CONSTRAINT exam_submissions_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: examination_scores examination_scores_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examination_scores
    ADD CONSTRAINT examination_scores_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: examination_scores examination_scores_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examination_scores
    ADD CONSTRAINT examination_scores_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: examination_scores examination_scores_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examination_scores
    ADD CONSTRAINT examination_scores_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: faculty_documents faculty_documents_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_documents
    ADD CONSTRAINT faculty_documents_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: faculty_documents faculty_documents_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_documents
    ADD CONSTRAINT faculty_documents_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: app_users fk_app_users_role; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT fk_app_users_role FOREIGN KEY (role_id) REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: course_fee_schedules fk_course_fee_schedules_course; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_fee_schedules
    ADD CONSTRAINT fk_course_fee_schedules_course FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: nt_books nt_books_division_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nt_books
    ADD CONSTRAINT nt_books_division_id_fkey FOREIGN KEY (division_id) REFERENCES public.nt_divisions(division_id) ON DELETE CASCADE;


--
-- Name: ot_books ot_books_division_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ot_books
    ADD CONSTRAINT ot_books_division_id_fkey FOREIGN KEY (division_id) REFERENCES public.ot_divisions(division_id) ON DELETE CASCADE;


--
-- Name: prayer_requests prayer_requests_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prayer_requests
    ADD CONSTRAINT prayer_requests_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: prayer_requests prayer_requests_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prayer_requests
    ADD CONSTRAINT prayer_requests_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_addresses student_addresses_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_addresses
    ADD CONSTRAINT student_addresses_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_addresses student_addresses_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_addresses
    ADD CONSTRAINT student_addresses_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_addresses student_addresses_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_addresses
    ADD CONSTRAINT student_addresses_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_devotions student_devotions_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_devotions
    ADD CONSTRAINT student_devotions_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_devotions student_devotions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_devotions
    ADD CONSTRAINT student_devotions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_devotions student_devotions_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_devotions
    ADD CONSTRAINT student_devotions_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_evaluation_proofs student_evaluation_proofs_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluation_proofs
    ADD CONSTRAINT student_evaluation_proofs_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_evaluation_proofs student_evaluation_proofs_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluation_proofs
    ADD CONSTRAINT student_evaluation_proofs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_evaluation_proofs student_evaluation_proofs_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluation_proofs
    ADD CONSTRAINT student_evaluation_proofs_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_evaluations student_evaluations_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluations
    ADD CONSTRAINT student_evaluations_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_evaluations student_evaluations_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluations
    ADD CONSTRAINT student_evaluations_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_evaluations student_evaluations_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_evaluations
    ADD CONSTRAINT student_evaluations_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_family_members student_family_members_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_family_members
    ADD CONSTRAINT student_family_members_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_family_members student_family_members_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_family_members
    ADD CONSTRAINT student_family_members_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_family_members student_family_members_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_family_members
    ADD CONSTRAINT student_family_members_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_fee_installments student_fee_installments_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_fee_installments
    ADD CONSTRAINT student_fee_installments_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_fee_installments student_fee_installments_semester_fee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_fee_installments
    ADD CONSTRAINT student_fee_installments_semester_fee_id_fkey FOREIGN KEY (semester_fee_id) REFERENCES public.student_semester_fees(id) ON DELETE CASCADE;


--
-- Name: student_fee_installments student_fee_installments_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_fee_installments
    ADD CONSTRAINT student_fee_installments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_fee_installments student_fee_installments_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_fee_installments
    ADD CONSTRAINT student_fee_installments_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_interests student_interests_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_interests
    ADD CONSTRAINT student_interests_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_interests student_interests_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_interests
    ADD CONSTRAINT student_interests_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_interests student_interests_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_interests
    ADD CONSTRAINT student_interests_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_office_reviews student_office_reviews_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_office_reviews
    ADD CONSTRAINT student_office_reviews_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_office_reviews student_office_reviews_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_office_reviews
    ADD CONSTRAINT student_office_reviews_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_office_reviews student_office_reviews_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_office_reviews
    ADD CONSTRAINT student_office_reviews_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_payment_refunds student_payment_refunds_semester_fee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_refunds
    ADD CONSTRAINT student_payment_refunds_semester_fee_id_fkey FOREIGN KEY (semester_fee_id) REFERENCES public.student_semester_fees(id);


--
-- Name: student_payment_refunds student_payment_refunds_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_refunds
    ADD CONSTRAINT student_payment_refunds_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id);


--
-- Name: student_payment_refunds student_payment_refunds_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_refunds
    ADD CONSTRAINT student_payment_refunds_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.student_payment_transactions(id);


--
-- Name: student_payment_transactions student_payment_transactions_semester_fee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_transactions
    ADD CONSTRAINT student_payment_transactions_semester_fee_id_fkey FOREIGN KEY (semester_fee_id) REFERENCES public.student_semester_fees(id);


--
-- Name: student_payment_transactions student_payment_transactions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_payment_transactions
    ADD CONSTRAINT student_payment_transactions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id);


--
-- Name: student_qualifications student_qualifications_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_qualifications
    ADD CONSTRAINT student_qualifications_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_qualifications student_qualifications_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_qualifications
    ADD CONSTRAINT student_qualifications_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_qualifications student_qualifications_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_qualifications
    ADD CONSTRAINT student_qualifications_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_semester_fees student_semester_fees_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_fees
    ADD CONSTRAINT student_semester_fees_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_semester_fees student_semester_fees_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_fees
    ADD CONSTRAINT student_semester_fees_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_semester_fees student_semester_fees_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_fees
    ADD CONSTRAINT student_semester_fees_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_status_history student_status_history_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history
    ADD CONSTRAINT student_status_history_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_status_history student_status_history_from_status_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history
    ADD CONSTRAINT student_status_history_from_status_id_fkey FOREIGN KEY (from_status_id) REFERENCES public.admission_statuses(id);


--
-- Name: student_status_history student_status_history_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history
    ADD CONSTRAINT student_status_history_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_status_history student_status_history_to_status_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history
    ADD CONSTRAINT student_status_history_to_status_id_fkey FOREIGN KEY (to_status_id) REFERENCES public.admission_statuses(id);


--
-- Name: student_status_history student_status_history_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_status_history
    ADD CONSTRAINT student_status_history_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_stays student_stays_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_stays
    ADD CONSTRAINT student_stays_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: student_stays student_stays_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_stays
    ADD CONSTRAINT student_stays_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_stays student_stays_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_stays
    ADD CONSTRAINT student_stays_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: students students_admission_status_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_admission_status_id_fkey FOREIGN KEY (admission_status_id) REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: students students_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE RESTRICT;


--
-- Name: students students_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE RESTRICT;


--
-- Name: students students_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: students students_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: students students_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: topical_division_items topical_division_items_division_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topical_division_items
    ADD CONSTRAINT topical_division_items_division_id_fkey FOREIGN KEY (division_id) REFERENCES public.topical_divisions(division_id) ON DELETE CASCADE;


--
-- Name: user_profiles user_profiles_deleted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_deleted_by_user_id_fkey FOREIGN KEY (deleted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: user_profiles user_profiles_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: user_profiles user_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict DqA0HAYL4n9fcVmO07qEcWMsf90VbeJXEJV0gzBnLecHyNo9E1fDjQvB1bWok28

