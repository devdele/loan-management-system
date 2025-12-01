// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyDNaIyt93Q26sHfIUXTOjoSvzPqbEnWsH8",
    authDomain: "loan-management-system-d587e.firebaseapp.com",
    projectId: "loan-management-system-d587e",
    storageBucket: "loan-management-system-d587e.firebasestorage.app",
    messagingSenderId: "678985135371",
    appId: "1:678985135371:web:ddc36e5f95a8c1d5f95e0e",
    measurementId: "G-2QH79HBG64",
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Global variables
let currentUser = null;
let currentUserData = null;
let currentLoanId = null;

// Admin secret code - in production, this should be stored securely
const ADMIN_SECRET_CODE = "ADMIN2025";

// DOM Elements
const authSection = document.getElementById("auth-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");

// Initialize app
document.addEventListener("DOMContentLoaded", function () {
    initializeEventListeners();

    // Check if user is already logged in
    auth.onAuthStateChanged((user) => {
        if (user) {
            loadUserData(user);
        } else {
            showAuthSection();
        }
    });
});

// Event Listeners
function initializeEventListeners() {
    // Auth form toggles
    document.getElementById("showSignup").addEventListener("click", showSignupForm);
    document.getElementById("showLogin").addEventListener("click", showLoginForm);

    // Auth forms
    document.getElementById("loginForm").addEventListener("submit", handleLogin);
    document.getElementById("signupForm").addEventListener("submit", handleSignup);

    // Role change handler for admin code
    document.getElementById("signupRole").addEventListener("change", function (e) {
        const adminCodeGroup = document.getElementById("adminCodeGroup");
        const adminCodeInput = document.getElementById("adminCode");

        if (e.target.value === "admin") {
            adminCodeGroup.style.display = "block";
            adminCodeInput.required = true;
        } else {
            adminCodeGroup.style.display = "none";
            adminCodeInput.required = false;
            adminCodeInput.value = "";
        }
    });

    // Dashboard navigation
    document.querySelectorAll(".nav-link").forEach((link) => {
        link.addEventListener("click", (e) => {
            const section = e.target.getAttribute("data-section");
            showSection(section);
        });
    });

    // Logout
    document.getElementById("logoutBtn").addEventListener("click", handleLogout);

    // Loan application
    document
        .getElementById("loanApplicationForm")
        .addEventListener("submit", handleLoanApplication);

    // Repayment form
    document
        .getElementById("repaymentForm")
        .addEventListener("submit", handleRepayment);

    // Set default repayment date to today
    document.getElementById("repaymentDate").valueAsDate = new Date();
}

// Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;

    try {
        hideError("login-error");
        const userCredential = await auth.signInWithEmailAndPassword(
            email,
            password
        );
        await loadUserData(userCredential.user);
    } catch (error) {
        showError("login-error", getErrorMessage(error.code));
    }
}

async function handleSignup(e) {
    e.preventDefault();
    const name = document.getElementById("signupName").value;
    const email = document.getElementById("signupEmail").value;
    const password = document.getElementById("signupPassword").value;
    const role = document.getElementById("signupRole").value;
    const adminCode = document.getElementById("adminCode").value;

    try {
        hideError("signup-error");

        // Validate admin secret code if role is admin
        if (role === "admin") {
            if (!adminCode) {
                showError("signup-error", "Admin secret code is required for admin registration.");
                return;
            }
            if (adminCode !== ADMIN_SECRET_CODE) {
                showError("signup-error", "Invalid admin secret code. Please contact your administrator.");
                return;
            }
        }

        const userCredential = await auth.createUserWithEmailAndPassword(
            email,
            password
        );

        // Save user data to Firestore
        await db.collection("users").doc(userCredential.user.uid).set({
            name: name,
            email: email,
            role: role,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        await loadUserData(userCredential.user);
    } catch (error) {
        showError("signup-error", getErrorMessage(error.code));
    }
}

async function handleLogout() {
    try {
        await auth.signOut();
        currentUser = null;
        currentUserData = null;
        showAuthSection();
    } catch (error) {
        console.error("Logout error:", error);
    }
}

async function loadUserData(user) {
    try {
        currentUser = user;
        const userDoc = await db.collection("users").doc(user.uid).get();

        if (userDoc.exists) {
            currentUserData = { id: user.uid, ...userDoc.data() };
            showDashboard();
        } else {
            // User document doesn't exist, redirect to auth
            await auth.signOut();
        }
    } catch (error) {
        console.error("Error loading user data:", error);
        await auth.signOut();
    }
}

// UI Functions
function showAuthSection() {
    authSection.style.display = "block";
    dashboardSection.classList.remove("active");
}

function showDashboard() {
    authSection.style.display = "none";
    dashboardSection.classList.add("active");

    // Update user info
    document.getElementById(
        "userRole"
    ).textContent = `${currentUserData.name} (${currentUserData.role})`;

    // Show/hide navigation based on role
    setupNavigation();

    // Load dashboard data
    loadDashboardData();
}

function setupNavigation() {
    const applyNavBtn = document.getElementById("applyNavBtn");
    const usersNavBtn = document.getElementById("usersNavBtn");
    const loanFilters = document.getElementById("loanFilters");

    if (currentUserData.role === "admin") {
        applyNavBtn.style.display = "none";
        usersNavBtn.style.display = "block";
        loanFilters.style.display = "block";
        document.getElementById("loansNavBtn").textContent = "All Loans";
    } else {
        applyNavBtn.style.display = "block";
        usersNavBtn.style.display = "none";
        loanFilters.style.display = "none";
        document.getElementById("loansNavBtn").textContent = "My Loans";
    }
}

function showSection(sectionName) {
    // Update navigation
    document.querySelectorAll(".nav-link").forEach((link) => {
        link.classList.remove("active");
    });
    document
        .querySelector(`[data-section="${sectionName}"]`)
        .classList.add("active");

    // Show section
    document.querySelectorAll(".section").forEach((section) => {
        section.classList.remove("active");
    });
    document.getElementById(`${sectionName}-section`).classList.add("active");

    // Load section data
    switch (sectionName) {
        case "overview":
            loadDashboardData();
            break;
        case "loans":
            loadLoans();
            break;
        case "users":
            if (currentUserData.role === "admin") {
                loadUsers();
            }
            break;
    }
}

function showSignupForm(e) {
    e.preventDefault();
    loginForm.classList.add("hidden");
    signupForm.classList.remove("hidden");
}

function showLoginForm(e) {
    e.preventDefault();
    signupForm.classList.add("hidden");
    loginForm.classList.remove("hidden");
}

// Dashboard Data Functions
async function loadDashboardData() {
    try {
        const statsGrid = document.getElementById("statsGrid");
        let stats = [];

        if (currentUserData.role === "admin") {
            // Admin stats
            const loansSnapshot = await db.collection("loans").get();
            const usersSnapshot = await db
                .collection("users")
                .where("role", "==", "borrower")
                .get();

            const totalLoans = loansSnapshot.size;
            const pendingLoans = loansSnapshot.docs.filter(
                (doc) => doc.data().status === "pending"
            ).length;
            const approvedLoans = loansSnapshot.docs.filter(
                (doc) => doc.data().status === "approved"
            ).length;
            const totalBorrowers = usersSnapshot.size;

            let totalLoanAmount = 0;
            let totalRepaid = 0;

            loansSnapshot.docs.forEach((doc) => {
                const loan = doc.data();
                if (loan.status === "approved") {
                    totalLoanAmount += loan.amount;
                    totalRepaid += loan.repaidAmount || 0;
                }
            });

            stats = [
                { title: totalLoans, subtitle: "Total Loans" },
                { title: pendingLoans, subtitle: "Pending Loans" },
                { title: approvedLoans, subtitle: "Approved Loans" },
                { title: totalBorrowers, subtitle: "Total Borrowers" },
                {
                    title: `${totalLoanAmount.toLocaleString()}`,
                    subtitle: "Total Loan Amount",
                },
                {
                    title: `${totalRepaid.toLocaleString()}`,
                    subtitle: "Total Repaid",
                },
            ];
        } else {
            // Borrower stats
            const loansSnapshot = await db
                .collection("loans")
                .where("borrowerId", "==", currentUser.uid)
                .get();

            const totalApplications = loansSnapshot.size;
            const approvedLoans = loansSnapshot.docs.filter(
                (doc) => doc.data().status === "approved"
            ).length;
            const pendingLoans = loansSnapshot.docs.filter(
                (doc) => doc.data().status === "pending"
            ).length;

            let totalBorrowed = 0;
            let totalRepaid = 0;
            let totalOutstanding = 0;

            loansSnapshot.docs.forEach((doc) => {
                const loan = doc.data();
                if (loan.status === "approved") {
                    totalBorrowed += loan.amount;
                    totalRepaid += loan.repaidAmount || 0;
                    totalOutstanding += loan.amount - (loan.repaidAmount || 0);
                }
            });

            stats = [
                { title: totalApplications, subtitle: "Total Applications" },
                { title: approvedLoans, subtitle: "Approved Loans" },
                { title: pendingLoans, subtitle: "Pending Loans" },
                {
                    title: `${totalBorrowed.toLocaleString()}`,
                    subtitle: "Total Borrowed",
                },
                {
                    title: `${totalRepaid.toLocaleString()}`,
                    subtitle: "Total Repaid",
                },
                {
                    title: `${totalOutstanding.toLocaleString()}`,
                    subtitle: "Outstanding Amount",
                },
            ];
        }

        // Render stats
        statsGrid.innerHTML = stats
            .map(
                (stat) => `
                <div class="stat-card">
                    <h3>${stat.title}</h3>
                    <p>${stat.subtitle}</p>
                </div>
            `
            )
            .join("");
    } catch (error) {
        console.error("Error loading dashboard data:", error);
    }
}

// Loan Functions
async function loadLoans() {
    try {
        const loansContainer = document.getElementById("loansContainer");
        let query = db.collection("loans");

        if (currentUserData.role === "borrower") {
            query = query.where("borrowerId", "==", currentUser.uid);
        }

        const snapshot = await query.orderBy("createdAt", "desc").get();

        if (snapshot.empty) {
            loansContainer.innerHTML = `
                    <div style="text-align: center; padding: 2rem; color: #4caf50;">
                        <h3>No loan applications found</h3>
                        ${currentUserData.role === "borrower"
                    ? "<p>Apply for your first loan to get started!</p>"
                    : ""
                }
                    </div>
                `;
            return;
        }

        const loans = [];
        for (const doc of snapshot.docs) {
            const loanData = { id: doc.id, ...doc.data() };

            // Get borrower info if admin
            if (currentUserData.role === "admin") {
                const borrowerDoc = await db
                    .collection("users")
                    .doc(loanData.borrowerId)
                    .get();
                if (borrowerDoc.exists) {
                    loanData.borrowerName = borrowerDoc.data().name;
                    loanData.borrowerEmail = borrowerDoc.data().email;
                }
            }

            loans.push(loanData);
        }

        loansContainer.innerHTML = loans
            .map((loan) => createLoanCard(loan))
            .join("");

        // Add status filter for admin
        if (currentUserData.role === "admin") {
            const statusFilter = document.getElementById("statusFilter");
            statusFilter.addEventListener("change", () => filterLoans(loans));
        }
    } catch (error) {
        console.error("Error loading loans:", error);
    }
}

function createLoanCard(loan) {
    const repaymentProgress =
        loan.amount > 0
            ? Math.min(((loan.repaidAmount || 0) / loan.amount) * 100, 100)
            : 0;
    const isAdmin = currentUserData.role === "admin";

    return `
            <div class="loan-card" data-status="${loan.status}">
                <h4>Loan Application #${loan.id
            .substring(0, 8)
            .toUpperCase()}</h4>
                <div class="loan-details">
                    <div class="loan-detail">
                        <span>Amount:</span>
                        <strong>${loan.amount.toLocaleString()}</strong>
                    </div>
                    <div class="loan-detail">
                        <span>Purpose:</span>
                        <strong>${loan.purpose}</strong>
                    </div>
                    <div class="loan-detail">
                        <span>Duration:</span>
                        <strong>${loan.duration} months</strong>
                    </div>
                    <div class="loan-detail">
                        <span>Status:</span>
                        <span class="status ${loan.status}">${loan.status}</span>
                    </div>
                    <div class="loan-detail">
                        <span>Applied:</span>
                        <strong>${loan.createdAt
            ? new Date(
                loan.createdAt.seconds * 1000
            ).toLocaleDateString()
            : "N/A"
        }</strong>
                    </div>
                    ${isAdmin
            ? `
                        <div class="loan-detail">
                            <span>Borrower:</span>
                            <strong>${loan.borrowerName || "Unknown"}</strong>
                        </div>
                    `
            : ""
        }
                    ${loan.monthlyIncome
            ? `
                        <div class="loan-detail">
                            <span>Monthly Income:</span>
                            <strong>${loan.monthlyIncome.toLocaleString()}</strong>
                        </div>
                    `
            : ""
        }
                </div>
                
                ${loan.description
            ? `
                    <div style="margin: 1rem 0; padding: 1rem; background: #f1f8e9; border-radius: 8px; border: 1px solid #c8e6c9;">
                        <strong>Description:</strong> ${loan.description}
                    </div>
                `
            : ""
        }
                
                ${loan.status === "approved"
            ? `
                    <div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                            <strong>Repayment Progress</strong>
                            <span>${(
                loan.repaidAmount || 0
            ).toLocaleString()} / ${loan.amount.toLocaleString()}</span>
                        </div>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${repaymentProgress}%">
                                ${repaymentProgress.toFixed(1)}%
                            </div>
                        </div>
                    </div>
                `
            : ""
        }
                
                <div class="loan-actions">
                    ${isAdmin && loan.status === "pending"
            ? `
                        <button class="btn btn-small btn-success" onclick="updateLoanStatus('${loan.id}', 'approved')">
                            Approve
                        </button>
                        <button class="btn btn-small btn-danger" onclick="updateLoanStatus('${loan.id}', 'rejected')">
                            Reject
                        </button>
                    `
            : ""
        }
                    
                    ${!isAdmin && loan.status === "approved"
            ? `
                        <button class="btn btn-small" onclick="openRepaymentModal('${loan.id}')">
                            Log Payment
                        </button>
                    `
            : ""
        }
                    
                    ${isAdmin && loan.status === "approved"
            ? `
                        <button class="btn btn-small" onclick="viewRepayments('${loan.id}')">
                            View Payments
                        </button>
                    `
            : ""
        }
                </div>
            </div>
        `;
}

function filterLoans(loans) {
    const statusFilter = document.getElementById("statusFilter").value;
    const loanCards = document.querySelectorAll(".loan-card");

    loanCards.forEach((card) => {
        const cardStatus = card.getAttribute("data-status");
        if (!statusFilter || cardStatus === statusFilter) {
            card.style.display = "block";
        } else {
            card.style.display = "none";
        }
    });
}

async function updateLoanStatus(loanId, status) {
    try {
        await db.collection("loans").doc(loanId).update({
            status: status,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            reviewedBy: currentUser.uid,
        });

        // Reload loans
        loadLoans();

        // Show success message
        alert(`Loan ${status} successfully!`);
    } catch (error) {
        console.error("Error updating loan status:", error);
        alert("Error updating loan status. Please try again.");
    }
}

async function handleLoanApplication(e) {
    e.preventDefault();

    try {
        hideError("apply-error");
        hideSuccess("apply-success");

        const formData = {
            borrowerId: currentUser.uid,
            amount: parseInt(document.getElementById("loanAmount").value),
            purpose: document.getElementById("loanPurpose").value,
            duration: parseInt(document.getElementById("loanDuration").value),
            description: document.getElementById("loanDescription").value,
            monthlyIncome: parseInt(
                document.getElementById("monthlyIncome").value
            ),
            status: "pending",
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            repaidAmount: 0,
        };

        await db.collection("loans").add(formData);

        // Reset form
        document.getElementById("loanApplicationForm").reset();

        // Show success message
        showSuccess(
            "apply-success",
            "Loan application submitted successfully! You will be notified once it's reviewed."
        );

        // Update dashboard
        loadDashboardData();
    } catch (error) {
        console.error("Error submitting loan application:", error);
        showError(
            "apply-error",
            "Error submitting application. Please try again."
        );
    }
}

// Repayment Functions
function openRepaymentModal(loanId) {
    currentLoanId = loanId;
    document.getElementById("repaymentModal").classList.add("active");
}

function closeRepaymentModal() {
    currentLoanId = null;
    document.getElementById("repaymentModal").classList.remove("active");
    document.getElementById("repaymentForm").reset();
    hideError("repayment-error");
}

async function handleRepayment(e) {
    e.preventDefault();

    if (!currentLoanId) return;

    try {
        hideError("repayment-error");

        const amount = parseFloat(
            document.getElementById("repaymentAmount").value
        );
        const date = document.getElementById("repaymentDate").value;
        const notes = document.getElementById("repaymentNotes").value;

        // Get current loan data
        const loanDoc = await db.collection("loans").doc(currentLoanId).get();
        if (!loanDoc.exists) {
            throw new Error("Loan not found");
        }

        const loanData = loanDoc.data();
        const currentRepaid = loanData.repaidAmount || 0;
        const newRepaidAmount = currentRepaid + amount;

        // Validate repayment amount
        if (newRepaidAmount > loanData.amount) {
            showError(
                "repayment-error",
                "Repayment amount exceeds loan balance."
            );
            return;
        }

        // Add repayment record
        await db.collection("repayments").add({
            loanId: currentLoanId,
            borrowerId: currentUser.uid,
            amount: amount,
            paymentDate: new Date(date),
            notes: notes,
            status: "pending", // Admin needs to verify
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        closeRepaymentModal();
        alert(
            "Repayment logged successfully! It will be verified by an admin."
        );
        loadLoans();
    } catch (error) {
        console.error("Error logging repayment:", error);
        showError(
            "repayment-error",
            "Error logging repayment. Please try again."
        );
    }
}

async function viewRepayments(loanId) {
    try {
        const repaymentsSnapshot = await db
            .collection("repayments")
            .where("loanId", "==", loanId)
            .orderBy("createdAt", "desc")
            .get();

        if (repaymentsSnapshot.empty) {
            alert("No repayments found for this loan.");
            return;
        }

        let repaymentsHtml =
            '<div style="max-height: 400px; overflow-y: auto;">';
        repaymentsSnapshot.docs.forEach((doc) => {
            const repayment = doc.data();
            const date = repayment.paymentDate
                ? new Date(repayment.paymentDate.seconds * 1000)
                : new Date();

            repaymentsHtml += `
                    <div style="border: 1px solid #c8e6c9; padding: 1rem; margin-bottom: 1rem; border-radius: 8px; background: #f9fff9;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                            <strong>${repayment.amount.toLocaleString()}</strong>
                            <span class="status ${repayment.status}">${repayment.status
                }</span>
                        </div>
                        <p><strong>Date:</strong> ${date.toLocaleDateString()}</p>
                        ${repayment.notes
                    ? `<p><strong>Notes:</strong> ${repayment.notes}</p>`
                    : ""
                }
                        ${repayment.status === "pending" &&
                    currentUserData.role === "admin"
                    ? `
                            <div style="margin-top: 1rem;">
                                <button class="btn btn-small btn-success" onclick="verifyRepayment('${doc.id}', '${loanId}', ${repayment.amount})">
                                    Verify
                                </button>
                                <button class="btn btn-small btn-danger" onclick="rejectRepayment('${doc.id}')">
                                    Reject
                                </button>
                            </div>
                        `
                    : ""
                }
                    </div>
                `;
        });
        repaymentsHtml += "</div>";

        // Show in a simple modal
        const modal = document.createElement("div");
        modal.className = "modal active";
        modal.innerHTML = `
                <div class="modal-content" style="max-width: 600px;">
                    <div class="modal-header">
                        <h3>Repayment History</h3>
                        <button class="close-modal" onclick="this.closest('.modal').remove()">&times;</button>
                    </div>
                    ${repaymentsHtml}
                </div>
            `;
        document.body.appendChild(modal);
    } catch (error) {
        console.error("Error viewing repayments:", error);
        alert("Error loading repayment history.");
    }
}

async function verifyRepayment(repaymentId, loanId, amount) {
    try {
        // Update repayment status
        await db.collection("repayments").doc(repaymentId).update({
            status: "verified",
            verifiedBy: currentUser.uid,
            verifiedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        // Update loan repaid amount
        const loanDoc = await db.collection("loans").doc(loanId).get();
        const currentRepaid = loanDoc.data().repaidAmount || 0;

        await db
            .collection("loans")
            .doc(loanId)
            .update({
                repaidAmount: currentRepaid + amount,
            });

        // Reload data
        loadLoans();
        document.querySelector(".modal").remove();
        alert("Repayment verified successfully!");
    } catch (error) {
        console.error("Error verifying repayment:", error);
        alert("Error verifying repayment.");
    }
}

async function rejectRepayment(repaymentId) {
    try {
        await db.collection("repayments").doc(repaymentId).update({
            status: "rejected",
            rejectedBy: currentUser.uid,
            rejectedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        document.querySelector(".modal").remove();
        alert("Repayment rejected.");
    } catch (error) {
        console.error("Error rejecting repayment:", error);
        alert("Error rejecting repayment.");
    }
}

// User Management (Admin only)
async function loadUsers() {
    try {
        const usersContainer = document.getElementById("usersContainer");
        const snapshot = await db
            .collection("users")
            .orderBy("createdAt", "desc")
            .get();

        if (snapshot.empty) {
            usersContainer.innerHTML =
                '<p style="text-align: center; color: #4caf50;">No users found.</p>';
            return;
        }

        const users = [];
        for (const doc of snapshot.docs) {
            const userData = { id: doc.id, ...doc.data() };

            // Get loan count for each user (only for borrowers)
            if (userData.role === "borrower") {
                const loansSnapshot = await db
                    .collection("loans")
                    .where("borrowerId", "==", doc.id)
                    .get();

                userData.loanCount = loansSnapshot.size;
                userData.activeLoanCount = loansSnapshot.docs.filter(
                    (loan) => loan.data().status === "approved"
                ).length;
            } else {
                userData.loanCount = 0;
                userData.activeLoanCount = 0;
            }

            users.push(userData);
        }

        usersContainer.innerHTML = `
                <div class="loan-grid">
                    ${users
                .map(
                    (user) => `
                        <div class="loan-card">
                            <h4>${user.name}</h4>
                            <div class="loan-details">
                                <div class="loan-detail">
                                    <span>Email:</span>
                                    <strong>${user.email}</strong>
                                </div>
                                <div class="loan-detail">
                                    <span>Role:</span>
                                    <strong style="color: ${user.role === 'admin' ? '#2d7d32' : '#4caf50'}; text-transform: capitalize;">${user.role}</strong>
                                </div>
                                ${user.role === "borrower" ? `
                                <div class="loan-detail">
                                    <span>Total Loans:</span>
                                    <strong>${user.loanCount}</strong>
                                </div>
                                <div class="loan-detail">
                                    <span>Active Loans:</span>
                                    <strong>${user.activeLoanCount}</strong>
                                </div>
                                ` : `
                                <div class="loan-detail">
                                    <span>Account Type:</span>
                                    <strong>Administrator</strong>
                                </div>
                                `}
                                <div class="loan-detail">
                                    <span>Joined:</span>
                                    <strong>${user.createdAt
                            ? new Date(
                                user.createdAt.seconds * 1000
                            ).toLocaleDateString()
                            : "N/A"
                        }</strong>
                                </div>
                            </div>
                        </div>
                    `
                )
                .join("")}
                </div>
            `;
    } catch (error) {
        console.error("Error loading users:", error);
    }
}

// Utility Functions
function showError(elementId, message) {
    const errorElement = document.getElementById(elementId);
    errorElement.textContent = message;
    errorElement.classList.remove("hidden");
}

function hideError(elementId) {
    const errorElement = document.getElementById(elementId);
    errorElement.classList.add("hidden");
}

function showSuccess(elementId, message) {
    const successElement = document.getElementById(elementId);
    successElement.textContent = message;
    successElement.classList.remove("hidden");
}

function hideSuccess(elementId) {
    const successElement = document.getElementById(elementId);
    successElement.classList.add("hidden");
}

function getErrorMessage(errorCode) {
    const errorMessages = {
        "auth/user-not-found": "No user found with this email address.",
        "auth/wrong-password": "Invalid password.",
        "auth/email-already-in-use":
            "An account with this email already exists.",
        "auth/weak-password": "Password should be at least 6 characters.",
        "auth/invalid-email": "Invalid email address.",
        "auth/too-many-requests":
            "Too many failed attempts. Please try again later.",
    };

    return (
        errorMessages[errorCode] || "An error occurred. Please try again."
    );
}
