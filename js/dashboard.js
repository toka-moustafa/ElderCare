document.addEventListener("DOMContentLoaded", function () {

    const t = key =>
        window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;

    // =====================================
    // 1. CURRENT USER
    // =====================================

    const currentUser = JSON.parse(localStorage.getItem("currentUser"));

    if (!currentUser) {
        window.location.replace("login.html");
        return;
    }

    const accountType = String(currentUser.accountType || "").toLowerCase().trim();
    const currentEmail = String(currentUser.email || "").toLowerCase().trim();
    if (accountType === "admin") {
        window.location.replace("admin.html");
        return;
    }
    const usersKey = "elderCareUsers";
    const connectionsKey = "elderCareFamilyConnections";

    const normalizeEmail = email => String(email || "").toLowerCase().trim();
    const getUsers = () => JSON.parse(localStorage.getItem(usersKey)) || [];
    const getConnections = () => JSON.parse(localStorage.getItem(connectionsKey)) || [];

    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    // =====================================
    // 2. CONNECTIONS (migration + cleanup)
    // =====================================

    let familyConnections = getConnections()
        .map(connection => ({
            seniorEmail: normalizeEmail(connection.seniorEmail),
            memberEmail: normalizeEmail(connection.memberEmail || connection.familyEmail),
            memberType: String(connection.memberType || "family").toLowerCase()
        }))
        .filter(connection => connection.seniorEmail && connection.memberEmail);

    familyConnections = familyConnections.filter((connection, index, array) =>
        index === array.findIndex(item =>
            item.seniorEmail === connection.seniorEmail &&
            item.memberEmail === connection.memberEmail
        )
    );

    function saveFamilyConnections() {
        localStorage.setItem(connectionsKey, JSON.stringify(familyConnections));
    }

    saveFamilyConnections();

    // =====================================
    // 3. USER INFORMATION
    // =====================================

    const fullName = String(currentUser.fullName || "User").trim();
    const firstName = fullName.split(/\s+/)[0];
    const initial = fullName.charAt(0).toUpperCase();

    function roleLabel(type) {
        const key = "role." + type;
        const value = t(key);
        return value === key ? type : value;
    }

    function updateUserInfo() {
        setText("welcomeName", firstName);
        setText("topUserName", fullName);
        setText("topUserType", roleLabel(accountType));
        setText("userAvatar", initial);
        setText("profileAvatar", initial);
        setText("profileName", fullName);
        setText("profileEmail", currentUser.email || "-");
        setText("profileType", roleLabel(accountType));
        setText("profileAccountType", roleLabel(accountType));
    }

    document.getElementById("logoutBtn")?.addEventListener("click", function () {
        localStorage.removeItem("currentUser");
        window.location.replace("login.html");
    });

    const menuBtn = document.getElementById("menuBtn");
    const sidebar = document.getElementById("sidebar");

    menuBtn?.addEventListener("click", () => sidebar?.classList.toggle("open"));

    document.querySelectorAll(".sidebar-nav a").forEach(link => {
        link.addEventListener("click", () => sidebar?.classList.remove("open"));
    });

    // =====================================
    // 4. CONNECTION HELPERS
    // =====================================

    function getConnectedSeniorEmails() {
        if (accountType === "senior") return [currentEmail];

        return familyConnections
            .filter(connection => connection.memberEmail === currentEmail)
            .map(connection => connection.seniorEmail);
    }

    function getConnectedMembers() {
        return familyConnections.filter(connection =>
            connection.seniorEmail === currentEmail
        );
    }

    function getSeniorUser(email) {
        return getUsers().find(user =>
            normalizeEmail(user.email) === email &&
            String(user.accountType).toLowerCase() === "senior"
        );
    }

    // =====================================
    // 5. MEDICATION STORAGE
    // =====================================

    const medicationOwnerWrapper = document.getElementById("medicationOwnerWrapper");
    const medicationOwnerSelect = document.getElementById("medicationOwnerSelect");
    const medicationModal = document.getElementById("medicationModal");
    const medicationForm = document.getElementById("medicationForm");
    const medicationList = document.getElementById("medicationList");
    const emptyMedication = document.getElementById("emptyMedication");
    const medicationMessage = document.getElementById("medicationMessage");
    const reminderBanner = document.getElementById("reminderBanner");

    let selectedSeniorEmail = null;
    let medications = [];
    let medicationLog = {};
    let notifiedReminders = {};

    const getMedicationKey = email => "elderCareMedications_" + email;
    const getLogKey = email => "elderCareMedicationLog_" + email;
    const getNotifiedKey = email => "elderCareNotified_" + email;

    function loadMedicationData(email) {
        selectedSeniorEmail = email;

        medications = JSON.parse(localStorage.getItem(getMedicationKey(email))) || [];
        medicationLog = JSON.parse(localStorage.getItem(getLogKey(email))) || {};
        notifiedReminders = JSON.parse(localStorage.getItem(getNotifiedKey(email))) || {};

        renderMedications();
        checkReminders();
    }

    function saveMedicationData() {
        if (!selectedSeniorEmail) return;

        localStorage.setItem(getMedicationKey(selectedSeniorEmail), JSON.stringify(medications));
        localStorage.setItem(getLogKey(selectedSeniorEmail), JSON.stringify(medicationLog));
        localStorage.setItem(getNotifiedKey(selectedSeniorEmail), JSON.stringify(notifiedReminders));
    }

    // =====================================
    // 6. SELECT SENIOR
    // =====================================

    function updateSeniorSelector() {
        const seniorEmails = getConnectedSeniorEmails();

        medicationOwnerSelect.replaceChildren();

        seniorEmails.forEach(email => {
            const senior = getSeniorUser(email);
            if (!senior) return;

            const option = document.createElement("option");
            option.value = email;
            option.textContent = senior.fullName;
            medicationOwnerSelect.appendChild(option);
        });

        if (seniorEmails.length === 0) {
            selectedSeniorEmail = null;
            medicationOwnerWrapper.hidden = true;

            medications = [];
            medicationLog = {};
            notifiedReminders = {};

            renderMedications();
            return;
        }

        medicationOwnerWrapper.hidden = seniorEmails.length <= 1;

        const previousSelection = seniorEmails.includes(selectedSeniorEmail)
            ? selectedSeniorEmail
            : seniorEmails[0];

        medicationOwnerSelect.value = previousSelection;
        loadMedicationData(previousSelection);
    }

    medicationOwnerSelect.addEventListener("change", function () {
        const email = normalizeEmail(medicationOwnerSelect.value);

        if (!getConnectedSeniorEmails().includes(email)) return;

        loadMedicationData(email);
    });

    // =====================================
    // 7. DATE HELPERS
    // =====================================

    function getTodayKey() {
        const now = new Date();

        return [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");
    }

    function getCurrentTime() {
        const now = new Date();

        return String(now.getHours()).padStart(2, "0") + ":" +
               String(now.getMinutes()).padStart(2, "0");
    }

    function getTakenToday(id) {
        const today = getTodayKey();
        return Boolean(medicationLog[today] && medicationLog[today].includes(id));
    }

    // =====================================
    // 8. MEDICATION MODAL
    // =====================================

    document.getElementById("addMedicationBtn")?.addEventListener("click", function () {
        if (!selectedSeniorEmail) {
            alert(t("med.needSenior"));
            return;
        }

        medicationForm.reset();
        medicationMessage.textContent = "";
        medicationModal.classList.add("show");
    });

    function closeMedicationModal() {
        medicationModal.classList.remove("show");
    }

    document.getElementById("closeMedicationModal")?.addEventListener("click", closeMedicationModal);
    document.getElementById("cancelMedication")?.addEventListener("click", closeMedicationModal);

    medicationModal?.addEventListener("click", function (event) {
        if (event.target === medicationModal) closeMedicationModal();
    });

    // =====================================
    // 9. RENDER MEDICATIONS
    // =====================================

    function renderMedications() {
        if (!medicationList || !emptyMedication) return;

        medicationList.replaceChildren();
        emptyMedication.classList.toggle("hidden", medications.length > 0);

        medications.forEach(medicine => {
            const isTaken = getTakenToday(medicine.id);

            const item = document.createElement("div");
            item.className = "medication-item";

            const info = document.createElement("div");
            info.className = "medication-info medication-item-main";

            const name = document.createElement("h3");
            name.textContent = medicine.name;

            const dose = document.createElement("p");
            dose.textContent = t("med.dosage") + " " + medicine.dose;

            const time = document.createElement("p");
            time.className = "medication-time";
            time.textContent = t("med.scheduled") + " " + medicine.time;

            info.append(name, dose, time);

            if (medicine.notes) {
                const notes = document.createElement("p");
                notes.textContent = t("med.notesLbl") + " " + medicine.notes;
                info.appendChild(notes);
            }

            const status = document.createElement("span");
            status.className = "medication-status " + (isTaken ? "taken" : "pending");
            status.textContent = isTaken ? t("med.taken") : t("med.pending");
            info.appendChild(status);

            const actions = document.createElement("div");
            actions.className = "medication-actions";

            const takenButton = document.createElement("button");
            takenButton.type = "button";
            takenButton.className = "taken-btn";
            takenButton.textContent = isTaken ? t("med.takenBtn") : t("med.markTaken");
            takenButton.disabled = isTaken;

            takenButton.addEventListener("click", function () {
                const today = getTodayKey();

                if (!medicationLog[today]) medicationLog[today] = [];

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
            deleteButton.textContent = t("common.delete");

            deleteButton.addEventListener("click", function () {
                if (!confirm(t("med.confirmDelete"))) return;

                medications = medications.filter(med => med.id !== medicine.id);

                saveMedicationData();
                renderMedications();
                checkReminders();
            });

            actions.append(takenButton, deleteButton);
            item.append(info, actions);
            medicationList.appendChild(item);
        });
    }

    // =====================================
    // 10. ADD MEDICATION
    // =====================================

    medicationForm.addEventListener("submit", function (event) {
        event.preventDefault();

        if (!selectedSeniorEmail) {
            medicationMessage.textContent = t("med.msgSelect");
            return;
        }

        const name = document.getElementById("medicineName").value.trim();
        const dose = document.getElementById("medicineDose").value.trim();
        const time = document.getElementById("medicineTime").value;
        const notes = document.getElementById("medicineNotes").value.trim();

        if (!name || !dose || !time) {
            medicationMessage.textContent = t("med.msgRequired");
            return;
        }

        medications.push({
            id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
            name,
            dose,
            time,
            notes,
            createdBy: currentEmail,
            createdAt: new Date().toISOString()
        });

        saveMedicationData();
        renderMedications();

        medicationForm.reset();
        closeMedicationModal();

        checkReminders();
    });

    // =====================================
    // 11. NOTIFICATIONS
    // =====================================

    function updateNotificationStatus() {
        const settings = document.querySelector(".reminder-settings");
        const status = document.getElementById("notificationStatus");
        const button = document.getElementById("enableNotificationsBtn");

        if (!settings || !status || !button) return;

        if (!("Notification" in window)) {
            settings.style.display = "none";
            return;
        }

        settings.style.display = "flex";

        if (Notification.permission === "granted") {
            status.textContent = t("med.notif.on");
            button.style.display = "none";

        } else if (Notification.permission === "denied") {
            status.textContent = t("med.notif.blocked");
            button.style.display = "none";

        } else {
            status.textContent = t("med.notif.off");
            button.style.display = "inline-block";
        }
    }

    document.getElementById("enableNotificationsBtn")?.addEventListener("click", async function () {
        if (!("Notification" in window)) return;

        const permission = await Notification.requestPermission();

        updateNotificationStatus();

        if (permission === "granted") checkReminders();
    });

    // =====================================
    // 12. MEDICATION REMINDERS
    // =====================================

    function checkReminders() {
        if (!selectedSeniorEmail) return;

        const today = getTodayKey();
        const currentTime = getCurrentTime();

        if (!notifiedReminders[today]) notifiedReminders[today] = [];

        const dueMedications = medications.filter(medicine =>
            medicine.time <= currentTime &&
            !getTakenToday(medicine.id) &&
            !notifiedReminders[today].includes(medicine.id)
        );

        dueMedications.forEach(medicine => {
            notifiedReminders[today].push(medicine.id);

            if ("Notification" in window && Notification.permission === "granted") {
                new Notification(t("med.remTitle"), {
                    body: `${t("med.remBody")} ${medicine.name} - ${medicine.dose}`,
                    tag: `eldercare-${today}-${medicine.id}`
                });
            }
        });

        saveMedicationData();

        const pending = medications.filter(medicine =>
            medicine.time <= currentTime && !getTakenToday(medicine.id)
        );

        if (reminderBanner) {
            reminderBanner.replaceChildren();
            reminderBanner.hidden = pending.length === 0;

            if (pending.length > 0) {
                const heading = document.createElement("h3");
                heading.textContent = t("med.banner");
                reminderBanner.appendChild(heading);

                pending.forEach(medicine => {
                    const message = document.createElement("p");
                    message.textContent = `${medicine.name} (${medicine.dose}) - ${medicine.time}`;
                    reminderBanner.appendChild(message);
                });
            }
        }
    }

    // =====================================
    // 13. FAMILY ELEMENTS
    // =====================================

    const seniorFamilyPanel = document.getElementById("seniorFamilyPanel");
    const familyMemberPanel = document.getElementById("familyMemberPanel");
    const invitationCodeElement = document.getElementById("invitationCode");
    const generateCodeBtn = document.getElementById("generateCodeBtn");
    const copyCodeBtn = document.getElementById("copyCodeBtn");
    const connectFamilyForm = document.getElementById("connectFamilyForm");
    const familyInvitationInput = document.getElementById("familyInvitationInput");
    const familyConnectionMessage = document.getElementById("familyConnectionMessage");
    const connectedFamilyList = document.getElementById("connectedFamilyList");
    const connectedSeniorsList = document.getElementById("connectedSeniorsList");

    // =====================================
    // 14. INVITATION CODE
    // =====================================

    function getSeniorInvitationCode() {
        const senior = getUsers().find(user =>
            normalizeEmail(user.email) === currentEmail
        );

        return senior?.invitationCode || null;
    }

    function showInvitationCode() {
        const code = getSeniorInvitationCode();

        invitationCodeElement.textContent = code || t("fam.code.none");
        copyCodeBtn.disabled = !code;
    }

    function generateInvitationCode() {
        const users = getUsers();

        const senior = users.find(user =>
            normalizeEmail(user.email) === currentEmail &&
            String(user.accountType).toLowerCase() === "senior"
        );

        if (!senior) return;

        if (!senior.invitationCode) {
            let code;

            do {
                code = "EC-" + Math.random().toString(36).substring(2, 8).toUpperCase();
            } while (users.some(user => user.invitationCode === code));

            senior.invitationCode = code;
            localStorage.setItem(usersKey, JSON.stringify(users));
        }

        showInvitationCode();
    }

    // =====================================
    // 15. RENDER SENIOR CARE TEAM
    // =====================================

    function renderConnectedFamily() {
        connectedFamilyList.replaceChildren();

        const connections = getConnectedMembers();
        const users = getUsers();

        if (connections.length === 0) {
            const empty = document.createElement("div");
            empty.className = "family-empty-state";
            empty.textContent = t("fam.team.empty");
            connectedFamilyList.appendChild(empty);
            return;
        }

        connections.forEach(connection => {
            const member = users.find(user =>
                normalizeEmail(user.email) === connection.memberEmail
            );

            if (!member) return;

            const card = document.createElement("div");
            card.className = "family-member-item";

            const info = document.createElement("div");

            const name = document.createElement("h4");
            name.textContent = member.fullName;

            const email = document.createElement("p");
            email.textContent = member.email;

            const role = document.createElement("p");
            role.textContent = connection.memberType === "caregiver"
                ? t("fam.role.caregiver")
                : t("fam.role.family");

            info.append(name, email, role);

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "delete-medication";
            removeButton.textContent = t("fam.remove");

            removeButton.addEventListener("click", function () {
                if (!confirm(t("fam.confirmRemove"))) return;

                familyConnections = familyConnections.filter(item =>
                    !(item.seniorEmail === currentEmail &&
                      item.memberEmail === connection.memberEmail)
                );

                saveFamilyConnections();
                renderConnectedFamily();
            });

            card.append(info, removeButton);
            connectedFamilyList.appendChild(card);
        });
    }

    // =====================================
    // 16. RENDER CONNECTED SENIORS
    // =====================================

    function renderConnectedSeniors() {
        connectedSeniorsList.replaceChildren();

        const connections = familyConnections.filter(connection =>
            connection.memberEmail === currentEmail
        );

        const users = getUsers();

        if (connections.length === 0) {
            const empty = document.createElement("div");
            empty.className = "family-empty-state";
            empty.textContent = t("fam.seniors.empty");
            connectedSeniorsList.appendChild(empty);
            return;
        }

        connections.forEach(connection => {
            const senior = users.find(user =>
                normalizeEmail(user.email) === connection.seniorEmail
            );

            if (!senior) return;

            const card = document.createElement("div");
            card.className = "family-member-item";

            const info = document.createElement("div");

            const name = document.createElement("h4");
            name.textContent = senior.fullName;

            const email = document.createElement("p");
            email.textContent = senior.email;

            const role = document.createElement("p");
            role.textContent = t("fam.role.senior");

            info.append(name, email, role);

            const disconnectButton = document.createElement("button");
            disconnectButton.type = "button";
            disconnectButton.className = "delete-medication";
            disconnectButton.textContent = t("fam.disconnect");

            disconnectButton.addEventListener("click", function () {
                if (!confirm(t("fam.confirmDisconnect"))) return;

                familyConnections = familyConnections.filter(item =>
                    !(item.seniorEmail === connection.seniorEmail &&
                      item.memberEmail === currentEmail)
                );

                saveFamilyConnections();
                renderConnectedSeniors();
                updateSeniorSelector();
            });

            card.append(info, disconnectButton);
            connectedSeniorsList.appendChild(card);
        });
    }

    // =====================================
    // 17. CONNECT FAMILY / CAREGIVER
    // =====================================

    function connectToSenior(event) {
        event.preventDefault();

        const enteredCode = familyInvitationInput.value.trim().toUpperCase();
        const users = getUsers();

        const senior = users.find(user =>
            user.invitationCode === enteredCode &&
            String(user.accountType).toLowerCase() === "senior"
        );

        if (!senior) {
            familyConnectionMessage.textContent = t("fam.errInvalid");
            return;
        }

        const seniorEmail = normalizeEmail(senior.email);

        if (seniorEmail === currentEmail) {
            familyConnectionMessage.textContent = t("fam.errSelf");
            return;
        }

        const alreadyConnected = familyConnections.some(connection =>
            connection.seniorEmail === seniorEmail &&
            connection.memberEmail === currentEmail
        );

        if (alreadyConnected) {
            familyConnectionMessage.textContent = t("fam.errAlready");
            return;
        }

        familyConnections.push({
            seniorEmail,
            memberEmail: currentEmail,
            memberType: accountType
        });

        saveFamilyConnections();

        familyConnectionMessage.textContent =
            t("fam.okConnected") + " " + senior.fullName;

        familyInvitationInput.value = "";

        renderConnectedSeniors();
        updateSeniorSelector();
    }

    // =====================================
    // 18. ACCOUNT TYPE DISPLAY
    // =====================================

    // نصوص بتتغير حسب نوع الحساب واللغة
    function applyRoleTexts() {
        const isCaregiver = accountType === "caregiver";

        setText("connectionHeading",
            t(isCaregiver ? "fam.connect.t.caregiver" : "fam.connect.t.family"));

        setText("connectionDescription",
            t(isCaregiver ? "fam.connect.d.caregiver" : "fam.connect.d.family"));

        setText("connectedSeniorsHeading",
            t(isCaregiver ? "fam.seniors.caregiver" : "fam.seniors.family"));
    }

    if (accountType === "senior") {

        seniorFamilyPanel.style.display = "grid";
        familyMemberPanel.style.display = "none";

        generateCodeBtn.addEventListener("click", generateInvitationCode);

        copyCodeBtn.addEventListener("click", async function () {
            const code = getSeniorInvitationCode();

            if (!code) return;

            try {
                await navigator.clipboard.writeText(code);
                alert(t("fam.copied"));
            } catch (error) {
                alert(t("fam.copyManual"));
            }
        });

        showInvitationCode();
        renderConnectedFamily();

    } else if (accountType === "family" || accountType === "caregiver") {

        seniorFamilyPanel.style.display = "none";
        familyMemberPanel.style.display = "grid";

        applyRoleTexts();
        connectFamilyForm.addEventListener("submit", connectToSenior);
        renderConnectedSeniors();

    } else {
        seniorFamilyPanel.style.display = "none";
        familyMemberPanel.style.display = "none";
    }

    // =====================================
    // 19. INITIALIZE
    // =====================================

    updateUserInfo();
    updateSeniorSelector();
    updateNotificationStatus();

    setInterval(checkReminders, 15000);

    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) {
            updateNotificationStatus();
            checkReminders();
        }
    });

    // إعادة رسم كل النصوص الديناميكية عند تغيير اللغة
    document.addEventListener("languagechange", function () {
        updateUserInfo();
        updateNotificationStatus();
        renderMedications();
        checkReminders();

        if (accountType === "senior") {
            showInvitationCode();
            renderConnectedFamily();
        } else if (accountType === "family" || accountType === "caregiver") {
            applyRoleTexts();
            renderConnectedSeniors();
        }
    });
});