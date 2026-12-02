
/* =====================================
   LEARNHUB - SHARED AUTHENTICATION
===================================== */

function getDisplayName(user, profile) {
    return profile?.full_name ||
        user?.user_metadata?.full_name ||
        user?.email?.split("@")[0] ||
        "User";
}

function normalizeRole(role) {
    return String(role || "").trim().toLowerCase();
}

async function getMyProfile(user) {
    if (!user || !user.id) {
        throw new Error("User session not found. Please log in again.");
    }

    const { data, error } = await db
        .from("profiles")
        .select("id, full_name, role, email")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        throw new Error("Unable to load profile: " + error.message);
    }

    if (data) return data;

    // New public registrations are Student accounts only.
    const newProfile = {
        id: user.id,
        full_name: getDisplayName(user, null),
        email: user.email || "",
        role: "student"
    };

    const { data: created, error: insertError } = await db
        .from("profiles")
        .insert(newProfile)
        .select("id, full_name, role, email")
        .single();

    if (insertError) {
        throw new Error(
            "Profile creation failed: " + insertError.message
        );
    }

    return created;
}

function pageForRole(role) {
    const pages = {
        student: "student.html",
        mentor: "mentor.html",
        admin: "admin.html"
    };

    return pages[normalizeRole(role)] || "index.html";
}

async function requireRole(expectedRole) {
    try {
        const { data, error } = await db.auth.getUser();

        if (error) throw error;

        const user = data.user;

        if (!user) {
            window.location.replace("index.html?login=1");
            return null;
        }

        const profile = await getMyProfile(user);

        const actualRole = normalizeRole(profile.role);
        const requiredRole = normalizeRole(expectedRole);

        if (actualRole !== requiredRole) {
            window.location.replace(pageForRole(actualRole));
            return null;
        }

        const nameElement =
            document.getElementById("currentUserName");

        if (nameElement) {
            nameElement.textContent =
                getDisplayName(user, profile);
        }

        return {
            user: user,
            profile: profile
        };

    } catch (error) {
        console.error("Authentication error:", error);
        alert(error.message || "Authentication failed.");
        return null;
    }
}

async function logout() {
    try {
        const { error } = await db.auth.signOut();

        if (error) throw error;

        window.location.replace("index.html");

    } catch (error) {
        alert("Logout failed: " + error.message);
    }
}

/* =====================================
   DATE AND TEXT HELPERS
===================================== */

function formatDateTime(value) {
    if (!value) return "Not scheduled yet";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not scheduled yet";
    }

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

function courseStatus(start, end) {
    const now = Date.now();

    if (!start || now < new Date(start).getTime()) {
        return "Upcoming";
    }

    if (!end || now <= new Date(end).getTime()) {
        return "Ongoing";
    }

    return "Completed";
}

function safeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}
