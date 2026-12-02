
document.addEventListener("DOMContentLoaded", async () => {
    const supabase = window.supabaseClient;

    const userTable = document.getElementById("adminUserTable");
    const courseTable = document.getElementById("adminCourseTable");
    const enrollmentTable = document.getElementById("adminEnrollmentTable");

    let allUsers = [];
    let allCourses = [];
    let allEnrollments = [];

    // Check authentication
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
        window.location.href = "index.html";
        return;
    }

    const user = sessionData.session.user;

    // Verify admin role
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

    if (profileError || !profile || profile.role !== "admin") {
        alert("Admin access only.");
        await supabase.auth.signOut();
        window.location.href = "index.html";
        return;
    }

    document.getElementById("adminWelcome").textContent =
        `Welcome, ${profile.full_name}!`;

    // Date formatter
    function formatDate(value) {
        if (!value) return "Not scheduled";

        return new Date(value).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    // Create table cells safely
    function addCell(row, value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "—";
        row.appendChild(cell);
    }

    // Load dashboard data
    async function loadDashboard() {
        userTable.innerHTML =
            "<tr><td colspan='4'>Loading users...</td></tr>";

        courseTable.innerHTML =
            "<tr><td colspan='5'>Loading courses...</td></tr>";

        enrollmentTable.innerHTML =
            "<tr><td colspan='5'>Loading enrollments...</td></tr>";

        const [usersResult, coursesResult, enrollmentsResult] =
            await Promise.all([
                supabase.from("profiles").select("*").order("created_at", {
                    ascending: false
                }),

                supabase.from("courses").select("*").order("name"),

                supabase.from("enrollments").select("*").order("enrolled_at", {
                    ascending: false
                })
            ]);

        const error =
            usersResult.error ||
            coursesResult.error ||
            enrollmentsResult.error;

        if (error) {
            userTable.innerHTML =
                `<tr><td colspan="4">${error.message}</td></tr>`;

            courseTable.innerHTML =
                "<tr><td colspan='5'>Could not load courses.</td></tr>";

            enrollmentTable.innerHTML =
                "<tr><td colspan='5'>Could not load enrollments.</td></tr>";

            return;
        }

        allUsers = usersResult.data || [];
        allCourses = coursesResult.data || [];
        allEnrollments = enrollmentsResult.data || [];

        // Dashboard statistics
        document.getElementById("totalUsers").textContent =
            allUsers.length;

        document.getElementById("totalStudents").textContent =
            allUsers.filter(u => u.role === "student").length;

        document.getElementById("totalMentors").textContent =
            allUsers.filter(u => u.role === "mentor").length;

        document.getElementById("totalEnrollments").textContent =
            allEnrollments.length;

        renderUsers(allUsers);
        renderCourses();
        renderEnrollments(allEnrollments);
    }

    // Display registered users
    function renderUsers(users) {
        userTable.replaceChildren();

        if (users.length === 0) {
            userTable.innerHTML =
                "<tr><td colspan='4'>No users found.</td></tr>";
            return;
        }

        users.forEach(person => {
            const row = document.createElement("tr");

            addCell(row, person.full_name);
            addCell(row, person.email);
            addCell(row, person.role);
            addCell(row, formatDate(person.created_at));

            userTable.appendChild(row);
        });
    }

    // Display courses
    function renderCourses() {
        courseTable.replaceChildren();

        if (allCourses.length === 0) {
            courseTable.innerHTML =
                "<tr><td colspan='5'>No courses available.</td></tr>";
            return;
        }

        allCourses.forEach(course => {
            const row = document.createElement("tr");

            addCell(row, course.name);
            addCell(row, course.duration);
            addCell(row, `₹${course.price}`);
            addCell(row, formatDate(course.start_at));
            addCell(row, formatDate(course.end_at));

            courseTable.appendChild(row);
        });
    }

    // Display all enrollments
    function renderEnrollments(enrollments) {
        enrollmentTable.replaceChildren();

        if (enrollments.length === 0) {
            enrollmentTable.innerHTML =
                "<tr><td colspan='5'>No enrollments found.</td></tr>";
            return;
        }

        enrollments.forEach(enrollment => {
            const student = allUsers.find(
                person => person.id === enrollment.student_id
            );

            const row = document.createElement("tr");

            addCell(row, student?.full_name || "Unknown Student");
            addCell(row, student?.email || "Unavailable");
            addCell(row, enrollment.course_name);
            addCell(row, `₹${enrollment.course_price}`);
            addCell(row, formatDate(enrollment.enrolled_at));

            enrollmentTable.appendChild(row);
        });
    }

    // Search registered users
    document.getElementById("userSearch")
        .addEventListener("input", event => {
            const search = event.target.value.toLowerCase();

            const filtered = allUsers.filter(person =>
                (person.full_name || "").toLowerCase().includes(search) ||
                (person.email || "").toLowerCase().includes(search) ||
                (person.role || "").toLowerCase().includes(search)
            );

            renderUsers(filtered);
        });

    // Search enrollments
    document.getElementById("enrollmentSearch")
        .addEventListener("input", event => {
            const search = event.target.value.toLowerCase();

            const filtered = allEnrollments.filter(enrollment => {
                const student = allUsers.find(
                    person => person.id === enrollment.student_id
                );

                return (
                    (student?.full_name || "").toLowerCase().includes(search) ||
                    (student?.email || "").toLowerCase().includes(search) ||
                    (enrollment.course_name || "").toLowerCase().includes(search)
                );
            });

            renderEnrollments(filtered);
        });

    await loadDashboard();
});
