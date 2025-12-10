@echo off
echo Pushing to GitHub...
echo.

REM Change to the project directory
cd /d "C:\Users\HP EliteBook A&I\Desktop\Python Automation"

REM Set Git credentials (you'll need to enter these when prompted)
set /p username=Enter your GitHub username:
set /p password=Enter your GitHub password (or personal access token):

REM Push to GitHub
"C:\Program Files\Git\bin\git.exe" push https://%username%:%password%@github.com/Mesam-Abbas972/DatadashBoard.git master

echo.
echo Push complete!
pause
