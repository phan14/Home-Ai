CREATE INDEX IF NOT EXISTS ledger_owner_kind_state ON ops_ledger(owner,kind,state,material_code,order_code,day);
