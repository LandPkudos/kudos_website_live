import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = 'https://fhrmsalqnqkmhgmmfaox.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZocm1zYWxxbnFrbWhnbW1mYW94Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MDc1NTAsImV4cCI6MjExMzQ4MzU1MH0.PF4c6xbGTmwQlf_r-3vbRtBXd582Zl0Kw0Vw5s0cMuY'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
