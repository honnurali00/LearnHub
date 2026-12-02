
document.addEventListener("DOMContentLoaded", () => {

    const supabase = window.supabaseClient;

    const modal = document.getElementById("authModal");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");

    const loginMessage = document.getElementById("loginMessage");
    const registerMessage = document.getElementById("registerMessage");

    // Check Supabase connection
    if (!supabase) {
        console.error("Supabase connection not found!");
        return;
    }

    // Open login modal
    function openModal() {
        modal.classList.add("active");
        showLogin();
    }

    // Close login modal
    function closeModal() {
        modal.classList.remove("active");
    }

    // Show login form
    function showLogin() {
        loginForm.hidden = false;
        registerForm.hidden = true;

        document.getElementById("authTitle").textContent =
            "Welcome Back!";

        document.getElementById("authSubtitle").textContent =
            "Login to continue your learning journey.";
    }

    // Show registration form
    function showRegister() {
        loginForm.hidden = true;
        registerForm.hidden = false;

        document.getElementById("authTitle").textContent =
            "Create Account";

        document.getElementById("authSubtitle").textContent =
            "Join LearnHub and start learning.";
    }

    // LOGIN BUTTONS
    document.querySelectorAll(
        "#openLogin, #heroLogin, #loginBtn, #getStartedBtn, [data-open-auth]"
    ).forEach(button => {
        button.addEventListener("click", openModal);
    });

    // Close button
    document.getElementById("closeModal")
        ?.addEventListener("click", closeModal);

    // Close modal when clicking outside
    modal?.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    // Switch to registration
    document.getElementById("showRegister")
        ?.addEventListener("click", event => {
            event.preventDefault();
            showRegister();
        });

    // Switch to login
    document.getElementById("showLogin")
        ?.addEventListener("click", event => {
            event.preventDefault();
            showLogin();
        });

    // STUDENT REGISTRATION
    registerForm?.addEventListener("submit", async event => {

        event.preventDefault();

        registerMessage.textContent = "Creating account...";

        const name = document.getElementById("registerName")
            .value.trim();

        const email = document.getElementById("registerEmail")
            .value.trim();

        const password = document.getElementById("registerPassword")
            .value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        if (password !== confirmPassword) {
            registerMessage.textContent =
                "Passwords do not match.";
            return;
        }

        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name,
                    role: "student"
                }
            }
        });

        if (error) {
            registerMessage.textContent = error.message;
            return;
        }

        if (data.session) {
            registerMessage.textContent =
                "Account created successfully!";

            window.location.href = "student.html";
        } else {
            registerMessage.textContent =
                "Account created! Please verify your email, then login.";
        }

    });

    // LOGIN
    loginForm?.addEventListener("submit", async event => {

        event.preventDefault();

        loginMessage.textContent = "Logging in...";

        const email = document.getElementById("loginEmail")
            .value.trim();

        const password = document.getElementById("loginPassword")
            .value;

        const selectedRole =
            document.getElementById("loginRole").value;

        // Authenticate with Supabase
        const { data, error } =
            await supabase.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            loginMessage.textContent = error.message;
            return;
        }

        // Get actual user role from profiles table
        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select("role, full_name")
                .eq("id", data.user.id)
                .maybeSingle();

        if (profileError || !profile) {

            loginMessage.textContent =
                "Profile not found. Please contact the administrator.";

            await supabase.auth.signOut();
            return;
        }

        // Verify selected role
        if (profile.role !== selectedRole) {

            loginMessage.textContent =
                "Wrong login type! Please select your correct role.";

            await supabase.auth.signOut();
            return;
        }

        loginMessage.textContent = "Login successful!";

        // Redirect according to actual database role
        const dashboards = {
            student: "student.html",
            mentor: "mentor.html",
            admin: "admin.html"
        };

        window.location.href = dashboards[profile.role];

    });

    // CHECK EXISTING SESSION
    async function checkSession() {

        const { data } = await supabase.auth.getSession();

        if (data.session) {

            const { data: profile } = await supabase
                .from("profiles")
                .select("full_name")
                .eq("id", data.session.user.id)
                .maybeSingle();

            const welcome =
                document.getElementById("welcomeUser");

            if (welcome && profile) {
                welcome.textContent =
                    `Welcome, ${profile.full_name}`;
            }
        }
    }

    checkSession();

    // LOGOUT
    document.querySelectorAll("[data-logout]")
        .forEach(button => {

            button.addEventListener("click", async () => {

                await supabase.auth.signOut();

                window.location.href = "index.html";

            });

        });

});
