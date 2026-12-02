
// =====================================
// LEARNHUB - SUPABASE CONNECTION
// =====================================

// Your existing LearnHub Supabase project URL
const SUPABASE_URL = "https://musmxcjdpdcisqxqicbx.supabase.co";

// Paste your LearnHub project's publishable key here
const SUPABASE_ANON_KEY = "sb_publishable_nqx444R6MAB2YTwu9gIjKQ_HNPxvG3K";

// Create Supabase client
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// Make client available to other JavaScript files
window.supabaseClient = supabaseClient;

console.log("LearnHub Supabase connection initialized!");
