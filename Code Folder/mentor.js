
/* =====================================
   LEARNHUB - MENTOR DASHBOARD
===================================== */

document.addEventListener("DOMContentLoaded", async () => {
    const $ = id => document.getElementById(id);
    const client = window.db;

    if (!client) {
        alert("Database connection failed.");
        return;
    }

    let currentUser = null;
    let courses = [];
    let enrollments = [];

    const COURSE_LIST = window.COURSE_LIST || [];

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function formatDate(value) {
        if (!value) return "Not scheduled";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "Not scheduled";

        return date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function showMessage(elementId, message, success = false) {
        const element = $(elementId);

        if (!element) {
            alert(message);
            return;
        }

        element.textContent = message;
        element.style.color = success ? "green" : "red";
    }

    async function checkMentor() {
        const { data, error } = await client.auth.getUser();

        if (error || !data.user) {
            window.location.replace("index.html");
            return false;
        }

        currentUser = data.user;

        const profile = await window.getMyProfile(currentUser);

        if (String(profile.role).toLowerCase() !== "mentor") {
            window.location.replace(window.pageForRole(profile.role));
            return false;
        }

        if ($("mentorName")) {
            $("mentorName").textContent =
                profile.full_name || currentUser.email;
        }

        return true;
    }

    async function loadCourses() {
        const container = $("mentorCourses");
        if (!container) return;

        container.innerHTML = "<p>Loading courses...</p>";

        const { data, error } = await client
            .from("courses")
            .select("*")
            .order("course_name");

        if (error) {
            container.innerHTML = "<p>Unable to load courses.</p>";
            console.error(error);
            return;
        }

        courses = COURSE_LIST.map(item => {
            const saved = (data || []).find(
                course => course.course_name === item.name
            );

            return {
                ...item,
                start_at: saved?.start_at || "",
                end_at: saved?.end_at || ""
            };
        });

        container.innerHTML = "";

        courses.forEach(course => {
            const card = document.createElement("div");
            card.className = "course-card";

            card.innerHTML = `
                <div class="course-icon">${escapeHTML(course.icon || "📘")}</div>
                <h3>${escapeHTML(course.name)}</h3>
                <p>${escapeHTML(course.description)}</p>
                <p><strong>Duration:</strong> ${escapeHTML(course.duration)}</p>

                <label>Course start date</label>
                <input type="date" class="course-start"
                    value="${course.start_at ? course.start_at.slice(0, 10) : ""}">

                <label>Course end date</label>
                <input type="date" class="course-end"
                    value="${course.end_at ? course.end_at.slice(0, 10) : ""}">

                <button class="btn btn-primary save-schedule" type="button">
                    Save Schedule
                </button>
            `;

            card.querySelector(".save-schedule").addEventListener("click", async () => {
                const start = card.querySelector(".course-start").value;
                const end = card.querySelector(".course-end").value;

                if (!start || !end) {
                    showMessage("mentorMessage", "Enter both course dates.");
                    return;
                }

                if (end < start) {
                    showMessage("mentorMessage", "End date cannot be before start date.");
                    return;
                }

                const button = card.querySelector(".save-schedule");
                button.disabled = true;
                button.textContent = "Saving...";

                const { error } = await client
                    .from("courses")
                    .update({
                        start_at: start,
                        end_at: end,
                        updated_by: currentUser.id,
                        updated_at: new Date().toISOString()
                    })
                    .eq("course_name", course.name);

                button.disabled = false;
                button.textContent = "Save Schedule";

                if (error) {
                    showMessage("mentorMessage", error.message);
                    console.error(error);
                    return;
                }

                showMessage(
                    "mentorMessage",
                    "Course schedule updated successfully!",
                    true
                );

                await loadCourses();
            });

            container.appendChild(card);
        });

        updateCourseFilter();
    }

    async function loadEnrollments() {
        const container = $("mentorStudents");
        if (!container) return;

        container.innerHTML = "<p>Loading students...</p>";

        const { data, error } = await client
            .from("enrollments")
            .select("*")
            .order("enrolled_at", { ascending: false });

        if (error) {
            container.innerHTML = "<p>Unable to load students.</p>";
            console.error(error);
            return;
        }

        enrollments = data || [];

        const studentIds = [...new Set(
            enrollments.map(item => item.student_id)
        )];

        let profiles = [];

        if (studentIds.length) {
            const result = await client
                .from("profiles")
                .select("id, full_name, email")
                .in("id", studentIds);

            if (result.error) {
                container.innerHTML = "<p>Unable to load student profiles.</p>";
                console.error(result.error);
                return;
            }

            profiles = result.data || [];
        }

        container.innerHTML = "";

        if (!enrollments.length) {
            container.innerHTML = "<p>No students have enrolled yet.</p>";
        }

        enrollments.forEach(enrollment => {
            const student = profiles.find(
                profile => profile.id === enrollment.student_id
            );

            const row = document.createElement("div");
            row.className = "student-row";

            row.innerHTML = `
                <div>
                    <strong>${escapeHTML(student?.full_name || "Student")}</strong>
                    <p>${escapeHTML(student?.email || "")}</p>
                </div>
                <div>
                    <strong>${escapeHTML(enrollment.course_name)}</strong>
                    <p>Enrolled: ${formatDate(enrollment.enrolled_at)}</p>
                </div>
                <div>₹${Number(enrollment.course_price || 2000)}</div>
            `;

            container.appendChild(row);
        });

        if ($("mentorStudentCount")) {
            $("mentorStudentCount").textContent = studentIds.length;
        }

        if ($("mentorEnrollmentCount")) {
            $("mentorEnrollmentCount").textContent = enrollments.length;
        }

        updateCourseFilter();
    }

    function updateCourseFilter() {
        const filter = $("studentCourseFilter");
        if (!filter) return;

        const selected = filter.value;

        filter.innerHTML = '<option value="">All Courses</option>';

        COURSE_LIST.forEach(course => {
            const option = document.createElement("option");
            option.value = course.name;
            option.textContent = course.name;
            filter.appendChild(option);
        });

        filter.value = selected;
    }

    function filterStudents() {
        const container = $("mentorStudents");
        if (!container) return;

        const search = ($("studentSearch")?.value || "").toLowerCase();
        const courseFilter = $("studentCourseFilter")?.value || "";

        Array.from(container.children).forEach(row => {
            const matchesSearch = row.textContent.toLowerCase().includes(search);
            const matchesCourse =
                !courseFilter || row.textContent.includes(courseFilter);

            row.style.display =
                matchesSearch && matchesCourse ? "" : "none";
        });
    }

    async function publishAnnouncement(event) {
        event.preventDefault();

        const courseName = $("announcementCourse")?.value;
        const message = $("announcementMessage")?.value.trim();

        if (!courseName || !message) {
            showMessage("announcementStatus", "Complete all announcement fields.");
            return;
        }

        const button = $("publishAnnouncement");
        if (button) {
            button.disabled = true;
            button.textContent = "Publishing...";
        }

        const { error } = await client
            .from("announcements")
            .insert({
                course_name: courseName,
                message: message,
                mentor_id: currentUser.id
            });

        if (button) {
            button.disabled = false;
            button.textContent = "Publish Announcement";
        }

        if (error) {
            showMessage("announcementStatus", error.message);
            console.error(error);
            return;
        }

        $("announcementMessage").value = "";

        showMessage(
            "announcementStatus",
            "Announcement published successfully!",
            true
        );

        await loadAnnouncements();
    }

    async function loadAnnouncements() {
        const container = $("mentorAnnouncements");
        if (!container) return;

        const { data, error } = await client
            .from("announcements")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            container.innerHTML = "<p>Unable to load announcements.</p>";
            console.error(error);
            return;
        }

        container.innerHTML = "";

        if (!data || !data.length) {
            container.innerHTML = "<p>No announcements published yet.</p>";
            return;
        }

        data.forEach(item => {
            const card = document.createElement("div");
            card.className = "announcement-card";

            card.innerHTML = `
                <h3>${escapeHTML(item.course_name)}</h3>
                <p>${escapeHTML(item.message)}</p>
                <small>${formatDate(item.created_at)}</small>
            `;

            container.appendChild(card);
        });
    }

    $("announcementForm")?.addEventListener("submit", publishAnnouncement);
    $("studentSearch")?.addEventListener("input", filterStudents);
    $("studentCourseFilter")?.addEventListener("change", filterStudents);

    $("logoutBtn")?.addEventListener("click", async () => {
        await window.logout();
    });

    try {
        const allowed = await checkMentor();

        if (!allowed) return;

        await loadCourses();
        await loadEnrollments();
        await loadAnnouncements();

    } catch (error) {
        console.error(error);
        showMessage("mentorMessage", error.message || "Something went wrong.");
    }
});
