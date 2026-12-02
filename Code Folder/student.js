
/* =====================================
   LEARNHUB - STUDENT DASHBOARD
   Uses the original ZIP database schema
===================================== */

let studentSession = null;

async function startStudentPage() {
    try {
        studentSession = await requireRole("student");
        if (!studentSession) return;

        await loadStudentPage();
    } catch (error) {
        console.error("Student dashboard:", error);
        const host = document.getElementById("studentCourses");

        if (host) {
            host.innerHTML = `
                <div class="empty-state">
                    Unable to load dashboard: ${safeText(error.message)}
                </div>`;
        }
    }
}

async function loadStudentPage() {
    const [enrollResult, courseResult] = await Promise.all([
        db.from("enrollments")
            .select("id, student_id, course_name, course_price, enrolled_at")
            .eq("student_id", studentSession.user.id)
            .order("enrolled_at", { ascending: false }),

        db.from("courses")
            .select("course_name, start_at, end_at, announcement, updated_at")
            .order("course_name")
    ]);

    const myHost = document.getElementById("studentCourses");
    const availHost = document.getElementById("availableCourses");

    if (enrollResult.error) throw enrollResult.error;
    if (courseResult.error) throw courseResult.error;

    const enrollments = enrollResult.data || [];
    const courses = courseResult.data || [];

    const enrolledNames = new Set(
        enrollments.map(item => item.course_name)
    );

    document.getElementById("myCount").textContent =
        enrollments.length;

    document.getElementById("availableCount").textContent =
        Math.max(0, COURSE_LIST.length - enrolledNames.size);

    document.getElementById("learningStatus").textContent =
        enrollments.length ? "Active" : "Ready";

    // MY ENROLLED COURSES

    if (!enrollments.length) {
        myHost.innerHTML = `
            <div class="empty-state full-span">
                <h3>You haven't enrolled yet</h3>
                <p>Choose a course below to begin learning.</p>
                <a class="btn btn-primary" href="#available">
                    Explore courses
                </a>
            </div>`;
    } else {
        myHost.innerHTML = enrollments.map(enrollment => {
            const schedule = courses.find(
                course => course.course_name === enrollment.course_name
            ) || {};

            const status = courseStatus(
                schedule.start_at,
                schedule.end_at
            );

            return `
                <article class="course-card enrolled-card">
                    <div class="card-topline">
                        <span class="status-pill ${status.toLowerCase()}">
                            ${status}
                        </span>
                        <span class="course-category">ENROLLED</span>
                    </div>

                    <h3>${safeText(enrollment.course_name)}</h3>

                    <p>
                        Enrollment date:
                        ${formatDateTime(enrollment.enrolled_at)}
                    </p>

                    <div class="schedule-box">
                        <div>
                            <small>Course starts</small>
                            <strong>
                                ${formatDateTime(schedule.start_at)}
                            </strong>
                        </div>

                        <div>
                            <small>Course ends</small>
                            <strong>
                                ${formatDateTime(schedule.end_at)}
                            </strong>
                        </div>
                    </div>

                    <p class="muted small">
                        Fee recorded: ₹${Number(
                            enrollment.course_price || COURSE_PRICE
                        ).toLocaleString("en-IN")}
                    </p>
                </article>`;
        }).join("");
    }

    // AVAILABLE COURSES

    availHost.innerHTML = COURSE_LIST.map(course => {
        const enrolled = enrolledNames.has(course.name);

        return `
            <article class="course-card">
                <div class="course-icon">${course.icon}</div>

                <span class="course-category">
                    ${safeText(course.category)}
                </span>

                <h3>${safeText(course.name)}</h3>

                <p>${safeText(course.description)}</p>

                <span class="course-duration">
                    ${safeText(course.duration)}
                </span>

                <div class="course-price">
                    ₹${COURSE_PRICE.toLocaleString("en-IN")}
                </div>

                ${
                    enrolled
                    ? `<button class="btn btn-success btn-block" disabled>
                        Already enrolled ✓
                       </button>`
                    : `<button class="btn btn-primary btn-block enroll-btn"
                        data-course="${safeText(course.name)}">
                        Enroll now →
                       </button>`
                }
            </article>`;
    }).join("");

    availHost.querySelectorAll(".enroll-btn").forEach(button => {
        button.addEventListener("click", () => {
            enrollInCourse(button.dataset.course, button);
        });
    });

    // ANNOUNCEMENTS

    await loadStudentAnnouncements(enrolledNames);
}

async function enrollInCourse(courseName, button) {
    const course = COURSE_LIST.find(
        item => item.name === courseName
    );

    if (!course) {
        alert("Course not found.");
        return;
    }

    const confirmed = confirm(
        `Confirm enrollment in ${courseName} for ₹${COURSE_PRICE.toLocaleString("en-IN")}?\n\n` +
        "This records enrollment only; online payment is not enabled."
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Enrolling...";

    try {
        const { error } = await db.from("enrollments").insert({
            student_id: studentSession.user.id,
            course_name: courseName,
            course_price: COURSE_PRICE
        });

        if (error) {
            if (error.code === "23505") {
                throw new Error("You are already enrolled in this course.");
            }
            throw error;
        }

        alert("Enrollment successful!");
        await loadStudentPage();

    } catch (error) {
        alert("Enrollment failed: " + error.message);
        button.disabled = false;
        button.textContent = "Enroll now →";
    }
}

async function loadStudentAnnouncements(enrolledNames) {
    const host = document.getElementById("studentAnnouncements");

    const courseNames = [...enrolledNames];

    if (!courseNames.length) {
        host.innerHTML = `
            <div class="empty-state">
                Enroll in a course to receive mentor announcements.
            </div>`;
        return;
    }

    const { data, error } = await db
        .from("courses")
        .select("course_name, announcement, updated_at")
        .in("course_name", courseNames);

    if (error) {
        host.innerHTML = `
            <div class="empty-state">
                Could not load announcements:
                ${safeText(error.message)}
            </div>`;
        return;
    }

    const announcements = (data || []).filter(
        course => course.announcement &&
                  course.announcement.trim() !== ""
    );

    host.innerHTML = announcements.length
        ? announcements.map(course => `
            <article class="announcement-card">
                <strong>${safeText(course.course_name)}</strong>
                <p>${safeText(course.announcement)}</p>
                <small>
                    Updated ${formatDateTime(course.updated_at)}
                </small>
            </article>
        `).join("")
        : `
            <div class="empty-state">
                No announcements for your enrolled courses yet.
            </div>`;
}

startStudentPage();
