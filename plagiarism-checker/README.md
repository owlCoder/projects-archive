# Plagiarism Checker

A powerful plagiarism detection tool for student code submissions that subtracts template code and visualizes suspicious similarities with GitHub-style diff views.

## Features

- **Template code subtraction** – automatically removes unchanged template/starter code
- **Multi-language support** – Python, JavaScript, TypeScript, Java, C++, C, C#, SQL, TSX, CSS, JSX, and more
- **Per‑file and cross‑file similarity** – catches renamed files (e.g., `BookingService.ts` → `ReservationService.ts`)
- **Jaccard similarity with shingling** – efficient n-gram based comparison
- **Inverted index optimization** – fast cross-file comparisons
- **Interactive HTML report** – collapsible sections with side-by-side diff views
- **Configurable thresholds** – overall, per-file, and cross-path similarity
- **Parallel processing** – uses multiple CPU cores for fast analysis
- **Directory exclusion** – ignore common framework folders like `dist`, `__pycache__`, `node_modules`, etc.
- **Term occurrence counting** – search for specific keywords in student code
- **Command-line interface** – easy integration into automated grading pipelines

## Installation

```bash
# Clone the repository
git clone https://github.com/owlCoder/ftn-project-plagiarism-checker
cd plagiarism-checker

# Install required packages
pip install tqdm chardet
```

*Optional dependencies*:
- `tqdm` – shows progress bars during analysis
- `chardet` – automatic encoding detection for files

## Usage

### Command Line (Primary Interface)

```bash
python plagiarism_analyzer.py template.zip submissions/ --output report.html
```

**Basic example with all options:**

```bash
python plagiarism_analyzer.py template.zip student1.zip student2.zip student3.zip \
  --output report.html \
  --exts py js ts java cpp c cs sql tsx css jsx \
  --overall-thresh 0.15 \
  --file-thresh 0.25 \
  --cross-thresh 0.70 \
  --terms any exception todo unknown \
  --exclude-dirs dist build node_modules __pycache__ .git \
  --min-lines 10 \
  --shingle-size 5 \
  --workers 12
```

**Command-line options:**

| Option | Description | Default |
|--------|-------------|---------|
| `template` | Path to template ZIP file (optional) | None |
| `students` | One or more student submission ZIP files | Required |
| `--output` | Output HTML report file | `report.html` |
| `--exts` | Space-separated file extensions to analyze | `py java js ts cpp c cs sql` |
| `--overall-thresh` | Overall similarity threshold (0-1) | `0.4` |
| `--file-thresh` | Per-file similarity threshold (0-1) | `0.6` |
| `--cross-thresh` | Cross-path file similarity threshold (0-1) | `0.7` |
| `--terms` | Space-separated terms to count | `any exception todo` |
| `--exclude-dirs` | Space-separated directories to ignore | `dist-electron dist public __pycache__ .git node_modules build target out bin obj venv env .idea .vscode` |
| `--min-lines` | Minimum lines in a file to be considered | `10` |
| `--shingle-size` | Token n-gram size for similarity | `5` |
| `--workers` | Number of worker processes | CPU count |

### Important Notes for Different Shells

#### PowerShell (Windows)

PowerShell does **not** automatically expand wildcards (`*.zip`). Use one of these methods:

**Method 1: Using Get-ChildItem**
```powershell
python plagiarism_analyzer.py template.zip (Get-ChildItem submissions\*.zip) --output report.html --exts py js ts --overall-thresh 0.15 --file-thresh 0.25
```

**Method 2: Store in variable**
```powershell
$zips = Get-ChildItem submissions\*.zip
python plagiarism_analyzer.py template.zip $zips --output report.html
```

**Method 3: Use Command Prompt (CMD)**
```cmd
python plagiarism_analyzer.py template.zip submissions\*.zip --output report.html
```

#### Linux / macOS / Git Bash

Wildcards work normally:
```bash
python plagiarism_analyzer.py template.zip submissions/*.zip --output report.html
```

### Web Interface (Alternative)

The project also includes a Flask-based web interface for interactive use:

```bash
python app.py
```

Then open `http://localhost:5000` in your browser.

## How It Works

### 1. Template Code Subtraction
- Each file in student submissions is compared to the template using normalized SHA-256 hashing
- Comments and strings are stripped before hashing to ignore superficial differences
- Only files that differ from the template are kept for plagiarism analysis
- Template percentage is calculated and shown in the report

### 2. Code Normalization
Before comparison, the tool normalizes code by:
- Removing comments (language-specific: `#`, `//`, `/* */`, and triple quotes for Python)
- Removing string literals (content replaced with empty strings)
- Converting to lowercase
- Collapsing whitespace

This ensures that formatting, comments, and string content don't affect similarity scores.

### 3. Similarity Detection with Shingling
- Files are tokenized into alphanumeric sequences
- Tokens are grouped into n-grams (shingles) of configurable size (default: 5)
- **Jaccard similarity** is calculated: `|A ∩ B| / |A ∪ B|`
- For cross-file comparisons, an **inverted index** maps shingles to files for efficient candidate generation

### 4. Multi-level Thresholds
- **File threshold** – minimum similarity to flag individual file pairs
- **Cross threshold** – similarity threshold for cross-path file comparisons (different filenames)
- **Overall threshold** – line-weighted average similarity for student pairs

### 5. Parallel Processing
- `ProcessPoolExecutor` for CPU-bound tasks (shingling, similarity calculations)
- Configurable worker count (defaults to CPU count)
- Progress bars with `tqdm` when available

## HTML Report Features

The generated report includes:

### Student Overview Cards
- Total lines of code
- Student-written lines (after template subtraction)
- Template percentage

### Term Occurrence Tracking
- Counts of user-defined keywords per student
- Useful for detecting specific patterns or required elements

### Suspicious Pairs Section
- Expandable cards for each student pair above the overall threshold
- Color-coded similarity badges (green → yellow → orange → red)
- File similarity list with individual diff toggles

### Diff Viewer
- Side-by-side comparison using `difflib.HtmlDiff`
- Line numbers on both sides
- Green background for additions
- Red background for deletions
- Collapsible sections to keep the report manageable

### Visual Styling
- Consolas / Cascadia Code monospace font (9pt)
- Responsive design with Tailwind CSS
- Clean, professional appearance suitable for academic use

## Directory Exclusion

The tool automatically skips common build and dependency directories (case-insensitive):

- `dist/`, `build/`, `target/`, `out/`, `bin/`, `obj/` – compiled outputs
- `node_modules/`, `venv/`, `env/` – dependencies
- `__pycache__/`, `.git/`, `.idea/`, `.vscode/` – system folders
- `public/`, `dist-electron/` – framework-specific folders

## Performance Optimizations

- **Normalization caching** – `@lru_cache` on normalized hash function
- **Shingle reuse** – precomputed shingle sets for all files
- **Inverted index** – O(shared shingles) instead of O(file pairs)
- **Early filtering** – files below minimum line count are ignored
- **Process pooling** – parallel pair comparison

## Example Workflow

1. **Prepare your files:**
   ```
   template.zip           # Starter code provided to students
   submissions/
     student1.zip         # First student submission
     student2.zip         # Second student submission
     student3.zip         # Third student submission
   ```

2. **Run the analysis:**

   **On Linux/macOS/Git Bash:**
   ```bash
   python plagiarism_analyzer.py template.zip submissions/*.zip \
     --output report.html \
     --overall-thresh 0.3 \
     --file-thresh 0.4 \
     --workers 8
   ```

   **On Windows PowerShell:**
   ```powershell
   $zips = Get-ChildItem submissions\*.zip
   python plagiarism_analyzer.py template.zip $zips `
     --output report.html `
     --overall-thresh 0.3 `
     --file-thresh 0.4 `
     --workers 8
   ```

3. **Review the report:**
   - Open `report.html` in any modern browser
   - Expand suspicious pairs to see specific file similarities
   - Click "Show Diff" to view side-by-side code comparisons

## Troubleshooting

### "Permission denied: 'submissions'"
**Cause:** You passed a directory instead of ZIP files.

**Solution:** Use wildcard or specify individual ZIP files:
```bash
# Correct - passes all ZIP files
python plagiarism_analyzer.py template.zip submissions/*.zip

# Wrong - passes directory
python plagiarism_analyzer.py template.zip submissions/
```

### "Invalid argument: 'submissions\\*.zip'"
**Cause:** PowerShell doesn't expand wildcards automatically.

**Solution:** Use `Get-ChildItem` or switch to CMD:
```powershell
# PowerShell solution
python plagiarism_analyzer.py template.zip (Get-ChildItem submissions\*.zip)
```

### "Template hashes: 0 unique files"
**Cause:** Template ZIP is missing, empty, or contains no supported file types.

**Solution:** 
- Verify template.zip exists
- Check that template contains files with allowed extensions
- Omit `--template` parameter if no template is available

## Requirements

- Python 3.7+
- No external dependencies required (core functionality works with standard library)
- Optional: `tqdm` for progress bars, `chardet` for encoding detection

## Limitations

- ZIP files must use standard compression (DEFLATE)
- Very large submissions (>100MB) may cause memory issues
- Binary files are not analyzed (only text-based source code)
- Encoding detection is best-effort (falls back to UTF-8 with replacement)

## Contributing

Contributions are welcome! Please open an issue or pull request for:
- Bug reports
- Additional language support
- Performance improvements
- Feature requests