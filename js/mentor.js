
document.addEventListener("DOMContentLoaded", async () => {
    const supabase = window.supabaseClient;

    const courseTable = document.getElementById("mentorCourseTable");
    const studentTable = document.getElementById("mentorStudentTable");
    const courseSelect = document.getElementById("scheduleCourse");
    const scheduleForm = document.getElementById("scheduleForm");
    const scheduleMessage = document.getElementById("scheduleMessage");

    // Check login
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
        window.location.href = "index.html";
        return;
    }

    const user = sessionData.session.user;

    // Verify mentor role
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

    if (profileError || !profile || profile.role !== "mentor") {
        alert("Mentor access only.");
        await supabase.auth.signOut();
        window.location.href = "index.html";
        return;
    }

    document.getElementById("mentorWelcome").textContent =
        `Welcome, ${profile.full_name}!`;

    let courses = [];

    async function loadDashboard() {
        courseTable.innerHTML = "<tr><td colspan='5'>Loading...</td></tr>";
        studentTable.innerHTML = "<tr><td colspan='4'>Loading...</td></tr>";

        // Load courses assigned to this mentor
        const { data: courseData, error: courseError } = await supabase
            .from("courses")
            .select("*")
            .eq("mentor_id", user.id)
            .order("name");

        if (courseError) {
            courseTable.innerHTML =
                `<tr><td colspan="5">${courseError.message}</td></tr>`;
            return;
        }

        courses = courseData || [];

        // Load enrollments for these courses
        const courseNames = courses.map(course => course.name);

        let enrollments = [];

        if (courseNames.length > 0) {
            const { data, error } = await supabase
                .from("enrollments")
                .select("*")
                .in("course_name", courseNames);

            if (error) {
                studentTable.innerHTML =
                    `<tr><td colspan="4">${error.message}</td></tr>`;
                return;
            }

            enrollments = data || [];
        }

        // Load student profiles
        const studentIds = [
            ...new Set(enrollments.map(item => item.student_id))
        ];

        let students = [];

        if (studentIds.length > 0) {
            const { data, error } = await supabase
                .from("profiles")
                .select("id, full_name, email")
                .in("id", studentIds);

            if (error) {
                studentTable.innerHTML =
                    `<tr><td colspan="4">${error.message}</td></tr>`;
                return;
            }

            students = data || [];
        }

        renderCourses(enrollments);
        renderStudents(enrollments, students);

        document.getElementById("totalCourses").textContent =
            courses.length;

        document.getElementById("totalStudents").textContent =
            studentIds.length;

        document.getElementById("scheduledCourses").textContent =
            courses.filter(c => c.start_at && c.end_at).length;

        // Update course dropdown
        courseSelect.innerHTML =
            '<option value="">Choose a course</option>';

        courses.forEach(course => {
            const option = document.createElement("option");
            option.value = course.id;
            option.textContent = course.name;
            courseSelect.appendChild(option);
        });
    }

    function formatDate(value) {
        if (!value) return "Not scheduled";

        return new Date(value).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function renderCourses(enrollments) {
        courseTable.replaceChildren();

        if (courses.length === 0) {
            courseTable.innerHTML =
                "<tr><td colspan='5'>No courses assigned to you.</td></tr>";
            return;
        }

        courses.forEach(course => {
            const count = enrollments.filter(
                e => e.course_name === course.name
            ).length;

            const row = document.createElement("tr");

            const values = [
                course.name,
                count,
                formatDate(course.start_at),
                formatDate(course.end_at)
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actionCell = document.createElement("td");
            const button = document.createElement("button");

            button.className = "btn btn-primary";
            button.textContent = "Schedule";

            button.addEventListener("click", () => {
                courseSelect.value = course.id;

                document.getElementById("startDate").value =
                    toLocalInput(course.start_at);

                document.getElementById("endDate").value =
                    toLocalInput(course.end_at);

                document.getElementById("schedule")
                    .scrollIntoView({ behavior: "smooth" });
            });

            actionCell.appendChild(button);
            row.appendChild(actionCell);

            courseTable.appendChild(row);
        });
    }

    function toLocalInput(value) {
        if (!value) return "";

        const date = new Date(value);
        const offset = date.getTimezoneOffset() * 60000;

        return new Date(date.getTime() - offset)
            .toISOString()
            .slice(0, 16);
    }

    function renderStudents(enrollments, students) {
        studentTable.replaceChildren();

        if (enrollments.length === 0) {
            studentTable.innerHTML =
                "<tr><td colspan='4'>No enrolled students yet.</td></tr>";
            return;
        }

        enrollments.forEach(enrollment => {
            const student = students.find(
                s => s.id === enrollment.student_id
            );

            const row = document.createElement("tr");

            const values = [
                student?.full_name || "Unknown",
                student?.email || "Unavailable",
                enrollment.course_name,
                formatDate(enrollment.enrolled_at)
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            studentTable.appendChild(row);
        });
    }

    // Save or update course schedule
    scheduleForm.addEventListener("submit", async event => {
        event.preventDefault();

        const courseId = courseSelect.value;
        const startValue = document.getElementById("startDate").value;
        const endValue = document.getElementById("endDate").value;

        const start = new Date(startValue);
        const end = new Date(endValue);

        if (!courseId || !startValue || !endValue) {
            scheduleMessage.textContent =
                "Please complete all fields.";
            return;
        }

        if (end <= start) {
            scheduleMessage.textContent =
                "End date must be after start date.";
            return;
        }

        scheduleMessage.textContent = "Saving schedule...";

        const { error } = await supabase
            .from("courses")
            .update({
                start_at: start.toISOString(),
                end_at: end.toISOString()
            })
            .eq("id", courseId)
            .eq("mentor_id", user.id);

        if (error) {
            scheduleMessage.textContent = error.message;
            return;
        }

        scheduleMessage.textContent =
            "Course schedule updated successfully!";

        await loadDashboard();
    });

    await loadDashboard();
});
