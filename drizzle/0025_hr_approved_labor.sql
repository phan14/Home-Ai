CREATE UNIQUE INDEX IF NOT EXISTS hr_one_approved_labor ON hr_records(owner,attendance_id,order_code,stage) WHERE kind='labor' AND state='approved';
