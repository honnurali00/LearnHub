
// ======================================
// LEARNHUB - SUPABASE CONFIGURATION
// ======================================

const SUPABASE_URL = "https://musmxcjdpdcisqxqicbx.supabase.co";

const SUPABASE_KEY = "sb_publishable_nqx444R6MAB2YTwu9gIjKQ_HNPxvG3K";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// Current logged-in student
let currentUser = null;


// ======================================
// CHECK LOGIN STATUS
// ======================================

async function checkLogin() {

    const { data, error } = await supabaseClient.auth.getUser();

    if (error) {
        console.error(error);
    }

    currentUser = data?.user || null;

    updateLoginButton();

    if (currentUser) {
        await ensureProfile(currentUser);
        await loadEnrollments();
    }
}


// ======================================
// UPDATE LOGIN BUTTON
// ======================================

function updateLoginButton() {

    const loginButton = document.querySelector(".login-btn");

    if (loginButton) {
        loginButton.textContent = currentUser ? "Logout" : "Login";

        loginButton.onclick = currentUser
            ? logout
            : showLogin;
    }
}


// ======================================
// STUDENT REGISTRATION AND LOGIN
// ======================================

async function showLogin() {

    const choice = prompt(
        "Welcome to LearnHub!\n\n1. Login\n2. Register\n\nEnter 1 or 2:"
    );

    if (choice === "1") {
        await loginStudent();
    }

    else if (choice === "2") {
        await registerStudent();
    }

    else if (choice !== null) {
        alert("Please enter 1 or 2.");
    }
}


// ======================================
// REGISTER STUDENT
// ======================================

async function registerStudent() {

    const name = prompt("Enter your full name:");

    if (!name || !name.trim()) {
        alert("Please enter your name.");
        return;
    }

    const email = prompt("Enter your email:");

    if (!email || !email.trim()) {
        alert("Please enter your email.");
        return;
    }

    const password = prompt("Create a password:");

    if (!password || password.length < 6) {
        alert("Password must contain at least 6 characters.");
        return;
    }

    const { data, error } = await supabaseClient.auth.signUp({

        email: email.trim(),

        password: password,

        options: {
            data: {
                full_name: name.trim()
            }
        }

    });

    if (error) {
        alert("Registration failed: " + error.message);
        return;
    }

    if (data.session && data.user) {

        currentUser = data.user;

        await ensureProfile(currentUser);

        updateLoginButton();

        await loadEnrollments();

        alert("Registration successful! Welcome to LearnHub.");

    } else {

        alert(
            "Registration successful!\nPlease verify your email before logging in."
        );

    }
}


// ======================================
// SAVE STUDENT PROFILE
// ======================================

async function ensureProfile(user) {

    const { data, error } = await supabaseClient
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Profile check failed:", error.message);
        return;
    }

    if (!data) {

        const { error: insertError } = await supabaseClient
            .from("profiles")
            .insert({
                id: user.id,
                full_name: user.user_metadata.full_name || "Student"
            });

        if (insertError) {
            console.error("Profile creation failed:", insertError.message);
        }
    }
}


// ======================================
// STUDENT LOGIN
// ======================================

async function loginStudent() {

    const email = prompt("Enter your email:");

    if (!email || !email.trim()) return;

    const password = prompt("Enter your password:");

    if (!password) return;

    const { data, error } = await supabaseClient.auth
        .signInWithPassword({

            email: email.trim(),
            password: password

        });

    if (error) {

        alert("Login failed: " + error.message);

        return;
    }

    currentUser = data.user;

    await ensureProfile(currentUser);

    updateLoginButton();

    await loadEnrollments();

    alert("Login successful! Welcome back.");

}


// ======================================
// STUDENT LOGOUT
// ======================================

async function logout() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert(error.message);
        return;
    }

    currentUser = null;

    updateLoginButton();

    displayEnrollments([]);

    alert("You have logged out successfully.");

}


// ======================================
// COURSE ENROLLMENT
// ======================================

async function enroll(courseName) {

    if (!currentUser) {

        alert("Please login before enrolling in a course.");

        showLogin();

        return;
    }

    const { error } = await supabaseClient
        .from("enrollments")
        .insert({

            student_id: currentUser.id,

            course_name: courseName

        });

    if (error) {

        if (error.code === "23505") {
            alert("You are already enrolled in this course!");
        } else {
            alert("Enrollment failed: " + error.message);
        }

        return;
    }

    alert("Successfully enrolled in " + courseName + "!");

    await loadEnrollments();

}


// ======================================
// LOAD ENROLLMENTS FROM DATABASE
// ======================================

async function loadEnrollments() {

    if (!currentUser) return;

    const { data, error } = await supabaseClient
        .from("enrollments")
        .select("course_name, enrolled_at")
        .eq("student_id", currentUser.id)
        .order("enrolled_at", { ascending: false });

    if (error) {

        console.error("Unable to load enrollments:", error.message);

        return;
    }

    displayEnrollments(data || []);

}


// ======================================
// DISPLAY STUDENT DASHBOARD
// ======================================

function displayEnrollments(courses) {

    const list = document.getElementById("enrolledCourses");

    if (!list) return;

    list.innerHTML = "";

    if (courses.length === 0) {

        const item = document.createElement("li");

        item.textContent = "No courses enrolled yet.";

        list.appendChild(item);

        return;
    }

    courses.forEach(function(course) {

        const item = document.createElement("li");

        item.textContent = course.course_name;

        list.appendChild(item);

    });

}


// ======================================
// AUTHENTICATION STATE LISTENER
// ======================================

supabaseClient.auth.onAuthStateChange((event, session) => {

    currentUser = session?.user || null;

    updateLoginButton();

    if (event === "SIGNED_OUT") {
        displayEnrollments([]);
    }

});


// ======================================
// START LEARNHUB
// ======================================

checkLogin();
