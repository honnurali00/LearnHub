
// ============================================
// LEARNHUB - ROLE BASED AUTHENTICATION
// ============================================

const SUPABASE_URL = "https://musmxcjdpdcisqxqicbx.supabase.co";
const SUPABASE_KEY = "sb_publishable_nqx444R6MAB2YTwu9gIjKQ_HNPxvG3K";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const COURSE_PRICE = 2000;

let currentUser = null;
let currentProfile = null;

function getName(user, profile) {
    return profile?.full_name ||
        user?.user_metadata?.full_name ||
        user?.email?.split("@")[0] ||
        "User";
}

// ============================================
// MODAL
// ============================================

function showLogin() {
    document.getElementById("authOverlay").classList.add("active");
    document.getElementById("authOverlay").setAttribute("aria-hidden", "false");
    document.body.classList.add("auth-open");
    switchAuth("login");
}

function closeAuth() {
    document.getElementById("authOverlay").classList.remove("active");
    document.getElementById("authOverlay").setAttribute("aria-hidden", "true");
    document.body.classList.remove("auth-open");
}

function switchAuth(type) {
    const login = type === "login";

    document.getElementById("loginForm").classList.toggle("hidden", !login);
    document.getElementById("registerForm").classList.toggle("hidden", login);

    document.getElementById("loginTab").classList.toggle("active", login);
    document.getElementById("registerTab").classList.toggle("active", !login);

    document.getElementById("loginMessage").textContent = "";
    document.getElementById("registerMessage").textContent = "";
}

function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);
    const showing = input.type === "password";

    input.type = showing ? "text" : "password";
    button.textContent = showing ? "Hide" : "Show";
}

function showMessage(id, message, type) {
    const element = document.getElementById(id);
    element.textContent = message;
    element.className = "auth-message " + type;
}

// ============================================
// PROFILE
// ============================================

async function getProfile(user) {
    const { data, error } = await supabaseClient
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        throw new Error("Could not load your profile: " + error.message);
    }

    if (data) {
        return data;
    }

    // New public accounts are always students.
    const { error: insertError } = await supabaseClient
        .from("profiles")
        .insert({
            id: user.id,
            full_name: user.user_metadata?.full_name || user.email.split("@")[0],
            role: "student"
        });

    if (insertError) {
        throw new Error("Could not create your profile: " + insertError.message);
    }

    const { data: newProfile, error: fetchError } = await supabaseClient
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", user.id)
        .single();

    if (fetchError) {
        throw new Error("Could not retrieve your new profile.");
    }

    return newProfile;
}

// ============================================
// SHOW THE CORRECT DASHBOARD
// ============================================

function hideAllDashboards() {
    document.getElementById("studentDashboard").classList.add("hidden");
    document.getElementById("mentorDashboard").classList.add("hidden");
    document.getElementById("adminDashboard").classList.add("hidden");
}

function showRoleDashboard(role) {
    hideAllDashboards();

    if (role === "student") {
        document.getElementById("studentDashboard").classList.remove("hidden");
        document.getElementById("studentGreeting").textContent =
            "Welcome, " + getName(currentUser, currentProfile) + "!";
        loadStudentEnrollments();
    }

    if (role === "mentor") {
        document.getElementById("mentorDashboard").classList.remove("hidden");
        document.getElementById("mentorGreeting").textContent =
            "Welcome, " + getName(currentUser, currentProfile) + "!";
        loadMentorEnrollments();
    }

    if (role === "admin") {
        document.getElementById("adminDashboard").classList.remove("hidden");
        document.getElementById("adminGreeting").textContent =
            "Welcome, " + getName(currentUser, currentProfile) + "!";
        loadAdminDashboard();
    }
}

function updateHeader() {
    const loginButton = document.querySelector(".login-btn");
    const welcomeUser = document.getElementById("welcomeUser");

    if (currentUser && currentProfile) {
        loginButton.textContent = "Logout";
        loginButton.onclick = logout;

        welcomeUser.textContent =
            getName(currentUser, currentProfile) +
            " (" + currentProfile.role + ")";
    } else {
        loginButton.textContent = "Login";
        loginButton.onclick = showLogin;
        welcomeUser.textContent = "";
    }
}

// ============================================
// REGISTRATION - STUDENTS ONLY
// ============================================

document.getElementById("registerForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const button = document.getElementById("registerSubmit");

    if (password.length < 6) {
        showMessage("registerMessage", "Password must have at least 6 characters.", "error");
        return;
    }

    if (password !== confirmPassword) {
        showMessage("registerMessage", "Passwords do not match.", "error");
        return;
    }

    button.disabled = true;
    button.textContent = "Creating account...";

    try {
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name
                }
            }
        });

        if (error) throw error;

        if (data.session && data.user) {
            currentUser = data.user;
            currentProfile = await getProfile(data.user);

            updateHeader();
            showRoleDashboard(currentProfile.role);
            closeAuth();

            alert("Student account created successfully!");
        } else {
            showMessage(
                "registerMessage",
                "Account created. Please verify your email, then login.",
                "success"
            );
        }

        document.getElementById("registerForm").reset();

    } catch (error) {
        showMessage("registerMessage", error.message, "error");
    } finally {
        button.disabled = false;
        button.textContent = "Create account →";
    }
});

// ============================================
// LOGIN - VERIFY DATABASE ROLE
// ============================================

document.getElementById("loginForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const selectedRole = document.getElementById("loginRole").value;
    const button = document.getElementById("loginSubmit");

    button.disabled = true;
    button.textContent = "Checking account...";

    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        currentUser = data.user;
        currentProfile = await getProfile(data.user);

        // Never trust the role selected by the user.
        if (currentProfile.role !== selectedRole) {
            await supabaseClient.auth.signOut();

            currentUser = null;
            currentProfile = null;
            updateHeader();
            hideAllDashboards();

            throw new Error(
                "This account is not registered as " +
                selectedRole + ". Please select the correct role."
            );
        }

        updateHeader();
        showRoleDashboard(currentProfile.role);

        document.getElementById("loginForm").reset();
        closeAuth();

    } catch (error) {
        showMessage("loginMessage", error.message, "error");
    } finally {
        button.disabled = false;
        button.textContent = "Login →";
    }
});

// ============================================
// STUDENT: ENROLL IN A COURSE
// ============================================

async function enroll(courseName) {
    if (!currentUser || !currentProfile) {
        alert("Please login as a student before enrolling.");
        showLogin();
        return;
    }

    if (currentProfile.role !== "student") {
        alert("Only student accounts can enroll in courses.");
        return;
    }

    const confirmed = confirm(
        "Enroll in " + courseName +
        " for ₹" + COURSE_PRICE.toLocaleString("en-IN") +
        "?\n\nThis records enrollment only. Online payment is not enabled."
    );

    if (!confirmed) return;

    const { error } = await supabaseClient
        .from("enrollments")
        .insert({
            student_id: currentUser.id,
            course_name: courseName,
            course_price: COURSE_PRICE
        });

    if (error) {
        if (error.code === "23505") {
            alert("You are already enrolled in this course.");
        } else {
            alert("Enrollment failed: " + error.message);
        }
        return;
    }

    alert("Successfully enrolled in " + courseName + "!");
    await loadStudentEnrollments();
}

// ============================================
// STUDENT DASHBOARD
// ============================================

async function loadStudentEnrollments() {
    const container = document.getElementById("studentEnrollments");
    container.textContent = "Loading courses...";

    const { data, error } = await supabaseClient
        .from("enrollments")
        .select("course_name, course_price, enrolled_at")
        .eq("student_id", currentUser.id)
        .order("enrolled_at", { ascending: false });

    if (error) {
        container.textContent = "Unable to load courses: " + error.message;
        return;
    }

    container.replaceChildren();

    if (!data || data.length === 0) {
        container.textContent = "You have not enrolled in any courses yet.";
        return;
    }

    data.forEach(course => {
        const item = document.createElement("div");
        item.className = "data-item";

        const name = document.createElement("strong");
        name.textContent = course.course_name;

        const fee = document.createElement("span");
        fee.textContent = "₹" + Number(course.course_price).toLocaleString("en-IN");

        item.append(name, fee);
        container.appendChild(item);
    });
}

// ============================================
// MENTOR DASHBOARD
// ============================================

async function loadMentorEnrollments() {
    const container = document.getElementById("mentorEnrollments");
    container.textContent = "Loading enrollments...";

    const { data, error } = await supabaseClient
        .from("enrollments")
        .select("student_id, course_name, course_price, enrolled_at")
        .order("enrolled_at", { ascending: false });

    if (error) {
        container.textContent = "Unable to load enrollments: " + error.message;
        return;
    }

    container.replaceChildren();

    if (!data || data.length === 0) {
        container.textContent = "No student enrollments found.";
        return;
    }

    data.forEach(enrollment => {
        const item = document.createElement("div");
        item.className = "data-item";

        const details = document.createElement("div");

        const course = document.createElement("strong");
        course.textContent = enrollment.course_name;

        const student = document.createElement("small");
        student.textContent = "Student ID: " + enrollment.student_id;

        details.append(course, student);

        const fee = document.createElement("span");
        fee.textContent = "₹" + Number(enrollment.course_price).toLocaleString("en-IN");

        item.append(details, fee);
        container.appendChild(item);
    });
}

// ============================================
// ADMIN DASHBOARD
// ============================================

async function loadAdminDashboard() {
    const usersBody = document.getElementById("adminUsers");
    const enrollmentsBody = document.getElementById("adminEnrollments");

    usersBody.innerHTML = '<tr><td colspan="3">Loading users...</td></tr>';
    enrollmentsBody.innerHTML = '<tr><td colspan="4">Loading enrollments...</td></tr>';

    const [usersResult, enrollmentsResult] = await Promise.all([
        supabaseClient
            .from("profiles")
            .select("id, full_name, role"),

        supabaseClient
            .from("enrollments")
            .select("student_id, course_name, course_price, enrolled_at")
            .order("enrolled_at", { ascending: false })
    ]);

    if (usersResult.error) {
        usersBody.innerHTML =
            '<tr><td colspan="3">Error loading users: ' +
            escapeHTML(usersResult.error.message) + '</td></tr>';
        return;
    }

    if (enrollmentsResult.error) {
        enrollmentsBody.innerHTML =
            '<tr><td colspan="4">Error loading enrollments: ' +
            escapeHTML(enrollmentsResult.error.message) + '</td></tr>';
        return;
    }

    const users = usersResult.data || [];
    const enrollments = enrollmentsResult.data || [];

    const students = users.filter(user => user.role === "student").length;
    const mentors = users.filter(user => user.role === "mentor").length;
    const totalFees = enrollments.reduce(
        (sum, item) => sum + Number(item.course_price || 0), 0
    );

    document.getElementById("totalUsers").textContent = users.length;
    document.getElementById("totalStudents").textContent = students;
    document.getElementById("totalMentors").textContent = mentors;
    document.getElementById("totalEnrollments").textContent = enrollments.length;
    document.getElementById("totalFees").textContent =
        "₹" + totalFees.toLocaleString("en-IN");

    usersBody.replaceChildren();

    users.forEach(user => {
        const row = document.createElement("tr");
        addCell(row, user.full_name || "Unnamed");
        addCell(row, user.id);
        addCell(row, user.role);
        usersBody.appendChild(row);
    });

    if (users.length === 0) {
        usersBody.innerHTML = '<tr><td colspan="3">No users found.</td></tr>';
    }

    enrollmentsBody.replaceChildren();

    enrollments.forEach(enrollment => {
        const row = document.createElement("tr");
        addCell(row, enrollment.student_id);
        addCell(row, enrollment.course_name);
        addCell(row, "₹" + Number(enrollment.course_price).toLocaleString("en-IN"));

        const date = enrollment.enrolled_at
            ? new Date(enrollment.enrolled_at).toLocaleDateString("en-IN")
            : "—";

        addCell(row, date);
        enrollmentsBody.appendChild(row);
    });

    if (enrollments.length === 0) {
        enrollmentsBody.innerHTML =
            '<tr><td colspan="4">No enrollments found.</td></tr>';
    }
}

function addCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value ?? "";
    row.appendChild(cell);
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// ============================================
// LOGOUT
// ============================================

async function logout() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Logout failed: " + error.message);
        return;
    }

    currentUser = null;
    currentProfile = null;

    updateHeader();
    hideAllDashboards();

    alert("You have logged out successfully.");
}

// ============================================
// CHECK EXISTING LOGIN SESSION
// ============================================

async function checkLogin() {
    const { data, error } = await supabaseClient.auth.getUser();

    if (error || !data.user) {
        updateHeader();
        hideAllDashboards();
        return;
    }

    try {
        currentUser = data.user;
        currentProfile = await getProfile(currentUser);

        updateHeader();
        showRoleDashboard(currentProfile.role);
    } catch (profileError) {
        console.error(profileError);
        await supabaseClient.auth.signOut();
        currentUser = null;
        currentProfile = null;
        updateHeader();
        hideAllDashboards();
    }
}

// ============================================
// AUTH EVENTS AND MODAL CONTROLS
// ============================================

document.getElementById("authOverlay").addEventListener("click", event => {
    if (event.target.id === "authOverlay") closeAuth();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeAuth();
});

supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
        currentUser = null;
        currentProfile = null;
        updateHeader();
        hideAllDashboards();
    }
});

checkLogin();
