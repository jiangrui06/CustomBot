# Remove the account settings entry

2026-12-04: removed the Your account settings navigation and its page as requested in the screenshot. Settings search no longer returns that page. Legacy account, organization and cloudAccount links go to the settings overview instead of opening sign-in cards. Plan and billing and AI-provider sign-ins remain available; saved credentials and conversations are not deleted.

Settings-index and multilingual component tests: 130 passed. Browser evidence is stored in `.local/remove-account-browser-report.json`. This change updates source and the frontend build, not the installed application. Previously generated installers do not include this change.
