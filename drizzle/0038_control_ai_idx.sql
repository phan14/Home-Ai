CREATE UNIQUE INDEX IF NOT EXISTS control_ai_active ON control_ai(owner,kind,reference) WHERE state IN ('queued','review');
