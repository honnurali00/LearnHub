
document.addEventListener("DOMContentLoaded", async () => {
    const supabase = window.supabaseClient;

    const availableContainer = document.getElementById("availableCourses");
    const enrolledContainer = document.getElementById("myCourses");

    let currentUser;
    let courses = [];
    let enrollments = [];

    // Check logged-in user
    const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "index.html";
        return;
    }

    currentUser = sessionData.session.user;

    // Check student role
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

    if (profileError || !profile || profile.role !== "student") {
        alert("Student access only.");
        await supabase.auth.signOut();
        window.location.href = "index.html";
        return;
    }

    document.getElementById("studentWelcome").textContent =
        `Welcome, ${profile.full_name}!`;

    // Load courses and this student's enrollments
    async function loadDashboard() {
        availableContainer.textContent = "Loading courses...";
        enrolledContainer.textContent = "Loading your courses...";

        const { data: courseData, error: courseError } =
            await supabase.from("courses").select("*").order("name");

        const { data: enrollmentData, error: enrollmentError } =
            await supabase
                .from("enrollments")
                .select("*")
                .eq("student_id", currentUser.id);

        if (courseError || enrollmentError) {
            availableContainer.textContent =
                courseError?.message || enrollmentError?.message;

            enrolledContainer.textContent = "Could not load courses.";
            return;
        }

        courses = courseData || [];
        enrollments = enrollmentData || [];

        renderDashboard();
    }

    // Format dates
    function formatDate(value) {
        if (!value) return "Not scheduled";

        return new Date(value).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    // Determine course status
    function getStatus(course) {
        const now = new Date();

        if (!course.start_at || !course.end_at) {
            return "Schedule Pending";
        }

        const start = new Date(course.start_at);
        const end = new Date(course.end_at);

        if (now < start) return "Upcoming";
        if (now > end) return "Completed";

        return "Ongoing";
    }

    // Render dashboard
    function renderDashboard() {
        const enrolledNames = enrollments.map(e => e.course_name);

        const available = courses.filter(
            course => !enrolledNames.includes(course.name)
        );

        const ongoing = enrollments.filter(enrollment => {
            const course = courses.find(
                c => c.name === enrollment.course_name
            );

            return course && getStatus(course) === "Ongoing";
        });

        document.getElementById("availableCount").textContent =
            available.length;

        document.getElementById("enrolledCount").textContent =
            enrollments.length;

        document.getElementById("ongoingCount").textContent =
            ongoing.length;

        // Available courses
        availableContainer.replaceChildren();

        if (available.length === 0) {
            availableContainer.textContent =
                "You have enrolled in all available courses!";
        }

        available.forEach(course => {
            const card = document.createElement("div");
            card.className = "course-card";

            const title = document.createElement("h3");
            title.textContent = course.name;

            const description = document.createElement("p");
            description.textContent = course.description;

            const duration = document.createElement("p");
            duration.textContent = `Duration: ${course.duration}`;

            const price = document.createElement("h3");
            price.textContent = `₹${course.price}`;

            const button = document.createElement("button");
            button.className = "btn btn-primary";
            button.textContent = "Enroll Now";

            button.addEventListener("click", () => enrollCourse(course));

            card.append(title, description, duration, price, button);
            availableContainer.appendChild(card);
        });

        // Enrolled courses
        enrolledContainer.replaceChildren();

        if (enrollments.length === 0) {
            enrolledContainer.textContent =
                "You haven't enrolled in any courses yet.";
        }

        enrollments.forEach(enrollment => {
            const course = courses.find(
                c => c.name === enrollment.course_name
            );

            const card = document.createElement("div");
            card.className = "course-card";

            const title = document.createElement("h3");
            title.textContent = enrollment.course_name;

            const status = document.createElement("p");
            status.textContent = `Status: ${
                course ? getStatus(course) : "Schedule Pending"
            }`;

            const start = document.createElement("p");
            start.textContent =
                `Starts: ${formatDate(course?.start_at)}`;

            const end = document.createElement("p");
            end.textContent =
                `Ends: ${formatDate(course?.end_at)}`;

            const enrolled = document.createElement("p");
            enrolled.textContent =
                `Enrolled: ${formatDate(enrollment.enrolled_at)}`;

            card.append(title, status, start, end, enrolled);
            enrolledContainer.appendChild(card);
        });
    }

    // Enroll in a course
    async function enrollCourse(course) {
        const alreadyEnrolled = enrollments.some(
            e => e.course_name === course.name
        );

        if (alreadyEnrolled) {
            alert("You are already enrolled in this course.");
            return;
        }

        const { error } = await supabase
            .from("enrollments")
            .insert({
                student_id: currentUser.id,
                course_name: course.name,
                course_price: course.price
            });

        if (error) {
            alert("Enrollment failed: " + error.message);
            return;
        }

        alert(`Successfully enrolled in ${course.name}!`);
        await loadDashboard();
    }

    await loadDashboard();
});
