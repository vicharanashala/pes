# 🧪 Sample Data Setup & Testing Guide (PES Project)

## 🎯 Objective
Create a controlled dataset (courses, students, submissions) to:
- Test peer assignment logic
- Validate fairness constraints (k, no self-eval, etc.)
- Observe system behavior under different conditions

---

# 🧩 DATA MODEL CONTEXT (FROM YOUR PROJECT)

You will work with:
- `User` → students, teacher
- `Course`
- `Batch`
- `Enrollment`
- `Exam`
- `Submission`
- `Evaluation` (auto-generated)

---

# 🚀 STEP 1: CREATE SAMPLE USERS

## 👨‍🏫 Teacher
```json
{
  "name": "Dr. Test",
  "email": "teacher@test.com",
  "password": "123456",
  "role": "teacher"
}
```

---

# Test Suite: Course Management System Validation

**Objective:** To validate the core functionalities of the Course Management System, covering user roles, data persistence, and business logic constraints.

**Scope:** User Authentication, Course Creation/Editing, Student Enrollment, and Grade Calculation.

**Prerequisites:**
1.  A running instance of the application/API.
2.  Database connectivity established.
3.  Initial seed data (if required for baseline testing).

---

## 🧪 Test Group 1: User Authentication & Role Management

**Goal:** Verify that users can log in correctly and that role-based access control (RBAC) is enforced.

| Test Case ID | Test Scenario | Preconditions | Test Steps | Expected Result | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUTH-001** | Successful Teacher Login | Teacher user exists in DB. | 1. Attempt login with valid Teacher credentials. | Status Code 200. Returns a valid JWT token with `role: teacher`. | | |
| **AUTH-002** | Invalid Teacher Credentials | N/A | 1. Attempt login with incorrect password. | Status Code 401 (Unauthorized). Error message must be generic (e.g., "Invalid credentials"). | | |
| **AUTH-003** | Student Login | Student user exists in DB. | 1. Attempt login with valid Student credentials. | Status Code 200. Returns a valid JWT token with `role: student`. | | |
| **AUTH-004** | Unauthorized Access (Student tries to create course) | Logged in as Student. | 1. Attempt to call the `/api/courses/create` endpoint. | Status Code 403 (Forbidden). Error message must specify insufficient permissions. | | |
| **AUTH-005** | Unauthorized Access (Non-existent user) | N/A | 1. Attempt login with non-existent username. | Status Code 401 (Unauthorized). | | |

---

## 📚 Test Group 2: Course Management (Teacher Functionality)

**Goal:** Validate the full lifecycle of course management by a teacher.

**Setup:** Logged in as a Teacher (using token from AUTH-001).

| Test Case ID | Test Scenario | Preconditions | Test Steps | Expected Result | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **COURSE-001** | Create New Course (Success) | Teacher logged in. | 1. POST to `/api/courses/create` with valid details (Name, Code, Description). | Status Code 201 (Created). Returns the newly created Course ID and object. | | |
| **COURSE-002** | Attempt to Create Course (Missing Field) | Teacher logged in. | 1. POST to `/api/courses/create` omitting the `course_code`. | Status Code 400 (Bad Request). Validation error must point to the missing `course_code`. | | |
| **COURSE-003** | Update Course Details (Success) | Course ID `C101` exists. | 1. PUT to `/api/courses/update/C101` with updated details. | Status Code 200 (OK). Returns the updated Course object. | | |
| **COURSE-004** | Attempt to Update Non-Existent Course | N/A | 1. PUT to `/api/courses/update/NONEXISTENT`. | Status Code 404 (Not Found). | | |
| **COURSE-005** | Delete Course (Success) | Course ID `C101` exists. | 1. DELETE to `/api/courses/delete/C101`. | Status Code 204 (No Content). Course record is removed/soft-deleted. | | |

---

## 🧑‍🎓 Test Group 3: Student Enrollment & Grading

**Goal:** Validate the relationship between students and courses, and the grading mechanism.

**Setup:**
1.  Course `C101` exists (from COURSE-001).
2.  Student `S201` exists (from AUTH-003).
3.  Teacher logged in.

| Test Case ID | Test Scenario | Preconditions | Test Steps | Expected Result | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ENROLL-001** | Enroll Student in Course (Success) | Student `S201` and Course `C101` exist. | 1. POST to `/api/enrollments/add` with `student_id=S201` and `course_id=C101`. | Status Code 201. Enrollment record is created. | | |
| **ENROLL-002** | Attempt to Re-enroll Student | Student `S201` is already enrolled in `C101`. | 1. POST to `/api/enrollments/add` again. | Status Code 409 (Conflict). Message indicates student is already enrolled. | | |
| **GRADE-001** | Submit Grade for Student | Enrollment exists for `S201` in `C101`. | 1. POST to `/api/grades/submit` with `student_id=S201`, `course_id=C101`, and `score=88`. | Status Code 200. Grade record is created/updated. | | |
| **GRADE-002** | Attempt to Submit Grade (Invalid Score) | N/A | 1. POST to `/api/grades/submit` with `score=150` (assuming max is 100). | Status Code 400 (Bad Request). Validation error on score range. | | |
| **GRADE-003** | View Student Report Card | Student `S201` has multiple grades. | 1. GET to `/api/students/S201/reportcard/C101`. | Status Code 200. Returns an aggregated object showing all submitted grades and calculated average. | | |

---

## 🧹 Test Group 4: Cleanup & Edge Cases

**Goal:** Ensure data integrity after testing and test boundary conditions.

| Test Case ID | Test Scenario | Preconditions | Test Steps | Expected Result | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CLEAN-001** | Verify Data Cleanup | All resources created in this test group. | 1. Execute cleanup script/API calls for all created IDs. | All created records (Enrollments, Grades, Courses) are successfully deleted or marked inactive. | | |
| **EDGE-001** | Course with Zero Students | Course `C_EMPTY` created. | 1. Attempt to view report card for `C_EMPTY` for any student. | Status Code 200. Returns an empty list of grades/students, but does not error out. | | |
| **EDGE-002** | Teacher Deletion Impact | Teacher `T_DELETING` exists. | 1. Attempt to delete `T_DELETING` while they own active courses. | Status Code 409 (Conflict). Requires cascading deletion or manual reassignment of ownership. | | |
