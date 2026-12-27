CREATE UNIQUE INDEX IF NOT EXISTS hr_one_approved_attendance ON hr_records(owner,staff_code,day) WHERE kind='attendance' AND state='approved';
