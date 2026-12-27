CREATE UNIQUE INDEX IF NOT EXISTS ledger_one_cost ON ops_ledger(owner,order_code) WHERE kind='cost' AND state='approved';
