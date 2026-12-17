-- 1. Ensure is_active & is_closed columns exist on your existing batches table
ALTER TABLE batches
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS is_closed BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Insert or update Batch 1 through Batch 20
INSERT INTO batches (batch_code, batch_name, status, is_active, is_closed, created_at, updated_at)
SELECT
  'BATCH-' || n,
  'Batch ' || n,
  CASE WHEN n <= 7 THEN 'closed' ELSE 'open' END,
  TRUE,          -- All 1..20 active (or change as needed in Admin screen)
  (n <= 7),      -- Batch 1 to 7 closed; Batch 8 to 20 open
  NOW(),
  NOW()
FROM generate_series(1, 20) AS n
ON CONFLICT (batch_code) DO UPDATE SET
  status     = EXCLUDED.status,
  is_active  = EXCLUDED.is_active,
  is_closed  = EXCLUDED.is_closed,
  updated_at = NOW();









  -- 1. Ensure is_active & is_closed columns exist on your existing batches table
ALTER TABLE batches
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS is_closed BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Insert or update Batch 1 through Batch 20
INSERT INTO batches (batch_code, batch_name, status, is_active, is_closed, created_at, updated_at)
SELECT
  'BATCH-' || n,
  'Batch ' || n,
  CASE WHEN n <= 7 THEN 'closed' ELSE 'open' END,
  TRUE,          -- All 1..20 active (or change as needed in Admin screen)
  (n <= 7),      -- Batch 1 to 7 closed; Batch 8 to 20 open
  NOW(),
  NOW()
FROM generate_series(1, 20) AS n
ON CONFLICT (batch_code) DO UPDATE SET
  status     = EXCLUDED.status,
  is_active  = EXCLUDED.is_active,
  is_closed  = EXCLUDED.is_closed,
  updated_at = NOW();