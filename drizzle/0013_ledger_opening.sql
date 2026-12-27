CREATE UNIQUE INDEX IF NOT EXISTS ledger_one_opening ON ops_ledger(owner,material_code) WHERE kind='material' AND state='approved' AND movement='opening';
