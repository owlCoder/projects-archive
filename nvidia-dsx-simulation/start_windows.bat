@echo off
where py >nul 2>nul
if errorlevel 1 (
    echo Python launcher nije pronadjen. Instaliraj Python 3.12.
    pause
    exit /b 1
)
if not exist .venv (
    py -3.12 -m venv .venv
    if errorlevel 1 exit /b 1
)
call .venv\Scripts\activate
python -m pip install -r requirements.txt
if errorlevel 1 exit /b 1
streamlit run app.py
