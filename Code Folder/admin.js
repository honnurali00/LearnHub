
/* =====================================
   LEARNHUB - ADMIN DASHBOARD
   Original ZIP database structure
===================================== */

let adminSession = null;
let adminProfiles = [];
let adminEnrollments = [];
let adminCourses = [];

async function startAdminPage() {
    try {
        adminSession = await requireRole("admin");
        if (!adminSession) return;

        document.getElementById("refreshAdmin")
            ?.addEventListener("click", loadAdminPage);

        document.getElementById("accountSearch")
            ?.addEventListener("input", renderAdminUsers);

        document.getElementById("roleFilter")
            ?.addEventListener("change", renderAdminUsers);

        document.getElementById("enrollmentSearch")
            ?.addEventListener("input", renderAdminEnrollments);

        await loadAdminPage();

    } catch (error) {
        console.error("Admin dashboard error:", error);
        showAdminError(error.message);
    }
}

function showAdminError(message) {
    const users = document.getElementById("adminUsers");
    const enrollments = document.getElementById("adminEnrollmentRows");

    if (users) {
        users.innerHTML = `
            <tr><td colspan="4">
                Error loading users: ${safeText(message)}
            </td></tr>`;
    }

    if (enrollments) {
        enrollments.innerHTML = `
            <tr><td colspan="5">
                Error loading enrollments.
            </td></tr>`;
    }
}

async function loadAdminPage() {
    const refreshButton = document.getElementById("refreshAdmin");

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";
    }

    try {
        const [profileResult, enrollmentResult, courseResult] =
            await Promise.all([
                db.from("profiles")
                    .select("id, full_name, email, role")
                    .order("full_name"),

                db.from("enrollments")
                    .select(
                        "id, student_id, course_name, course_price, enrolled_at"
                    )
                    .order("enrolled_at", { ascending: false }),

                db.from("courses")
                    .select("course_name")
                    .order("course_name")
            ]);

        if (profileResult.error) throw profileResult.error;
        if (enrollmentResult.error) throw enrollmentResult.error;
        if (courseResult.error) throw courseResult.error;

        adminProfiles = profileResult.data || [];
        adminEnrollments = enrollmentResult.data || [];
        adminCourses = courseResult.data || [];

        renderAdminStats();
        renderAdminCourseTotals();
        renderAdminUsers();
        renderAdminEnrollments();

    } catch (error) {
        console.error("Admin data loading failed:", error);
        showAdminError(error.message);
        alert("Unable to load admin dashboard: " + error.message);

    } finally {
        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "Refresh";
        }
    }
}

function getRoleCount(role) {
    return adminProfiles.filter(profile =>
        String(profile.role || "").toLowerCase() === role
    ).length;
}

function renderAdminStats() {
    document.getElementById("adminTotalUsers").textContent =
        adminProfiles.length;

    document.getElementById("adminStudents").textContent =
        getRoleCount("student");

    document.getElementById("adminMentors").textContent =
        getRoleCount("mentor");

    document.getElementById("adminAdmins").textContent =
        getRoleCount("admin");

    document.getElementById("adminEnrollmentsCount").textContent =
        adminEnrollments.length;
}

function renderAdminCourseTotals() {
    const host = document.getElementById("adminCourseTotals");

    if (!adminCourses.length) {
        host.innerHTML = `
            <div class="empty-state">No courses found.</div>`;
        return;
    }

    host.innerHTML = adminCourses.map(course => {
        const count = adminEnrollments.filter(enrollment =>
            enrollment.course_name === course.course_name
        ).length;

        return `
            <article class="stat-card">
                <span>${safeText(course.course_name)}</span>
                <strong>${count} enrolled</strong>
            </article>`;
    }).join("");
}

function renderAdminUsers() {
    const host = document.getElementById("adminUsers");

    const term = document.getElementById("accountSearch")
        .value.toLowerCase().trim();

    const selectedRole = document.getElementById("roleFilter").value;

    const rows = adminProfiles.filter(profile => {
        const role = String(profile.role || "").toLowerCase();

        const matchesRole =
            !selectedRole || role === selectedRole;

        const matchesSearch = [
            profile.full_name,
            profile.email,
            profile.id
        ].some(value =>
            String(value || "").toLowerCase().includes(term)
        );

        return matchesRole && matchesSearch;
    });

    host.innerHTML = rows.length
        ? rows.map(profile => `
            <tr>
                <td>${safeText(profile.full_name || "Unnamed")}</td>
                <td>${safeText(profile.email || "Not available")}</td>
                <td>
                    <span class="role-tag ${safeText(
                        String(profile.role || "").toLowerCase()
                    )}">
                        ${safeText(profile.role || "Unknown")}
                    </span>
                </td>
                <td class="id-cell">${safeText(profile.id)}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="4">No matching accounts found.</td></tr>`;
}

function renderAdminEnrollments() {
    const host = document.getElementById("adminEnrollmentRows");

    const term = document.getElementById("enrollmentSearch")
        .value.toLowerCase().trim();

    const rows = adminEnrollments.map(enrollment => {
        const profile = adminProfiles.find(item =>
            item.id === enrollment.student_id
        ) || {};

        return { ...enrollment, profile };
    }).filter(item => [
        item.profile.full_name,
        item.profile.email,
        item.course_name
    ].some(value =>
        String(value || "").toLowerCase().includes(term)
    ));

    host.innerHTML = rows.length
        ? rows.map(item => `
            <tr>
                <td>${safeText(item.profile.full_name || "Student")}</td>
                <td>${safeText(item.profile.email || "Not available")}</td>
                <td>${safeText(item.course_name)}</td>
                <td>${formatDateTime(item.enrolled_at)}</td>
                <td>
                    ₹${Number(
                        item.course_price || COURSE_PRICE
                    ).toLocaleString("en-IN")}
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="5">No matching enrollments.</td></tr>`;
}

startAdminPage();
