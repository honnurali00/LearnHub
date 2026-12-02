
/* =====================================
   LEARNHUB - HOME PAGE
   Login and Registration
===================================== */

document.addEventListener("DOMContentLoaded", () => {

    const modal = document.getElementById("authModal");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");

    if (!modal || !loginForm || !registerForm) {
        console.error("LearnHub: Login modal or forms not found.");
        return;
    }

    function showMessage(id, text, type = "error") {
        const element = document.getElementById(id);
        if (!element) return;

        element.textContent = text;
        element.className = "form-message " + type;
    }

    function openModal(role = "student") {
        document.getElementById("loginRole").value = role;

        modal.classList.add("show");
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");

        switchForm("login");
    }

    function closeModal() {
        modal.classList.remove("show");
        modal.setAttribute("aria-hidden", "true");
        document.body.classList.remove("modal-open");
    }

    function switchForm(type) {
        const isLogin = type === "login";

        loginForm.classList.toggle("hidden", !isLogin);
        registerForm.classList.toggle("hidden", isLogin);

        document.getElementById("loginTab")
            .classList.toggle("active", isLogin);

        document.getElementById("registerTab")
            .classList.toggle("active", !isLogin);
    }

    /* HOME COURSE DISPLAY */

    function renderHomeCourses() {
        const host = document.getElementById("homeCourses");
        if (!host) return;

        if (typeof COURSE_LIST === "undefined") {
            host.textContent = "Courses are currently unavailable.";
            console.error("LearnHub: COURSE_LIST is not defined.");
            return;
        }

        host.innerHTML = COURSE_LIST.map(course => `
            <article class="course-card">
                <div class="course-icon">${safeText(course.icon || "📘")}</div>
                <span class="course-category">${safeText(course.category || "")}</span>
                <h3>${safeText(course.name)}</h3>
                <p>${safeText(course.description || "")}</p>
                <span class="course-duration">${safeText(course.duration || "")}</span>
                <div class="course-price">
                    ₹${Number(COURSE_PRICE).toLocaleString("en-IN")}
                </div>
                <button type="button"
                    class="btn btn-dark btn-block home-enroll">
                    Login to enroll →
                </button>
            </article>
        `).join("");

        host.querySelectorAll(".home-enroll").forEach(button => {
            button.addEventListener("click", () => openModal("student"));
        });
    }

    /* MODAL EVENTS */

    document.getElementById("openLogin")
        ?.addEventListener("click", () => openModal("student"));

    document.querySelectorAll(".role-login").forEach(button => {
        button.addEventListener("click", () => {
            openModal(button.dataset.role || "student");
        });
    });

    document.getElementById("closeModal")
        ?.addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    document.getElementById("loginTab")
        ?.addEventListener("click", () => switchForm("login"));

    document.getElementById("registerTab")
        ?.addEventListener("click", () => switchForm("register"));

    document.getElementById("showRegister")
        ?.addEventListener("click", event => {
            event.preventDefault();
            switchForm("register");
        });

    document.getElementById("showLogin")
        ?.addEventListener("click", event => {
            event.preventDefault();
            switchForm("login");
        });

    /* PASSWORD VISIBILITY */

    document.querySelectorAll(".password-toggle").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.target);
            if (!input) return;

            input.type = input.type === "password" ? "text" : "password";
            button.textContent = input.type === "password" ? "Show" : "Hide";
        });
    });

    /* LOGIN */

    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const button = document.getElementById("loginSubmit");
        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;
        const selectedRole = document.getElementById("loginRole").value.toLowerCase();

        button.disabled = true;
        button.textContent = "Signing in...";
        showMessage("loginMessage", "");

        try {
            if (!window.db) {
                throw new Error("Supabase connection is unavailable. Check supabase.js.");
            }

            const { data, error } = await window.db.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            const profile = await getMyProfile(data.user);
            const actualRole = String(profile.role || "").toLowerCase();

            if (actualRole !== selectedRole) {
                await window.db.auth.signOut();

                throw new Error(
                    "This account belongs to the " + actualRole +
                    " portal. Please select the correct login."
                );
            }

            window.location.replace(pageForRole(actualRole));

        } catch (error) {
            showMessage("loginMessage", error.message || "Login failed.");
        } finally {
            button.disabled = false;
            button.textContent = "Login →";
        }
    });

    /* STUDENT REGISTRATION */

    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        const name = document.getElementById("registerName").value.trim();
        const email = document.getElementById("registerEmail").value.trim();
        const password = document.getElementById("registerPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;
        const button = document.getElementById("registerSubmit");

        showMessage("registerMessage", "");

        if (password.length < 6) {
            showMessage("registerMessage", "Password must contain at least 6 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showMessage("registerMessage", "Passwords do not match.");
            return;
        }

        if (!name) {
            showMessage("registerMessage", "Please enter your full name.");
            return;
        }

        button.disabled = true;
        button.textContent = "Creating account...";

        try {
            if (!window.db) {
                throw new Error("Supabase connection is unavailable. Check supabase.js.");
            }

            const { data, error } = await window.db.auth.signUp({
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
                const profile = await getMyProfile(data.user);

                if (String(profile.role || "").toLowerCase() !== "student") {
                    throw new Error("New registrations must be student accounts.");
                }

                window.location.replace("student.html");
            } else {
                showMessage(
                    "registerMessage",
                    "Account created! Verify your email, then return and log in.",
                    "success"
                );
                registerForm.reset();
            }

        } catch (error) {
            showMessage("registerMessage", error.message || "Registration failed.");
        } finally {
            button.disabled = false;
            button.textContent = "Create Account →";
        }
    });

    /* INITIALIZE */

    renderHomeCourses();

    if (new URLSearchParams(window.location.search).get("login") === "1") {
        openModal("student");
    }

});
