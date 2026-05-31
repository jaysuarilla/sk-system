// Default Admin
if (!localStorage.getItem("users")) {
    const defaultUsers = [
        { username: "admin", password: "admin123", role: "admin" }
    ];
    localStorage.setItem("users", JSON.stringify(defaultUsers));
}

// REGISTER
function register() {
    let users = JSON.parse(localStorage.getItem("users"));

    let username = document.getElementById("regUsername").value;
    let password = document.getElementById("regPassword").value;
    let role = document.getElementById("regRole").value;
    let message = document.getElementById("regMessage");

    if (username === "" || password === "") {
        message.innerHTML = "Please fill all fields.";
        return;
    }

    let exists = users.find(user => user.username === username);
    if (exists) {
        message.innerHTML = "Username already exists!";
        return;
    }

    users.push({ username, password, role });
    localStorage.setItem("users", JSON.stringify(users));

    message.innerHTML = "Registration successful!";
}

// LOGIN
function login() {
    let users = JSON.parse(localStorage.getItem("users"));

    let username = document.getElementById("username").value;
    let password = document.getElementById("password").value;
    let role = document.getElementById("role").value;
    let message = document.getElementById("message");

    let user = users.find(user =>
        user.username === username &&
        user.password === password &&
        user.role === role
    );

    if (!user) {
        message.innerHTML = "Invalid credentials!";
        return;
    }

    localStorage.setItem("currentUser", JSON.stringify(user));
    window.location.href = "dashboard.html";
}

// DASHBOARD
if (window.location.pathname.includes("dashboard.html")) {
    let user = JSON.parse(localStorage.getItem("currentUser"));

    if (!user) {
        window.location.href = "index.html";
    }

    document.getElementById("welcome").innerText =
        "Welcome " + user.role.toUpperCase();

    let content = document.getElementById("content");

    if (user.role === "admin") {
        // create left-side horizontal nav for admin
        let nav = document.getElementById("adminNav");
        if (nav) {
            nav.innerHTML = `
                <ul>
                    <li><a href="#registered-applicant">Registered Applicant</a></li>
                    <li><a href="#approved-applicant">Approved Applicant</a></li>
                    <li><a href="#rejected-applicant">Rejected Applicant</a></li>
                    <li><a href="#sk-logs">SK Logs</a></li>
                    <li><a href="#scholarship-form">Scholarship Form</a></li>
                </ul>
            `;
        }

        content.innerHTML = `
            <p>✔ Manage Applicants</p>
            <p>✔ Approve / Reject</p>
            <p>✔ View Attendance Logs</p>
            <p>✔ Manage Residents & Members</p>
        `;
    }

    if (user.role === "resident") {
        content.innerHTML = `
            <p>✔ Apply for Scholarship</p>
            <p>✔ View Application Status</p>
            <p style="color:red;">✖ Cannot approve applications</p>
        `;
    }

    if (user.role === "member") {
        content.innerHTML = `
            <p>✔ View Attendance</p>
            <p>✔ View Approved Applicants</p>
            <p style="color:red;">✖ Limited Access</p>
        `;
    }
}

// LOGOUT
function logout() {
    localStorage.removeItem("currentUser");
    window.location.href = "index.html";
}