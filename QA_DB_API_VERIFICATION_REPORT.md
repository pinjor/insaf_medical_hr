# QA DB/API Verification Report

Generated: 2026-03-27T16:29:08.769Z

Total checks: 15
Passed: 15
Failed: 0

- [PASS] System :: Health endpoint
  - Details: {"status":200,"body":{"status":"ok","database":"connected"}}
- [PASS] Employee :: Employees list matches DB count
  - Details: {"db":9,"api":9,"status":200}
- [PASS] Employee :: Create employee persists in DB
  - Details: {"status":201,"createdId":"aa23913d-5aaa-48ce-9b29-6c2148a890a0","dbFound":true}
- [PASS] Employee :: Delete employee removes DB row
  - Details: {"status":200,"dbAfter":0}
- [PASS] Leave :: Leave requests list matches DB count
  - Details: {"db":3,"api":3,"status":200}
- [PASS] Leave :: Leave types available from API
  - Details: {"status":200,"count":4}
- [PASS] Attendance :: Attendance(date) matches DB count
  - Details: {"date":"2026-03-27","db":0,"api":0,"status":200}
- [PASS] Expenses :: Expenses list matches DB count
  - Details: {"db":19,"api":19,"status":200}
- [PASS] Expenses :: Expense categories available
  - Details: {"status":200,"count":4}
- [PASS] Machine Integration :: Machines list matches DB count
  - Details: {"db":0,"api":0,"status":200}
- [PASS] Machine Integration :: Create machine persists in DB
  - Details: {"status":201,"createdId":"0bd7f384-f6d4-45f9-9bc5-a2a4e24f6ecd","dbFound":true}
- [PASS] Machine Integration :: Machine test endpoint returns handled response
  - Details: {"status":500}
- [PASS] Machine Integration :: Cleanup machine test data
  - Details: {"rowCount":1}
- [PASS] Reports :: Overview report endpoint works
  - Details: {"status":200}
- [PASS] Reports :: Department distribution report endpoint works
  - Details: {"status":200,"count":7}