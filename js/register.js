
const registerForm = document.getElementById("registerForm");
const registerMessage = document.getElementById("registerMessage");

// Hash password using SHA-256
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);

    const hashBuffer = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hashBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Show / Hide password
document.querySelectorAll("[data-target]").forEach(button => {
    button.addEventListener("click", function () {
        const input = document.getElementById(
            this.getAttribute("data-target")
        );

        input.type = input.type === "password" ? "text" : "password";
    });
});

registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("registerEmail").value.trim().toLowerCase();
    const phone = document.getElementById("phone").value.trim();
    const accountType = document.getElementById("accountType").value;
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const terms = document.getElementById("terms").checked;

    if (password.length < 8) {
        registerMessage.textContent = "Password must be at least 8 characters.";
        return;
    }

    if (password !== confirmPassword) {
        registerMessage.textContent = "Passwords do not match.";
        return;
    }

    if (!accountType) {
        registerMessage.textContent = "Please select an account type.";
        return;
    }

    if (!terms) {
        registerMessage.textContent = "Please accept the terms.";
        return;
    }

    try {
        const users = JSON.parse(localStorage.getItem("elderCareUsers")) || [];

        const existingUser = users.find(user => user.email === email);

        if (existingUser) {
            registerMessage.textContent = "This email is already registered.";
            return;
        }

        const passwordHash = await hashPassword(password);

        const newUser = {
            fullName,
            email,
            phone,
            accountType,
            passwordHash
        };

        users.push(newUser);

        localStorage.setItem("elderCareUsers", JSON.stringify(users));

        registerMessage.textContent = "Account created successfully! Redirecting to login...";

        registerForm.reset();

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

    } catch (error) {
        registerMessage.textContent = "Something went wrong. Please try again.";
        console.error(error);
    }
});
