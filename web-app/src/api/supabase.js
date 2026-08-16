import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://crwwgqesrbwvsiwbjcqp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNyd3dncWVzcmJ3dnNpd2JqY3FwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY2NjQyNTksImV4cCI6MjEwMjI0MDI1OX0.YgKISgxsvEX2xV4JgcY0B9lsXruVkc5Bn_BF1roRnU0';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
