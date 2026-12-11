select * from batches;

CREATE TABLE IF NOT EXISTS batches (
  id SERIAL PRIMARY KEY,
  batch_code VARCHAR(50) NOT NULL UNIQUE,
  batch_name VARCHAR(120) NOT NULL,
  course_code VARCHAR(50) DEFAULT 'BTC',
  status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active' | 'closed'
  start_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Remove all existing records and reset the id sequence back to 1
TRUNCATE TABLE batches RESTART IDENTITY;

INSERT INTO batches (batch_code, batch_name, course_code, status, notes)
VALUES
  ('BATCH 1', 'Batch 1', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 2', 'Batch 2', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 3', 'Batch 3', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 4', 'Batch 4', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 5', 'Batch 5', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 6', 'Batch 6', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 7', 'Batch 7', 'BTC', 'closed', 'Completed Bible Training Course batch'),
  ('BATCH 8', 'Batch 8', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 9', 'Batch 9', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 10', 'Batch 10', 'BTC', 'active', '10th Batch — Free Bible Online Training Course'),
  ('BATCH 11', 'Batch 11', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 12', 'Batch 12', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 13', 'Batch 13', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 14', 'Batch 14', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 15', 'Batch 15', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 16', 'Batch 16', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 17', 'Batch 17', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 18', 'Batch 18', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 19', 'Batch 19', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 20', 'Batch 20', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 21', 'Batch 21', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 22', 'Batch 22', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 23', 'Batch 23', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 24', 'Batch 24', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 25', 'Batch 25', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 26', 'Batch 26', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 27', 'Batch 27', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 28', 'Batch 28', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 29', 'Batch 29', 'BTC', 'active', 'Active Bible Training Course batch'),
  ('BATCH 30', 'Batch 30', 'BTC', 'active', 'Active Bible Training Course batch');

  -----------============ OR this =========================

  TRUNCATE TABLE batches RESTART IDENTITY;

INSERT INTO batches (batch_code, batch_name, course_code, status, notes)
SELECT
  'BATCH ' || n,
  'Batch ' || n,
  'BTC',
  CASE WHEN n <= 7 THEN 'closed' ELSE 'active' END,
  CASE 
    WHEN n <= 7 THEN 'Completed Bible Training Course batch'
    WHEN n = 10 THEN '10th Batch — Free Bible Online Training Course'
    ELSE 'Active Bible Training Course batch'
  END
FROM generate_series(1, 30) AS n;