@echo off
setlocal
set "HF_HOME=%~dp0data\huggingface"
set "HF_HUB_CACHE=%~dp0data\huggingface\hub"
cd /d "%~dp0backend"

if not exist ".venv\Scripts\python.exe" (
  echo Backend virtual environment is missing.
  echo Create it in the backend folder and install backend\requirements.txt first.
  pause
  exit /b 1
)

".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
