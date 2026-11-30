
const currentUser = JSON.parse(localStorage.getItem("currentUser"));

// Protect dashboard
if (!currentUser) {
    window.location.replace("login.html");
} else {

    // -----------------------------
    // 1. Display User Information
    // -----------------------------

    const firstName = currentUser.fullName.trim().split(/\s+/)[0];
    const initial = currentUser.fullName.trim().charAt(0).toUpperCase();

    document.getElementById("welcomeName").textContent = firstName;
    document.getElementById("topUserName").textContent = currentUser.fullName;
    document.getElementById("topUserType").textContent = currentUser.accountType;
    document.getElementById("userAvatar").textContent = initial;
    document.getElementById("profileAvatar").textContent = initial;
    document.getElementById("profileName").textContent = currentUser.fullName;
    document.getElementById("profileEmail").textContent = currentUser.email;
    document.getElementById("profileType").textContent = currentUser.accountType;
    document.getElementById("profileAccountType").textContent = currentUser.accountType;

    // -----------------------------
    // 2. Logout
    // -----------------------------

    document.getElementById("logoutBtn").addEventListener("click", function () {
        localStorage.removeItem("currentUser");
        window.location.replace("login.html");
    });

    // -----------------------------
    // 3. Mobile Sidebar
    // -----------------------------

    const menuBtn = document.getElementById("menuBtn");
    const sidebar = document.getElementById("sidebar");

    menuBtn.addEventListener("click", function () {
        sidebar.classList.toggle("open");
    });

    document.querySelectorAll(".sidebar-nav a").forEach(link => {
        link.addEventListener("click", function () {
            sidebar.classList.remove("open");
        });
    });

    // -----------------------------
    // 4. Medication Storage
    // -----------------------------

    const medicationStorageKey =
        "elderCareMedications_" + currentUser.email;

    const logStorageKey =
        "elderCareMedicationLog_" + currentUser.email;

    const notifiedStorageKey =
        "elderCareNotified_" + currentUser.email;

    let medications = JSON.parse(
        localStorage.getItem(medicationStorageKey)
    ) || [];

    let medicationLog = JSON.parse(
        localStorage.getItem(logStorageKey)
    ) || {};

    let notifiedReminders = JSON.parse(
        localStorage.getItem(notifiedStorageKey)
    ) || {};

    const medicationModal = document.getElementById("medicationModal");
    const medicationForm = document.getElementById("medicationForm");
    const medicationList = document.getElementById("medicationList");
    const emptyMedication = document.getElementById("emptyMedication");
    const medicationMessage = document.getElementById("medicationMessage");
    const reminderBanner = document.getElementById("reminderBanner");

    // -----------------------------
    // 5. Date Helpers
    // -----------------------------

    function getTodayKey() {
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function getCurrentTime() {
        const now = new Date();

        const hours = String(now.getHours()).padStart(2, "0");
        const minutes = String(now.getMinutes()).padStart(2, "0");

        return `${hours}:${minutes}`;
    }

    function getTakenToday(medicineId) {
        const today = getTodayKey();

        return medicationLog[today] &&
            medicationLog[today].includes(medicineId);
    }

    function saveMedicationData() {
        localStorage.setItem(
            medicationStorageKey,
            JSON.stringify(medications)
        );

        localStorage.setItem(
            logStorageKey,
            JSON.stringify(medicationLog)
        );

        localStorage.setItem(
            notifiedStorageKey,
            JSON.stringify(notifiedReminders)
        );
    }

    // -----------------------------
    // 6. Medication Modal
    // -----------------------------

    document.getElementById("addMedicationBtn").addEventListener("click", function () {
        medicationForm.reset();
        medicationMessage.textContent = "";
        medicationModal.classList.add("show");
    });

    function closeMedicationModal() {
        medicationModal.classList.remove("show");
    }

    document.getElementById("closeMedicationModal")
        .addEventListener("click", closeMedicationModal);

    document.getElementById("cancelMedication")
        .addEventListener("click", closeMedicationModal);

    medicationModal.addEventListener("click", function (event) {
        if (event.target === medicationModal) {
            closeMedicationModal();
        }
    });

    // -----------------------------
    // 7. Render Medication List
    // -----------------------------

    function renderMedications() {

        medicationList.replaceChildren();

        emptyMedication.classList.toggle(
            "hidden",
            medications.length > 0
        );

        medications.forEach(function (medicine) {

            const isTaken = getTakenToday(medicine.id);

            const item = document.createElement("div");
            item.className = "medication-item";

            const info = document.createElement("div");
            info.className = "medication-info medication-item-main";

            const name = document.createElement("h3");
            name.textContent = medicine.name;

            const dose = document.createElement("p");
            dose.textContent = "Dosage: " + medicine.dose;

            const time = document.createElement("p");
            time.className = "medication-time";
            time.textContent = "Scheduled time: " + medicine.time;

            const status = document.createElement("span");
            status.className = "medication-status " +
                (isTaken ? "taken" : "pending");

            status.textContent = isTaken ? "Taken" : "Pending";

            info.append(name, dose, time);

            if (medicine.notes) {
                const notes = document.createElement("p");
                notes.textContent = "Notes: " + medicine.notes;
                info.appendChild(notes);
            }

            info.appendChild(status);

            const actions = document.createElement("div");
            actions.className = "medication-actions";

            const takenButton = document.createElement("button");
            takenButton.type = "button";
            takenButton.className = "taken-btn";
            takenButton.textContent = isTaken ? "Taken ✓" : "Mark as Taken";
            takenButton.disabled = isTaken;

            takenButton.addEventListener("click", function () {

                const today = getTodayKey();

                if (!medicationLog[today]) {
                    medicationLog[today] = [];
                }

                if (!medicationLog[today].includes(medicine.id)) {
                    medicationLog[today].push(medicine.id);
                }

                saveMedicationData();
                renderMedications();
                checkReminders();
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-medication";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", function () {

                if (!confirm("Are you sure you want to delete this medication?")) {
                    return;
                }

                medications = medications.filter(function (med) {
                    return med.id !== medicine.id;
                });

                saveMedicationData();
                renderMedications();
                checkReminders();
            });

            actions.append(takenButton, deleteButton);
            item.append(info, actions);

            medicationList.appendChild(item);
        });
    }

    // -----------------------------
    // 8. Add New Medication
    // -----------------------------

    medicationForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const name = document.getElementById("medicineName").value.trim();
        const dose = document.getElementById("medicineDose").value.trim();
        const time = document.getElementById("medicineTime").value;
        const notes = document.getElementById("medicineNotes").value.trim();

        if (!name || !dose || !time) {
            medicationMessage.textContent =
                "Please complete all required fields.";
            return;
        }

        const newMedication = {
            id: Date.now().toString(),
            name: name,
            dose: dose,
            time: time,
            notes: notes
        };

        medications.push(newMedication);

        saveMedicationData();
        renderMedications();

        medicationForm.reset();
        closeMedicationModal();

        checkReminders();
    });

    // -----------------------------
    // 9. Browser Notifications
    // -----------------------------

    const enableNotificationsBtn =
        document.getElementById("enableNotificationsBtn");

    const notificationStatus =
        document.getElementById("notificationStatus");

    function updateNotificationStatus() {

        if (!("Notification" in window)) {
            notificationStatus.textContent =
                "Browser notifications are not supported.";
            enableNotificationsBtn.disabled = true;
            return;
        }

        if (Notification.permission === "granted") {
            notificationStatus.textContent =
                "Browser notifications are enabled.";
            enableNotificationsBtn.textContent = "Notifications Enabled";
            enableNotificationsBtn.disabled = true;

        } else if (Notification.permission === "denied") {
            notificationStatus.textContent =
                "Notifications are blocked in your browser settings.";
            enableNotificationsBtn.textContent = "Notifications Blocked";

        } else {
            notificationStatus.textContent =
                "Notifications are not enabled.";
        }
    }

    enableNotificationsBtn.addEventListener("click", async function () {

        if (!("Notification" in window)) {
            updateNotificationStatus();
            return;
        }

        try {
            const permission = await Notification.requestPermission();

            updateNotificationStatus();

            if (permission === "granted") {
                checkReminders();
            }

        } catch (error) {
            console.error("Notification permission error:", error);
            notificationStatus.textContent =
                "Could not enable notifications.";
        }
    });

    updateNotificationStatus();

    // -----------------------------
    // 10. Check Medication Reminders
    // -----------------------------

    function checkReminders() {

        const today = getTodayKey();
        const currentTime = getCurrentTime();

        if (!notifiedReminders[today]) {
            notifiedReminders[today] = [];
        }

        const dueMedications = medications.filter(function (medicine) {

            const alreadyTaken = getTakenToday(medicine.id);
            const alreadyNotified =
                notifiedReminders[today].includes(medicine.id);

            return (
                medicine.time <= currentTime &&
                !alreadyTaken &&
                !alreadyNotified
            );
        });

        dueMedications.forEach(function (medicine) {

            // Mark as notified to prevent duplicate alerts
            notifiedReminders[today].push(medicine.id);

            if (
                "Notification" in window &&
                Notification.permission === "granted"
            ) {
                new Notification("ElderCare Medication Reminder", {
                    body: `Time to take ${medicine.name} - ${medicine.dose}`,
                    tag: `eldercare-${today}-${medicine.id}`
                });
            }
        });

        saveMedicationData();

        // Show reminders inside the website
        const pendingDueMedications = medications.filter(function (medicine) {

            return (
                medicine.time <= currentTime &&
                !getTakenToday(medicine.id)
            );
        });

        if (pendingDueMedications.length > 0) {

            reminderBanner.hidden = false;
            reminderBanner.replaceChildren();

            const heading = document.createElement("h3");
            heading.textContent = "Medication Reminder";

            reminderBanner.appendChild(heading);

            pendingDueMedications.forEach(function (medicine) {

                const message = document.createElement("p");

                message.textContent =
                    `${medicine.name} (${medicine.dose}) - Scheduled at ${medicine.time}`;

                reminderBanner.appendChild(message);
            });

        } else {
            reminderBanner.hidden = true;
            reminderBanner.replaceChildren();
        }

        renderMedications();
    }

    // -----------------------------
    // 11. Start Reminder Checking
    // -----------------------------

    renderMedications();
    checkReminders();

    // Check every 15 seconds while the dashboard is open
    setInterval(checkReminders, 15000);

    // Check again when the user returns to the dashboard tab
    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) {
            checkReminders();
        }
    });

}