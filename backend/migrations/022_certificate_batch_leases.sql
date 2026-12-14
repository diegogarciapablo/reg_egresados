ALTER TABLE certificate_studio_batch_jobs
  ADD COLUMN lease_token uuid,
  ADD COLUMN lease_expires_at timestamptz;

CREATE INDEX certificate_studio_processing_lease_idx
  ON certificate_studio_batch_jobs (batch_id, lease_expires_at)
  WHERE status = 'processing';
