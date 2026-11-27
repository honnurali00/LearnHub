
// ======================================
// LEARNHUB - SUPABASE CONFIGURATION
// ======================================

const SUPABASE_URL = "https://musmxcjdpdcisqxqicbx.supabase.co";

const SUPABASE_KEY = "sb_publishable_nqx444R6MAB2YTwu9gIjKQ_HNPxvG3K";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

let currentUser = null;


// ======================================
// GET STUDENT NAME
// ======================================

function getStudentName(user) {

    return (
        user?.user_metadata?.full_name ||
        user?.email?.split("@")[0] ||
        "Student"
    );

}


// ======================================
// UPDATE LOGIN BUTTON AND USER NAME
// ======================================

function updateLoginButton() {

    const loginButton = document.querySelector(".login-btn");
    const welcomeUser = document.getElementById("welcomeUser");
    const dashboardGreeting = document.getElementById("dashboardGreeting");

    if (currentUser) {

        const studentName = getStudentName(currentUser);

        if (loginButton) {
            loginButton.textContent = "Logout";
            loginButton.onclick = logout;
        }

        if (welcomeUser) {
            welcomeUser.textContent = "Hi, " + studentName + "!";
        }

        if (dashboardGreeting) {
            dashboardGreeting.textContent = "Welcome, " + studentName + "!";
        }

    } else {

        if (loginButton) {
            loginButton.textContent = "Login";
            loginButton.onclick = showLogin;
        }

        if (welcomeUser) {
            welcomeUser.textContent = "";
        }

        if (dashboardGreeting) {
            dashboardGreeting.textContent = "Welcome to LearnHub!";
        }

    }

}


// ======================================
// CHECK LOGIN STATUS
// ======================================

async function checkLogin() {

    const { data, error } = await supabaseClient.auth.getUser();

    if (error) {
        console.error("Login status error:", error.message);
    }

    currentUser = data?.user || null;

    updateLoginButton();

    if (currentUser) {

        await ensureProfile(currentUser);

        await loadEnrollments();

    } else {

        displayEnrollments([]);

    }

}


// ======================================
// AUTHENTICATION MODAL
// ======================================

function showLogin() {

    document.getElementById("authOverlay").classList.add("active");

    document.body.classList.add("auth-open");

    switchAuth("login");

}


function closeAuth() {

    document.getElementById("authOverlay").classList.remove("active");

    document.body.classList.remove("auth-open");

}


function switchAuth(type) {

    const loginForm = document.getElementById("loginForm");

    const registerForm = document.getElementById("registerForm");

    loginForm.classList.toggle("hidden", type !== "login");

    registerForm.classList.toggle("hidden", type !== "register");

    document.getElementById("loginMessage").textContent = "";

    document.getElementById("registerMessage").textContent = "";

}


function togglePassword(inputId, button) {

    const input = document.getElementById(inputId);

    if (input.type === "password") {

        input.type = "text";

        button.textContent = "Hide";

    } else {

        input.type = "password";

        button.textContent = "Show";

    }

}


function showAuthMessage(elementId, message, type) {

    const element = document.getElementById(elementId);

    element.textContent = message;

    element.className = "auth-message " + type;

}


// ======================================
// REGISTER STUDENT
// ======================================

document.getElementById("registerForm").addEventListener("submit", async function(event) {

    event.preventDefault();

    const name = document.getElementById("registerName").value.trim();

    const email = document.getElementById("registerEmail").value.trim();

    const password = document.getElementById("registerPassword").value;

    const submitButton = document.getElementById("registerSubmit");

    if (!name) {

        showAuthMessage(
            "registerMessage",
            "Please enter your full name.",
            "error"
        );

        return;

    }

    if (password.length < 6) {

        showAuthMessage(
            "registerMessage",
            "Password must contain at least 6 characters.",
            "error"
        );

        return;

    }

    submitButton.disabled = true;

    submitButton.textContent = "Creating Account...";

    try {

        const { data, error } = await supabaseClient.auth.signUp({

            email: email,

            password: password,

            options: {

                data: {
                    full_name: name
                }

            }

        });

        if (error) throw error;

        if (data.session && data.user) {

            currentUser = data.user;

            await ensureProfile(currentUser);

            updateLoginButton();

            await loadEnrollments();

            showAuthMessage(
                "registerMessage",
                "Account created successfully! Welcome, " + name + "!",
                "success"
            );

            document.getElementById("registerForm").reset();

            setTimeout(closeAuth, 1500);

        } else {

            showAuthMessage(
                "registerMessage",
                "Account created! Please verify your email before logging in.",
                "success"
            );

        }

    } catch (error) {

        showAuthMessage(
            "registerMessage",
            error.message,
            "error"
        );

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = "Create Account";

    }

});


// ======================================
// SAVE STUDENT PROFILE
// ======================================

async function ensureProfile(user) {

    if (!user) return;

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

                full_name: getStudentName(user)

            });

        if (insertError) {

            console.error(
                "Profile creation failed:",
                insertError.message
            );

        }

    }

}


// ======================================
// STUDENT LOGIN
// ======================================

document.getElementById("loginForm").addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();

    const password = document.getElementById("loginPassword").value;

    const submitButton = document.getElementById("loginSubmit");

    submitButton.disabled = true;

    submitButton.textContent = "Logging in...";

    try {

        const { data, error } = await supabaseClient.auth.signInWithPassword({

            email: email,

            password: password

        });

        if (error) throw error;

        currentUser = data.user;

        await ensureProfile(currentUser);

        updateLoginButton();

        await loadEnrollments();

        showAuthMessage(
            "loginMessage",
            "Login successful! Welcome, " + getStudentName(currentUser) + "!",
            "success"
        );

        document.getElementById("loginForm").reset();

        setTimeout(closeAuth, 1200);

    } catch (error) {

        showAuthMessage(
            "loginMessage",
            error.message,
            "error"
        );

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = "Login";

    }

});


// ======================================
// STUDENT LOGOUT
// ======================================

async function logout() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {

        alert("Logout failed: " + error.message);

        return;

    }

    currentUser = null;

    updateLoginButton();

    displayEnrollments([]);

    alert("You have logged out successfully!");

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

    if (!currentUser) {

        displayEnrollments([]);

        return;

    }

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

    if (!currentUser || courses.length === 0) {

        const item = document.createElement("li");

        item.textContent = currentUser
            ? "No courses enrolled yet."
            : "Please login to view your enrolled courses.";

        list.appendChild(item);

        return;

    }

    courses.forEach(function(course) {

        const item = document.createElement("li");

        item.textContent = "📚 " + course.course_name;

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
// CLOSE MODAL
// ======================================

document.getElementById("authOverlay").addEventListener("click", function(event) {

    if (event.target === this) {

        closeAuth();

    }

});


document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {

        closeAuth();

    }

});


// ======================================
// START LEARNHUB
// ======================================

checkLogin();
 