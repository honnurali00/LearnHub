
/* =====================================
   LEARNHUB - SUPABASE CONNECTION
===================================== */

const SUPABASE_URL = "PASTE_YOUR_EXISTING_SUPABASE_URL";
const SUPABASE_KEY = "PASTE_YOUR_EXISTING_PUBLISHABLE_KEY";

const COURSE_PRICE = 2000;

const COURSE_LIST = [
    {
        name: "HTML and CSS",
        category: "WEB DEVELOPMENT",
        description: "Learn how to build and style responsive websites.",
        duration: "4 Weeks",
        icon: "🌐"
    },
    {
        name: "Python Programming",
        category: "PROGRAMMING",
        description: "Build your programming foundation with Python.",
        duration: "6 Weeks",
        icon: "🐍"
    },
    {
        name: "Java Programming",
        category: "PROGRAMMING",
        description: "Learn Java fundamentals and object-oriented programming.",
        duration: "5 Weeks",
        icon: "☕"
    }
];

let db = null;

try {
    if (!window.supabase || !window.supabase.createClient) {
        throw new Error("Supabase library did not load.");
    }

    db = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );

    console.log("LearnHub: Supabase connected.");

} catch (error) {
    console.error("LearnHub Supabase error:", error);
}

window.db = db;
window.COURSE_PRICE = COURSE_PRICE;
window.COURSE_LIST = COURSE_LIST;
