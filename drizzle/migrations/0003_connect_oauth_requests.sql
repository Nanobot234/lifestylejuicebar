CREATE TABLE public.connect_oauth_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL UNIQUE,
  environment text NOT NULL DEFAULT 'live',
  created_by uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  completed_at timestamptz,
  stripe_account_id text,
  account_label text,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX connect_oauth_requests_completed_idx ON public.connect_oauth_requests (completed_at DESC);
GRANT ALL ON public.connect_oauth_requests TO service_role;
ALTER TABLE public.connect_oauth_requests ENABLE ROW LEVEL SECURITY;